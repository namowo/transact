"""add "not determined" as DNA shedding propensity

Revision ID: 5f10e019dae8
Revises: d7f9b1c3e5a8
Create Date: 2026-12-08 00:00:00.000000

Individuals whose shedding propensity was not tested can say so, e.g. when
filled in on the planning sheet.
"""
from typing import Sequence, Union

from alembic import op


# revision identifiers, used by Alembic.
revision: str = '5f10e019dae8'
down_revision: Union[str, None] = 'd7f9b1c3e5a8'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Only on databases that were already seeded; a fresh one gets it from the seed data.
    op.execute(
        """
        INSERT INTO dna_shedding_propensity_category (name)
        SELECT 'not determined'
        WHERE EXISTS (SELECT 1 FROM dna_shedding_propensity_category)
          AND NOT EXISTS (
            SELECT 1 FROM dna_shedding_propensity_category
            WHERE lower(name) = 'not determined'
          )
        """
    )


def downgrade() -> None:
    # Individuals using it fall back to empty (ON DELETE SET NULL).
    op.execute(
        "DELETE FROM dna_shedding_propensity_category WHERE name = 'not determined'"
    )
