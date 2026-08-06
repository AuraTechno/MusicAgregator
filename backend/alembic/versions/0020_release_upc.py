"""Release upc (UPC код, генерируется при одобрении модерации)

Revision ID: 0020
Revises: 0019
Create Date: 2026-08-06
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0020"
down_revision: Union[str, None] = "0019"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("releases", sa.Column("upc", sa.String(32), nullable=True))


def downgrade() -> None:
    op.drop_column("releases", "upc")