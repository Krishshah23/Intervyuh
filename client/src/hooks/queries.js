import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchConfig } from '../services/configService';
import {
  createInterview,
  deleteInterview,
  fetchInsights,
  fetchInterview,
  fetchInterviews,
  reanalyzeInterview,
  updateChecklist,
  updateInterview,
} from '../services/interviewService';
import {
  fetchApplication,
  fetchApplications,
  generatePrepQuestions,
  updateApplication,
} from '../services/applicationService';
import {
  createQuestion,
  deleteQuestion,
  fetchQuestions,
  generateModelAnswer,
  reviewQuestion,
  updateQuestion,
} from '../services/questionService';

export const keys = {
  config: ['config'],
  insights: ['insights'],
  interviewLists: ['interviews', 'list'],
  interviews: (params) => ['interviews', 'list', params],
  interview: (id) => ['interviews', 'detail', id],
  applications: ['applications', 'list'],
  application: (id) => ['applications', 'detail', id],
  questionLists: ['questions', 'list'],
  questions: (params) => ['questions', 'list', params],
};

/**
 * Interviews feed insights, applications and the question bank, so a change
 * to one makes the others stale. Refetching all user data is cheap here.
 */
function invalidateUserData(queryClient) {
  return queryClient.invalidateQueries({ predicate: (query) => query.queryKey[0] !== 'config' });
}

// ---- Config ----

export function useConfig() {
  return useQuery({
    queryKey: keys.config,
    queryFn: ({ signal }) => fetchConfig(signal),
    staleTime: Infinity,
  });
}

/** True when the server has Claude enabled. False while loading or on error. */
export function useAiEnabled() {
  return useConfig().data?.aiEnabled === true;
}

// ---- Interviews ----

export function useInterviews(params, options = {}) {
  return useQuery({
    queryKey: keys.interviews(params),
    queryFn: ({ signal }) => fetchInterviews(params, signal),
    placeholderData: keepPreviousData,
    ...options,
  });
}

export function useInterview(id) {
  return useQuery({
    queryKey: keys.interview(id),
    queryFn: ({ signal }) => fetchInterview(id, signal),
    enabled: Boolean(id),
    // Poll while Claude is analysing the reflection in the background.
    refetchInterval: (query) => (query.state.data?.interview?.analysis?.status === 'pending' ? 2500 : false),
  });
}

export function useInsights() {
  return useQuery({ queryKey: keys.insights, queryFn: ({ signal }) => fetchInsights(signal) });
}

export function useCreateInterview() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createInterview,
    onSuccess: () => invalidateUserData(queryClient),
  });
}

export function useUpdateInterview(id) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => updateInterview(id, payload),
    onSuccess: () => invalidateUserData(queryClient),
  });
}

export function useDeleteInterview() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteInterview,
    onSuccess: (_data, id) => {
      queryClient.removeQueries({ queryKey: keys.interview(id) });
      return invalidateUserData(queryClient);
    },
  });
}

export function useReanalyzeInterview(id) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => reanalyzeInterview(id),
    onSuccess: (data) => queryClient.setQueryData(keys.interview(id), data),
  });
}

/** Ticks a checklist item instantly and rolls back if the server refuses. */
export function useChecklist(id) {
  const queryClient = useQueryClient();
  const key = keys.interview(id);
  return useMutation({
    mutationFn: ({ item, done }) => updateChecklist(id, item, done),
    onMutate: async ({ item, done }) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData(key);
      queryClient.setQueryData(key, (old) => {
        if (!old) return old;
        const current = new Set(old.interview.checklist ?? []);
        if (done) current.add(item);
        else current.delete(item);
        return { ...old, interview: { ...old.interview, checklist: [...current] } };
      });
      return { previous };
    },
    onError: (_error, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: keys.interviewLists }),
  });
}

// ---- Applications ----

export function useApplications() {
  return useQuery({ queryKey: keys.applications, queryFn: ({ signal }) => fetchApplications(signal) });
}

export function useApplication(id) {
  return useQuery({
    queryKey: keys.application(id),
    queryFn: ({ signal }) => fetchApplication(id, signal),
    enabled: Boolean(id),
  });
}

export function useUpdateApplication(id) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => updateApplication(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: keys.application(id) });
      queryClient.invalidateQueries({ queryKey: keys.applications });
    },
  });
}

export function useGeneratePrepQuestions(id) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => generatePrepQuestions(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: keys.application(id) });
      queryClient.invalidateQueries({ queryKey: ['questions'] });
      queryClient.invalidateQueries({ queryKey: keys.insights });
    },
  });
}

// ---- Question bank ----

export function useQuestions(params = {}) {
  return useQuery({
    queryKey: keys.questions(params),
    queryFn: ({ signal }) => fetchQuestions(params, signal),
    placeholderData: keepPreviousData,
  });
}

function useQuestionMutation(mutationFn) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['questions'] });
      queryClient.invalidateQueries({ queryKey: ['applications'] });
      queryClient.invalidateQueries({ queryKey: keys.insights });
    },
  });
}

export const useCreateQuestion = () => useQuestionMutation(createQuestion);
export const useUpdateQuestion = () => useQuestionMutation(({ id, ...payload }) => updateQuestion(id, payload));
export const useDeleteQuestion = () => useQuestionMutation(deleteQuestion);
export const useGenerateModelAnswer = () => useQuestionMutation(generateModelAnswer);

/** Reviews don't refetch the due list right away, so the session isn't reshuffled mid-way. */
export function useReviewQuestion() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, grade }) => reviewQuestion(id, grade),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: keys.insights });
      queryClient.invalidateQueries({ queryKey: ['questions'], refetchType: 'none' });
    },
  });
}
