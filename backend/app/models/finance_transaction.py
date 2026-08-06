from datetime import datetime
from decimal import Decimal
from enum import StrEnum
from uuid import UUID, uuid4

from sqlalchemy import DateTime, Enum, ForeignKey, Numeric, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


def _enum_values(enum_cls) -> list[str]:
    return [member.value for member in enum_cls]


class FinanceTransactionType(StrEnum):
    DEPOSIT = "deposit"
    WITHDRAWAL = "withdrawal"
    RELEASE_PAYMENT = "release_payment"
    REFUND = "refund"
    ADMIN_ADJUSTMENT = "admin_adjustment"


class FinanceTransactionStatus(StrEnum):
    PENDING = "pending"
    COMPLETED = "completed"
    FAILED = "failed"
    CANCELLED = "cancelled"


class FinanceTransaction(Base):
    """Денежная операция новой финансовой системы (балансы кошельков)."""

    __tablename__ = "finance_transactions"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    transaction_number: Mapped[str] = mapped_column(
        String(32), unique=True, index=True, nullable=False
    )
    user_id: Mapped[UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    type: Mapped[FinanceTransactionType] = mapped_column(
        Enum(
            FinanceTransactionType,
            name="finance_tx_type",
            values_callable=_enum_values,
        ),
        nullable=False,
    )
    status: Mapped[FinanceTransactionStatus] = mapped_column(
        Enum(
            FinanceTransactionStatus,
            name="finance_tx_status",
            values_callable=_enum_values,
        ),
        default=FinanceTransactionStatus.PENDING,
        server_default=FinanceTransactionStatus.PENDING.value,
        nullable=False,
    )
    description: Mapped[str | None] = mapped_column(String(500), nullable=True)
    created_by: Mapped[UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), index=True, nullable=True
    )
    release_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("releases.id", ondelete="SET NULL"), index=True, nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
    )

    user: Mapped["User"] = relationship(foreign_keys=[user_id])  # noqa: F821
    creator: Mapped["User | None"] = relationship(  # noqa: F821
        foreign_keys=[created_by]
    )
    release: Mapped["Release | None"] = relationship(  # noqa: F821
        foreign_keys=[release_id]
    )

    def __repr__(self) -> str:
        return f"<FinanceTransaction {self.transaction_number}: {self.amount}>"