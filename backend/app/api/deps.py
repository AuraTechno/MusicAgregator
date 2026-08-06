from dataclasses import dataclass, field
from uuid import UUID

from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import settings
from app.core.security import CREDENTIALS_EXCEPTION
from app.db.session import get_db
from app.models.role import Role
from app.models.user import User

# Для админки используем отдельную схему (tokenUrl указывает на /api/admin/login)
admin_oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/admin/login")

PERMISSION_DENIED = HTTPException(
    status_code=status.HTTP_403_FORBIDDEN,
    detail="Недостаточно прав для выполнения операции",
)


@dataclass
class AdminContext:
    """Текущий сотрудник и его разрешения (набор кодов)."""

    user: User
    permissions: set[str] = field(default_factory=set)


async def get_current_admin(
    token: str = Depends(admin_oauth2_scheme),
    db: AsyncSession = Depends(get_db),
) -> AdminContext:
    """Декодирует JWT и возвращает AdminContext или 401."""

    # Парсим токен
    try:
        payload = jwt.decode(
            token, settings.secret_key, algorithms=[settings.jwt_algorithm]
        )
        user_id = payload.get("sub")
        if user_id is None:
            raise CREDENTIALS_EXCEPTION
    except JWTError:
        raise CREDENTIALS_EXCEPTION

    # Загружаем пользователя с ролью и разрешениями (одним запросом)
    stmt = (
        select(User)
        .options(
            selectinload(User.role).selectinload(Role.permissions),
            selectinload(User.permissions),
        )
        .where(User.id == UUID(user_id))
    )
    user = await db.scalar(stmt)

    # Доступ в админку: активный сотрудник с ролью или прямыми разрешениями
    if (
        user is None
        or not user.is_active
        or (user.role is None and not user.permissions)
    ):
        raise CREDENTIALS_EXCEPTION

    permissions = {perm.code for perm in user.role.permissions} if user.role else set()
    permissions |= {perm.code for perm in user.permissions}
    return AdminContext(user=user, permissions=permissions)


def require_permission(code: str):
    """Фабрика зависимости: пускает только при наличии разрешения <code>."""

    async def dependency(
        ctx: AdminContext = Depends(get_current_admin),
    ) -> AdminContext:
        if code not in ctx.permissions:
            raise PERMISSION_DENIED
        return ctx

    return dependency


def require_any_permission(*codes: str):
    """Фабрика зависимости: пускает при наличии ЛЮБОГО из разрешений."""

    async def dependency(
        ctx: AdminContext = Depends(get_current_admin),
    ) -> AdminContext:
        if not any(code in ctx.permissions for code in codes):
            raise PERMISSION_DENIED
        return ctx

    return dependency