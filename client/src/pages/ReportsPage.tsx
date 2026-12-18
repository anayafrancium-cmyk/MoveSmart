import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { useModesQuery, useReportsQuery, useStopsQuery } from '../hooks/useTransitData';
import { ReportForm, ReportList } from '../components/reports/ReportsSection';
import { EmptyState, Skeleton } from '../components/common/StateBlocks';
import { AlertBanner } from '../components/common/AlertBanner';

export function ReportsPage() {
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<string>('');

  const modesQuery = useModesQuery();
  const stopsQuery = useStopsQuery();
  const reportsQuery = useReportsQuery({
    ...(statusFilter ? { status: statusFilter } : {}),
    ...(categoryFilter ? { category: categoryFilter } : {}),
  });

  const modes = modesQuery.data?.modes ?? [];
  const stops = stopsQuery.data?.stops ?? [];
  const reports = reportsQuery.data?.reports ?? [];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-navy-900 sm:text-3xl">
          Community Disruption Reports
        </h1>
        <p className="mt-1 text-sm text-navy-600">
          View active non-expired service advisories or submit a new disruption report. Unverified
          reports never automatically block routes.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <ReportForm
            modes={modes}
            stops={stops}
            onSubmitted={() => reportsQuery.refetch()}
          />
        </div>

        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <h2 className="text-base font-bold text-navy-900">
              Active Reports ({reports.length})
            </h2>
            <div className="flex flex-wrap gap-2">
              <select
                aria-label="Filter by verification status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs text-navy-800"
              >
                <option value="">All active statuses</option>
                <option value="pending">Pending (Unverified)</option>
                <option value="verified">Verified</option>
              </select>

              <select
                aria-label="Filter by category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs text-navy-800"
              >
                <option value="">All categories</option>
                <option value="service_disruption">Service disruption</option>
                <option value="route_closure">Route closure</option>
                <option value="unusual_delay">Unusual delay</option>
                <option value="crowding">Crowding</option>
                <option value="accessibility_issue">Accessibility issue</option>
                <option value="other">Other</option>
              </select>
            </div>
          </div>

          {reportsQuery.isError && (
            <AlertBanner tone="error">Unable to load community reports from backend.</AlertBanner>
          )}

          {reportsQuery.isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-28 w-full" />
              <Skeleton className="h-28 w-full" />
            </div>
          ) : reports.length === 0 ? (
            <EmptyState
              icon={<AlertTriangle className="h-6 w-6" />}
              title="No active disruption reports"
              description="There are no non-expired reports matching your current filters."
            />
          ) : (
            <ReportList reports={reports} onModerated={() => reportsQuery.refetch()} />
          )}
        </div>
      </div>
    </div>
  );
}
