"""Release cover_preview_url (превью обложки для ЛК)

Revision ID: 0019
Revises: 0018
Create Date: 2026-08-06
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0019"
down_revision: Union[str, None] = "0018"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "releases",
        sa.Column("cover_preview_url", sa.String(500), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("releases", "cover_preview_url")
