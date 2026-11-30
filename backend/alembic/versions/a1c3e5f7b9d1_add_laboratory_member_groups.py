"""add laboratory member groups and the lab.manage_methods permission

Before, only platform admins held data entry (data.enter) and the methods
permission, so a new laboratory could neither enter study data nor set up
its methods - and its lab admins couldn't grant either.

- adds the laboratory permission lab.manage_methods to the built-in Lab
  administrator group,
- gives every laboratory a "Members" group granting data.enter and
  lab.manage_methods. Everyone in the laboratory joins it, and so does
  everyone who joins later (see app.crud.user_group.join_member_group).

Revision ID: a1c3e5f7b9d1
Revises: d7f9b1c3e5a2
Create Date: 2026-11-30 18:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'a1c3e5f7b9d1'
down_revision: Union[str, None] = 'd7f9b1c3e5a2'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


# Frozen copy of app.crud.user_group's defaults at the time of this migration.
DESCRIPTION = "Everyone in the laboratory. New members join automatically."
PERMISSIONS = '["data.enter", "lab.manage_methods"]'
METHODS = '"lab.manage_methods"'


def upgrade() -> None:
    op.add_column(
        'user_group',
        sa.Column('is_default', sa.Boolean(), server_default=sa.text('false'), nullable=False),
    )

    bind = op.get_bind()
    bind.execute(
        sa.text(
            """
            UPDATE user_group
            SET permissions = permissions || CAST(:permission AS jsonb)
            WHERE system_key = 'lab_administrator'
                AND NOT permissions @> CAST(:permission AS jsonb)
            """
        ),
        {"permission": f"[{METHODS}]"},
    )
    # "Laboratory members" where the laboratory already has a group named "Members".
    bind.execute(
        sa.text(
            """
            INSERT INTO user_group (name, description, laboratory_id, is_default, permissions)
            SELECT
                CASE WHEN EXISTS (
                    SELECT 1 FROM user_group g
                    WHERE g.laboratory_id = laboratory.id AND lower(g.name) = 'members'
                ) THEN 'Laboratory members' ELSE 'Members' END,
                :description, laboratory.id, true, CAST(:permissions AS jsonb)
            FROM laboratory
            """
        ),
        {"description": DESCRIPTION, "permissions": PERMISSIONS},
    )
    bind.execute(
        sa.text(
            """
            INSERT INTO user_group_member (user_id, group_id)
            SELECT "user".id, user_group.id
            FROM "user"
            JOIN user_group
                ON user_group.laboratory_id = "user".laboratory_id
                AND user_group.is_default
            """
        )
    )


def downgrade() -> None:
    # Custom groups may hold lab.manage_methods too; drop it everywhere.
    op.execute(
        "UPDATE user_group SET permissions = permissions - 'lab.manage_methods'"
    )
    op.execute("DELETE FROM user_group WHERE is_default")
    op.drop_column('user_group', 'is_default')
