from fastapi import APIRouter, Depends, Query
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import AdminContext, require_permission
from app.db.session import get_db
from app.models.user import User
from app.schemas.user import UserAdminOut

router = APIRouter()


async def _search_stmt(q: str | None):
    stmt = select(User).order_by(User.created_at.desc()).limit(50)
    if q and q.strip():
        pattern = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                User.first_name.ilike(pattern),
                User.last_name.ilike(pattern),
                User.email.ilike(pattern),
            )
        )
    return stmt


@router.get(
    "/users",
    response_model=list[UserAdminOut],
    summary="Список всех пользователей (только для админов)",
)
async def list_users(
    q: str | None = Query(default=None, max_length=100, description="Поиск по имени, фамилии, email"),
    ctx: AdminContext = Depends(require_permission("manage_users")),
    db: AsyncSession = Depends(get_db),
) -> list[UserAdminOut]:
    users = (
        await db.scalars(await _search_stmt(q))
    ).all()
    return [UserAdminOut.model_validate(user) for user in users]


@router.get(
    "/users/search",
    response_model=list[UserAdminOut],
    summary="Поиск пользователей по имени, фамилии, email (только для админов)",
)
async def search_users(
    q: str = Query(min_length=1, max_length=100, description="Строка поиска"),
    ctx: AdminContext = Depends(require_permission("manage_users")),
    db: AsyncSession = Depends(get_db),
) -> list[UserAdminOut]:
    pattern = f"%{q.strip()}%"
    stmt = (
        select(User)
        .where(
            or_(
                User.first_name.ilike(pattern),
                User.last_name.ilike(pattern),
                User.email.ilike(pattern),
            )
        )
        .order_by(User.created_at.desc())
        .limit(50)
    )
    users = (await db.scalars(stmt)).all()
    return [UserAdminOut.model_validate(user) for user in users]