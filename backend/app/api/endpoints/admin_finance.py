from datetime import date, datetime
from decimal import Decimal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.deps import AdminContext, require_permission
from app.db.session import get_db
from app.models.finance_transaction import (
    FinanceTransaction,
    FinanceTransactionStatus,
    FinanceTransactionType,
)
from app.services.notifications import notify_transaction
from app.models.user import User
from app.models.wallet import Wallet
from app.schemas.admin_finance import (
    FinanceCreatorOut,
    FinanceReleaseRef,
    FinanceTransactionCreate,
    FinanceTransactionOut,
    FinanceTransactionsPage,
    FinanceUserDetailOut,
    FinanceUserListItem,
    FinanceUserListResponse,
    FinanceUserRef,
)
from app.services.finance import generate_transaction_number

router = APIRouter()

MAX_PAGE_SIZE = 100

_TXN_LOAD_OPTIONS = (
    selectinload(FinanceTransaction.user),
    selectinload(FinanceTransaction.creator),
    selectinload(FinanceTransaction.release),
)


def _user_ref(user: User | None) -> FinanceUserRef | None:
    if user is None:
        return None
    full_name = (
        f"{user.first_name or ''} {user.last_name or ''}".strip()
        or (user.artist_name or "")
        or None
    )
    return FinanceUserRef(id=user.id, full_name=full_name, email=user.email)


def _creator_out(user: User | None) -> FinanceCreatorOut | None:
    if user is None:
        return None
    full_name = (
        f"{user.first_name or ''} {user.last_name or ''}".strip()
        or (user.artist_name or "")
        or None
    )
    return FinanceCreatorOut(id=user.id, full_name=full_name, email=user.email)


def _txn_out(txn: FinanceTransaction) -> FinanceTransactionOut:
    return FinanceTransactionOut(
        id=txn.id,
        transaction_number=txn.transaction_number,
        amount=txn.amount,
        type=txn.type.value,
        status=txn.status.value,
        description=txn.description,
        user=_user_ref(txn.user),
        release=(
            FinanceReleaseRef(id=txn.release.id, title=txn.release.title, artist=txn.release.artist)
            if txn.release is not None
            else None
        ),
        created_by=_creator_out(txn.creator),
        created_at=txn.created_at,
    )


async def _get_or_create_wallet(db: AsyncSession, user_id: UUID) -> Wallet:
    wallet = await db.scalar(select(Wallet).where(Wallet.user_id == user_id))
    if wallet is None:
        wallet = Wallet(user_id=user_id)
        db.add(wallet)
        await db.commit()
        await db.refresh(wallet)
    return wallet


async def _get_user_or_404(db: AsyncSession, user_id: UUID) -> User:
    user = await db.get(User, user_id)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Пользователь не найден",
        )
    return user


@router.get(
    "/admin/finance/users",
    response_model=FinanceUserListResponse,
    summary="Список пользователей с балансами (нужно право manage_finance)",
)
async def admin_finance_users(
    q: str | None = Query(default=None, max_length=255, description="Поиск по имени, фамилии, email"),
    sort: str = Query(default="created_at", pattern="^(created_at|name|balance)$"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=MAX_PAGE_SIZE),
    ctx: AdminContext = Depends(require_permission("manage_finance")),
    db: AsyncSession = Depends(get_db),
) -> FinanceUserListResponse:
    stmt = (
        select(User, Wallet.balance)
        .outerjoin(Wallet, Wallet.user_id == User.id)
        .where(User.role_id.is_(None))
    )
    if q and q.strip():
        pattern = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                User.first_name.ilike(pattern),
                User.last_name.ilike(pattern),
                User.middle_name.ilike(pattern),
                User.email.ilike(pattern),
            )
        )

    if sort == "name":
        stmt = stmt.order_by(
            func.lower(User.last_name).asc().nullslast(),
            func.lower(User.first_name).asc().nullslast(),
        )
    elif sort == "balance":
        stmt = stmt.order_by(Wallet.balance.asc().nullslast())
    else:
        stmt = stmt.order_by(User.created_at.desc())

    total = await db.scalar(
        select(func.count(User.id)).where(
            User.role_id.is_(None),
            *(
                [
                    or_(
                        User.first_name.ilike(f"%{q.strip()}%"),
                        User.last_name.ilike(f"%{q.strip()}%"),
                        User.middle_name.ilike(f"%{q.strip()}%"),
                        User.email.ilike(f"%{q.strip()}%"),
                    )
                ]
                if q and q.strip()
                else []
            ),
        )
    )

    rows = (
        await db.execute(
            stmt.offset((page - 1) * page_size).limit(page_size)
        )
    ).all()
    items = [
        FinanceUserListItem(
            id=user.id,
            first_name=user.first_name,
            last_name=user.last_name,
            middle_name=user.middle_name,
            email=user.email,
            artist_name=user.artist_name,
            balance=balance or Decimal("0.00"),
            created_at=user.created_at,
        )
        for user, balance in rows
    ]
    return FinanceUserListResponse(
        items=items, total=total or 0, page=page, page_size=page_size
    )


@router.get(
    "/admin/finance/users/{user_id}",
    response_model=FinanceUserDetailOut,
    summary="Детальная информация пользователя с балансом (нужно право manage_finance)",
)
async def admin_finance_user_detail(
    user_id: UUID,
    ctx: AdminContext = Depends(require_permission("manage_finance")),
    db: AsyncSession = Depends(get_db),
) -> FinanceUserDetailOut:
    user = await _get_user_or_404(db, user_id)
    wallet = await _get_or_create_wallet(db, user_id)
    return FinanceUserDetailOut(
        id=user.id,
        first_name=user.first_name,
        last_name=user.last_name,
        middle_name=user.middle_name,
        email=user.email,
        birth_date=user.birth_date,
        created_at=user.created_at,
        balance=wallet.balance,
    )


@router.get(
    "/admin/finance/users/{user_id}/transactions",
    response_model=FinanceTransactionsPage,
    summary="История транзакций пользователя (нужно право manage_finance)",
)
async def admin_finance_user_transactions(
    user_id: UUID,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=MAX_PAGE_SIZE),
    ctx: AdminContext = Depends(require_permission("manage_finance")),
    db: AsyncSession = Depends(get_db),
) -> FinanceTransactionsPage:
    await _get_user_or_404(db, user_id)
    total = await db.scalar(
        select(func.count(FinanceTransaction.id)).where(
            FinanceTransaction.user_id == user_id
        )
    )
    txns = (
        await db.scalars(
            select(FinanceTransaction)
            .options(*_TXN_LOAD_OPTIONS)
            .where(FinanceTransaction.user_id == user_id)
            .order_by(FinanceTransaction.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
    ).all()
    return FinanceTransactionsPage(
        items=[_txn_out(txn) for txn in txns],
        total=total or 0,
        page=page,
        page_size=page_size,
    )


@router.post(
    "/admin/finance/transactions",
    response_model=FinanceTransactionOut,
    status_code=status.HTTP_201_CREATED,
    summary="Начислить или списать средства (нужно право manage_finance)",
)
async def admin_finance_create_transaction(
    payload: FinanceTransactionCreate,
    ctx: AdminContext = Depends(require_permission("manage_finance")),
    db: AsyncSession = Depends(get_db),
) -> FinanceTransactionOut:
    user = await _get_user_or_404(db, payload.user_id)
    wallet = await _get_or_create_wallet(db, payload.user_id)

    amount = payload.amount
    if payload.type == "withdrawal":
        if wallet.balance < amount:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Недостаточно средств на кошельке",
            )
        signed_amount = -amount
        txn_type = FinanceTransactionType.WITHDRAWAL
    else:
        signed_amount = amount
        txn_type = FinanceTransactionType.DEPOSIT

    number = await generate_transaction_number(db)
    txn = FinanceTransaction(
        transaction_number=number,
        user_id=user.id,
        amount=signed_amount,
        type=txn_type,
        status=FinanceTransactionStatus.COMPLETED,
        description=payload.description,
        created_by=ctx.user.id,
    )
    wallet.balance = Decimal(str(wallet.balance)) + signed_amount
    db.add(txn)
    await db.flush()

    notify_transaction(
        db,
        user_id=user.id,
        transaction_id=txn.id,
        amount=amount,
        deposit=payload.type == "deposit",
        description=payload.description,
    )

    await db.commit()
    await db.refresh(txn)
    return _txn_out(txn)


@router.get(
    "/admin/finance/transactions",
    response_model=FinanceTransactionsPage,
    summary="Список транзакций с фильтрами и поиском (нужно право manage_finance)",
)
async def admin_finance_transactions(
    q: str | None = Query(
        default=None, max_length=255, description="Поиск по номеру транзакции, имени пользователя, email"
    ),
    tx_type: FinanceTransactionType | None = Query(
        default=None, description="Фильтр по типу транзакции"
    ),
    date_from: date | None = Query(default=None, description="Дата с (включительно)"),
    date_to: date | None = Query(default=None, description="Дата по (включительно)"),
    sort: str = Query(default="created_at", pattern="^(created_at|amount)$"),
    order: str = Query(default="desc", pattern="^(asc|desc)$"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=MAX_PAGE_SIZE),
    ctx: AdminContext = Depends(require_permission("manage_finance")),
    db: AsyncSession = Depends(get_db),
) -> FinanceTransactionsPage:
    stmt = select(FinanceTransaction).options(*_TXN_LOAD_OPTIONS)

    if q and q.strip():
        pattern = f"%{q.strip()}%"
        stmt = stmt.join(FinanceTransaction.user).where(
            or_(
                FinanceTransaction.transaction_number.ilike(pattern),
                User.first_name.ilike(pattern),
                User.last_name.ilike(pattern),
                User.email.ilike(pattern),
            )
        )
    if tx_type is not None:
        stmt = stmt.where(FinanceTransaction.type == tx_type)
    if date_from is not None:
        stmt = stmt.where(func.date(FinanceTransaction.created_at) >= date_from)
    if date_to is not None:
        stmt = stmt.where(func.date(FinanceTransaction.created_at) <= date_to)

    order_col = (
        FinanceTransaction.amount
        if sort == "amount"
        else FinanceTransaction.created_at
    )
    stmt = stmt.order_by(
        order_col.asc() if order == "asc" else order_col.desc(),
        FinanceTransaction.created_at.desc(),
    )

    total = await db.scalar(
        select(func.count(FinanceTransaction.id)).select_from(
            stmt.order_by(None).subquery()
        )
    )
    txns = (
        await db.scalars(
            stmt.offset((page - 1) * page_size).limit(page_size)
        )
    ).all()
    return FinanceTransactionsPage(
        items=[_txn_out(txn) for txn in txns],
        total=total or 0,
        page=page,
        page_size=page_size,
    )


@router.get(
    "/admin/finance/transactions/{txn_id}",
    response_model=FinanceTransactionOut,
    summary="Детали транзакции (нужно право manage_finance)",
)
async def admin_finance_transaction_detail(
    txn_id: UUID,
    ctx: AdminContext = Depends(require_permission("manage_finance")),
    db: AsyncSession = Depends(get_db),
) -> FinanceTransactionOut:
    txn = await db.scalar(
        select(FinanceTransaction)
        .options(*_TXN_LOAD_OPTIONS)
        .where(FinanceTransaction.id == txn_id)
    )
    if txn is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Транзакция не найдена",
        )
    return _txn_out(txn)
