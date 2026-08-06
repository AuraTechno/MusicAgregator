"""Ticket messages, urgent flag and new support statuses

Revision ID: 0008
Revises: 0007
Create Date: 2026-08-04
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "0008"
down_revision = "0007"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Сообщения в тикетах
    op.create_table(
        "ticket_messages",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "ticket_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("tickets.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "user_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("message", sa.Text(), nullable=False),
        sa.Column(
            "is_from_staff",
            sa.Boolean(),
            server_default=sa.text("false"),
            nullable=False,
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
    )
    op.create_index("ix_ticket_messages_ticket_id", "ticket_messages", ["ticket_id"])

    # Тикеты: срочность и время последнего обновления
    op.add_column(
        "tickets",
        sa.Column("is_urgent", sa.Boolean(), server_default=sa.text("false"), nullable=False),
    )
    op.add_column(
        "tickets",
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
    )

    # Старый статус "open" -> новая схема "created"
    op.execute("UPDATE tickets SET status = 'created' WHERE status = 'open'")
    # Легаси "resolved" -> "answered"
    op.execute("UPDATE tickets SET status = 'answered' WHERE status = 'resolved'")
    op.execute("ALTER TABLE tickets ALTER COLUMN status SET DEFAULT 'created'")


def downgrade() -> None:
    op.execute("ALTER TABLE tickets ALTER COLUMN status SET DEFAULT 'open'")
    op.execute("UPDATE tickets SET status = 'open' WHERE status = 'created'")
    op.drop_index("ix_ticket_messages_ticket_id", table_name="ticket_messages")
    op.drop_table("ticket_messages")
    op.drop_column("tickets", "updated_at")
    op.drop_column("tickets", "is_urgent")