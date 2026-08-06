from datetime import date, datetime
from decimal import Decimal
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, EmailStr, Field


class FinanceUserListItem(BaseModel):
    """Пользователь с балансом для списка в разделе «Финансы»."""

    id: UUID
    first_name: str | None
    last_name: str | None
    middle_name: str | None
    email: EmailStr
    artist_name: str | None
    balance: Decimal
    created_at: datetime


class FinanceUserListResponse(BaseModel):
    items: list[FinanceUserListItem]
    total: int
    page: int
    page_size: int


class FinanceUserDetailOut(BaseModel):
    """Детальная информация пользователя с балансом."""

    id: UUID
    first_name: str | None
    last_name: str | None
    middle_name: str | None
    email: EmailStr
    birth_date: date | None
    created_at: datetime
    balance: Decimal


class FinanceCreatorOut(BaseModel):
    id: UUID
    full_name: str | None
    email: EmailStr


class FinanceUserRef(BaseModel):
    """Краткая ссылка на пользователя в транзакции."""

    id: UUID
    full_name: str | None
    email: EmailStr


class FinanceReleaseRef(BaseModel):
    """Связанный релиз (если есть)."""

    id: UUID
    title: str
    artist: str


class FinanceTransactionOut(BaseModel):
    """Транзакция новой финансовой системы (кошелёк)."""

    id: UUID
    transaction_number: str
    amount: Decimal
    type: str
    status: str
    description: str | None
    user: FinanceUserRef
    release: FinanceReleaseRef | None
    created_by: FinanceCreatorOut | None
    created_at: datetime


class FinanceTransactionsPage(BaseModel):
    items: list[FinanceTransactionOut]
    total: int
    page: int
    page_size: int


class FinanceTransactionCreate(BaseModel):
    """Начисление/списание средств администратором."""

    user_id: UUID
    type: Literal["deposit", "withdrawal"]
    amount: Decimal = Field(gt=0, description="Сумма в рублях, > 0")
    description: str = Field(min_length=1, max_length=500)
