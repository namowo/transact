"""add the sub-source level likelihood ratio to pcr contributors

Revision ID: e2a4c6b8d0f1
Revises: 5f10e019dae8
Create Date: 2026-12-08 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'e2a4c6b8d0f1'
down_revision: Union[str, None] = '5f10e019dae8'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('pcr_contributor', sa.Column('subsource_lr', sa.Float(), nullable=True))


def downgrade() -> None:
    op.drop_column('pcr_contributor', 'subsource_lr')
