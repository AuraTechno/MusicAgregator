"""Add release_id to finance_transactions

Revision ID: 0025
Revises: 0024
Create Date: 2026-08-06
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0025"
down_revision: Union[str, None] = "0024"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "finance_transactions",
        sa.Column(
            "release_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("releases.id", ondelete="SET NULL"),
            nullable=True,
        ),
    )
    op.create_index(
        "ix_finance_transactions_release_id",
        "finance_transactions",
        ["release_id"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index(
        "ix_finance_transactions_release_id",
        table_name="finance_transactions",
    )
    op.drop_column("finance_transactions", "release_id")