"""Release step 4 fields (files link, pitch, confirmations)

Revision ID: 0016
Revises: 0015
Create Date: 2026-08-05
"""
from alembic import op
import sqlalchemy as sa

revision = "0016"
down_revision = "0015"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("releases", sa.Column("files_link", sa.String(500), nullable=True))
    op.add_column("releases", sa.Column("pitch", sa.Text(), nullable=True))
    op.add_column(
        "releases",
        sa.Column(
            "confirmed_owner", sa.Boolean(), nullable=False, server_default="false"
        ),
    )
    op.add_column(
        "releases",
        sa.Column(
            "confirmed_access", sa.Boolean(), nullable=False, server_default="false"
        ),
    )


def downgrade() -> None:
    for column in ("confirmed_access", "confirmed_owner", "pitch", "files_link"):
        op.drop_column("releases", column)