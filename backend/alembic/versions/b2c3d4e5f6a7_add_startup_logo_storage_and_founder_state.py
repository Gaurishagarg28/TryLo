"""add_startup_logo_storage_and_founder_state

Revision ID: b2c3d4e5f6a7
Revises: a1b2c3d4e5f6
Create Date: 2026-12-09 15:40:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = 'b2c3d4e5f6a7'
down_revision: Union[str, Sequence[str], None] = 'a1b2c3d4e5f6'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('startups', sa.Column('logo_data', sa.LargeBinary(), nullable=True))
    op.add_column('startups', sa.Column('logo_content_type', sa.String(length=100), nullable=True))
    with op.batch_alter_table('startups') as batch_op:
        batch_op.alter_column(
            'logo_url',
            existing_type=sa.String(length=500),
            type_=sa.Text(),
            existing_nullable=True,
        )
    op.add_column('founder_profiles', sa.Column('state', sa.String(length=100), nullable=True))


def downgrade() -> None:
    op.drop_column('founder_profiles', 'state')
    with op.batch_alter_table('startups') as batch_op:
        batch_op.alter_column(
            'logo_url',
            existing_type=sa.Text(),
            type_=sa.String(length=500),
            existing_nullable=True,
        )
    op.drop_column('startups', 'logo_content_type')
    op.drop_column('startups', 'logo_data')
