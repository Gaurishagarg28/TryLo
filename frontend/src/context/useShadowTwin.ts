import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  crawlCampaignShadowTwin,
  getCampaignShadowTwin,
  getFeedbackShadowReproduction,
  runFeedbackShadowReproduction,
  verifyFeedbackFix,
  type FixVerifyPayload,
  type FixVerifyResponse,
  type ShadowBugReproductionResponse,
  type ShadowBugReproductionStatusResponse,
  type ShadowTwinCrawlPayload,
  type ShadowTwinGraphResponse,
} from '../api/shadowTwin';
import { useAuth } from './useAuth';

export function useCampaignShadowTwin(campaignId: string | undefined) {
  const { user } = useAuth();
  return useQuery<ShadowTwinGraphResponse, Error>({
    queryKey: ['shadow-twin', 'campaign', campaignId],
    queryFn: () => getCampaignShadowTwin(campaignId!),
    enabled: !!user && user.role === 'founder' && !!campaignId,
    staleTime: 15000,
    retry: 1,
  });
}

export function useCrawlShadowTwin(campaignId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation<ShadowTwinGraphResponse, Error, ShadowTwinCrawlPayload>({
    mutationFn: (payload) => crawlCampaignShadowTwin(campaignId!, payload),
    onSuccess: (data) => {
      queryClient.setQueryData(['shadow-twin', 'campaign', campaignId], data);
    },
  });
}

export function useFeedbackShadowRepro(feedbackId: string | undefined) {
  const { user } = useAuth();
  return useQuery<ShadowBugReproductionStatusResponse, Error>({
    queryKey: ['shadow-repro', 'feedback', feedbackId],
    queryFn: () => getFeedbackShadowReproduction(feedbackId!),
    enabled: !!user && user.role === 'founder' && !!feedbackId,
    staleTime: 15000,
    retry: 1,
  });
}

export function useRunShadowRepro(feedbackId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation<ShadowBugReproductionResponse, Error, string | null | undefined>({
    mutationFn: (targetUrl) => runFeedbackShadowReproduction(feedbackId!, targetUrl),
    onSuccess: (data) => {
      queryClient.setQueryData(['shadow-repro', 'feedback', feedbackId], {
        has_reproduction: true,
        reproduction: data,
      });
    },
  });
}

export function useVerifyFeedbackFix(feedbackId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation<FixVerifyResponse, Error, FixVerifyPayload | undefined>({
    mutationFn: (payload) => verifyFeedbackFix(feedbackId!, payload || {}),
    onSuccess: (data) => {
      if (data.status_updated) {
        queryClient.invalidateQueries({ queryKey: ['founder', 'feedback'] });
        queryClient.invalidateQueries({ queryKey: ['founder', 'feedback', 'detail', feedbackId] });
      }
    },
  });
}
