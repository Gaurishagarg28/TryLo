/**
 * TanStack Query hooks for Tester Task Execution and Feedback Submission
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getCampaignTasks,
  updateTaskProgress,
  listTesterTasks,
  submitCampaignFeedback,
  listMyFeedback,
  getFeedbackDetail,
  type CampaignTasksResponse,
  type TaskProgressResponse,
  type TaskProgressUpdateRequest,
  type FeedbackCreateRequest,
} from '../api/tasks';

export function useTesterTasks() {
  return useQuery({
    queryKey: ['tester-tasks'],
    queryFn: listTesterTasks,
  });
}

export function useCampaignTasks(campaignId: string | undefined) {
  return useQuery({
    queryKey: ['campaign-tasks', campaignId],
    queryFn: () => getCampaignTasks(campaignId!),
    enabled: Boolean(campaignId),
  });
}

function recomputeTaskSummary(tasks: CampaignTasksResponse['tasks']) {
  const completed_tasks = tasks.filter((t) => t.status === 'completed').length;
  const in_progress_tasks = tasks.filter((t) => t.status === 'in_progress').length;
  const overdue_tasks_count = tasks.filter((t) => Boolean(t.is_overdue)).length;
  return {
    completed_tasks,
    in_progress_tasks,
    overdue_tasks_count,
    is_overdue: overdue_tasks_count > 0,
  };
}

export function useUpdateTaskProgress(campaignId: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation<
    TaskProgressResponse,
    Error,
    { taskId: string; payload: TaskProgressUpdateRequest },
    { previous?: CampaignTasksResponse }
  >({
    mutationFn: ({ taskId, payload }) => updateTaskProgress(campaignId!, taskId, payload),
    onMutate: async ({ taskId, payload }) => {
      await queryClient.cancelQueries({ queryKey: ['campaign-tasks', campaignId] });
      const previous = queryClient.getQueryData<CampaignTasksResponse>(['campaign-tasks', campaignId]);

      if (previous) {
        const nowIso = new Date().toISOString();
        const nextTasks = previous.tasks.map((t) => {
          if (t.id !== taskId) return t;
          const nextCompletedAt =
            payload.status === 'completed' ? t.completed_at || nowIso : null;
          return {
            ...t,
            status: payload.status,
            completion_note: payload.completion_note ?? null,
            completed_at: nextCompletedAt,
            updated_at: nowIso,
            is_overdue: payload.status === 'completed' ? false : t.is_overdue,
          };
        });
        queryClient.setQueryData<CampaignTasksResponse>(['campaign-tasks', campaignId], {
          ...previous,
          ...recomputeTaskSummary(nextTasks),
          tasks: nextTasks,
        });
      }

      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(['campaign-tasks', campaignId], context.previous);
      }
    },
    onSuccess: (updatedProgress) => {
      queryClient.setQueryData<CampaignTasksResponse>(['campaign-tasks', campaignId], (current) => {
        if (!current) return current;
        const nextTasks = current.tasks.map((t) =>
          t.id === updatedProgress.task_id
            ? {
                ...t,
                status: updatedProgress.status,
                completion_note: updatedProgress.completion_note ?? null,
                completed_at: updatedProgress.completed_at ?? null,
                updated_at: updatedProgress.updated_at,
                submitted_late: updatedProgress.submitted_late ?? t.submitted_late,
                is_overdue: updatedProgress.status === 'completed' ? false : t.is_overdue,
              }
            : t
        );
        return {
          ...current,
          ...recomputeTaskSummary(nextTasks),
          tasks: nextTasks,
        };
      });
      queryClient.invalidateQueries({ queryKey: ['tester-tasks'] });
    },
  });
}

export function useSubmitFeedback(campaignId: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: FeedbackCreateRequest) => submitCampaignFeedback(campaignId!, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tester-feedback'] });
      queryClient.invalidateQueries({ queryKey: ['campaign-tasks', campaignId] });
    },
  });
}

export function useMyFeedback(campaignId?: string, feedbackType?: string) {
  return useQuery({
    queryKey: ['tester-feedback', campaignId, feedbackType],
    queryFn: () => listMyFeedback(campaignId, feedbackType),
  });
}

export function useFeedbackDetail(feedbackId: string | undefined) {
  return useQuery({
    queryKey: ['feedback-detail', feedbackId],
    queryFn: () => getFeedbackDetail(feedbackId!),
    enabled: Boolean(feedbackId),
  });
}
