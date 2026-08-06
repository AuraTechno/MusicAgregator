"""Release step 2 fields (type, rights, release date, artist links)

Revision ID: 0014
Revises: 0013
Create Date: 2026-08-05
"""
from alembic import op
import sqlalchemy as sa

revision = "0014"
down_revision = "0013"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "releases",
        sa.Column(
            "release_type",
            sa.String(20),
            nullable=False,
            server_default="single",
        ),
    )
    op.add_column(
        "releases",
        sa.Column(
            "instrumental_rights",
            sa.String(50),
            nullable=False,
            server_default="own",
        ),
    )
    op.add_column("releases", sa.Column("release_date", sa.Date(), nullable=True))
    op.add_column("releases", sa.Column("vk_link", sa.String(500), nullable=True))
    op.add_column(
        "releases",
        sa.Column("yandex_music_link", sa.String(500), nullable=True),
    )
    op.add_column(
        "releases",
        sa.Column("apple_music_link", sa.String(500), nullable=True),
    )
    op.add_column(
        "releases",
        sa.Column("youtube_music_link", sa.String(500), nullable=True),
    )
    op.add_column("releases", sa.Column("spotify_link", sa.String(500), nullable=True))


def downgrade() -> None:
    for column in (
        "spotify_link",
        "youtube_music_link",
        "apple_music_link",
        "yandex_music_link",
        "vk_link",
        "release_date",
        "instrumental_rights",
        "release_type",
    ):
        op.drop_column("releases", column)
