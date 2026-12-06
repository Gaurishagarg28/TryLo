"""add_shadow_twin_graphs_and_reproductions

Revision ID: a1b2c3d4e5f6
Revises: 9c0f1e3d5a4b
Create Date: 2026-12-06 03:05:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = 'a1b2c3d4e5f6'
down_revision: Union[str, Sequence[str], None] = '9c0f1e3d5a4b'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

json_type = postgresql.JSONB().with_variant(sa.JSON(), "sqlite")


def upgrade() -> None:
    op.create_table(
        'shadow_twin_graphs',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('campaign_id', sa.Uuid(), nullable=False),
        sa.Column('target_url', sa.String(length=500), nullable=True),
        sa.Column('crawl_mode', sa.String(length=40), nullable=False, server_default='hybrid_swarm'),
        sa.Column('status', sa.String(length=30), nullable=False, server_default='completed'),
        sa.Column('nodes', json_type, nullable=False),
        sa.Column('edges', json_type, nullable=False),
        sa.Column('coverage_metrics', json_type, nullable=False),
        sa.Column('swarm_logs', json_type, nullable=False),
        sa.Column('last_crawled_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('CURRENT_TIMESTAMP'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('CURRENT_TIMESTAMP'), nullable=False),
        sa.ForeignKeyConstraint(['campaign_id'], ['campaigns.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('campaign_id', name='uq_shadow_twin_graph_campaign'),
    )
    op.create_index('ix_shadow_twin_graphs_campaign_id', 'shadow_twin_graphs', ['campaign_id'])

    op.create_table(
        'shadow_bug_reproductions',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('feedback_id', sa.Uuid(), nullable=False),
        sa.Column('campaign_id', sa.Uuid(), nullable=False),
        sa.Column('target_url', sa.String(length=500), nullable=True),
        sa.Column('repro_status', sa.String(length=30), nullable=False, server_default='reproduced'),
        sa.Column('reproducible', sa.Boolean(), nullable=False, server_default=sa.text('true')),
        sa.Column('confidence_score', sa.Integer(), nullable=False, server_default='85'),
        sa.Column('execution_mode', sa.String(length=50), nullable=False, server_default='hybrid_trace_replay'),
        sa.Column('duration_ms', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('matched_node_id', sa.String(length=100), nullable=True),
        sa.Column('step_trace', json_type, nullable=False),
        sa.Column('console_errors_captured', json_type, nullable=False),
        sa.Column('network_failures_captured', json_type, nullable=False),
        sa.Column('root_cause_hypothesis', sa.Text(), nullable=False, server_default=''),
        sa.Column('escrow_recommendation', sa.String(length=40), nullable=False, server_default='unlock_payout'),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('CURRENT_TIMESTAMP'), nullable=False),
        sa.ForeignKeyConstraint(['campaign_id'], ['campaigns.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['feedback_id'], ['feedback_submissions.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_shadow_bug_reproductions_campaign_id', 'shadow_bug_reproductions', ['campaign_id'])
    op.create_index('ix_shadow_bug_reproductions_feedback_id', 'shadow_bug_reproductions', ['feedback_id'])
    op.create_index('ix_shadow_repro_feedback_created', 'shadow_bug_reproductions', ['feedback_id', 'created_at'])


def downgrade() -> None:
    op.drop_table('shadow_bug_reproductions')
    op.drop_table('shadow_twin_graphs')
