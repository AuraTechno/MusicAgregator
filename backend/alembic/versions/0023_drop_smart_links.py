"""Drop smart links: tables smart_links, smart_link_clicks, releases.slug

Revision ID: 0023
Revises: 0022
Create Date: 2026-08-06
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0023"
down_revision: Union[str, None] = "0022"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.drop_index("ix_smart_link_clicks_smart_link_id", table_name="smart_link_clicks")
    op.drop_table("smart_link_clicks")
    op.drop_index("ix_smart_links_release_id", table_name="smart_links")
    op.drop_index("ix_smart_links_user_id", table_name="smart_links")
    op.drop_index("ix_smart_links_slug", table_name="smart_links")
    op.drop_table("smart_links")
    op.drop_index("ix_releases_slug", table_name="releases")
    op.drop_column("releases", "slug")


def downgrade() -> None:
    op.add_column("releases", sa.Column("slug", sa.String(length=64), nullable=True))
    op.create_index("ix_releases_slug", "releases", ["slug"], unique=True)

    op.create_table(
        "smart_links",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "user_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "release_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("releases.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("slug", sa.String(length=64), nullable=False),
        sa.Column("clicks", sa.Integer(), nullable=False, server_default="0"),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
    )
    op.create_index("ix_smart_links_slug", "smart_links", ["slug"], unique=True)
    op.create_index("ix_smart_links_user_id", "smart_links", ["user_id"], unique=False)
    op.create_index("ix_smart_links_release_id", "smart_links", ["release_id"], unique=False)

    op.create_table(
        "smart_link_clicks",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "smart_link_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("smart_links.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("ip_address", sa.String(length=45), nullable=True),
        sa.Column("user_agent", sa.String(length=500), nullable=True),
        sa.Column(
            "clicked_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
    )
    op.create_index(
        "ix_smart_link_clicks_smart_link_id",
        "smart_link_clicks",
        ["smart_link_id"],
        unique=False,
    )
