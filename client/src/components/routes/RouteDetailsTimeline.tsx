import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Clock,
  Footprints,
  Info,
  Play,
  ShieldAlert,
  TrainFront,
} from 'lucide-react';
import { clsx } from 'clsx';
import { ComputedRoute } from '../../types/transit';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { AlertBanner } from '../common/AlertBanner';

interface RouteDetailsTimelineProps {
  route: ComputedRoute;
  onStartJourney: (route: ComputedRoute) => void;
  isStartingJourney?: boolean;
}

export function RouteDetailsTimeline({
  route,
  onStartJourney,
  isStartingJourney = false,
}: RouteDetailsTimelineProps) {
  const [expandedSeq, setExpandedSeq] = useState<number | null>(null);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="teal">{route.categoryLabel}</Badge>
            <span className="text-xs font-medium text-navy-500">
              {route.segments.length} {route.segments.length === 1 ? 'segment' : 'segments'}
            </span>
          </div>
          <h3 className="mt-1.5 text-lg font-bold text-navy-900">
            {route.originStop.name} → {route.destinationStop.name}
          </h3>
        </div>

        <Button
          type="button"
          onClick={() => onStartJourney(route)}
          loading={isStartingJourney}
        >
          <Play className="h-4 w-4" />
          Start Tracking Journey
        </Button>
      </div>

      {/* Verified & unverified disruption notices */}
      {route.verifiedDisruptions.length > 0 && (
        <AlertBanner tone="warning" title="Verified Disruption Notice" className="mt-4">
          <ul className="list-disc pl-4 space-y-1">
            {route.verifiedDisruptions.map((d) => (
              <li key={d.id}>
                <span className="font-semibold capitalize">{d.category.replace('_', ' ')}:</span>{' '}
                {d.description}
              </li>
            ))}
          </ul>
        </AlertBanner>
      )}

      {route.communityAdvisories.length > 0 && (
        <AlertBanner tone="info" title="Unverified Community Advisories" className="mt-4">
          <p className="mb-1 text-[11px]">
            These community reports are unverified and do not automatically block routes:
          </p>
          <ul className="list-disc pl-4 space-y-1">
            {route.communityAdvisories.map((d) => (
              <li key={d.id}>
                <span className="font-semibold capitalize">{d.category.replace('_', ' ')}:</span>{' '}
                {d.description}
              </li>
            ))}
          </ul>
        </AlertBanner>
      )}

      {route.balancedScoreDetails && (
        <div className="mt-4 rounded-xl border border-teal-100 bg-teal-50/50 p-3 text-xs text-teal-950">
          <div className="font-semibold">
            Balanced Ranking Score: {route.balancedScoreDetails.normalizedScore}
          </div>
          <p className="mt-0.5 text-teal-900/90">{route.balancedScoreDetails.methodologyNote}</p>
        </div>
      )}

      {/* Chronological segment timeline */}
      <ol className="mt-6 space-y-4">
        {route.segments.map((seg, idx) => {
          const isWalk = seg.mode.code === 'walking';
          const isExpanded = expandedSeq === seg.sequence;
          const isLast = idx === route.segments.length - 1;

          return (
            <li key={seg.connectionId} className="relative pl-8">
              {/* Vertical connector line */}
              {!isLast && (
                <span
                  aria-hidden="true"
                  className={clsx(
                    'absolute left-[11px] top-7 h-[calc(100%+0.5rem)] w-0.5',
                    isWalk ? 'border-l-2 border-dashed border-slate-400 bg-transparent' : 'bg-slate-200'
                  )}
                  style={!isWalk ? { backgroundColor: seg.mode.colorHex } : undefined}
                />
              )}

              {/* Step node */}
              <span
                className="absolute left-0 top-1.5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white text-white shadow-sm"
                style={{ backgroundColor: seg.mode.colorHex }}
              >
                {isWalk ? <Footprints className="h-3 w-3" /> : <TrainFront className="h-3 w-3" />}
              </span>

              <div
                className={clsx(
                  'rounded-xl border p-4 transition-colors',
                  isWalk ? 'border-dashed border-slate-300 bg-slate-50/70' : 'border-slate-200 bg-white'
                )}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold text-white"
                        style={{ backgroundColor: seg.mode.colorHex }}
                      >
                        {seg.mode.name}
                      </span>
                      {seg.isTransfer && <Badge tone="amber">Transfer</Badge>}
                      <span className="text-xs font-medium text-navy-500">{seg.routeLabel}</span>
                    </div>
                    <h4 className="mt-1.5 text-sm font-bold text-navy-900">
                      {seg.fromStop.name} → {seg.toStop.name}
                    </h4>
                    <p className="mt-0.5 text-xs text-navy-600">{seg.instruction}</p>
                  </div>

                  <div className="text-right text-xs">
                    <div className="font-bold text-navy-900">PKR {seg.farePkr}</div>
                    <div className="font-semibold text-teal-700">
                      {seg.totalSegmentDurationMinutes} min
                    </div>
                    <div className="text-navy-500">{seg.distanceKm} km</div>
                  </div>
                </div>

                {/* Duration breakdown */}
                <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-navy-600">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3 text-slate-400" />
                    Travel: {seg.travelDurationMinutes}m
                  </span>
                  {seg.waitingDurationMinutes > 0 && (
                    <span>Wait: {seg.waitingDurationMinutes}m</span>
                  )}
                  {seg.transferDurationMinutes > 0 && (
                    <span>Transfer: {seg.transferDurationMinutes}m</span>
                  )}
                  <span className="capitalize">Path: {seg.geometryType}</span>

                  <button
                    type="button"
                    onClick={() => setExpandedSeq(isExpanded ? null : seg.sequence)}
                    className="ml-auto inline-flex items-center gap-1 font-semibold text-teal-700 hover:underline"
                  >
                    {isExpanded ? (
                      <>
                        Hide context <ChevronUp className="h-3.5 w-3.5" />
                      </>
                    ) : (
                      <>
                        Stop context & provenance <ChevronDown className="h-3.5 w-3.5" />
                      </>
                    )}
                  </button>
                </div>

                {isExpanded && (
                  <div className="mt-3 grid grid-cols-1 gap-3 border-t border-slate-200/80 pt-3 text-xs sm:grid-cols-2">
                    <div className="rounded-lg bg-slate-50 p-2.5">
                      <p className="font-semibold text-navy-800">Origin Stop Context: {seg.fromStop.name}</p>
                      <p className="mt-1 text-navy-600">
                        <span className="font-medium">Lighting:</span> {seg.fromStop.lightingInfo}
                      </p>
                      <p className="text-navy-600">
                        <span className="font-medium">Accessibility:</span> {seg.fromStop.accessibilityInfo}
                      </p>
                    </div>
                    <div className="rounded-lg bg-slate-50 p-2.5">
                      <p className="font-semibold text-navy-800">Destination Stop Context: {seg.toStop.name}</p>
                      <p className="mt-1 text-navy-600">
                        <span className="font-medium">Lighting:</span> {seg.toStop.lightingInfo}
                      </p>
                      <p className="text-navy-600">
                        <span className="font-medium">Accessibility:</span> {seg.toStop.accessibilityInfo}
                      </p>
                    </div>
                    <div className="sm:col-span-2 flex items-center gap-1.5 text-[11px] text-navy-500">
                      <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span>
                        Source: {seg.dataSource} ({seg.verificationStatus}). MoveSmart does not provide
                        neighbourhood safety guarantees.
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      {/* Totals reconciliation bar */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs">
        <div className="flex items-center gap-2 font-medium text-navy-700">
          <Info className="h-4 w-4 text-teal-700" />
          <span>Segment Totals Reconciled:</span>
        </div>
        <div className="flex flex-wrap gap-4 font-bold text-navy-900">
          <span>Fare: PKR {route.totalFarePkr}</span>
          <span>Duration: {route.totalDurationMinutes} min</span>
          <span>Walk: {route.walkingDistanceKm} km</span>
          <span>Distance: {route.totalDistanceKm} km</span>
          <span>Transfers: {route.transferCount}</span>
        </div>
      </div>

      <p className="mt-3 text-[11px] text-navy-500">{route.dataDisclaimer}</p>
    </div>
  );
}
