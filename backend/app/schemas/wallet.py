from datetime import datetime
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, Field


class WalletOut(BaseModel):
    """Баланс кошелька пользователя."""

    balance: Decimal = Field(description="Доступный баланс в рублях")


class WalletTransactionOut(BaseModel):
    """Транзакция в истории кошелька."""

    id: UUID
    transaction_number: str
    amount: Decimal
    type: str
    status: str
    description: str | None = None
    created_at: datetime


class WalletTransactionsPage(BaseModel):
    """Страница истории транзакций с пагинацией."""

    items: list[WalletTransactionOut]
    total: int
    page: int
    page_size: int


class WalletChargeRequest(BaseModel):
    """Списание средств с кошелька (оплата релиза)."""

    amount: Decimal = Field(gt=0, description="Сумма в рублях, > 0")
    description: str | None = Field(default=None, max_length=500)
    release_id: UUID | None = Field(default=None, description="ID релиза")