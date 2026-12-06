import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createTesterSuggestion,
  listFounderSuggestions,
  listMyTesterSuggestions,
  listTesterSuggestionCampaigns,
  reviewTesterSuggestion,
  type FounderSuggestionFilters,
  type FounderSuggestionReviewPayload,
  type SuggestionCampaignOption,
  type TesterSuggestionCreatePayload,
  type TesterSuggestionItem,
  type TesterSuggestionListResponse,
} from '../api/suggestions';
import { useAuth } from './useAuth';

export function useTesterSuggestionCampaigns() {
  const { user } = useAuth();
  return useQuery<SuggestionCampaignOption[], Error>({
    queryKey: ['tester', 'suggestions', 'campaigns'],
    queryFn: listTesterSuggestionCampaigns,
    enabled: !!user && user.role === 'tester',
    staleTime: 30000,
  });
}

export function useMyTesterSuggestions(status?: string) {
  const { user } = useAuth();
  return useQuery<TesterSuggestionListResponse, Error>({
    queryKey: ['tester', 'suggestions', 'list', status || 'all'],
    queryFn: () => listMyTesterSuggestions(status),
    enabled: !!user && user.role === 'tester',
    staleTime: 15000,
  });
}

export function useCreateTesterSuggestion() {
  const queryClient = useQueryClient();
  return useMutation<TesterSuggestionItem, Error, TesterSuggestionCreatePayload>({
    mutationFn: createTesterSuggestion,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tester', 'suggestions'] });
      queryClient.invalidateQueries({ queryKey: ['founder', 'suggestions'] });
    },
  });
}

export function useFounderSuggestions(filters?: FounderSuggestionFilters) {
  const { user } = useAuth();
  return useQuery<TesterSuggestionListResponse, Error>({
    queryKey: ['founder', 'suggestions', filters || {}],
    queryFn: () => listFounderSuggestions(filters),
    enabled: !!user && user.role === 'founder',
    staleTime: 15000,
  });
}

export function useReviewTesterSuggestion() {
  const queryClient = useQueryClient();
  return useMutation<
    TesterSuggestionItem,
    Error,
    { suggestionId: string; payload: FounderSuggestionReviewPayload }
  >({
    mutationFn: ({ suggestionId, payload }) => reviewTesterSuggestion(suggestionId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['founder', 'suggestions'] });
      queryClient.invalidateQueries({ queryKey: ['tester', 'suggestions'] });
    },
  });
}
