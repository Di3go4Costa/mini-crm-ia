import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CampaignSource, InteractionType, Lead, LeadDetail, NewLead, Stage } from '../types';
import { api } from './client';

export interface LeadFilters {
  source: CampaignSource | '';
  minScore: number;
  search: string;
}

const toQuery = (params: Record<string, string | number>) => {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== '' && v !== 0) q.set(k, String(v));
  return q.toString();
};
export { toQuery };

export const useLeads = (filters: LeadFilters) =>
  useQuery({
    queryKey: ['leads', filters],
    queryFn: () => api<Lead[]>(`/leads?${toQuery({ ...filters })}`),
    placeholderData: (previous) => previous,
  });

export const useLead = (id: string) =>
  useQuery({ queryKey: ['lead', id], queryFn: () => api<LeadDetail>(`/leads/${id}`) });

function useRefresh() {
  const qc = useQueryClient();
  return () =>
    Promise.all(['leads', 'lead', 'funnel'].map((key) => qc.invalidateQueries({ queryKey: [key] })));
}

export function useMoveStage() {
  const qc = useQueryClient();
  const refresh = useRefresh();
  const setStage = (id: string, stage: Stage) =>
    qc.setQueriesData<Lead[]>({ queryKey: ['leads'] }, (list) =>
      list?.map((l) => (l.id === id ? { ...l, stage } : l)),
    );
  return useMutation({
    mutationKey: ['move-stage'],
    scope: { id: 'move-stage' }, // los movimientos se envían en orden
    mutationFn: (v: { id: string; from: Stage; to: Stage }) =>
      api<Lead>(`/leads/${v.id}/stage`, 'PATCH', { stage: v.to, expectedStage: v.from }),
    onMutate: async (v) => {
      await qc.cancelQueries({ queryKey: ['leads'] });
      setStage(v.id, v.to); // actualización optimista
    },
    onError: (_error, v) => setStage(v.id, v.from), // rollback solo de este lead
    onSettled: () => {
      if (qc.isMutating({ mutationKey: ['move-stage'] }) === 1) return refresh();
    },
  });
}

export function useAddEvent(id: string) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (type: InteractionType) => api<Lead>(`/leads/${id}/events`, 'POST', { type }),
    onSuccess: refresh,
  });
}

export function useCreateLead() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: (lead: NewLead) => api<Lead>('/leads', 'POST', lead), onSuccess: refresh });
}

export function useSendEmail(id: string) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (mail: { subject: string; body: string }) =>
      api<{ sent: boolean; mode: string }>(`/leads/${id}/send-email`, 'POST', mail),
    onSuccess: refresh,
  });
}
