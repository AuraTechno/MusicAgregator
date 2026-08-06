from datetime import datetime, timezone
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import get_current_user
from app.db.session import get_db
from app.models.finance_transaction import (
    FinanceTransaction,
    FinanceTransactionStatus,
    FinanceTransactionType,
)
from app.models.user import User
from app.models.wallet import Wallet
from app.schemas.wallet import (
    WalletChargeRequest,
    WalletOut,
    WalletTransactionOut,
    WalletTransactionsPage,
)
from app.services.finance import generate_transaction_number
from app.services.notifications import notify_transaction

router = APIRouter()

MAX_PAGE_SIZE = 100


async def _get_or_create_wallet(db: AsyncSession, user_id) -> Wallet:
    """Кошелёк пользователя; создаётся с нулевым балансом, если его нет."""
    wallet = await db.scalar(select(Wallet).where(Wallet.user_id == user_id))
    if wallet is None:
        wallet = Wallet(user_id=user_id)
        db.add(wallet)
        await db.commit()
        await db.refresh(wallet)
    return wallet


@router.get(
    "/wallet",
    response_model=WalletOut,
    summary="Баланс кошелька пользователя",
)
async def get_wallet(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> WalletOut:
    wallet = await _get_or_create_wallet(db, current_user.id)
    return WalletOut(balance=wallet.balance)


@router.get(
    "/wallet/transactions",
    response_model=WalletTransactionsPage,
    summary="История транзакций кошелька (с пагинацией)",
)
async def get_wallet_transactions(
    page: int = Query(default=1, ge=1, description="Номер страницы"),
    page_size: int = Query(
        default=10, ge=1, le=MAX_PAGE_SIZE, description="Размер страницы"
    ),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> WalletTransactionsPage:
    total = await db.scalar(
        select(func.count(FinanceTransaction.id)).where(
            FinanceTransaction.user_id == current_user.id
        )
    )
    items = (
        await db.scalars(
            select(FinanceTransaction)
            .where(FinanceTransaction.user_id == current_user.id)
            .order_by(FinanceTransaction.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
    ).all()
    return WalletTransactionsPage(
        items=[
            WalletTransactionOut(
                id=txn.id,
                transaction_number=txn.transaction_number,
                amount=txn.amount,
                type=txn.type.value,
                status=txn.status.value,
                description=txn.description,
                created_at=txn.created_at,
            )
            for txn in items
        ],
        total=total or 0,
        page=page,
        page_size=page_size,
    )


@router.post(
    "/wallet/charge",
    response_model=WalletOut,
    summary="Списать средства с кошелька (оплата релиза)",
)
async def charge_wallet(
    payload: WalletChargeRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> WalletOut:
    wallet = await _get_or_create_wallet(db, current_user.id)
    if wallet.balance < payload.amount:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Недостаточно средств на кошельке",
        )

    number = await generate_transaction_number(db)
    txn = FinanceTransaction(
        transaction_number=number,
        user_id=current_user.id,
        amount=-payload.amount,
        type=FinanceTransactionType.RELEASE_PAYMENT,
        status=FinanceTransactionStatus.COMPLETED,
        description=payload.description,
        release_id=payload.release_id,
        created_by=None,
    )
    wallet.balance = Decimal(str(wallet.balance)) - payload.amount
    db.add(txn)
    await db.flush()

    notify_transaction(
        db,
        user_id=current_user.id,
        transaction_id=txn.id,
        amount=payload.amount,
        deposit=False,
        description=payload.description,
    )

    await db.commit()
    await db.refresh(wallet)
    return WalletOut(balance=wallet.balance)