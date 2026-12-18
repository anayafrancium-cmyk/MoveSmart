import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, Send, MapPin, ArrowRight, AlertCircle } from 'lucide-react';
import { transitApi } from '../../services/api';
import { AssistantResponse, RoutePlanPayload, TransportStop } from '../../types/transit';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { AlertBanner } from '../common/AlertBanner';

interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  response?: AssistantResponse;
}

const EXAMPLE_PROMPTS = [
  'I want to travel from Liberty Market to PU New Campus. I have a budget of 100 rupees and prefer fewer transfers.',
  'What is the fastest way from Anarkali to DHA Phase 5 under 150 PKR?',
  'Take me from Gulberg to Emporium Mall with minimal walking.',
];

interface AiAssistantPanelProps {
  onApplyRouteToPlanner?: (payload: RoutePlanPayload, result: AssistantResponse['routeResult']) => void;
}

export function AiAssistantPanel({ onApplyRouteToPlanner }: AiAssistantPanelProps) {
  const navigate = useNavigate();
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [selectedOriginClarification, setSelectedOriginClarification] = useState<string>('');
  const [selectedDestClarification, setSelectedDestClarification] = useState<string>('');

  const sendMessage = async (
    messageText: string,
    clarificationContext?: Record<string, unknown>
  ) => {
    if (!messageText.trim()) return;
    setError(null);
    setLoading(true);

    const userTurnId = `u_${Date.now()}`;
    setTurns((prev) => [...prev, { id: userTurnId, role: 'user', text: messageText }]);

    try {
      const res = await transitApi.askAssistant({
        message: messageText,
        clarificationContext,
      });

      setTurns((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: res.message,
          response: res,
        },
      ]);

      if (res.status === 'needs_clarification' && res.clarification) {
        if (res.clarification.field === 'destination' && res.clarification.originCandidates[0]) {
          setSelectedOriginClarification(res.clarification.originCandidates[0].id);
        } else {
          setSelectedOriginClarification('');
        }
        if (res.clarification.field === 'origin' && res.clarification.destinationCandidates[0]) {
          setSelectedDestClarification(res.clarification.destinationCandidates[0].id);
        } else {
          setSelectedDestClarification('');
        }
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to reach the AI assistant. Please try the structured Journey Planner.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const msg = input.trim();
    if (!msg) return;
    setInput('');
    sendMessage(msg);
  };

  const handleClarifySubmit = (lastTurn: ChatTurn) => {
    if (!lastTurn.response) return;
    const ext = lastTurn.response.extractedConstraints;
    const originId =
      selectedOriginClarification ||
      (lastTurn.response.clarification?.originCandidates.length === 1
        ? lastTurn.response.clarification.originCandidates[0].id
        : '');
    const destId =
      selectedDestClarification ||
      (lastTurn.response.clarification?.destinationCandidates.length === 1
        ? lastTurn.response.clarification.destinationCandidates[0].id
        : '');

    if (!originId || !destId) return;

    sendMessage(`Selected clarified stops for route calculation`, {
      originStopId: originId,
      destinationStopId: destId,
      maxBudgetPkr: ext.maxBudgetPkr,
      maxDurationMinutes: ext.maxDurationMinutes,
      maxWalkingDistanceKm: ext.maxWalkingDistanceKm,
      maxTransfers: ext.maxTransfers,
      allowedModes: ext.allowedModes,
      priority: ext.priority,
    });
  };

  const handleOpenInPlanner = (res: AssistantResponse) => {
    if (!res.routeResult) return;
    const payload: RoutePlanPayload = {
      originStopId: res.routeResult.originStop.id,
      destinationStopId: res.routeResult.destinationStop.id,
      maxBudgetPkr: res.extractedConstraints.maxBudgetPkr,
      maxDurationMinutes: res.extractedConstraints.maxDurationMinutes,
      maxWalkingDistanceKm: res.extractedConstraints.maxWalkingDistanceKm,
      maxTransfers: res.extractedConstraints.maxTransfers,
      allowedModes: res.extractedConstraints.allowedModes,
      priority: res.extractedConstraints.priority,
    };

    if (onApplyRouteToPlanner) {
      onApplyRouteToPlanner(payload, res.routeResult);
    } else {
      navigate('/planner', { state: { prefillPayload: payload, prefillResult: res.routeResult } });
    }
  };

  return (
    <div className="flex flex-col rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-200 bg-slate-50/70 px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-700 text-white">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-navy-900">MoveSmart AI Travel Assistant</h2>
              <p className="text-xs text-navy-600">
                Powered by Gemini for language understanding & explanations; routes are always calculated
                deterministically by our backend engine.
              </p>
            </div>
          </div>
          <Badge tone="navy">Zero Hallucinated Fares</Badge>
        </div>
      </div>

      {/* Example prompts */}
      {turns.length === 0 && (
        <div className="border-b border-slate-100 p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-navy-600">
            Try an example request
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {EXAMPLE_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => sendMessage(prompt)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs text-navy-800 transition-colors hover:border-teal-400 hover:bg-teal-50/60"
              >
                “{prompt}”
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Conversation feed */}
      <div className="max-h-[480px] min-h-[220px] space-y-4 overflow-y-auto p-5">
        {turns.length === 0 && (
          <p className="text-sm text-navy-500">
            Describe where you want to go, your budget in PKR, transfer preferences, or walking limits.
          </p>
        )}

        {turns.map((turn) => {
          if (turn.role === 'user') {
            return (
              <div key={turn.id} className="flex justify-end">
                <div className="max-w-xl rounded-2xl rounded-br-sm bg-navy-900 px-4 py-2.5 text-sm text-white">
                  {turn.text}
                </div>
              </div>
            );
          }

          const res = turn.response;
          return (
            <div key={turn.id} className="space-y-3">
              <div className="max-w-2xl rounded-2xl rounded-bl-sm border border-slate-200 bg-slate-50 p-4 text-sm text-navy-900">
                <div className="mb-2 flex items-center gap-2">
                  <Badge tone={res?.explanationSource === 'gemini' ? 'teal' : 'amber'}>
                    {res?.explanationSource === 'gemini'
                      ? 'Gemini Explanation (Route-Grounded)'
                      : 'Deterministic Fallback'}
                  </Badge>
                  {res?.extractedConstraints.maxBudgetPkr !== undefined && (
                    <Badge tone="slate">Max PKR {res.extractedConstraints.maxBudgetPkr}</Badge>
                  )}
                  {res?.extractedConstraints.maxTransfers !== undefined && (
                    <Badge tone="slate">Max {res.extractedConstraints.maxTransfers} transfer(s)</Badge>
                  )}
                </div>

                <p className="whitespace-pre-line leading-relaxed">{turn.text}</p>

                {/* Clarification selector */}
                {res?.status === 'needs_clarification' && res.clarification && (
                  <div className="mt-4 space-y-3 rounded-xl border border-amber-200 bg-white p-3.5">
                    {(res.clarification.field === 'origin' ||
                      res.clarification.field === 'both') && (
                      <div>
                        <p className="text-xs font-semibold text-navy-800">
                          Select Origin Stop:
                        </p>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {res.clarification.originCandidates.map((stop: TransportStop) => (
                            <button
                              key={stop.id}
                              type="button"
                              onClick={() => setSelectedOriginClarification(stop.id)}
                              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium ${
                                selectedOriginClarification === stop.id
                                  ? 'border-teal-600 bg-teal-50 text-teal-900'
                                  : 'border-slate-200 bg-slate-50 text-navy-800 hover:bg-slate-100'
                              }`}
                            >
                              <MapPin className="h-3 w-3" />
                              {stop.name} ({stop.area})
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {(res.clarification.field === 'destination' ||
                      res.clarification.field === 'both') && (
                      <div>
                        <p className="text-xs font-semibold text-navy-800">
                          Select Destination Stop:
                        </p>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {res.clarification.destinationCandidates.map((stop: TransportStop) => (
                            <button
                              key={stop.id}
                              type="button"
                              onClick={() => setSelectedDestClarification(stop.id)}
                              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium ${
                                selectedDestClarification === stop.id
                                  ? 'border-teal-600 bg-teal-50 text-teal-900'
                                  : 'border-slate-200 bg-slate-50 text-navy-800 hover:bg-slate-100'
                              }`}
                            >
                              <MapPin className="h-3 w-3" />
                              {stop.name} ({stop.area})
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <Button
                      type="button"
                      size="sm"
                      disabled={
                        loading ||
                        (!selectedOriginClarification &&
                          res.clarification.originCandidates.length > 1) ||
                        (!selectedDestClarification &&
                          res.clarification.destinationCandidates.length > 1)
                      }
                      onClick={() => handleClarifySubmit(turn)}
                    >
                      Calculate Route with Selected Stops
                    </Button>
                  </div>
                )}

                {res?.status === 'ai_unavailable' && (
                  <div className="mt-3">
                    <Button type="button" size="sm" variant="outline" onClick={() => navigate('/planner')}>
                      Open Structured Journey Planner
                    </Button>
                  </div>
                )}

                {/* Quick computed route summary cards */}
                {res?.routeResult && res.routeResult.feasibleCandidateCount > 0 && (
                  <div className="mt-4 space-y-2.5 rounded-xl border border-slate-200 bg-white p-3.5">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      {(['cheapest', 'fastest', 'balanced'] as const).map((cat) => {
                        const r = res.routeResult!.alternatives[cat];
                        if (!r) return null;
                        return (
                          <div key={cat} className="rounded-lg border border-slate-100 bg-slate-50 p-2.5 text-xs">
                            <div className="font-bold capitalize text-navy-900">{cat}</div>
                            <div className="mt-1 font-semibold text-teal-700">
                              PKR {r.totalFarePkr} · {r.totalDurationMinutes} min
                            </div>
                            <div className="text-[11px] text-navy-600">
                              {r.transferCount} transfer(s) · {r.walkingDistanceKm} km walk
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="primary"
                      onClick={() => handleOpenInPlanner(res)}
                    >
                      Inspect Full Breakdown & Interactive Map
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {loading && (
          <div className="flex items-center gap-2 text-xs font-medium text-navy-600">
            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-teal-700 border-t-transparent" />
            Understanding your request & computing routes…
          </div>
        )}
      </div>

      {error && (
        <div className="px-5 pb-3">
          <AlertBanner tone="error">
            <div className="flex items-center justify-between gap-2">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => navigate('/planner')}
                className="font-semibold underline shrink-0"
              >
                Use Planner
              </button>
            </div>
          </AlertBanner>
        </div>
      )}

      {/* Input form */}
      <form onSubmit={handleSubmit} className="border-t border-slate-200 p-4">
        <div className="flex gap-2">
          <label htmlFor="assistant-input" className="sr-only">
            Ask MoveSmart AI Assistant
          </label>
          <input
            id="assistant-input"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={loading}
            placeholder="e.g. From Liberty Market to PU New Campus under 100 PKR..."
            className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-navy-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
          />
          <Button type="submit" disabled={loading || !input.trim()}>
            <Send className="h-4 w-4" />
            <span className="hidden sm:inline">Ask</span>
          </Button>
        </div>
        <p className="mt-2 flex items-center gap-1 text-[11px] text-navy-500">
          <AlertCircle className="h-3 w-3" />
          If AI is unavailable, you can always use the deterministic Journey Planner directly.
        </p>
      </form>
    </div>
  );
}
