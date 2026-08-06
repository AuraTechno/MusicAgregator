from datetime import datetime
from decimal import Decimal
from uuid import UUID, uuid4

from sqlalchemy import DateTime, ForeignKey, Numeric, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class Transaction(Base):
    """Денежная операция по балансу пользователя."""

    __tablename__ = "transactions"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    user_id: Mapped[UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    release_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("releases.id", ondelete="SET NULL"), nullable=True
    )
    amount: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    tx_type: Mapped[str] = mapped_column(
        String(30), default="other", server_default="other"
    )
    description: Mapped[str | None] = mapped_column(String(500), nullable=True)
    created_by: Mapped[UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )

    user: Mapped["User"] = relationship(foreign_keys=[user_id])  # noqa: F821
    release: Mapped["Release | None"] = relationship(  # noqa: F821
        foreign_keys=[release_id]
    )
    creator: Mapped["User | None"] = relationship(  # noqa: F821
        foreign_keys=[created_by]
    )

    def __repr__(self) -> str:
        return f"<Transaction {self.amount}>"