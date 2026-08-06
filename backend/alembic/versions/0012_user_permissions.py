"""Flexible permissions: user_permissions table and staff position

Revision ID: 0012
Revises: 0011
Create Date: 2026-08-05
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "0012"
down_revision = "0011"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "users", sa.Column("position", sa.String(length=255), nullable=True)
    )

    op.create_table(
        "user_permissions",
        sa.Column(
            "user_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "permission_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("permissions.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("user_id", "permission_id"),
    )

    # Переносим права существующих сотрудников с ролей на прямые разрешения
    op.execute(
        """
        INSERT INTO user_permissions (user_id, permission_id)
        SELECT u.id, rp.permission_id
        FROM users u
        JOIN role_permissions rp ON rp.role_id = u.role_id
        WHERE u.role_id IS NOT NULL
        ON CONFLICT DO NOTHING
        """
    )


def downgrade() -> None:
    op.drop_table("user_permissions")
    op.drop_column("users", "position")
