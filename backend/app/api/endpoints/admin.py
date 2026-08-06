import secrets
from datetime import date, datetime, timedelta, timezone
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.deps import (
    AdminContext,
    get_current_admin,
    require_any_permission,
    require_permission,
)
from app.core.security import create_access_token, hash_password, verify_password
from app.db.session import get_db
from app.models.moderation_log import ReleaseModerationLog
from app.models.role import Permission, Role
from app.models.release import Release, ReleaseStatus
from app.models.ticket import Ticket
from app.models.track import Track
from app.models.transaction import Transaction
from app.models.user import User
from app.services.notifications import notify_release_status
from app.schemas.admin import (
    AdminLoginRequest,
    AdminLoginResponse,
    AdminPlatformUser,
    AdminReleaseDetailOut,
    AdminReleaseModerate,
    AdminReleaseOut,
    AdminReleaseUpdate,
    AdminStatsOut,
    AdminTicketBrief,
    AdminUserDetailOut,
    AdminUserOut,
    AdminUserReleaseOut,
    AdminUserReleaseUpdate,
    AdminUserListResponse,
    ModerationLogOut,
    PermissionOut,
    StaffCreateResponse,
    StaffUserCreate,
    StaffUserOut,
    StaffUserUpdate,
    TransactionCreate,
    TransactionListItem,
    TransactionOut,
    UserBalanceOut,
    UserBanRequest,
    UserRefOut,
    UserTransactionOut,
)

router = APIRouter()

SUPERADMIN_ROLE = "superadmin"


def _role_name(user: User) -> str | None:
    return user.role.name if user.role else None


def _permission_outs(user: User) -> list[PermissionOut]:
    """Разрешения сотрудника: прямые + унаследованные от роли (без дублей)."""
    seen: set[str] = set()
    result: list[PermissionOut] = []
    for perm in [*user.permissions, *(user.role.permissions if user.role else [])]:
        if perm.code in seen:
            continue
        seen.add(perm.code)
        result.append(PermissionOut(code=perm.code, description=perm.description))
    return result


def _to_admin_out(user: User) -> AdminUserOut:
    """User -> AdminUserOut с разрешениями сотрудника."""
    return AdminUserOut(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        role_id=user.role_id,
        role_name=_role_name(user),
        is_active=user.is_active,
        permissions=_permission_outs(user),
        created_at=user.created_at,
    )


async def _load_user_with_role(db: AsyncSession, user_id: UUID) -> User | None:
    return await db.scalar(
        select(User)
        .options(
            selectinload(User.role).selectinload(Role.permissions),
            selectinload(User.permissions),
        )
        .where(User.id == user_id)
    )


def _to_admin_release_detail(release: Release) -> AdminReleaseDetailOut:
    """Release -> AdminReleaseDetailOut с участниками, треками, журналом модерации."""
    from app.schemas.release import CollaboratorOut, TrackOut

    tracks = [TrackOut.model_validate(t) for t in (release.tracks or [])]
    logs = [
        ModerationLogOut(
            id=log.id,
            from_status=log.from_status,
            to_status=log.to_status,
            comment=log.comment,
            admin_name=log.admin_name,
            created_at=log.created_at,
        )
        for log in sorted((release.moderation_logs or []), key=lambda l: l.created_at)
    ]
    return AdminReleaseDetailOut(
        id=release.id,
        title=release.title,
        artist=release.artist,
        genre=release.genre,
        release_type=release.release_type,
        cover_url=release.cover_url,
        cover_preview_url=release.cover_preview_url,
        upc=release.upc,
        audio_url=release.audio_url,
        status=release.status,
        submitted_at=release.submitted_at,
        created_at=release.created_at,
        instrumental_rights=release.instrumental_rights,
        release_date=release.release_date,
        vk_link=release.vk_link,
        yandex_music_link=release.yandex_music_link,
        apple_music_link=release.apple_music_link,
        youtube_music_link=release.youtube_music_link,
        spotify_link=release.spotify_link,
        files_link=release.files_link,
        pitch=release.pitch,
        collaborators=[
            CollaboratorOut(**item)
            for item in (release.collaborators or [])
            if isinstance(item, dict)
        ],
        tracks=tracks,
        comment=release.comment,
        moderation_comment=release.moderation_comment,
        last_step=release.last_step,
        logs=logs,
    )


async def _add_moderation_log(
    db: AsyncSession,
    release: Release,
    to_status: str,
    admin: User,
    comment: str | None = None,
    from_status: str | None = None,
) -> None:
    """Фиксирует изменение статуса релиза в журнале модерации."""
    log = ReleaseModerationLog(
        release_id=release.id,
        admin_user_id=admin.id,
        admin_name=admin.full_name or admin.email,
        from_status=from_status or (release.status if hasattr(release, "status") else None),
        to_status=to_status,
        comment=comment,
    )
    db.add(log)


@router.post(
    "/admin/login",
    response_model=AdminLoginResponse,
    summary="Вход сотрудника в панель администрирования",
)
async def admin_login(
    payload: AdminLoginRequest, db: AsyncSession = Depends(get_db)
) -> AdminLoginResponse:
    user = await db.scalar(
        select(User)
        .options(
            selectinload(User.role).selectinload(Role.permissions),
            selectinload(User.permissions),
        )
        .where(User.email == payload.email)
    )
    # Вход разрешён только активным сотрудникам (роль или прямые разрешения)
    if (
        user is None
        or (user.role is None and not user.permissions)
        or not user.is_active
        or not verify_password(payload.password, user.password_hash)
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Неверный email или пароль",
        )
    return AdminLoginResponse(
        access_token=create_access_token(user.id),
        user=_to_admin_out(user),
    )


@router.get(
    "/admin/me",
    response_model=AdminUserOut,
    summary="Текущий сотрудник и его разрешения",
)
async def admin_me(ctx: AdminContext = Depends(get_current_admin)) -> AdminUserOut:
    return _to_admin_out(ctx.user)


@router.get(
    "/admin/permissions",
    response_model=list[PermissionOut],
    summary="Список всех разрешений (блоков доступа)",
)
async def admin_list_permissions(
    ctx: AdminContext = Depends(require_permission("manage_staff")),
    db: AsyncSession = Depends(get_db),
) -> list[PermissionOut]:
    perms = await db.scalars(select(Permission).order_by(Permission.code))
    return [
        PermissionOut(code=perm.code, description=perm.description)
        for perm in perms.all()
    ]


def _to_staff_out(user: User) -> StaffUserOut:
    return StaffUserOut(
        id=user.id,
        email=user.email,
        first_name=user.first_name,
        last_name=user.last_name,
        middle_name=user.middle_name,
        birth_date=user.birth_date,
        full_name=user.full_name,
        position=user.position,
        is_active=user.is_active,
        is_superadmin=_role_name(user) == SUPERADMIN_ROLE,
        permissions=_permission_outs(user),
        created_at=user.created_at,
    )


@router.get(
    "/admin/staff",
    response_model=list[StaffUserOut],
    summary="Список сотрудников (персонал)",
)
async def admin_list_staff(
    ctx: AdminContext = Depends(require_permission("manage_staff")),
    db: AsyncSession = Depends(get_db),
) -> list[StaffUserOut]:
    users = await db.scalars(
        select(User)
        .options(
            selectinload(User.role).selectinload(Role.permissions),
            selectinload(User.permissions),
        )
        .where(
            or_(
                User.role_id.is_not(None),
                User.permissions.any(),
            )
        )
        .order_by(User.created_at.desc())
    )
    return [_to_staff_out(user) for user in users.all()]


async def _resolve_permissions(
    db: AsyncSession, codes: list[str]
) -> list[Permission]:
    if not codes:
        return []
    perms = (
        await db.scalars(
            select(Permission).where(Permission.code.in_(set(codes)))
        )
    ).all()
    found = {perm.code for perm in perms}
    missing = set(codes) - found
    if missing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Неизвестные разрешения: {', '.join(sorted(missing))}",
        )
    return list(perms)


@router.post(
    "/admin/staff",
    response_model=StaffCreateResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Создать сотрудника и отправить приглашение (нужно право manage_staff)",
)
async def admin_create_staff(
    payload: StaffUserCreate,
    ctx: AdminContext = Depends(require_permission("manage_staff")),
    db: AsyncSession = Depends(get_db),
) -> StaffCreateResponse:
    if await db.scalar(select(User).where(User.email == payload.email)):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="Email уже используется"
        )

    perms = await _resolve_permissions(db, payload.permissions)
    temporary_password = secrets.token_urlsafe(10)
    full_name = (
        f"{payload.first_name} {payload.last_name}"
        + (f" {payload.middle_name}" if payload.middle_name else "")
    ).strip()

    user = User(
        email=payload.email,
        password_hash=hash_password(temporary_password),
        first_name=payload.first_name,
        last_name=payload.last_name,
        middle_name=payload.middle_name,
        birth_date=payload.birth_date,
        artist_name=full_name,
        full_name=full_name,
        position=payload.position,
        is_active=True,
        permissions=perms,
    )
    db.add(user)
    await db.commit()

    user = await db.scalar(
        select(User)
        .options(selectinload(User.permissions))
        .where(User.id == user.id)
    )

    # TODO: отправить письмо-приглашение на email (SMTP) с временным паролем
    return StaffCreateResponse(
        user=_to_staff_out(user),
        temporary_password=temporary_password,
    )


@router.put(
    "/admin/staff/{user_id}",
    response_model=StaffUserOut,
    summary="Обновить сотрудника: ФИО, должность, разрешения, статус",
)
async def admin_update_staff(
    user_id: UUID,
    payload: StaffUserUpdate,
    ctx: AdminContext = Depends(require_permission("manage_staff")),
    db: AsyncSession = Depends(get_db),
) -> StaffUserOut:
    user = await _load_user_with_role(db, user_id)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Сотрудник не найден"
        )
    if _role_name(user) == SUPERADMIN_ROLE:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Нельзя изменять суперадмина",
        )

    if payload.first_name is not None:
        user.first_name = payload.first_name
    if payload.last_name is not None:
        user.last_name = payload.last_name
    if payload.middle_name is not None:
        user.middle_name = payload.middle_name
    if payload.birth_date is not None:
        user.birth_date = payload.birth_date
    if payload.position is not None:
        user.position = payload.position
    if payload.is_active is not None:
        user.is_active = payload.is_active
    if payload.permissions is not None:
        user.permissions = await _resolve_permissions(db, payload.permissions)

    parts = [part for part in (user.first_name, user.last_name, user.middle_name) if part]
    user.full_name = " ".join(parts) or None
    if not user.artist_name:
        user.artist_name = user.full_name

    await db.commit()

    user = await db.scalar(
        select(User)
        .options(
            selectinload(User.role).selectinload(Role.permissions),
            selectinload(User.permissions),
        )
        .where(User.id == user.id)
    )
    return _to_staff_out(user)


@router.delete(
    "/admin/staff/{user_id}",
    response_model=StaffUserOut,
    summary="Удалить сотрудника (деактивировать)",
)
async def admin_delete_staff(
    user_id: UUID,
    ctx: AdminContext = Depends(require_permission("manage_staff")),
    db: AsyncSession = Depends(get_db),
) -> StaffUserOut:
    user = await _load_user_with_role(db, user_id)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Сотрудник не найден"
        )
    if _role_name(user) == SUPERADMIN_ROLE:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Нельзя удалить суперадмина",
        )

    user.is_active = False
    await db.commit()
    await db.refresh(user)
    return _to_staff_out(user)

@router.get(
    "/admin/releases",
    response_model=list[AdminReleaseOut],
    summary="Список релизов для модерации: фильтр по статусу, поиск, сортировка (нужно право moderate_releases)",
)
async def admin_list_releases(
    status: str | None = Query(default=None),
    search: str | None = Query(default=None, max_length=255),
    sort: Literal["submitted_desc", "created_desc"] = Query(default="submitted_desc"),
    ctx: AdminContext = Depends(require_permission("moderate_releases")),
    db: AsyncSession = Depends(get_db),
) -> list[AdminReleaseOut]:
    allowed_statuses = {member.value for member in ReleaseStatus}
    if status is not None and status not in allowed_statuses:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Некорректный статус: {status}",
        )

    stmt = select(Release)
    if status is not None:
        stmt = stmt.where(Release.status == status)
    if search:
        pattern = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(Release.title.ilike(pattern), Release.artist.ilike(pattern))
        )
    if sort == "submitted_desc":
        stmt = stmt.order_by(Release.submitted_at.desc().nulls_last(), Release.created_at.desc())
    else:
        stmt = stmt.order_by(Release.created_at.desc())

    releases = await db.scalars(stmt)
    return [
        AdminReleaseOut(
            id=release.id,
            title=release.title,
            artist=release.artist,
            genre=release.genre,
            release_type=release.release_type,
            cover_url=release.cover_url,
            cover_preview_url=release.cover_preview_url,
            upc=release.upc,
            audio_url=release.audio_url,
            status=release.status,
            submitted_at=release.submitted_at,
            created_at=release.created_at,
        )
        for release in releases.all()
    ]


@router.get(
    "/admin/releases/{release_id}",
    response_model=AdminReleaseDetailOut,
    summary="Детали релиза для модерации (нужно право moderate_releases)",
)
async def admin_release_detail(
    release_id: UUID,
    ctx: AdminContext = Depends(require_permission("moderate_releases")),
    db: AsyncSession = Depends(get_db),
) -> AdminReleaseDetailOut:
    release = await _load_release_with_relations(db, release_id)
    if release is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Релиз не найден"
        )
    return _to_admin_release_detail(release)


async def _load_release_with_relations(
    db: AsyncSession, release_id: UUID
) -> Release | None:
    """Релиз с треками и журналом модерации."""
    return await db.scalar(
        select(Release)
        .options(
            selectinload(Release.tracks),
            selectinload(Release.moderation_logs),
        )
        .where(Release.id == release_id)
    )


TRANSITION_MAP: dict[str, set[str]] = {
    "draft": {"pending"},
    "pending": {"moderation", "rejected"},
    "moderation": {"released", "rejected"},
    "released": set(),
    "rejected": {"pending", "moderation"},
}


@router.put(
    "/admin/releases/{release_id}",
    response_model=AdminReleaseDetailOut,
    summary="Обновить релиз: статус, UPC, причина отказа/комментарий (нужно право moderate_releases)",
)
async def admin_update_release(
    release_id: UUID,
    payload: AdminReleaseUpdate,
    ctx: AdminContext = Depends(require_permission("moderate_releases")),
    db: AsyncSession = Depends(get_db),
) -> AdminReleaseDetailOut:
    release = await _load_release_with_relations(db, release_id)
    if release is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Релиз не найден"
        )

    allowed = TRANSITION_MAP.get(release.status, set())
    if payload.status != release.status and payload.status not in allowed:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Недопустимый переход: «{release.status}» → «{payload.status}»"
            ),
        )

    if payload.status == "rejected" and not (payload.reason or "").strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Причина отклонения обязательна",
        )
    if payload.status == "released" and not (payload.upc or "").strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="UPC код обязателен при публикации",
        )

    from_status = release.status

    release.status = ReleaseStatus(payload.status)
    if release.status == ReleaseStatus.REJECTED:
        release.moderation_comment = payload.reason
    elif release.status == ReleaseStatus.MODERATION:
        release.moderation_comment = None
    if payload.upc is not None:
        release.upc = payload.upc.strip() or None

    await _add_moderation_log(
        db, release, to_status=payload.status, admin=ctx.user,
        comment=payload.comment, from_status=from_status,
    )
    notify_release_status(
        db,
        user_id=release.user_id,
        release_id=release.id,
        release_title=release.title,
        old_status=from_status,
        new_status=payload.status,
        reason=payload.reason if payload.status == "rejected" else None,
    )
    await db.commit()
    await db.refresh(release)
    return _to_admin_release_detail(release)


@router.put(
    "/admin/releases/{release_id}/moderate",
    response_model=AdminReleaseDetailOut,
    summary="Изменить статус релиза модератором (legacy, см. PUT /admin/releases/{id})",
    deprecated=True,
)
async def admin_moderate_release(
    release_id: UUID,
    payload: AdminReleaseModerate,
    ctx: AdminContext = Depends(require_permission("moderate_releases")),
    db: AsyncSession = Depends(get_db),
) -> AdminReleaseDetailOut:
    release = await _load_release_with_relations(db, release_id)
    if release is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Релиз не найден"
        )
    target = "rejected"
    allowed = TRANSITION_MAP.get(release.status, set())
    if target not in allowed:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Недопустимый переход: «{release.status}» → «{target}»",
        )
    if not (payload.comment or "").strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Причина отклонения обязательна",
        )

    from_status = release.status
    release.status = ReleaseStatus.REJECTED
    release.moderation_comment = payload.comment

    await _add_moderation_log(
        db, release, to_status=target, admin=ctx.user,
        comment=payload.comment, from_status=from_status,
    )
    notify_release_status(
        db,
        user_id=release.user_id,
        release_id=release.id,
        release_title=release.title,
        old_status=from_status,
        new_status=target,
        reason=payload.comment,
    )
    await db.commit()
    await db.refresh(release)

    return _to_admin_release_detail(release)


@router.get(
    "/admin/stats",
    response_model=AdminStatsOut,
    summary="Статистика для дашборда (для всех сотрудников)",
)
async def admin_stats(
    ctx: AdminContext = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
) -> AdminStatsOut:
    total_releases = await db.scalar(select(func.count(Release.id)))
    pending_releases = await db.scalar(
        select(func.count(Release.id)).where(Release.status == ReleaseStatus.PENDING)
    )
    open_tickets = await db.scalar(
        select(func.count(Ticket.id)).where(
            Ticket.status.in_(("created", "in_work"))
        )
    )
    total_balance = await db.scalar(select(func.sum(Transaction.amount)))
    transactions = await db.scalars(
        select(Transaction)
        .order_by(Transaction.created_at.desc())
        .limit(5)
    )

    return AdminStatsOut(
        total_releases=total_releases or 0,
        pending_releases=pending_releases or 0,
        open_tickets=open_tickets or 0,
        total_balance=float(total_balance or 0),
        last_transactions=[TransactionOut.model_validate(t) for t in transactions.all()],
    )


# ---------- Финансы (manage_finance) ----------


def _user_ref(user: User | None) -> UserRefOut | None:
    if user is None:
        return None
    return UserRefOut(
        id=user.id,
        artist_name=user.artist_name or user.email,
        email=user.email,
    )


@router.get(
    "/admin/users/with-balance",
    response_model=list[UserBalanceOut],
    summary="Артисты с балансами (нужно право manage_finance)",
)
async def admin_users_with_balance(
    ctx: AdminContext = Depends(require_permission("manage_finance")),
    db: AsyncSession = Depends(get_db),
) -> list[UserBalanceOut]:
    # Артисты = пользователи без роли сотрудника
    artists = (
        await db.scalars(
            select(User).where(User.role_id.is_(None)).order_by(User.artist_name)
        )
    ).all()

    user_ids = [user.id for user in artists]
    txns: list[Transaction] = []
    if user_ids:
        txns = (
            await db.scalars(
                select(Transaction)
                .where(Transaction.user_id.in_(user_ids))
                .order_by(Transaction.created_at.desc())
            )
        ).all()

    balances: dict[UUID, float] = {}
    last: dict[UUID, Transaction] = {}
    for txn in txns:
        balances[txn.user_id] = balances.get(txn.user_id, 0.0) + float(txn.amount)
        last.setdefault(txn.user_id, txn)

    return [
        UserBalanceOut(
            id=artist.id,
            artist_name=artist.artist_name or artist.email,
            email=artist.email,
            balance=round(balances.get(artist.id, 0.0), 2),
            last_transaction=(
                TransactionOut(
                    id=txn.id,
                    amount=float(txn.amount),
                    description=txn.description,
                    created_at=txn.created_at,
                )
                if (txn := last.get(artist.id))
                else None
            ),
        )
        for artist in artists
    ]


@router.get(
    "/admin/transactions",
    response_model=list[TransactionListItem],
    summary="История транзакций с фильтрами (нужно право manage_finance)",
)
async def admin_list_transactions(
    user_id: UUID | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
    ctx: AdminContext = Depends(require_permission("manage_finance")),
    db: AsyncSession = Depends(get_db),
) -> list[TransactionListItem]:
    stmt = (
        select(Transaction)
        .options(
            selectinload(Transaction.user),
            selectinload(Transaction.release),
            selectinload(Transaction.creator),
        )
        .order_by(Transaction.created_at.desc())
    )
    if user_id is not None:
        stmt = stmt.where(Transaction.user_id == user_id)
    if date_from is not None:
        stmt = stmt.where(func.date(Transaction.created_at) >= date_from)
    if date_to is not None:
        stmt = stmt.where(func.date(Transaction.created_at) <= date_to)

    transactions = (await db.scalars(stmt)).all()
    return [
        TransactionListItem(
            id=txn.id,
            user=_user_ref(txn.user) or UserRefOut(id=txn.user_id, artist_name="", email=""),
            release_title=txn.release.title if txn.release else None,
            amount=float(txn.amount),
            tx_type=txn.tx_type,
            description=txn.description,
            created_by=_user_ref(txn.creator),
            created_at=txn.created_at,
        )
        for txn in transactions
    ]


@router.post(
    "/admin/transactions",
    response_model=TransactionListItem,
    status_code=status.HTTP_201_CREATED,
    summary="Начислить роялти (нужно право manage_finance)",
)
async def admin_create_transaction(
    payload: TransactionCreate,
    ctx: AdminContext = Depends(require_permission("manage_finance")),
    db: AsyncSession = Depends(get_db),
) -> TransactionListItem:
    user = await db.get(User, payload.user_id)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Пользователь не найден"
        )
    if user.role_id is not None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Начисление доступно только артистам",
        )

    release: Release | None = None
    if payload.release_id is not None:
        release = await db.get(Release, payload.release_id)
        if release is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Релиз не найден"
            )
        if release.user_id != user.id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Релиз не принадлежит выбранному пользователю",
            )
        if release.status != ReleaseStatus.RELEASED:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Начисление возможно только по опубликованным релизам",
            )

    txn = Transaction(
        user_id=user.id,
        release_id=release.id if release else None,
        amount=payload.amount,
        tx_type="royalty",
        description=payload.description,
        created_by=ctx.user.id,
    )
    db.add(txn)
    await db.commit()
    await db.refresh(txn)

    return TransactionListItem(
        id=txn.id,
        user=_user_ref(user) or UserRefOut(id=user.id, artist_name="", email=user.email),
        release_title=release.title if release else None,
        amount=float(txn.amount),
        tx_type=txn.tx_type,
        description=txn.description,
        created_by=_user_ref(ctx.user),
        created_at=txn.created_at,
    )


@router.get(
    "/admin/users/{user_id}/transactions",
    response_model=list[UserTransactionOut],
    summary="История транзакций пользователя (нужно право manage_finance)",
)
async def admin_user_transactions(
    user_id: UUID,
    ctx: AdminContext = Depends(require_permission("manage_finance")),
    db: AsyncSession = Depends(get_db),
) -> list[UserTransactionOut]:
    if await db.get(User, user_id) is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Пользователь не найден"
        )
    transactions = (
        await db.scalars(
            select(Transaction)
            .options(selectinload(Transaction.release))
            .where(Transaction.user_id == user_id)
            .order_by(Transaction.created_at.desc())
        )
    ).all()
    return [
        UserTransactionOut(
            id=txn.id,
            release_title=txn.release.title if txn.release else None,
            amount=float(txn.amount),
            tx_type=txn.tx_type,
            description=txn.description,
            created_at=txn.created_at,
        )
        for txn in transactions
    ]


@router.get(
    "/admin/users/{user_id}/releases",
    response_model=list[AdminUserReleaseOut],
    summary="Релизы пользователя (доступно: manage_finance или manage_users; "
    "без параметра status — только опубликованные)",
)
async def admin_user_releases(
    user_id: UUID,
    status: ReleaseStatus | None = Query(default=None),
    ctx: AdminContext = Depends(require_any_permission("manage_finance", "manage_users")),
    db: AsyncSession = Depends(get_db),
) -> list[AdminUserReleaseOut]:
    await _get_platform_user(db, user_id)
    stmt = select(Release).where(Release.user_id == user_id)
    if status is not None:
        stmt = stmt.where(Release.status == status)
    else:
        stmt = stmt.where(Release.status == ReleaseStatus.RELEASED)
    stmt = stmt.order_by(Release.created_at.desc())
    releases = (await db.scalars(stmt)).all()
    return [
        AdminUserReleaseOut(
            id=release.id,
            title=release.title,
            artist=release.artist,
            genre=release.genre,
            cover_url=release.cover_url,
            audio_url=release.audio_url,
            status=release.status,
            created_at=release.created_at,
        )
        for release in releases
    ]

# ---------- Пользователи (баны, данные, IP) ----------


def _ban_stmt_filters(status_filter: str | None):
    """Условия фильтра по статусу бана (active/banned)."""
    now = datetime.now(timezone.utc)
    if status_filter == "banned":
        return [
            User.ban_reason.is_not(None),
            or_(
                User.banned_until.is_(None),
                User.banned_until > now,
            ),
        ]
    if status_filter == "active":
        return [
            or_(
                User.ban_reason.is_(None),
                User.banned_until <= now,
            )
        ]
    return []


def _to_platform_user(
    user: User, release_count: int = 0
) -> AdminPlatformUser:
    return AdminPlatformUser(
        id=user.id,
        full_name=user.full_name,
        first_name=user.first_name,
        last_name=user.last_name,
        email=user.email,
        birth_date=user.birth_date,
        release_count=release_count,
        is_active=user.is_active,
        banned_until=user.banned_until,
        ban_reason=user.ban_reason,
        last_ip=user.last_ip,
        created_at=user.created_at,
    )


def _to_user_detail(user: User, transactions: list, tickets: list) -> AdminUserDetailOut:
    return AdminUserDetailOut(
        id=user.id,
        full_name=user.full_name,
        first_name=user.first_name,
        last_name=user.last_name,
        middle_name=user.middle_name,
        email=user.email,
        birth_date=user.birth_date,
        artist_name=user.artist_name,
        last_ip=user.last_ip,
        is_active=user.is_active,
        banned_until=user.banned_until,
        ban_reason=user.ban_reason,
        created_at=user.created_at,
        transactions=[
            UserTransactionOut(
                id=txn.id,
                release_title=txn.release.title if txn.release else None,
                amount=float(txn.amount),
                tx_type=txn.tx_type,
                description=txn.description,
                created_at=txn.created_at,
            )
            for txn in transactions
        ],
        tickets=[
            AdminTicketBrief(
                id=ticket.id,
                subject=ticket.subject,
                message=ticket.message,
                status=ticket.status,
                created_at=ticket.created_at,
            )
            for ticket in tickets
        ],
    )


async def _get_platform_user(db: AsyncSession, user_id: UUID) -> User:
    """Пользователь платформы (артист): без роли и без прямых прав."""
    user = await db.scalar(
        select(User)
        .options(selectinload(User.permissions))
        .where(User.id == user_id)
    )
    if user is None or user.role_id is not None or user.permissions:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Пользователь не найден"
        )
    return user


@router.get(
    "/admin/users",
    response_model=AdminUserListResponse,
    summary="Список пользователей платформы с поиском, фильтром и пагинацией",
)
async def admin_list_platform_users(
    q: str | None = Query(default=None, description="Поиск по имени, фамилии, email"),
    status_filter: str | None = Query(
        default=None, alias="status", description="all | active | banned"
    ),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    ctx: AdminContext = Depends(require_permission("manage_users")),
    db: AsyncSession = Depends(get_db),
) -> AdminUserListResponse:
    filters = [User.role_id.is_(None), ~User.permissions.any()]
    if q and q.strip():
        pattern = f"%{q.strip()}%"
        filters.append(
            or_(
                User.first_name.ilike(pattern),
                User.last_name.ilike(pattern),
                User.email.ilike(pattern),
            )
        )
    filters.extend(_ban_stmt_filters(status_filter))

    total = await db.scalar(
        select(func.count(User.id)).where(*filters)
    )
    users = (
        await db.scalars(
            select(User)
            .where(*filters)
            .order_by(User.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
    ).all()

    release_counts: dict[UUID, int] = {}
    if users:
        rows = (
            await db.execute(
                select(Release.user_id, func.count(Release.id))
                .where(Release.user_id.in_([u.id for u in users]))
                .group_by(Release.user_id)
            )
        ).all()
        release_counts = {row[0]: row[1] for row in rows}

    return AdminUserListResponse(
        items=[
            _to_platform_user(user, release_counts.get(user.id, 0))
            for user in users
        ],
        total=total or 0,
        page=page,
        page_size=page_size,
    )


@router.get(
    "/admin/users/{user_id}",
    response_model=AdminUserDetailOut,
    summary="Данные пользователя: основное + транзакции + тикеты",
)
async def admin_user_detail(
    user_id: UUID,
    ctx: AdminContext = Depends(require_permission("manage_users")),
    db: AsyncSession = Depends(get_db),
) -> AdminUserDetailOut:
    user = await _get_platform_user(db, user_id)

    transactions = (
        await db.scalars(
            select(Transaction)
            .options(selectinload(Transaction.release))
            .where(Transaction.user_id == user_id)
            .order_by(Transaction.created_at.desc())
            .limit(100)
        )
    ).all()
    tickets = (
        await db.scalars(
            select(Ticket)
            .where(Ticket.user_id == user_id)
            .order_by(Ticket.created_at.desc())
            .limit(100)
        )
    ).all()
    return _to_user_detail(user, transactions, tickets)


def _ban_message(user: User) -> str:
    now = datetime.now(timezone.utc)
    if user.banned_until is None:
        block = "навсегда"
    else:
        days_left = max(1, (user.banned_until - now).days + 1)
        block = f"на {days_left} дн."
    return f"Ваш аккаунт заблокирован {block}. Причина: {user.ban_reason}"


@router.put(
    "/admin/users/{user_id}/ban",
    response_model=AdminUserDetailOut,
    summary="Забанить пользователя",
)
async def admin_ban_user(
    user_id: UUID,
    payload: UserBanRequest,
    ctx: AdminContext = Depends(require_permission("manage_users")),
    db: AsyncSession = Depends(get_db),
) -> AdminUserDetailOut:
    user = await _get_platform_user(db, user_id)
    user.ban_reason = payload.reason
    user.banned_until = (
        datetime.now(timezone.utc) + timedelta(days=payload.days)
        if payload.days
        else None
    )
    await db.commit()
    return await admin_user_detail(user_id, ctx, db)


@router.put(
    "/admin/users/{user_id}/unban",
    response_model=AdminUserDetailOut,
    summary="Разбанить пользователя",
)
async def admin_unban_user(
    user_id: UUID,
    ctx: AdminContext = Depends(require_permission("manage_users")),
    db: AsyncSession = Depends(get_db),
) -> AdminUserDetailOut:
    user = await _get_platform_user(db, user_id)
    user.ban_reason = None
    user.banned_until = None
    await db.commit()
    return await admin_user_detail(user_id, ctx, db)


@router.delete(
    "/admin/users/{user_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Удалить пользователя",
)
async def admin_delete_user(
    user_id: UUID,
    ctx: AdminContext = Depends(require_permission("manage_users")),
    db: AsyncSession = Depends(get_db),
) -> None:
    user = await _get_platform_user(db, user_id)
    await db.delete(user)
    await db.commit()


async def _get_user_release(
    db: AsyncSession, user_id: UUID, release_id: UUID
) -> Release:
    await _get_platform_user(db, user_id)
    release = await db.get(Release, release_id)
    if release is None or release.user_id != user_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Релиз не найден"
        )
    return release


@router.put(
    "/admin/users/{user_id}/releases/{release_id}",
    response_model=AdminUserReleaseOut,
    summary="Обновить релиз пользователя (название, жанр, статус)",
)
async def admin_update_user_release(
    user_id: UUID,
    release_id: UUID,
    payload: AdminUserReleaseUpdate,
    ctx: AdminContext = Depends(require_permission("manage_users")),
    db: AsyncSession = Depends(get_db),
) -> AdminUserReleaseOut:
    release = await _get_user_release(db, user_id, release_id)
    from_status = release.status
    if payload.title is not None:
        release.title = payload.title
    if payload.genre is not None:
        release.genre = payload.genre
    if payload.status is not None:
        release.status = payload.status
    notify_release_status(
        db,
        user_id=release.user_id,
        release_id=release.id,
        release_title=release.title,
        old_status=from_status,
        new_status=payload.status if payload.status is not None else from_status,
    )
    await db.commit()
    await db.refresh(release)
    return AdminUserReleaseOut(
        id=release.id,
        title=release.title,
        artist=release.artist,
        genre=release.genre,
        cover_url=release.cover_url,
        audio_url=release.audio_url,
        status=release.status,
        created_at=release.created_at,
    )


@router.delete(
    "/admin/users/{user_id}/releases/{release_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Удалить релиз пользователя",
)
async def admin_delete_user_release(
    user_id: UUID,
    release_id: UUID,
    ctx: AdminContext = Depends(require_permission("manage_users")),
    db: AsyncSession = Depends(get_db),
) -> None:
    release = await _get_user_release(db, user_id, release_id)
    await db.delete(release)
    await db.commit()
