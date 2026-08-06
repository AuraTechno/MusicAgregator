"""add slug to releases for smart links

Revision ID: 0003
Revises: 0002
Create Date: 2026-08-04
"""
from alembic import op
import sqlalchemy as sa

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("releases", sa.Column("slug", sa.String(length=64), nullable=True))
    op.create_index("ix_releases_slug", "releases", ["slug"], unique=True)


def downgrade() -> None:
    op.drop_index("ix_releases_slug", table_name="releases")
    op.drop_column("releases", "slug")