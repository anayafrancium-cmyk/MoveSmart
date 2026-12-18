import { useNavigate, Link } from 'react-router-dom';
import {
  ArrowRight,
  Compass,
  Coins,
  Clock,
  Scale,
  Sparkles,
  ShieldCheck,
  MapPin,
  Layers,
} from 'lucide-react';
import { useModesQuery, useStopsQuery } from '../hooks/useTransitData';
import { JourneyPlannerForm } from '../components/planner/JourneyPlannerForm';
import { TransitMap } from '../components/map/TransitMap';
import { RoutePlanPayload } from '../types/transit';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Skeleton } from '../components/common/StateBlocks';

export function HomePage() {
  const navigate = useNavigate();
  const stopsQuery = useStopsQuery();
  const modesQuery = useModesQuery();

  const stops = stopsQuery.data?.stops ?? [];
  const modes = modesQuery.data?.modes ?? [];

  const handleQuickPlan = (payload: RoutePlanPayload) => {
    navigate('/planner', { state: { prefillPayload: payload, autoRun: true } });
  };

  return (
    <div>
      {/* Hero section */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7 space-y-5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="teal">Lahore Multi-Modal Mobility</Badge>
                <Badge tone="amber">Demonstration Transit Dataset</Badge>
              </div>

              <h1 className="text-3xl font-extrabold tracking-tight text-navy-900 sm:text-5xl leading-[1.12]">
                Plan smarter public transit across{' '}
                <span className="text-teal-700">Lahore</span> — compare cost, speed, and transfers.
              </h1>

              <p className="max-w-2xl text-base text-navy-600 sm:text-lg leading-relaxed">
                MoveSmart combines Walking, Orange Line Metro Train, Metrobus, Electric Buses, Feeder
                shuttles, and Local buses into transparent <strong>Cheapest</strong>,{' '}
                <strong>Fastest</strong>, and <strong>Balanced</strong> route recommendations—backed by
                a deterministic graph engine and Gemini natural-language assistance.
              </p>

              <div className="flex flex-wrap gap-3 pt-1">
                <Link to="/planner">
                  <Button size="lg">
                    Open Full Planner
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link to="/assistant">
                  <Button size="lg" variant="outline">
                    <Sparkles className="h-4 w-4 text-teal-700" />
                    Ask AI Travel Assistant
                  </Button>
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5">
              {stopsQuery.isLoading ? (
                <Skeleton className="h-[340px] w-full rounded-2xl" />
              ) : (
                <TransitMap stops={stops} heightClass="h-[340px]" />
              )}
            </div>
          </div>

          {/* Embedded working Journey Planner */}
          <div className="mt-10">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold uppercase tracking-wider text-navy-700">
                Quick Journey Search
              </h2>
              <span className="text-xs text-navy-500">
                {stops.length} active Lahore demonstration stops loaded
              </span>
            </div>
            <JourneyPlannerForm
              stops={stops}
              modes={modes}
              isLoadingStops={stopsQuery.isLoading || modesQuery.isLoading}
              compact
              onSubmitPlan={handleQuickPlan}
            />
          </div>
        </div>
      </section>

      {/* Supported Modes Strip */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-2xl font-bold text-navy-900">Supported Transportation Modes</h2>
            <p className="mt-1 text-sm text-navy-600">
              Filter any combination of modes in the planner to match your comfort and budget.
            </p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {modesQuery.isLoading
            ? Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-24 w-full" />)
            : modes.map((mode) => (
                <div
                  key={mode.id}
                  className="flex items-start gap-3.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <span
                    className="mt-1 h-4 w-4 shrink-0 rounded-full ring-4 ring-slate-100"
                    style={{ backgroundColor: mode.colorHex }}
                  />
                  <div>
                    <h3 className="text-sm font-bold text-navy-900">{mode.name}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-navy-600">{mode.description}</p>
                  </div>
                </div>
              ))}
        </div>
      </section>

      {/* Feature Highlights */}
      <section className="border-y border-slate-200 bg-white py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold text-navy-900">Built for Clarity and Trust</h2>
            <p className="mt-1 text-sm text-navy-600">
              Every fare, transfer, and duration comes from PostgreSQL and our deterministic graph
              router—never invented by an LLM.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800">
                <Coins className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-bold text-navy-900">
                Cheapest, Fastest & Balanced
              </h3>
              <p className="mt-1.5 text-sm text-navy-600">
                Compare three transparent alternatives side-by-side with exact segment-level fare,
                waiting, transfer, and walking breakdowns.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-100 text-teal-800">
                <Sparkles className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-bold text-navy-900">
                Grounded Gemini AI Assistant
              </h3>
              <p className="mt-1.5 text-sm text-navy-600">
                Ask in natural language, clarify ambiguous stops interactively, and get clear
                explanations grounded strictly in computed routes.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-100 text-navy-800">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-bold text-navy-900">
                Honest Provenance & Moderation
              </h3>
              <p className="mt-1.5 text-sm text-navy-600">
                Community disruption reports remain unverified until moderated, and schematic map
                lines are openly disclosed where road geometry is unavailable.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <h2 className="text-2xl font-bold text-navy-900">How MoveSmart Works</h2>
        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
          {[
            {
              step: '01',
              icon: MapPin,
              title: 'Choose Stops & Constraints',
              desc: 'Select origin and destination stops from PostgreSQL, or describe your trip to the AI assistant with budget, transfer, and deadline limits.',
            },
            {
              step: '02',
              icon: Layers,
              title: 'Compare Multi-Modal Options',
              desc: 'Our backend graph engine filters constraints and ranks Cheapest, Fastest, and Balanced journeys with exact segment totals.',
            },
            {
              step: '03',
              icon: Clock,
              title: 'Track & Share Observations',
              desc: 'Follow your route on the map, track actual journey time, submit fare/duration feedback, or report disruptions.',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.step} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold tracking-widest text-teal-700">
                    STEP {item.step}
                  </span>
                  <Icon className="h-5 w-5 text-navy-500" />
                </div>
                <h3 className="mt-3 text-base font-bold text-navy-900">{item.title}</h3>
                <p className="mt-1.5 text-sm text-navy-600">{item.desc}</p>
              </div>
            );
          })}
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-navy-900 p-6 text-white">
          <div className="flex items-center gap-3">
            <Compass className="h-7 w-7 text-teal-400 shrink-0" />
            <div>
              <h3 className="text-lg font-bold">Ready to test a Lahore multi-modal commute?</h3>
              <p className="text-xs text-slate-300">
                Try Liberty Market → PU New Campus or Anarkali → DHA Phase 5.
              </p>
            </div>
          </div>
          <div className="flex gap-3">
            <Link to="/planner">
              <Button>
                Plan a Journey
                <Scale className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
