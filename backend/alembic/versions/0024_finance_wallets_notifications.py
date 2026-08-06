"""Wallets, finance transactions and notifications

Revision ID: 0024
Revises: 0023
Create Date: 2026-08-06
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0024"
down_revision: Union[str, None] = "0023"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _create_enum_types() -> None:
    op.execute(
        "CREATE TYPE finance_tx_type AS ENUM "
        "('deposit', 'withdrawal', 'release_payment', 'refund', 'admin_adjustment')"
    )
    op.execute(
        "CREATE TYPE finance_tx_status AS ENUM "
        "('pending', 'completed', 'failed', 'cancelled')"
    )
    op.execute(
        "CREATE TYPE notification_type AS ENUM "
        "('release_status', 'transaction', 'system', 'moderation')"
    )


def _drop_enum_types() -> None:
    op.execute("DROP TYPE IF EXISTS notification_type")
    op.execute("DROP TYPE IF EXISTS finance_tx_status")
    op.execute("DROP TYPE IF EXISTS finance_tx_type")


def upgrade() -> None:
    _create_enum_types()

    # ---------- Кошельки ----------
    op.create_table(
        "wallets",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "user_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "balance",
            sa.Numeric(12, 2),
            nullable=False,
            server_default="0.00",
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
    )
    op.create_index("ix_wallets_user_id", "wallets", ["user_id"], unique=True)

    # ---------- Транзакции ----------
    op.create_table(
        "finance_transactions",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("transaction_number", sa.String(length=32), nullable=False),
        sa.Column(
            "user_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("amount", sa.Numeric(12, 2), nullable=False),
        sa.Column(
            "type",
            postgresql.ENUM(
                "deposit",
                "withdrawal",
                "release_payment",
                "refund",
                "admin_adjustment",
                name="finance_tx_type",
                create_type=False,
            ),
            nullable=False,
        ),
        sa.Column(
            "status",
            postgresql.ENUM(
                "pending",
                "completed",
                "failed",
                "cancelled",
                name="finance_tx_status",
                create_type=False,
            ),
            nullable=False,
            server_default="pending",
        ),
        sa.Column("description", sa.String(length=500), nullable=True),
        sa.Column(
            "created_by",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
    )
    op.create_index(
        "ix_finance_transactions_transaction_number",
        "finance_transactions",
        ["transaction_number"],
        unique=True,
    )
    op.create_index(
        "ix_finance_transactions_user_id",
        "finance_transactions",
        ["user_id"],
        unique=False,
    )
    op.create_index(
        "ix_finance_transactions_status",
        "finance_transactions",
        ["status"],
        unique=False,
    )
    op.create_index(
        "ix_finance_transactions_created_by",
        "finance_transactions",
        ["created_by"],
        unique=False,
    )
    op.create_index(
        "ix_finance_transactions_user_created",
        "finance_transactions",
        ["user_id", "created_at"],
        unique=False,
    )

    # ---------- Уведомления ----------
    op.create_table(
        "notifications",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "user_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "type",
            postgresql.ENUM(
                "release_status",
                "transaction",
                "system",
                "moderation",
                name="notification_type",
                create_type=False,
            ),
            nullable=False,
        ),
        sa.Column("title", sa.String(length=255), nullable=False),
        sa.Column("message", sa.Text(), nullable=False),
        sa.Column("data", postgresql.JSONB(), nullable=True),
        sa.Column(
            "is_read",
            sa.Boolean(),
            nullable=False,
            server_default=sa.false(),
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
    )
    op.create_index("ix_notifications_user_id", "notifications", ["user_id"], unique=False)
    op.create_index(
        "ix_notifications_user_unread",
        "notifications",
        ["user_id", "is_read"],
        unique=False,
    )
    op.create_index(
        "ix_notifications_user_created",
        "notifications",
        ["user_id", "created_at"],
        unique=False,
    )

    # ---------- Триггер: автогенерация transaction_number ----------
    op.execute(
        """
        CREATE SEQUENCE IF NOT EXISTS finance_tx_number_seq START 1

        ;
        """
    )
    op.execute(
        """
        CREATE OR REPLACE FUNCTION set_finance_transaction_number()
        RETURNS trigger AS $$
        BEGIN
            IF NEW.transaction_number IS NULL OR NEW.transaction_number = '' THEN
                NEW.transaction_number := 'TX-'
                    || to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD')
                    || '-' || lpad(nextval('finance_tx_number_seq')::text, 4, '0');
            END IF;
            RETURN NEW;
        END;
        $$ LANGUAGE plpgsql;
        """
    )
    op.execute(
        """
        CREATE TRIGGER trg_finance_transaction_number
        BEFORE INSERT ON finance_transactions
        FOR EACH ROW
        EXECUTE FUNCTION set_finance_transaction_number();
        """
    )


def downgrade() -> None:
    op.execute("DROP TRIGGER IF EXISTS trg_finance_transaction_number ON finance_transactions")
    op.execute("DROP FUNCTION IF EXISTS set_finance_transaction_number()")
    op.execute("DROP SEQUENCE IF EXISTS finance_tx_number_seq")

    op.drop_index("ix_notifications_user_created", table_name="notifications")
    op.drop_index("ix_notifications_user_unread", table_name="notifications")
    op.drop_index("ix_notifications_user_id", table_name="notifications")
    op.drop_table("notifications")

    op.drop_index("ix_finance_transactions_user_created", table_name="finance_transactions")
    op.drop_index("ix_finance_transactions_created_by", table_name="finance_transactions")
    op.drop_index("ix_finance_transactions_status", table_name="finance_transactions")
    op.drop_index("ix_finance_transactions_user_id", table_name="finance_transactions")
    op.drop_index(
        "ix_finance_transactions_transaction_number",
        table_name="finance_transactions",
    )
    op.drop_table("finance_transactions")

    op.drop_index("ix_wallets_user_id", table_name="wallets")
    op.drop_table("wallets")

    _drop_enum_types()