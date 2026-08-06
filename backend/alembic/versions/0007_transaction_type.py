"""Transactions: type and creator for admin finance

Revision ID: 0007
Revises: 0006
Create Date: 2026-08-04
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "0007"
down_revision = "0006"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "transactions",
        sa.Column(
            "tx_type", sa.String(length=30), nullable=False, server_default="other"
        ),
    )
    op.add_column(
        "transactions",
        sa.Column(
            "created_by",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
    )
    # Демо-данным проставим осмысленные типы
    op.execute(
        "UPDATE transactions SET tx_type = CASE"
        " WHEN amount < 0 THEN 'withdrawal'"
        " ELSE 'payment' END"
        " WHERE tx_type = 'other'"
    )


def downgrade() -> None:
    op.drop_column("transactions", "created_by")
    op.drop_column("transactions", "tx_type")