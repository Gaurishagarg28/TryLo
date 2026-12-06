import { apiClient } from './client';

export type SuggestionCategory =
  | 'product_feature'
  | 'ux_improvement'
  | 'onboarding'
  | 'performance'
  | 'pricing_growth'
  | 'other';

export type SuggestionImpact = 'high' | 'medium' | 'nice_to_have';

export type SuggestionStatus =
  | 'submitted'
  | 'under_review'
  | 'planned'
  | 'implemented'
  | 'declined';

export interface SuggestionCampaignOption {
  campaign_id: string;
  campaign_title: string;
  startup_id: string;
  startup_name: string;
  product_type?: string | null;
  is_enrolled: boolean;
}

export interface TesterSuggestionCreatePayload {
  campaign_id: string;
  category: SuggestionCategory;
  impact_level: SuggestionImpact;
  title: string;
  suggestion_body: string;
  expected_benefit?: string | null;
}

export interface FounderSuggestionReviewPayload {
  status: SuggestionStatus;
  founder_reply?: string | null;
  is_endorsed_by_founder?: boolean;
}

export interface TesterSuggestionItem {
  id: string;
  campaign_id: string;
  campaign_title: string;
  startup_id: string;
  startup_name: string;
  tester_id: string;
  tester_name: string;
  tester_experience_level?: string | null;
  tester_tier: number;
  category: SuggestionCategory;
  impact_level: SuggestionImpact;
  title: string;
  suggestion_body: string;
  expected_benefit?: string | null;
  status: SuggestionStatus;
  founder_reply?: string | null;
  founder_replied_at?: string | null;
  is_endorsed_by_founder: boolean;
  created_at: string;
  updated_at: string;
}

export interface TesterSuggestionStats {
  total: number;
  submitted: number;
  under_review: number;
  planned: number;
  implemented: number;
  declined: number;
}

export interface TesterSuggestionListResponse {
  items: TesterSuggestionItem[];
  total: number;
  stats: TesterSuggestionStats;
}

export interface FounderSuggestionFilters {
  campaign_id?: string;
  status?: string;
  category?: string;
  search?: string;
}

export async function listTesterSuggestionCampaigns(): Promise<SuggestionCampaignOption[]> {
  return apiClient<SuggestionCampaignOption[]>('/api/tester/suggestions/campaigns');
}

export async function createTesterSuggestion(
  payload: TesterSuggestionCreatePayload
): Promise<TesterSuggestionItem> {
  return apiClient<TesterSuggestionItem>('/api/tester/suggestions', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function listMyTesterSuggestions(
  status?: string
): Promise<TesterSuggestionListResponse> {
  const query = status && status !== 'all' ? `?status=${encodeURIComponent(status)}` : '';
  return apiClient<TesterSuggestionListResponse>(`/api/tester/suggestions${query}`);
}

export async function listFounderSuggestions(
  filters?: FounderSuggestionFilters
): Promise<TesterSuggestionListResponse> {
  const params = new URLSearchParams();
  if (filters?.campaign_id && filters.campaign_id !== 'all') {
    params.append('campaign_id', filters.campaign_id);
  }
  if (filters?.status && filters.status !== 'all') {
    params.append('status', filters.status);
  }
  if (filters?.category && filters.category !== 'all') {
    params.append('category', filters.category);
  }
  if (filters?.search?.trim()) {
    params.append('search', filters.search.trim());
  }
  const q = params.toString() ? `?${params.toString()}` : '';
  return apiClient<TesterSuggestionListResponse>(`/api/founder/suggestions${q}`);
}

export async function reviewTesterSuggestion(
  suggestionId: string,
  payload: FounderSuggestionReviewPayload
): Promise<TesterSuggestionItem> {
  return apiClient<TesterSuggestionItem>(`/api/founder/suggestions/${suggestionId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}
