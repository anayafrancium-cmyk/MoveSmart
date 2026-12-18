import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Route as RouteIcon, AlertCircle } from 'lucide-react';
import { useModesQuery, useStopsQuery } from '../hooks/useTransitData';
import { transitApi } from '../services/api';
import {
  ComputedRoute,
  RouteCategory,
  RouteComputationResult,
  RoutePlanPayload,
} from '../types/transit';
import { JourneyPlannerForm } from '../components/planner/JourneyPlannerForm';
import { RouteComparisonCards } from '../components/routes/RouteComparisonCards';
import { RouteDetailsTimeline } from '../components/routes/RouteDetailsTimeline';
import { TransitMap } from '../components/map/TransitMap';
import { AlertBanner } from '../components/common/AlertBanner';
import { EmptyState, Skeleton } from '../components/common/StateBlocks';

interface LocationState {
  prefillPayload?: RoutePlanPayload;
  prefillResult?: RouteComputationResult;
  autoRun?: boolean;
}

export function PlannerPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const navState = (location.state as LocationState | null) ?? null;

  const stopsQuery = useStopsQuery();
  const modesQuery = useModesQuery();
  const stops = stopsQuery.data?.stops ?? [];
  const modes = modesQuery.data?.modes ?? [];

  const [lastPayload, setLastPayload] = useState<RoutePlanPayload | undefined>(
    navState?.prefillPayload
  );
  const [routeResult, setRouteResult] = useState<RouteComputationResult | null>(
    navState?.prefillResult ?? null
  );
  const [selectedCategory, setSelectedCategory] = useState<RouteCategory>('balanced');
  const [planning, setPlanning] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);
  const [startingJourney, setStartingJourney] = useState(false);
  const [journeyError, setJourneyError] = useState<string | null>(null);

  const detailsRef = useRef<HTMLDivElement>(null);

  const runPlan = async (payload: RoutePlanPayload) => {
    setLastPayload(payload);
    setPlanning(true);
    setPlanError(null);
    try {
      const res = await transitApi.planRoutes(payload);
      setRouteResult(res);

      // Select user's preferred priority if feasible, else first feasible option
      const pref = res.preferredPriority;
      if (res.alternatives[pref]) {
        setSelectedCategory(pref);
      } else if (res.alternatives.balanced) {
        setSelectedCategory('balanced');
      } else if (res.alternatives.fastest) {
        setSelectedCategory('fastest');
      } else if (res.alternatives.cheapest) {
        setSelectedCategory('cheapest');
      }
    } catch (err) {
      setPlanError(err instanceof Error ? err.message : 'Unable to compute routes');
    } finally {
      setPlanning(false);
    }
  };

  useEffect(() => {
    if (navState?.autoRun && navState.prefillPayload) {
      runPlan(navState.prefillPayload);
    }
    // Only run once on mount if navigated with autoRun
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeRoute: ComputedRoute | null = routeResult
    ? routeResult.alternatives[selectedCategory]
    : null;

  const availableCategories: RouteCategory[] = routeResult
    ? (['cheapest', 'fastest', 'balanced'] as RouteCategory[]).filter(
        (cat) => routeResult.alternatives[cat] !== null
      )
    : [];

  const handleStartJourney = async (route: ComputedRoute) => {
    setStartingJourney(true);
    setJourneyError(null);
    try {
      const res = await transitApi.startJourney({
        originStopId: route.originStop.id,
        destinationStopId: route.destinationStop.id,
        originLabel: route.originStop.name,
        destinationLabel: route.destinationStop.name,
        routeCategory: route.category,
        constraints: (lastPayload as unknown as Record<string, unknown>) ?? {},
        selectedRoute: route,
        estimatedDurationMinutes: route.totalDurationMinutes,
        estimatedFarePkr: route.totalFarePkr,
      });
      navigate('/journeys', { state: { startedJourneyId: res.journey.id } });
    } catch (err) {
      setJourneyError(err instanceof Error ? err.message : 'Could not start journey tracking');
    } finally {
      setStartingJourney(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900 sm:text-3xl">
            Multi-Modal Journey Planner
          </h1>
          <p className="mt-1 text-sm text-navy-600">
            Configure your stops, budget, walking limits, transfers, and optional deadline.
          </p>
        </div>
      </div>

      {stopsQuery.isError && (
        <AlertBanner tone="error" title="Could not load transit stops">
          Unable to connect to the MoveSmart backend API. Please verify the server and PostgreSQL
          database are running.
        </AlertBanner>
      )}

      <JourneyPlannerForm
        stops={stops}
        modes={modes}
        isLoadingStops={stopsQuery.isLoading || modesQuery.isLoading}
        isSubmitting={planning}
        initialValues={lastPayload}
        onSubmitPlan={runPlan}
      />

      {planError && <AlertBanner tone="error">{planError}</AlertBanner>}
      {journeyError && <AlertBanner tone="error">{journeyError}</AlertBanner>}

      {planning && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <Skeleton className="h-64 w-full rounded-2xl" />
          <Skeleton className="h-64 w-full rounded-2xl" />
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
      )}

      {!planning && routeResult && routeResult.sameOriginDestination && (
        <EmptyState
          icon={<RouteIcon className="h-6 w-6" />}
          title="Origin and destination are the same stop"
          description={`Both stops are set to ${routeResult.originStop.name}. Select a different destination to plan a journey.`}
        />
      )}

      {!planning &&
        routeResult &&
        !routeResult.sameOriginDestination &&
        routeResult.feasibleCandidateCount === 0 && (
          <EmptyState
            icon={<AlertCircle className="h-6 w-6 text-amber-600" />}
            title="No feasible routes found"
            description={
              routeResult.rejectedReasons.join(' • ') ||
              'Try increasing your budget, max duration, walking distance, transfers, or enabling more transit modes.'
            }
          />
        )}

      {!planning && routeResult && routeResult.feasibleCandidateCount > 0 && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-navy-900">
              Route Alternatives ({routeResult.feasibleCandidateCount} feasible path
              {routeResult.feasibleCandidateCount === 1 ? '' : 's'} evaluated)
            </h2>
            {routeResult.excludedByVerifiedClosures > 0 && (
              <span className="text-xs font-medium text-amber-700">
                {routeResult.excludedByVerifiedClosures} connection(s) excluded due to verified route
                closure reports.
              </span>
            )}
          </div>

          <RouteComparisonCards
            result={routeResult}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            onInspectRoute={(cat) => {
              setSelectedCategory(cat);
              detailsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
          />

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12" ref={detailsRef}>
            <div className="lg:col-span-7">
              {activeRoute ? (
                <RouteDetailsTimeline
                  route={activeRoute}
                  onStartJourney={handleStartJourney}
                  isStartingJourney={startingJourney}
                />
              ) : (
                <EmptyState
                  title="Select an available route alternative"
                  description="Choose one of the feasible alternatives above to inspect its step-by-step timeline."
                />
              )}
            </div>

            <div className="lg:col-span-5">
              <div className="lg:sticky lg:top-20">
                <TransitMap
                  route={activeRoute}
                  stops={stops}
                  availableCategories={availableCategories}
                  selectedCategory={selectedCategory}
                  onSelectCategory={setSelectedCategory}
                  heightClass="h-[460px]"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {!planning && !routeResult && !stopsQuery.isLoading && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <EmptyState
              icon={<RouteIcon className="h-6 w-6" />}
              title="Ready to compute your journey"
              description="Pick your origin and destination stops above and click Find Routes to compare Cheapest, Fastest, and Balanced multi-modal journeys."
            />
          </div>
          <div className="lg:col-span-7">
            <TransitMap stops={stops} heightClass="h-[380px]" />
          </div>
        </div>
      )}
    </div>
  );
}
