"""Remove APPROVED status: remap approved -> moderation, drop enum value

Revision ID: 0022
Revises: 0021
Create Date: 2026-08-06
"""

from typing import Sequence, Union

from alembic import op

revision: str = "0022"
down_revision: Union[str, None] = "0021"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute("UPDATE releases SET status = 'moderation' WHERE status = 'approved'")
    op.execute("ALTER TABLE releases ALTER COLUMN status DROP DEFAULT")
    op.execute("CREATE TYPE release_status_new AS ENUM ('draft', 'pending', 'moderation', 'released', 'rejected')")
    op.execute("ALTER TABLE releases ALTER COLUMN status TYPE release_status_new USING status::text::release_status_new")
    op.execute("DROP TYPE release_status")
    op.execute("ALTER TYPE release_status_new RENAME TO release_status")
    op.execute("ALTER TABLE releases ALTER COLUMN status SET DEFAULT 'draft'::release_status")


def downgrade() -> None:
    op.execute("ALTER TABLE releases ALTER COLUMN status DROP DEFAULT")
    op.execute("CREATE TYPE release_status_old AS ENUM ('draft', 'pending', 'moderation', 'approved', 'rejected', 'released')")
    op.execute("ALTER TABLE releases ALTER COLUMN status TYPE release_status_old USING status::text::release_status_old")
    op.execute("DROP TYPE release_status")
    op.execute("ALTER TYPE release_status_old RENAME TO release_status")
    op.execute("ALTER TABLE releases ALTER COLUMN status SET DEFAULT 'draft'::release_status")