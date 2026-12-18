import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, MapPin } from 'lucide-react';
import { useFeedbackQuery, useJourneysQuery, useModesQuery } from '../hooks/useTransitData';
import { JourneyTrackerPanel } from '../components/routes/JourneyTrackerPanel';
import { FeedbackForm } from '../components/feedback/FeedbackForm';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { EmptyState, Skeleton } from '../components/common/StateBlocks';
import { AlertBanner } from '../components/common/AlertBanner';

export function JourneysPage() {
  const journeysQuery = useJourneysQuery();
  const modesQuery = useModesQuery();
  const feedbackQuery = useFeedbackQuery();

  const journeys = journeysQuery.data?.journeys ?? [];
  const modes = modesQuery.data?.modes ?? [];
  const observations = feedbackQuery.data?.observations ?? [];

  const activeJourney = journeys.find((j) => j.journeyStatus === 'in_progress') ?? null;
  const [selectedFeedbackJourneyId, setSelectedFeedbackJourneyId] = useState<string | undefined>(
    undefined
  );

  const selectedFeedbackJourney =
    journeys.find((j) => j.id === selectedFeedbackJourneyId) ?? journeys[0];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900 sm:text-3xl">
            Journey Tracking & History
          </h1>
          <p className="mt-1 text-sm text-navy-600">
            Track active commutes, record actual durations, and log fare/duration observations.
          </p>
        </div>
        <Link to="/planner">
          <Button variant="outline">Plan a New Journey</Button>
        </Link>
      </div>

      {journeysQuery.isError && (
        <AlertBanner tone="error">
          Unable to load journey history. Check that the backend and PostgreSQL are connected.
        </AlertBanner>
      )}

      {activeJourney && (
        <JourneyTrackerPanel
          journey={activeJourney}
          onJourneyEnded={() => {
            journeysQuery.refetch();
          }}
        />
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Journey history */}
        <div className="lg:col-span-7 space-y-4">
          <h2 className="text-lg font-bold text-navy-900">Your Recorded Journeys</h2>

          {journeysQuery.isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          ) : journeys.length === 0 ? (
            <EmptyState
              icon={<MapPin className="h-6 w-6" />}
              title="No journeys recorded yet"
              description="Plan a route in the Journey Planner and click Start Tracking Journey to log elapsed time and outcomes."
              action={
                <Link to="/planner">
                  <Button size="sm">Open Journey Planner</Button>
                </Link>
              }
            />
          ) : (
            <div className="space-y-3">
              {journeys.map((j) => (
                <div
                  key={j.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge
                        tone={
                          j.journeyStatus === 'in_progress'
                            ? 'teal'
                            : j.journeyStatus === 'completed'
                              ? 'emerald'
                              : 'slate'
                        }
                      >
                        {j.journeyStatus.replace('_', ' ')}
                      </Badge>
                      <Badge tone="navy" className="capitalize">
                        {j.routeCategory}
                      </Badge>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs text-navy-500">
                      <Clock className="h-3.5 w-3.5" />
                      {new Date(j.startedAt).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>

                  <h3 className="mt-2 text-base font-bold text-navy-900">
                    {j.originLabel} → {j.destinationLabel}
                  </h3>

                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-navy-600">
                    <span>
                      Est. Fare: <strong>PKR {j.estimatedFarePkr}</strong> · Est. Duration:{' '}
                      <strong>{j.estimatedDurationMinutes} min</strong>
                      {j.actualDurationMinutes !== null && (
                        <>
                          {' '}
                          · Actual: <strong>{j.actualDurationMinutes} min</strong>
                        </>
                      )}
                    </span>

                    <button
                      type="button"
                      onClick={() => setSelectedFeedbackJourneyId(j.id)}
                      className="font-semibold text-teal-700 hover:underline"
                    >
                      Log feedback for this trip
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Feedback Form + Recent Community Observations */}
        <div className="lg:col-span-5 space-y-6">
          <FeedbackForm
            key={selectedFeedbackJourney?.id ?? 'default'}
            modes={modes}
            journeyId={selectedFeedbackJourney?.id}
            defaultEstimatedFare={selectedFeedbackJourney?.estimatedFarePkr ?? 0}
            defaultEstimatedDuration={selectedFeedbackJourney?.estimatedDurationMinutes ?? 0}
            onSubmitted={() => feedbackQuery.refetch()}
          />

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="text-sm font-bold text-navy-900">
              Recent Commuter Observations (Unverified)
            </h3>
            <p className="mt-0.5 text-[11px] text-navy-500">
              Stored separately from verified transit schedules.
            </p>
            <div className="mt-3 space-y-2.5">
              {observations.length === 0 ? (
                <p className="text-xs text-navy-500">No feedback observations submitted yet.</p>
              ) : (
                observations.slice(0, 5).map((obs) => (
                  <div key={obs.id} className="rounded-xl bg-slate-50 p-3 text-xs">
                    <div className="flex items-center justify-between font-semibold text-navy-800">
                      <span>{obs.modeName}</span>
                      <span>
                        PKR {obs.actualFarePkr} (est {obs.estimatedFarePkr}) ·{' '}
                        {obs.actualDurationMinutes}m (est {obs.estimatedDurationMinutes}m)
                      </span>
                    </div>
                    {obs.comments && <p className="mt-1 text-navy-600">{obs.comments}</p>}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
