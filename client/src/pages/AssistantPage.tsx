import { AiAssistantPanel } from '../components/assistant/AiAssistantPanel';
import { AlertBanner } from '../components/common/AlertBanner';

export function AssistantPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-navy-900 sm:text-3xl">
          AI Travel Assistant
        </h1>
        <p className="mt-1 text-sm text-navy-600">
          Describe your commute in plain English. Gemini extracts your preferences, clarifies
          ambiguous Lahore stops, and explains the deterministic routes computed by MoveSmart.
        </p>
      </div>

      <AlertBanner tone="info" title="AI Grounding Guarantee">
        Gemini never invents fares, stop IDs, coordinates, or live arrival times. All route
        calculations come directly from the MoveSmart PostgreSQL transit graph.
      </AlertBanner>

      <AiAssistantPanel />
    </div>
  );
}
