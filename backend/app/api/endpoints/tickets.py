from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status as http_status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.deps import AdminContext, require_permission
from app.core.security import get_current_user
from app.db.session import get_db
from app.models.role import Role
from app.models.ticket import Ticket, TicketStatus
from app.models.ticket_message import TicketMessage
from app.models.user import User
from app.schemas.ticket import (
    TicketCreate,
    TicketDetailOut,
    TicketMessageOut,
    TicketOut,
    TicketReply,
    TicketStatusUpdate,
    TicketUserOut,
)

router = APIRouter()

SUPPORT_PERMISSION = "handle_support"

# Маркеры срочности в теме тикета (регистронезависимо)
URGENT_MARKERS = ("срочно", "срочное", "срочная", "urgent")


async def _load_user_with_permissions(db: AsyncSession, user: User) -> User | None:
    return await db.scalar(
        select(User)
        .options(selectinload(User.role).selectinload(Role.permissions))
        .where(User.id == user.id)
    )


async def _is_support_staff(db: AsyncSession, user: User) -> bool:
    """Есть ли у пользователя право handle_support (сотрудник поддержки)."""
    if user.role_id is None:
        return False
    full = await _load_user_with_permissions(db, user)
    if full is None or full.role is None:
        return False
    return any(perm.code == SUPPORT_PERMISSION for perm in full.role.permissions)


async def _load_ticket(
    db: AsyncSession, ticket_id: UUID, *, with_messages: bool
) -> Ticket | None:
    stmt = select(Ticket).options(selectinload(Ticket.user))
    if with_messages:
        stmt = stmt.options(
            selectinload(Ticket.messages).selectinload(TicketMessage.user)
        )
    return await db.scalar(stmt.where(Ticket.id == ticket_id))


def _to_user_out(user: User) -> TicketUserOut:
    return TicketUserOut(
        id=user.id,
        artist_name=user.artist_name,
        email=user.email,
    )


def _to_out(ticket: Ticket) -> TicketOut:
    return TicketOut(
        id=ticket.id,
        user=_to_user_out(ticket.user),
        subject=ticket.subject,
        message=ticket.message,
        status=ticket.status,
        is_urgent=ticket.is_urgent,
        created_at=ticket.created_at,
        updated_at=ticket.updated_at,
    )


def _to_detail(ticket: Ticket) -> TicketDetailOut:
    out = _to_out(ticket)
    return TicketDetailOut(
        **out.model_dump(),
        messages=[
            TicketMessageOut(
                id=message.id,
                user_id=message.user_id,
                author_name=(
                    message.user.artist_name or message.user.full_name
                    if message.user
                    else None
                ),
                message=message.message,
                is_from_staff=message.is_from_staff,
                created_at=message.created_at,
            )
            for message in ticket.messages
        ],
    )


@router.post(
    "/tickets",
    response_model=TicketOut,
    status_code=http_status.HTTP_201_CREATED,
    summary="Создать тикет (авторизованный пользователь)",
)
async def create_ticket(
    payload: TicketCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> TicketOut:
    subject_lower = payload.subject.lower()
    is_urgent = any(marker in subject_lower for marker in URGENT_MARKERS)

    ticket = Ticket(
        user_id=current_user.id,
        subject=payload.subject,
        message=payload.message,
        status=TicketStatus.CREATED,
        is_urgent=is_urgent,
    )
    db.add(ticket)
    await db.flush()

    db.add(
        TicketMessage(
            ticket_id=ticket.id,
            user_id=current_user.id,
            message=payload.message,
            is_from_staff=False,
        )
    )
    await db.commit()

    ticket = await _load_ticket(db, ticket.id, with_messages=False)
    assert ticket is not None
    return _to_out(ticket)


@router.get(
    "/tickets",
    response_model=list[TicketOut],
    summary="Список тикетов (свои — для пользователя, все — для поддержки)",
)
async def list_tickets(
    status: str | None = None,
    user_id: UUID | None = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[TicketOut]:
    staff = await _is_support_staff(db, current_user)

    stmt = select(Ticket).options(selectinload(Ticket.user))
    if staff:
        if status:
            stmt = stmt.where(Ticket.status == status)
        if user_id is not None:
            stmt = stmt.where(Ticket.user_id == user_id)
    else:
        # Обычный пользователь видит только свои тикеты
        stmt = stmt.where(Ticket.user_id == current_user.id)
        if status:
            stmt = stmt.where(Ticket.status == status)

    stmt = stmt.order_by(Ticket.updated_at.desc())
    tickets = (await db.scalars(stmt)).all()
    return [_to_out(ticket) for ticket in tickets]


@router.get(
    "/tickets/{ticket_id}",
    response_model=TicketDetailOut,
    summary="Детали тикета с сообщениями",
)
async def get_ticket(
    ticket_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> TicketDetailOut:
    ticket = await _load_ticket(db, ticket_id, with_messages=True)
    if ticket is None:
        raise HTTPException(
            status_code=http_status.HTTP_404_NOT_FOUND, detail="Тикет не найден"
        )

    staff = await _is_support_staff(db, current_user)
    if not staff and ticket.user_id != current_user.id:
        raise HTTPException(
            status_code=http_status.HTTP_403_FORBIDDEN,
            detail="Доступ к чужому тикету запрещён",
        )
    return _to_detail(ticket)


@router.put(
    "/tickets/{ticket_id}/status",
    response_model=TicketOut,
    summary="Изменить статус тикета (нужно право handle_support)",
)
async def update_ticket_status(
    ticket_id: UUID,
    payload: TicketStatusUpdate,
    ctx: AdminContext = Depends(require_permission(SUPPORT_PERMISSION)),
    db: AsyncSession = Depends(get_db),
) -> TicketOut:
    ticket = await _load_ticket(db, ticket_id, with_messages=False)
    if ticket is None:
        raise HTTPException(
            status_code=http_status.HTTP_404_NOT_FOUND, detail="Тикет не найден"
        )

    ticket.status = payload.status
    await db.commit()
    await db.refresh(ticket)
    return _to_out(ticket)


@router.post(
    "/tickets/{ticket_id}/reply",
    response_model=TicketDetailOut,
    summary="Ответить в тикет (сотрудник или владелец тикета)",
)
async def reply_ticket(
    ticket_id: UUID,
    payload: TicketReply,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> TicketDetailOut:
    ticket = await _load_ticket(db, ticket_id, with_messages=True)
    if ticket is None:
        raise HTTPException(
            status_code=http_status.HTTP_404_NOT_FOUND, detail="Тикет не найден"
        )

    staff = await _is_support_staff(db, current_user)
    if not staff and ticket.user_id != current_user.id:
        raise HTTPException(
            status_code=http_status.HTTP_403_FORBIDDEN,
            detail="Доступ к чужому тикету запрещён",
        )

    db.add(
        TicketMessage(
            ticket_id=ticket.id,
            user_id=current_user.id,
            message=payload.message,
            is_from_staff=staff,
        )
    )
    # Ответ сотрудника закрывает цикл: тикет помечается «Отвечен»
    if staff:
        ticket.status = TicketStatus.ANSWERED
    await db.commit()

    # Сброс загруженного списка сообщений (иначе identity map вернёт устаревшие данные).
    # expire() — синхронный метод AsyncSession, без await.
    db.expire(ticket, ["messages"])
    ticket = await _load_ticket(db, ticket_id, with_messages=True)
    assert ticket is not None
    return _to_detail(ticket)
