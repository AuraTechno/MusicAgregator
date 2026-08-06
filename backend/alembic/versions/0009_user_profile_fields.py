"""User profile fields: first/last/middle name, birth_date, updated_at, banned_until, last_ip

Revision ID: 0009
Revises: 0008
Create Date: 2026-08-05
"""
from alembic import op
import sqlalchemy as sa

revision = "0009"
down_revision = "0008"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Профильные поля пользователя (регистрация с расширенной анкетой)
    op.add_column("users", sa.Column("first_name", sa.String(length=255), nullable=True))
    op.add_column("users", sa.Column("last_name", sa.String(length=255), nullable=True))
    op.add_column("users", sa.Column("middle_name", sa.String(length=255), nullable=True))
    op.add_column("users", sa.Column("birth_date", sa.Date(), nullable=True))
    op.add_column("users", sa.Column("banned_until", sa.DateTime(timezone=True), nullable=True))
    op.add_column("users", sa.Column("last_ip", sa.String(length=45), nullable=True))
    op.add_column(
        "users",
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
    )
    # artist_name больше не обязателен (берём из first_name при регистрации)
    op.alter_column("users", "artist_name", existing_type=sa.String(length=255), nullable=True)


def downgrade() -> None:
    op.alter_column("users", "artist_name", existing_type=sa.String(length=255), nullable=False)
    op.drop_column("users", "updated_at")
    op.drop_column("users", "last_ip")
    op.drop_column("users", "banned_until")
    op.drop_column("users", "birth_date")
    op.drop_column("users", "middle_name")
    op.drop_column("users", "last_name")
    op.drop_column("users", "first_name")
