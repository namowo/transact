"""add study publication: frozen published rows and minor edits

Revision ID: b4d6f8a0c2e4
Revises: a1c3e5f7b9d1
Create Date: 2026-11-30 00:00:00.000000

Studies published before this migration have no frozen version yet and are
served from their live data until they are frozen - which happens when they
pass a quality check, or when their laboratory starts a new version.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


# revision identifiers, used by Alembic.
revision: str = 'b4d6f8a0c2e4'
down_revision: Union[str, None] = 'a1c3e5f7b9d1'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'study_publication',
        sa.Column('study_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('study.id', ondelete='CASCADE'), primary_key=True),
        sa.Column('round_number', sa.Integer(), nullable=True),
        sa.Column('frozen_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    )
    op.create_table(
        'published_row',
        sa.Column('id', postgresql.UUID(as_uuid=True), server_default=sa.text('gen_random_uuid()'), primary_key=True),
        sa.Column('study_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('study.id', ondelete='CASCADE'), nullable=False),
        sa.Column('dataset', sa.String(), nullable=False),
        sa.Column('row_id', sa.Text(), nullable=False),
        sa.Column('values', postgresql.JSONB(astext_type=sa.Text()), nullable=False),
    )
    op.create_index('ix_published_row_dataset_study', 'published_row', ['dataset', 'study_id'])
    op.create_table(
        'study_minor_edit',
        sa.Column('id', postgresql.UUID(as_uuid=True), server_default=sa.text('gen_random_uuid()'), primary_key=True),
        sa.Column('study_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('study.id', ondelete='CASCADE'), nullable=False),
        sa.Column('edited_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('edited_by_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('user.id', ondelete='SET NULL'), nullable=True),
        sa.Column('changes', postgresql.JSONB(astext_type=sa.Text()), nullable=False),
    )
    op.create_index('ix_study_minor_edit_study_id', 'study_minor_edit', ['study_id'])


def downgrade() -> None:
    op.drop_index('ix_study_minor_edit_study_id', table_name='study_minor_edit')
    op.drop_table('study_minor_edit')
    op.drop_index('ix_published_row_dataset_study', table_name='published_row')
    op.drop_table('published_row')
    op.drop_table('study_publication')
