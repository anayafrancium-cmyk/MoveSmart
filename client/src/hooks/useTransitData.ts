import { useQuery } from '@tanstack/react-query';
import { transitApi } from '../services/api';

export function useStopsQuery() {
  return useQuery({
    queryKey: ['stops'],
    queryFn: () => transitApi.getStops(),
    staleTime: 5 * 60 * 1000,
  });
}

export function useModesQuery() {
  return useQuery({
    queryKey: ['modes'],
    queryFn: () => transitApi.getModes(),
    staleTime: 10 * 60 * 1000,
  });
}

export function useJourneysQuery() {
  return useQuery({
    queryKey: ['journeys'],
    queryFn: () => transitApi.listJourneys(),
  });
}

export function useReportsQuery(filters?: { status?: string; category?: string }) {
  return useQuery({
    queryKey: ['reports', filters ?? {}],
    queryFn: () => transitApi.listReports(filters),
  });
}

export function useFeedbackQuery() {
  return useQuery({
    queryKey: ['feedback'],
    queryFn: () => transitApi.listFeedback(),
  });
}
