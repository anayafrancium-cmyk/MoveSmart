import { transitRepository } from '../repositories/transitRepository.js';
import { RouteComputationResult, RouteConstraints, TransportStop } from '../types/transit.js';
import { GeminiService, geminiService } from './geminiService.js';
import { routingService } from './routingService.js';
import { matchStopByName } from './stopMatcher.js';

export interface AssistantClarificationContext {
  originStopId?: string;
  destinationStopId?: string;
  maxBudgetPkr?: number;
  maxDurationMinutes?: number;
  maxWalkingDistanceKm?: number;
  maxTransfers?: number;
  allowedModes?: string[];
  priority?: 'cheapest' | 'fastest' | 'balanced';
}

export interface AssistantResponse {
  status: 'completed' | 'needs_clarification' | 'ai_unavailable';
  message: string;
  explanationSource: 'gemini' | 'fallback';
  extractedConstraints: {
    originText?: string | null;
    destinationText?: string | null;
    maxBudgetPkr?: number;
    maxDurationMinutes?: number;
    maxWalkingDistanceKm?: number;
    maxTransfers?: number;
    allowedModes?: string[];
    priority: 'cheapest' | 'fastest' | 'balanced';
  };
  clarification?: {
    field: 'origin' | 'destination' | 'both';
    originCandidates: TransportStop[];
    destinationCandidates: TransportStop[];
  };
  routeResult?: RouteComputationResult;
}

export async function handleAssistantQuery(
  params: {
    message: string;
    clarificationContext?: AssistantClarificationContext;
  },
  deps?: {
    gemini?: GeminiService;
    getStops?: () => Promise<TransportStop[]>;
    planJourney?: (constraints: RouteConstraints) => Promise<RouteComputationResult>;
  }
): Promise<AssistantResponse> {
  const ai = deps?.gemini ?? geminiService;
  const stops = deps?.getStops ? await deps.getStops() : await transitRepository.getAllActiveStops();
  const planFn = deps?.planJourney ?? ((c: RouteConstraints) => routingService.planJourney(c));

  const ctx = params.clarificationContext ?? {};
  let originStop: TransportStop | null = ctx.originStopId
    ? stops.find((s) => s.id === ctx.originStopId) ?? null
    : null;
  let destinationStop: TransportStop | null = ctx.destinationStopId
    ? stops.find((s) => s.id === ctx.destinationStopId) ?? null
    : null;

  let extractedPriority: 'cheapest' | 'fastest' | 'balanced' = ctx.priority ?? 'balanced';
  let maxBudgetPkr = ctx.maxBudgetPkr;
  let maxDurationMinutes = ctx.maxDurationMinutes;
  let maxWalkingDistanceKm = ctx.maxWalkingDistanceKm;
  let maxTransfers = ctx.maxTransfers;
  let allowedModes = ctx.allowedModes;
  let originText: string | null | undefined = null;
  let destinationText: string | null | undefined = null;

  // Run Gemini extraction unless both stops are already resolved in clarificationContext
  if (!originStop || !destinationStop) {
    const extraction = await ai.extractTravelIntent(
      params.message,
      stops.map((s) => `${s.name} (${s.area})`)
    );

    if (!extraction.ok) {
      // Deterministic heuristic fallback when Gemini is unavailable
      const fallbackFromTo = params.message.match(/from\s+(.+?)\s+to\s+([^.,;!?]+)/i);
      if (fallbackFromTo) {
        originText = fallbackFromTo[1].trim();
        destinationText = fallbackFromTo[2].trim();
      } else {
        return {
          status: 'ai_unavailable',
          message:
            'The AI assistant is temporarily unavailable or could not parse your request. Please use the structured Journey Planner form to select your stops directly.',
          explanationSource: 'fallback',
          extractedConstraints: {
            priority: extractedPriority,
            maxBudgetPkr,
            maxDurationMinutes,
            maxWalkingDistanceKm,
            maxTransfers,
            allowedModes,
          },
          clarification: {
            field: 'both',
            originCandidates: stops.slice(0, 6),
            destinationCandidates: stops.slice(0, 6),
          },
        };
      }
    } else {
      const intent = extraction.intent;
      originText = intent.originText;
      destinationText = intent.destinationText;
      maxBudgetPkr = maxBudgetPkr ?? intent.maxBudgetPkr ?? undefined;
      maxDurationMinutes = maxDurationMinutes ?? intent.maxDurationMinutes ?? undefined;
      maxWalkingDistanceKm = maxWalkingDistanceKm ?? intent.maxWalkingDistanceKm ?? undefined;
      maxTransfers = maxTransfers ?? intent.maxTransfers ?? undefined;
      allowedModes = allowedModes ?? intent.allowedModes ?? undefined;
      extractedPriority = ctx.priority ?? intent.priority ?? 'balanced';
    }
  }

  let originCandidates: TransportStop[] = [];
  let destinationCandidates: TransportStop[] = [];

  if (!originStop) {
    const match = matchStopByName(originText, stops);
    if (match.status === 'matched' && match.matchedStop) {
      originStop = match.matchedStop;
    } else {
      originCandidates = match.candidates.length > 0 ? match.candidates : stops.slice(0, 6);
    }
  }

  if (!destinationStop) {
    const match = matchStopByName(destinationText, stops);
    if (match.status === 'matched' && match.matchedStop) {
      destinationStop = match.matchedStop;
    } else {
      destinationCandidates = match.candidates.length > 0 ? match.candidates : stops.slice(0, 6);
    }
  }

  if (!originStop || !destinationStop) {
    const missingField: 'origin' | 'destination' | 'both' =
      !originStop && !destinationStop ? 'both' : !originStop ? 'origin' : 'destination';

    const promptParts: string[] = [];
    if (!originStop) {
      promptParts.push(
        originText
          ? `I found multiple or unclear stop matches for origin "${originText}". Please select the exact starting stop below.`
          : 'Please select your starting stop below.'
      );
    }
    if (!destinationStop) {
      promptParts.push(
        destinationText
          ? `I found multiple or unclear stop matches for destination "${destinationText}". Please select the exact destination stop below.`
          : 'Please select your destination stop below.'
      );
    }

    return {
      status: 'needs_clarification',
      message: promptParts.join(' '),
      explanationSource: 'fallback',
      extractedConstraints: {
        originText,
        destinationText,
        maxBudgetPkr,
        maxDurationMinutes,
        maxWalkingDistanceKm,
        maxTransfers,
        allowedModes,
        priority: extractedPriority,
      },
      clarification: {
        field: missingField,
        originCandidates: originStop ? [originStop] : originCandidates,
        destinationCandidates: destinationStop ? [destinationStop] : destinationCandidates,
      },
    };
  }

  // Deterministic backend routing
  const routeResult = await planFn({
    originStopId: originStop.id,
    destinationStopId: destinationStop.id,
    maxBudgetPkr,
    maxDurationMinutes,
    maxWalkingDistanceKm,
    maxTransfers,
    allowedModes,
    priority: extractedPriority,
  });

  const { explanation, source } = await ai.explainComputedRoutes(params.message, routeResult);

  return {
    status: 'completed',
    message: explanation,
    explanationSource: source,
    extractedConstraints: {
      originText: originStop.name,
      destinationText: destinationStop.name,
      maxBudgetPkr,
      maxDurationMinutes,
      maxWalkingDistanceKm,
      maxTransfers,
      allowedModes,
      priority: extractedPriority,
    },
    routeResult,
  };
}
