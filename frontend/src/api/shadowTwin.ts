/**
 * TryLo Shadow-Twin Behavioral App Graph & Autonomous Bug Reproducer API Client
 */

import { apiClient } from './client';

export interface ShadowGraphNode {
  id: string;
  route: string;
  label: string;
  dom_simhash: string;
  status_code: number;
  source: 'ai_swarm' | 'human_tester' | 'both' | 'unexplored' | string;
  ai_visits: number;
  human_visits: number;
  bug_count: number;
  friction_score: number;
  latency_ms: number;
  console_errors: string[];
  interactive_elements: number;
  task_id?: string | null;
  x: number;
  y: number;
}

export interface ShadowGraphEdge {
  id: string;
  source_id: string;
  target_id: string;
  action_label: string;
  actor: string;
  success_rate: number;
  avg_duration_ms: number;
  error_count: number;
}

export interface ShadowDivergenceAlert {
  node_id: string;
  route: string;
  label: string;
  severity: string;
  message: string;
}

export interface ShadowCoverageMetrics {
  total_states: number;
  ai_explored_count: number;
  human_explored_count: number;
  overlap_count: number;
  unexplored_blind_spots: number;
  overall_coverage_pct: number;
  human_ai_divergence_score: number;
  divergence_alerts: ShadowDivergenceAlert[];
}

export interface ShadowSwarmLogEntry {
  agent_name: string;
  step: number;
  url: string;
  dom_hash: string;
  status: string;
  duration_ms: number;
  finding: string;
}

export interface ShadowTwinGraphResponse {
  id: string;
  campaign_id: string;
  target_url: string | null;
  crawl_mode: string;
  status: string;
  nodes: ShadowGraphNode[];
  edges: ShadowGraphEdge[];
  coverage_metrics: ShadowCoverageMetrics;
  swarm_logs: ShadowSwarmLogEntry[];
  last_crawled_at: string | null;
  updated_at: string;
}

export interface ShadowTwinCrawlPayload {
  target_url?: string | null;
  swarm_intensity?: 'quick' | 'deep';
}

export interface ShadowReproStepItem {
  step_num: number;
  action: string;
  selector_or_endpoint: string;
  expected: string;
  observed: string;
  status: 'pass' | 'fail' | 'warn' | string;
  http_status: number | null;
  latency_ms: number;
  dom_hash: string;
}

export interface ShadowBugReproductionResponse {
  id: string;
  feedback_id: string;
  campaign_id: string;
  target_url: string | null;
  repro_status: 'reproduced' | 'not_reproduced' | 'inconclusive' | 'blocked' | string;
  reproducible: boolean;
  confidence_score: number;
  execution_mode: string;
  duration_ms: number;
  matched_node_id: string | null;
  step_trace: ShadowReproStepItem[];
  console_errors_captured: string[];
  network_failures_captured: Record<string, unknown>[];
  root_cause_hypothesis: string;
  escrow_recommendation: 'unlock_payout' | 'needs_human_review' | 'hold_unverified' | string;
  created_at: string;
}

export interface ShadowBugReproductionStatusResponse {
  has_reproduction: boolean;
  reproduction: ShadowBugReproductionResponse | null;
}

export async function getCampaignShadowTwin(campaignId: string): Promise<ShadowTwinGraphResponse> {
  return apiClient<ShadowTwinGraphResponse>(`/api/founder/campaigns/${campaignId}/shadow-twin`, {
    method: 'GET',
  });
}

export async function crawlCampaignShadowTwin(
  campaignId: string,
  payload: ShadowTwinCrawlPayload
): Promise<ShadowTwinGraphResponse> {
  return apiClient<ShadowTwinGraphResponse>(`/api/founder/campaigns/${campaignId}/shadow-twin/crawl`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function getFeedbackShadowReproduction(
  feedbackId: string
): Promise<ShadowBugReproductionStatusResponse> {
  return apiClient<ShadowBugReproductionStatusResponse>(
    `/api/founder/feedback/${feedbackId}/shadow-reproduce`,
    { method: 'GET' }
  );
}

export async function runFeedbackShadowReproduction(
  feedbackId: string,
  targetUrl?: string | null
): Promise<ShadowBugReproductionResponse> {
  return apiClient<ShadowBugReproductionResponse>(
    `/api/founder/feedback/${feedbackId}/shadow-reproduce`,
    {
      method: 'POST',
      body: JSON.stringify({ target_url: targetUrl || null }),
    }
  );
}
