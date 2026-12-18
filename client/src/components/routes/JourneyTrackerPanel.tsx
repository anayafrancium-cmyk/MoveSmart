import { useEffect, useState } from 'react';
import { CheckCircle2, Navigation, Square, Timer, XCircle } from 'lucide-react';
import { JourneyRecord } from '../../types/transit';
import { transitApi } from '../../services/api';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { AlertBanner } from '../common/AlertBanner';

interface JourneyTrackerPanelProps {
  journey: JourneyRecord;
  onJourneyEnded: (updated: JourneyRecord) => void;
}

function formatElapsed(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function JourneyTrackerPanel({ journey, onJourneyEnded }: JourneyTrackerPanelProps) {
  const [elapsedSeconds, setElapsedSeconds] = useState(() =>
    Math.max(0, Math.floor((Date.now() - Date.parse(journey.startedAt)) / 1000))
  );
  const [ending, setEnding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [locationNote, setLocationNote] = useState<string | null>(null);

  useEffect(() => {
    if (journey.journeyStatus !== 'in_progress') return;
    const id = window.setInterval(() => {
      setElapsedSeconds(Math.max(0, Math.floor((Date.now() - Date.parse(journey.startedAt)) / 1000)));
    }, 1000);
    return () => window.clearInterval(id);
  }, [journey.journeyStatus, journey.startedAt]);

  const handleFinish = async (status: 'completed' | 'cancelled') => {
    setEnding(true);
    setError(null);
    try {
      const actualMins = Math.max(0, Math.round(elapsedSeconds / 60));
      const res = await transitApi.endJourney(journey.id, {
        status,
        actualDurationMinutes: actualMins,
      });
      onJourneyEnded(res.journey);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update journey status');
    } finally {
      setEnding(false);
    }
  };

  const handleCheckLocation = () => {
    setLocationNote(null);
    if (!('geolocation' in navigator)) {
      setLocationNote('Geolocation is unavailable in this browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const nearby = await transitApi.findNearbyStops(
            pos.coords.latitude,
            pos.coords.longitude,
            1
          );
          const closest = nearby.nearbyStops[0];
          if (closest) {
            setLocationNote(
              `Current nearest stop: ${closest.stop.name} (~${closest.straightLineDistanceKm} km straight-line). Checked once on request; not tracked in background.`
            );
          }
        } catch {
          setLocationNote(
            `Current position read (${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}). Not stored on server.`
          );
        }
      },
      () => {
        setLocationNote('Location permission denied or unavailable.');
      }
    );
  };

  return (
    <div className="rounded-2xl border border-teal-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Badge tone={journey.journeyStatus === 'in_progress' ? 'teal' : journey.journeyStatus === 'completed' ? 'emerald' : 'slate'}>
              {journey.journeyStatus === 'in_progress'
                ? 'Active Journey'
                : journey.journeyStatus === 'completed'
                  ? 'Completed'
                  : 'Cancelled'}
            </Badge>
            <Badge tone="navy" className="capitalize">
              {journey.routeCategory}
            </Badge>
          </div>
          <h3 className="mt-1.5 text-lg font-bold text-navy-900">
            {journey.originLabel} → {journey.destinationLabel}
          </h3>
        </div>

        {journey.journeyStatus === 'in_progress' ? (
          <div className="flex items-center gap-2 rounded-xl bg-navy-900 px-4 py-2 text-white">
            <Timer className="h-4 w-4 text-teal-400" />
            <span className="font-mono text-lg font-bold">{formatElapsed(elapsedSeconds)}</span>
          </div>
        ) : (
          <div className="text-right text-sm">
            <div className="font-bold text-navy-900">
              Actual: {journey.actualDurationMinutes ?? 0} min
            </div>
            <div className="text-xs text-navy-500">
              Estimated: {journey.estimatedDurationMinutes} min · PKR {journey.estimatedFarePkr}
            </div>
          </div>
        )}
      </div>

      {error && (
        <AlertBanner tone="error" className="mt-3">
          {error}
        </AlertBanner>
      )}

      {journey.journeyStatus === 'in_progress' && (
        <>
          <p className="mt-3 text-xs text-navy-600">
            Timer updates while this tracking view is open. Background GPS tracking is not performed
            by web browsers.
          </p>

          {locationNote && (
            <AlertBanner tone="info" className="mt-3">
              {locationNote}
            </AlertBanner>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant="primary"
              loading={ending}
              onClick={() => handleFinish('completed')}
            >
              <CheckCircle2 className="h-4 w-4" />
              Complete Journey
            </Button>
            <Button
              type="button"
              variant="outline"
              loading={ending}
              onClick={() => handleFinish('cancelled')}
            >
              <XCircle className="h-4 w-4" />
              Cancel
            </Button>
            <Button type="button" variant="ghost" onClick={handleCheckLocation}>
              <Navigation className="h-4 w-4" />
              Check Nearest Stop (Optional GPS)
            </Button>
          </div>
        </>
      )}

      {journey.journeyStatus === 'completed' && (
        <div className="mt-3 flex items-center gap-2 text-xs font-medium text-emerald-700">
          <Square className="h-3.5 w-3.5 fill-current" />
          Journey finished at{' '}
          {journey.completedAt ? new Date(journey.completedAt).toLocaleTimeString() : 'now'}. You
          can log actual fare/duration feedback below.
        </div>
      )}
    </div>
  );
}
