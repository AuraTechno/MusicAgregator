from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.security import (
    create_access_token,
    get_current_user,
    hash_password,
    verify_password,
)
from app.db.session import get_db
from app.models.role import Role
from app.models.subscription import Subscription
from app.models.user import User
from app.schemas.user import (
    LoginRequest,
    LoginResponse,
    RegisterRequest,
    UserOut,
)

router = APIRouter()


def _user_out(user: User, permissions: list[str] | None = None) -> UserOut:
    """User -> UserOut без lazy-load (permissions считаем явно)."""
    return UserOut(
        id=user.id,
        email=user.email,
        artist_name=user.artist_name,
        first_name=user.first_name,
        last_name=user.last_name,
        middle_name=user.middle_name,
        birth_date=user.birth_date,
        role_id=user.role_id,
        role_name=user.role.name if user.role else None,
        is_active=user.is_active,
        created_at=user.created_at,
        updated_at=user.updated_at,
        permissions=permissions or [],
    )


def _permission_codes(user: User) -> list[str]:
    """Коды разрешений: роль + прямые (без дублей)."""
    seen: set[str] = set()
    for perm in [*user.permissions, *(user.role.permissions if user.role else [])]:
        seen.add(perm.code)
    return sorted(seen)


async def _load_user_with_perms(
    db: AsyncSession, user_id: UUID
) -> User | None:
    return await db.scalar(
        select(User)
        .options(
            selectinload(User.role).selectinload(Role.permissions),
            selectinload(User.permissions),
        )
        .where(User.id == user_id)
    )


@router.post(
    "/register",
    response_model=LoginResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Регистрация нового артиста",
)
async def register(
    payload: RegisterRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
) -> LoginResponse:
    existing = await db.scalar(select(User).where(User.email == payload.email))
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email уже зарегистрирован",
        )

    first_name = payload.first_name.strip()
    last_name = payload.last_name.strip()
    middle_name = payload.middle_name.strip() if payload.middle_name else None

    user = User(
        email=payload.email,
        password_hash=hash_password(payload.password),
        first_name=first_name,
        last_name=last_name,
        middle_name=middle_name,
        birth_date=payload.birth_date,
        artist_name=payload.artist_name.strip() if payload.artist_name else first_name,
        full_name=" ".join(part for part in (last_name, first_name, middle_name) if part),
        last_ip=request.client.host if request.client else None,
    )
    db.add(user)
    await db.flush()

    subscription = Subscription(user_id=user.id)
    db.add(subscription)

    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email уже зарегистрирован",
        )
    await db.refresh(user)

    return LoginResponse(
        access_token=create_access_token(user.id),
        user=_user_out(user),
    )


@router.post("/login", response_model=LoginResponse, summary="Вход и выдача JWT")
async def login(
    payload: LoginRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
) -> LoginResponse:
    user = await db.scalar(select(User).where(User.email == payload.email))
    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Неверный email или пароль",
        )

    if user.ban_reason is not None:
        now = datetime.now(timezone.utc)
        if user.banned_until is None or user.banned_until > now:
            if user.banned_until is None:
                block = "навсегда"
            else:
                days_left = max(1, (user.banned_until - now).days + 1)
                block = f"на {days_left} дн."
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=(
                    f"Ваш аккаунт заблокирован {block}. "
                    f"Причина: {user.ban_reason}"
                ),
            )

    if request.client:
        user.last_ip = request.client.host
    await db.commit()

    user = await _load_user_with_perms(db, user.id)
    return LoginResponse(
        access_token=create_access_token(user.id),
        user=_user_out(user, _permission_codes(user)),
    )


@router.get("/me", response_model=UserOut, summary="Данные текущего пользователя")
async def me(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> UserOut:
    user = await _load_user_with_perms(db, current_user.id)
    return _user_out(user, _permission_codes(user))