"""add the study page views of published versions

Revision ID: d7f9b1c3e5a8
Revises: c5e7a9b1d3f5
Create Date: 2026-11-30 00:00:00.000000

Built when a study passes; studies frozen before get theirs the first time
their published version is shown, or when their laboratory starts a new
version (both while their data is still the checked version).
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


# revision identifiers, used by Alembic.
revision: str = 'd7f9b1c3e5a8'
down_revision: Union[str, None] = 'c5e7a9b1d3f5'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        'study_publication',
        sa.Column('views', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
    )


def downgrade() -> None:
    op.drop_column('study_publication', 'views')
