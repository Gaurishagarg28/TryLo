/**
 * TryLo GitHub PR Release Gate & Embeddable Beta Widget API Client
 */

import { apiClient } from './client';

export interface ReleaseGateCheckItem {
  key: string;
  label: string;
  status: 'pass' | 'warn' | 'fail' | string;
  detail: string;
}

export interface ReleaseGateBlockerItem {
  feedback_id: string;
  title: string;
  severity: string;
  status: string;
  created_at: string;
}

export interface ReleaseGateCounts {
  total_bugs: number;
  open_critical: number;
  open_high: number;
  open_medium_low: number;
  needs_retest: number;
  resolved_bugs: number;
  task_coverage_pct: number;
  shadow_coverage_pct: number | null;
}

export interface ReleaseGateStatusResponse {
  campaign_id: string;
  campaign_title: string;
  gate_status: 'pass' | 'warn' | 'blocked' | string;
  passed: boolean;
  readiness_score: number;
  verdict_summary: string;
  counts: ReleaseGateCounts;
  checks: ReleaseGateCheckItem[];
  blockers: ReleaseGateBlockerItem[];
  gate_token: string;
  status_endpoint_url: string;
  badge_svg_url: string;
  github_action_yaml: string;
}

export interface WidgetSnippetResponse {
  campaign_id: string;
  widget_token: string;
  script_url: string;
  script_tag: string;
  sandbox_path: string;
  widget_submissions_count: number;
}

export interface WidgetTaskItem {
  id: string;
  title: string;
  description?: string | null;
}

export interface WidgetPublicConfigResponse {
  campaign_id: string;
  campaign_title: string;
  startup_name: string;
  testing_tasks: WidgetTaskItem[];
}

export interface WidgetBugSubmitPayload {
  title: string;
  description: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  task_id?: string | null;
  tester_email?: string | null;
  route_url?: string | null;
  clicked_selector?: string | null;
  viewport?: string | null;
  user_agent?: string | null;
  console_errors?: string[];
  network_failures?: Record<string, unknown>[];
  breadcrumbs?: string[];
}

export interface WidgetBugSubmitResponse {
  feedback_id: string;
  campaign_id: string;
  title: string;
  severity: string;
  status: string;
  created_at: string;
}

export async function getCampaignReleaseGate(
  campaignId: string
): Promise<ReleaseGateStatusResponse> {
  return apiClient<ReleaseGateStatusResponse>(
    `/api/founder/campaigns/${campaignId}/release-gate`,
    { method: 'GET' }
  );
}

export async function getCampaignWidgetSnippet(
  campaignId: string
): Promise<WidgetSnippetResponse> {
  return apiClient<WidgetSnippetResponse>(
    `/api/founder/campaigns/${campaignId}/widget-snippet`,
    { method: 'GET' }
  );
}

export async function getWidgetPublicConfig(
  campaignId: string,
  token: string
): Promise<WidgetPublicConfigResponse> {
  return apiClient<WidgetPublicConfigResponse>(
    `/api/widget/campaigns/${campaignId}/config?token=${encodeURIComponent(token)}`,
    { method: 'GET' }
  );
}

export async function submitWidgetBug(
  campaignId: string,
  token: string,
  payload: WidgetBugSubmitPayload
): Promise<WidgetBugSubmitResponse> {
  return apiClient<WidgetBugSubmitResponse>(
    `/api/widget/campaigns/${campaignId}/submit?token=${encodeURIComponent(token)}`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );
}
