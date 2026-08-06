import json
from datetime import datetime, timedelta, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import AdminContext, require_permission
from app.core.security import get_current_user
from app.db.session import get_db
from app.models.global_setting import GlobalSetting
from app.models.notification import Notification
from app.models.user import User
from app.schemas.notification import (
    BroadcastStatsOut,
    NotificationBroadcastOut,
    NotificationBroadcastRequest,
    NotificationOut,
    NotificationsPage,
    UnreadCountOut,
)
from app.services.notifications import notify_system

router = APIRouter()

MAX_PAGE_SIZE = 100

READ_FILTERS = ("all", "unread", "read")

# Ограничение: не более 1 рассылки в час (защита от спама)
BROADCAST_LIMIT_SECONDS = 3600
BROADCAST_LIMIT_KEY = "last_broadcast_at"


@router.get(
    "/notifications",
    response_model=NotificationsPage,
    summary="Список уведомлений пользователя",
)
async def get_notifications(
    read: str = Query(
        default="all",
        pattern="^(all|unread|read)$",
        description="Фильтр: all — все, unread — непрочитанные, read — прочитанные",
    ),
    page: int = Query(default=1, ge=1, description="Номер страницы"),
    page_size: int = Query(
        default=10, ge=1, le=MAX_PAGE_SIZE, description="Размер страницы"
    ),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> NotificationsPage:
    filters = [Notification.user_id == current_user.id]
    if read == "unread":
        filters.append(Notification.is_read.is_(False))
    elif read == "read":
        filters.append(Notification.is_read.is_(True))

    total = await db.scalar(
        select(func.count(Notification.id)).where(*filters)
    )
    items = (
        await db.scalars(
            select(Notification)
            .where(*filters)
            .order_by(Notification.created_at.desc(), Notification.id.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
    ).all()
    return NotificationsPage(
        items=[NotificationOut.model_validate(item) for item in items],
        total=total or 0,
        page=page,
        page_size=page_size,
    )


@router.get(
    "/notifications/unread-count",
    response_model=UnreadCountOut,
    summary="Количество непрочитанных уведомлений",
)
async def get_unread_notifications_count(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> UnreadCountOut:
    count = await db.scalar(
        select(func.count(Notification.id)).where(
            Notification.user_id == current_user.id,
            Notification.is_read.is_(False),
        )
    )
    return UnreadCountOut(count=count or 0)


@router.put(
    "/notifications/{notification_id}/read",
    response_model=NotificationOut,
    summary="Отметить уведомление как прочитанное",
)
async def mark_notification_read(
    notification_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> NotificationOut:
    notification = await db.scalar(
        select(Notification).where(
            Notification.id == notification_id,
            Notification.user_id == current_user.id,
        )
    )
    if notification is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Уведомление не найдено"
        )
    notification.is_read = True
    await db.commit()
    await db.refresh(notification)
    return NotificationOut.model_validate(notification)


@router.put(
    "/notifications/read-all",
    response_model=UnreadCountOut,
    summary="Отметить все уведомления как прочитанные",
)
async def mark_all_notifications_read(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> UnreadCountOut:
    await db.execute(
        update(Notification)
        .where(
            Notification.user_id == current_user.id,
            Notification.is_read.is_(False),
        )
        .values(is_read=True)
    )
    await db.commit()
    return UnreadCountOut(count=0)


async def _get_last_broadcast_at(db: AsyncSession) -> datetime | None:
    """Время последней рассылки из глобальных настроек (None, если не было)."""
    row = await db.scalar(
        select(GlobalSetting).where(GlobalSetting.key == BROADCAST_LIMIT_KEY)
    )
    if row is None or not row.value:
        return None
    try:
        raw = json.loads(row.value).get("value")
        return datetime.fromisoformat(raw)
    except (ValueError, TypeError, json.JSONDecodeError):
        return None


def _format_wait(seconds: int) -> str:
    minutes = max(1, (seconds + 59) // 60)
    return f"Рассылка уже была отправлена. Повторите через {minutes} мин."


@router.get(
    "/admin/notifications/broadcast/stats",
    response_model=BroadcastStatsOut,
    summary="Статистика рассылки: количество пользователей",
)
async def admin_broadcast_stats(
    ctx: AdminContext = Depends(require_permission("manage_notifications")),
    db: AsyncSession = Depends(get_db),
) -> BroadcastStatsOut:
    user_count = await db.scalar(
        select(func.count(User.id)).where(User.is_active.is_(True))
    )
    return BroadcastStatsOut(
        user_count=user_count or 0,
        last_broadcast_at=await _get_last_broadcast_at(db),
    )


@router.post(
    "/admin/notifications/broadcast",
    response_model=NotificationBroadcastOut,
    status_code=status.HTTP_201_CREATED,
    summary="Рассылка системного уведомления всем пользователям (не чаще раза в час)",
)
async def admin_broadcast_notification(
    payload: NotificationBroadcastRequest,
    ctx: AdminContext = Depends(require_permission("manage_notifications")),
    db: AsyncSession = Depends(get_db),
) -> NotificationBroadcastOut:
    now = datetime.now(timezone.utc)
    last = await _get_last_broadcast_at(db)
    if last is not None:
        elapsed = (now - last).total_seconds()
        if elapsed < BROADCAST_LIMIT_SECONDS:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=_format_wait(int(BROADCAST_LIMIT_SECONDS - elapsed)),
            )

    user_ids = (
        await db.scalars(select(User.id).where(User.is_active.is_(True)))
    ).all()
    notify_system(
        db,
        user_ids=list(user_ids),
        title=payload.title,
        message=payload.message,
        data={},
    )

    # Фиксируем время последней рассылки (upsert в глобальные настройки)
    row = await db.scalar(
        select(GlobalSetting).where(GlobalSetting.key == BROADCAST_LIMIT_KEY)
    )
    if row is None:
        row = GlobalSetting(key=BROADCAST_LIMIT_KEY)
        db.add(row)
    row.value = json.dumps({"value": now.isoformat()}, ensure_ascii=False)
    row.description = "Время последней рассылки уведомлений (для лимита 1/час)"
    row.updated_by = ctx.user.id

    await db.commit()
    return NotificationBroadcastOut(sent_count=len(user_ids))
