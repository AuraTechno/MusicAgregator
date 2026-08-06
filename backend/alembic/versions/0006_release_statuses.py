"""Release statuses: pending/rejected + moderation comments

Revision ID: 0006
Revises: 0005
Create Date: 2026-08-04
"""
from alembic import op
import sqlalchemy as sa

revision = "0006"
down_revision = "0005"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Новые значения enum добавляем в autocommit-блоке: в PG нельзя использовать
    # добавленное значение внутри той же транзакции.
    with op.get_context().autocommit_block():
        op.execute("ALTER TYPE release_status ADD VALUE 'pending'")
        op.execute("ALTER TYPE release_status ADD VALUE 'rejected'")

    op.execute("UPDATE releases SET status = 'pending' WHERE status = 'moderation'")

    op.add_column("releases", sa.Column("comment", sa.Text(), nullable=True))
    op.add_column(
        "releases", sa.Column("moderation_comment", sa.Text(), nullable=True)
    )


def downgrade() -> None:
    op.drop_column("releases", "moderation_comment")
    op.drop_column("releases", "comment")

    op.execute("UPDATE releases SET status = 'moderation' WHERE status = 'pending'")
    op.execute("UPDATE releases SET status = 'draft' WHERE status = 'rejected'")

    with op.get_context().autocommit_block():
        op.execute("ALTER TYPE release_status DROP VALUE 'rejected'")
        op.execute("ALTER TYPE release_status DROP VALUE 'pending'")