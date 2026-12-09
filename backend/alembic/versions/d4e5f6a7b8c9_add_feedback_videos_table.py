"""add_feedback_videos_table

Revision ID: d4e5f6a7b8c9
Revises: c3d4e5f6a7b8
Create Date: 2026-12-09 18:10:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = 'd4e5f6a7b8c9'
down_revision: Union[str, Sequence[str], None] = 'c3d4e5f6a7b8'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'feedback_videos',
        sa.Column('filename', sa.String(length=120), nullable=False),
        sa.Column('uploader_id', sa.Uuid(), nullable=True),
        sa.Column('content_type', sa.String(length=100), nullable=False, server_default='video/webm'),
        sa.Column('size_bytes', sa.Integer(), nullable=False),
        sa.Column('data', sa.LargeBinary(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('CURRENT_TIMESTAMP'), nullable=False),
        sa.ForeignKeyConstraint(['uploader_id'], ['users.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('filename'),
    )
    op.create_index('ix_feedback_videos_uploader_id', 'feedback_videos', ['uploader_id'], unique=False)


def downgrade() -> None:
    op.drop_index('ix_feedback_videos_uploader_id', table_name='feedback_videos')
    op.drop_table('feedback_videos')
