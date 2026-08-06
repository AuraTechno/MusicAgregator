"""Tracks table for release step 3

Revision ID: 0015
Revises: 0014
Create Date: 2026-08-05
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID

revision = "0015"
down_revision = "0014"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "tracks",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "release_id",
            sa.Uuid(),
            sa.ForeignKey("releases.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("order_number", sa.Integer(), nullable=False),
        sa.Column("title", sa.String(255), nullable=False),
        sa.Column("artist", sa.String(255), nullable=False),
        sa.Column("author", sa.String(255), nullable=False),
        sa.Column("composer", sa.String(255), nullable=False),
        sa.Column("tiktok_hint", sa.String(50), nullable=True),
        sa.Column("explicit", sa.Boolean(), nullable=False, server_default="false"),
        sa.Column("lyrics", sa.Text(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
        ),
    )
    op.create_index("ix_tracks_release_id", "tracks", ["release_id"])


def downgrade() -> None:
    op.drop_index("ix_tracks_release_id", table_name="tracks")
    op.drop_table("tracks")
