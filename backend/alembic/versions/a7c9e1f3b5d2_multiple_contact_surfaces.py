"""several surfaces per contact side, with planned sampling

Contact templates and contacts link an ordered list of surfaces per side
instead of a single donor and recipient surface. Contact template surfaces
also record whether they are planned to be sampled; existing ones are marked
on the recipient side of the last contact template of each chain, where
samples are usually taken.

Revision ID: a7c9e1f3b5d2
Revises: f3b5d7e9a1c2
Create Date: 2026-12-08 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


# revision identifiers, used by Alembic.
revision: str = 'a7c9e1f3b5d2'
down_revision: Union[str, None] = 'f3b5d7e9a1c2'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'contact_template_surface_template',
        sa.Column('contact_template_id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('surface_template_id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('side', sa.String(length=16), nullable=False),
        sa.Column('position', sa.Integer(), server_default='0', nullable=False),
        sa.Column('sampled', sa.Boolean(), server_default='false', nullable=False),
        sa.CheckConstraint("side IN ('donor', 'recipient')", name='ck_contact_template_surface_side'),
        sa.ForeignKeyConstraint(['contact_template_id'], ['contact_template.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['surface_template_id'], ['surface_template.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('contact_template_id', 'surface_template_id'),
    )
    op.create_table(
        'contact_surface',
        sa.Column('contact_id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('surface_id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('side', sa.String(length=16), nullable=False),
        sa.Column('position', sa.Integer(), server_default='0', nullable=False),
        sa.CheckConstraint("side IN ('donor', 'recipient')", name='ck_contact_surface_side'),
        sa.ForeignKeyConstraint(['contact_id'], ['contact.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['surface_id'], ['surface.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('contact_id', 'surface_id'),
    )
    op.create_index(
        op.f('ix_contact_surface_surface_id'), 'contact_surface', ['surface_id'], unique=False
    )

    # A surface template used on both sides of one template (shouldn't
    # happen, but the old columns allowed it) keeps its donor link only.
    op.execute(
        """
        INSERT INTO contact_template_surface_template
            (contact_template_id, surface_template_id, side, position, sampled)
        SELECT id, donor_surface_template_id, 'donor', 0, false
        FROM contact_template WHERE donor_surface_template_id IS NOT NULL
        """
    )
    op.execute(
        """
        INSERT INTO contact_template_surface_template
            (contact_template_id, surface_template_id, side, position, sampled)
        SELECT ct.id, ct.recipient_surface_template_id, 'recipient', 0,
               NOT EXISTS (
                   SELECT 1 FROM contact_template nxt
                   WHERE nxt.previous_contact_template_id = ct.id
               )
        FROM contact_template ct
        WHERE ct.recipient_surface_template_id IS NOT NULL
          AND ct.recipient_surface_template_id
              IS DISTINCT FROM ct.donor_surface_template_id
        """
    )
    op.execute(
        """
        INSERT INTO contact_surface (contact_id, surface_id, side, position)
        SELECT id, donor_surface_id, 'donor', 0
        FROM contact WHERE donor_surface_id IS NOT NULL
        """
    )
    op.execute(
        """
        INSERT INTO contact_surface (contact_id, surface_id, side, position)
        SELECT id, recipient_surface_id, 'recipient', 0
        FROM contact
        WHERE recipient_surface_id IS NOT NULL
          AND recipient_surface_id IS DISTINCT FROM donor_surface_id
        """
    )

    # Dropping the columns drops their foreign keys too.
    op.drop_column('contact_template', 'donor_surface_template_id')
    op.drop_column('contact_template', 'recipient_surface_template_id')
    op.drop_column('contact', 'donor_surface_id')
    op.drop_column('contact', 'recipient_surface_id')


def downgrade() -> None:
    # Only the first surface of each side survives a downgrade.
    op.add_column('contact', sa.Column('recipient_surface_id', postgresql.UUID(as_uuid=True), nullable=True))
    op.add_column('contact', sa.Column('donor_surface_id', postgresql.UUID(as_uuid=True), nullable=True))
    op.create_foreign_key(
        'contact_recipient_surface_id_fkey', 'contact', 'surface',
        ['recipient_surface_id'], ['id'], ondelete='SET NULL',
    )
    op.create_foreign_key(
        'contact_donor_surface_id_fkey', 'contact', 'surface',
        ['donor_surface_id'], ['id'], ondelete='SET NULL',
    )
    op.add_column(
        'contact_template',
        sa.Column('recipient_surface_template_id', postgresql.UUID(as_uuid=True), nullable=True),
    )
    op.add_column(
        'contact_template',
        sa.Column('donor_surface_template_id', postgresql.UUID(as_uuid=True), nullable=True),
    )
    op.create_foreign_key(
        'contact_template_recipient_surface_template_id_fkey', 'contact_template', 'surface_template',
        ['recipient_surface_template_id'], ['id'], ondelete='SET NULL',
    )
    op.create_foreign_key(
        'contact_template_donor_surface_template_id_fkey', 'contact_template', 'surface_template',
        ['donor_surface_template_id'], ['id'], ondelete='SET NULL',
    )

    for side in ('donor', 'recipient'):
        op.execute(
            f"""
            UPDATE contact SET {side}_surface_id = cs.surface_id
            FROM contact_surface cs
            WHERE cs.contact_id = contact.id AND cs.side = '{side}' AND cs.position = 0
            """
        )
        op.execute(
            f"""
            UPDATE contact_template SET {side}_surface_template_id = link.surface_template_id
            FROM contact_template_surface_template link
            WHERE link.contact_template_id = contact_template.id
              AND link.side = '{side}' AND link.position = 0
            """
        )

    op.drop_index(op.f('ix_contact_surface_surface_id'), table_name='contact_surface')
    op.drop_table('contact_surface')
    op.drop_table('contact_template_surface_template')
