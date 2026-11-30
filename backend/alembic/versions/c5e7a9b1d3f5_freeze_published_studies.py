"""freeze the published version of studies published before versions were frozen

Revision ID: c5e7a9b1d3f5
Revises: b4d6f8a0c2e4
Create Date: 2026-11-30 00:00:00.000000

Studies that passed their quality check before published versions were
frozen are served from their live data. Their data is locked since they
passed, so it still is the checked version: freeze it now, so public
downloads and pages keep showing it once their laboratory starts a new
version.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'c5e7a9b1d3f5'
down_revision: Union[str, None] = 'b4d6f8a0c2e4'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    from app.services.study_publication import freeze_sync

    conn = op.get_bind()
    studies = conn.execute(
        sa.text(
            """
            SELECT s.id,
                   (SELECT max(r.number) FROM study_review_round r
                     WHERE r.study_id = s.id AND r.decision = 'passed') AS round_number
              FROM study s
             WHERE s.published IS TRUE
               AND s.quality_check_passed IS TRUE
               AND s.review_status = 'passed'
               AND NOT EXISTS (SELECT 1 FROM study_publication p WHERE p.study_id = s.id)
            """
        )
    ).all()
    for study_id, round_number in studies:
        freeze_sync(conn, study_id, round_number)


def downgrade() -> None:
    # The frozen versions are dropped with their tables by the previous
    # revision's downgrade; keeping them here is harmless.
    pass
