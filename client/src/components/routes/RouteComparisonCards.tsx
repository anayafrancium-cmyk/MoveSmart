import { Clock, Coins, Footprints, Repeat, ArrowRight, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { clsx } from 'clsx';
import { ComputedRoute, RouteCategory, RouteComputationResult } from '../../types/transit';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';

interface RouteComparisonCardsProps {
  result: RouteComputationResult;
  selectedCategory: RouteCategory;
  onSelectCategory: (category: RouteCategory) => void;
  onInspectRoute: (category: RouteCategory) => void;
}

const categoryMeta: Record<
  RouteCategory,
  { title: string; subtitle: string; tone: 'emerald' | 'teal' | 'navy' }
> = {
  cheapest: {
    title: 'Cheapest',
    subtitle: 'Lowest estimated total fare',
    tone: 'emerald',
  },
  fastest: {
    title: 'Fastest',
    subtitle: 'Lowest estimated total duration',
    tone: 'navy',
  },
  balanced: {
    title: 'Balanced',
    subtitle: 'Weighted trade-off (fare, time, transfers, walk)',
    tone: 'teal',
  },
};

function formatTime(iso: string | null): string {
  if (!iso) return 'N/A';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'N/A';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function RouteComparisonCards({
  result,
  selectedCategory,
  onSelectCategory,
  onInspectRoute,
}: RouteComparisonCardsProps) {
  const categories: RouteCategory[] = ['cheapest', 'fastest', 'balanced'];

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      {categories.map((cat) => {
        const route: ComputedRoute | null = result.alternatives[cat];
        const meta = categoryMeta[cat];
        const isSelected = selectedCategory === cat;

        if (!route) {
          return (
            <div
              key={cat}
              className="flex flex-col justify-between rounded-2xl border border-dashed border-slate-300 bg-white p-5"
            >
              <div>
                <Badge tone="slate">{meta.title}</Badge>
                <h3 className="mt-3 text-base font-bold text-navy-900">No feasible {cat} route</h3>
                <p className="mt-1 text-xs text-navy-600">
                  No route satisfied your active constraints for this category.
                </p>
              </div>
              {result.rejectedReasons[0] && (
                <p className="mt-4 rounded-xl bg-slate-50 p-2.5 text-[11px] text-navy-600">
                  {result.rejectedReasons[0]}
                </p>
              )}
            </div>
          );
        }

        const isPreferred = result.preferredPriority === cat;

        return (
          <div
            key={cat}
            onClick={() => onSelectCategory(cat)}
            className={clsx(
              'group flex cursor-pointer flex-col justify-between rounded-2xl border bg-white p-5 transition-all',
              isSelected
                ? 'border-teal-600 ring-2 ring-teal-500/25 shadow-md'
                : 'border-slate-200 hover:border-slate-300 shadow-sm'
            )}
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone={meta.tone}>{meta.title}</Badge>
                    {isPreferred && <Badge tone="amber">Preferred</Badge>}
                    {isSelected && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Selected
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-navy-500">{meta.subtitle}</p>
                </div>
              </div>

              {/* Headline metrics */}
              <div className="mt-4 flex items-baseline justify-between border-b border-slate-100 pb-3">
                <div>
                  <span className="text-2xl font-extrabold text-navy-900">
                    PKR {route.totalFarePkr}
                  </span>
                  <span className="ml-1 text-xs text-navy-500">est.</span>
                </div>
                <div className="text-right">
                  <span className="text-xl font-bold text-teal-700">
                    {route.totalDurationMinutes} min
                  </span>
                  {route.estimatedArrivalTime && (
                    <div className="text-[11px] text-navy-500">
                      Est. arrival ~{formatTime(route.estimatedArrivalTime)}
                    </div>
                  )}
                </div>
              </div>

              {/* Origin -> Destination */}
              <div className="mt-3 flex items-center gap-1.5 text-xs font-medium text-navy-700">
                <span className="truncate">{route.originStop.name}</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span className="truncate">{route.destinationStop.name}</span>
              </div>

              {/* Secondary metrics */}
              <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2.5 text-xs">
                <div className="flex items-center gap-1.5 text-navy-700">
                  <Repeat className="h-3.5 w-3.5 text-navy-500" />
                  <span>
                    {route.transferCount} {route.transferCount === 1 ? 'transfer' : 'transfers'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-navy-700">
                  <Footprints className="h-3.5 w-3.5 text-navy-500" />
                  <span>{route.walkingDistanceKm} km walk</span>
                </div>
                <div className="flex items-center gap-1.5 text-navy-700">
                  <Coins className="h-3.5 w-3.5 text-navy-500" />
                  <span>{route.totalDistanceKm} km</span>
                </div>
              </div>

              {/* Modes involved */}
              <div className="mt-3 flex flex-wrap gap-1.5">
                {route.modesUsed.map((mode) => (
                  <span
                    key={mode.code}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-navy-800"
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: mode.colorHex }}
                    />
                    {mode.name}
                  </span>
                ))}
              </div>

              {/* Deadline notice if set */}
              {route.latestDepartureTime && (
                <div
                  className={clsx(
                    'mt-3 flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-medium',
                    route.deadlineStatus === 'high_risk'
                      ? 'bg-amber-50 text-amber-900'
                      : 'bg-teal-50 text-teal-900'
                  )}
                >
                  <Clock className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    Est. latest departure: {formatTime(route.latestDepartureTime)} (
                    {route.deadlineStatus === 'high_risk' ? 'High Risk' : 'Feasible'})
                  </span>
                </div>
              )}

              {(route.verifiedDisruptions.length > 0 || route.communityAdvisories.length > 0) && (
                <div className="mt-2.5 flex items-center gap-1.5 text-[11px] text-amber-700">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {route.verifiedDisruptions.length > 0
                      ? `${route.verifiedDisruptions.length} verified disruption(s)`
                      : `${route.communityAdvisories.length} unverified advisory note(s)`}
                  </span>
                </div>
              )}
            </div>

            <div className="mt-4 border-t border-slate-100 pt-3">
              <p className="mb-3 text-[10px] leading-snug text-navy-500">
                Demonstration estimate — not an official schedule.
              </p>
              <Button
                type="button"
                variant={isSelected ? 'primary' : 'outline'}
                size="sm"
                className="w-full"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectCategory(cat);
                  onInspectRoute(cat);
                }}
              >
                {isSelected ? 'Inspect Full Route Details' : 'Select & Inspect Route'}
              </Button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
