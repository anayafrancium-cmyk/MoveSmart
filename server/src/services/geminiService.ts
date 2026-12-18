import { GoogleGenAI, Schema, Type } from '@google/genai';
import { z } from 'zod';
import { env } from '../config/env.js';
import { ComputedRoute, RouteComputationResult } from '../types/transit.js';
import { logger } from '../utils/logger.js';

export const ALLOWED_MODE_CODES = [
  'walking',
  'orange_line',
  'metrobus',
  'electric_bus',
  'feeder_bus',
  'local_bus',
] as const;

export const extractedIntentSchema = z.object({
  originText: z.string().trim().max(160).nullable().optional(),
  destinationText: z.string().trim().max(160).nullable().optional(),
  maxBudgetPkr: z.number().min(0).max(10000).nullable().optional(),
  maxDurationMinutes: z.number().int().min(1).max(600).nullable().optional(),
  maxWalkingDistanceKm: z.number().min(0).max(30).nullable().optional(),
  maxTransfers: z.number().int().min(0).max(10).nullable().optional(),
  allowedModes: z.array(z.enum(ALLOWED_MODE_CODES)).nullable().optional(),
  priority: z.enum(['cheapest', 'fastest', 'balanced']).nullable().optional(),
  arrivalDeadlineHint: z.string().trim().max(80).nullable().optional(),
  clarificationNeeded: z.boolean().default(false),
  clarificationMessage: z.string().trim().max(300).nullable().optional(),
});

export type ExtractedTravelIntent = z.infer<typeof extractedIntentSchema>;

export const reportClassificationSchema = z.object({
  category: z.enum([
    'service_disruption',
    'route_closure',
    'unusual_delay',
    'crowding',
    'accessibility_issue',
    'other',
  ]),
  reasoning: z.string().trim().max(200),
});

export type ReportClassificationResult = z.infer<typeof reportClassificationSchema>;

export interface GeminiClientAdapter {
  generateText(params: {
    model: string;
    systemInstruction: string;
    prompt: string;
    responseSchema?: Schema;
    responseMimeType?: string;
    temperature?: number;
  }): Promise<string>;
}

function createSdkAdapter(apiKey: string): GeminiClientAdapter {
  const ai = new GoogleGenAI({ apiKey });
  return {
    async generateText(params) {
      const response = await ai.models.generateContent({
        model: params.model,
        contents: params.prompt,
        config: {
          systemInstruction: params.systemInstruction,
          temperature: params.temperature ?? 0.1,
          ...(params.responseMimeType ? { responseMimeType: params.responseMimeType } : {}),
          ...(params.responseSchema ? { responseSchema: params.responseSchema } : {}),
        },
      });
      return response.text ?? '';
    },
  };
}

const intentResponseSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    originText: {
      type: Type.STRING,
      nullable: true,
      description: 'Origin location name mentioned by user, or null if not stated.',
    },
    destinationText: {
      type: Type.STRING,
      nullable: true,
      description: 'Destination location name mentioned by user, or null if not stated.',
    },
    maxBudgetPkr: {
      type: Type.NUMBER,
      nullable: true,
      description: 'Maximum fare budget in PKR if specified, otherwise null.',
    },
    maxDurationMinutes: {
      type: Type.INTEGER,
      nullable: true,
      description: 'Maximum total journey duration in minutes if specified, otherwise null.',
    },
    maxWalkingDistanceKm: {
      type: Type.NUMBER,
      nullable: true,
      description: 'Maximum walking distance in kilometers if specified, otherwise null.',
    },
    maxTransfers: {
      type: Type.INTEGER,
      nullable: true,
      description: 'Maximum number of transit transfers if specified, otherwise null.',
    },
    allowedModes: {
      type: Type.ARRAY,
      nullable: true,
      items: {
        type: Type.STRING,
        enum: [...ALLOWED_MODE_CODES],
      },
      description: 'List of allowed transport mode codes if restricted by user, otherwise null.',
    },
    priority: {
      type: Type.STRING,
      nullable: true,
      enum: ['cheapest', 'fastest', 'balanced'],
      description: 'User optimization priority: cheapest, fastest, or balanced.',
    },
    arrivalDeadlineHint: {
      type: Type.STRING,
      nullable: true,
      description: 'Any arrival time mention such as "5:00 PM", or null.',
    },
    clarificationNeeded: {
      type: Type.BOOLEAN,
      description: 'True if origin or destination is missing or completely unclear.',
    },
    clarificationMessage: {
      type: Type.STRING,
      nullable: true,
      description: 'Short helpful question if clarificationNeeded is true.',
    },
  },
  required: ['clarificationNeeded'],
};

const classificationResponseSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    category: {
      type: Type.STRING,
      enum: [
        'service_disruption',
        'route_closure',
        'unusual_delay',
        'crowding',
        'accessibility_issue',
        'other',
      ],
    },
    reasoning: { type: Type.STRING },
  },
  required: ['category', 'reasoning'],
};

export function buildDeterministicFallbackExplanation(result: RouteComputationResult): string {
  if (result.sameOriginDestination) {
    return `Origin and destination are both ${result.originStop.name}, so no transit journey is needed.`;
  }

  const { cheapest, fastest, balanced } = result.alternatives;
  if (!cheapest && !fastest && !balanced) {
    const reasons = result.rejectedReasons.join('; ');
    return `No feasible routes were found between ${result.originStop.name} and ${result.destinationStop.name}.${
      reasons ? ` Reasons: ${reasons}.` : ''
    } You can relax your constraints in the Journey Planner to explore more options.`;
  }

  const lines: string[] = [
    `Computed ${result.feasibleCandidateCount} feasible route option(s) from ${result.originStop.name} to ${result.destinationStop.name}:`,
  ];

  const describe = (label: string, route: ComputedRoute | null) => {
    if (!route) return;
    const modes = route.modesUsed.map((m) => m.name).join(' → ');
    lines.push(
      `• ${label}: PKR ${route.totalFarePkr}, ~${route.totalDurationMinutes} min, ${route.transferCount} transfer(s), ${route.walkingDistanceKm} km walking via ${modes}.`
    );
  };

  describe('Cheapest', cheapest);
  describe('Fastest', fastest);
  describe('Balanced', balanced);

  lines.push(
    'Note: All fares and durations are illustrative demonstration estimates and not official live timetables.'
  );
  return lines.join('\n');
}

export class GeminiService {
  private readonly adapter: GeminiClientAdapter | null;
  private readonly model: string;

  constructor(options?: { apiKey?: string; model?: string; adapter?: GeminiClientAdapter | null }) {
    const apiKey = options?.apiKey !== undefined ? options.apiKey : env.geminiApiKey;
    this.model = options?.model ?? env.geminiModel;

    if (options?.adapter !== undefined) {
      this.adapter = options.adapter;
    } else if (apiKey && apiKey.trim().length > 0) {
      this.adapter = createSdkAdapter(apiKey.trim());
    } else {
      this.adapter = null;
    }
  }

  isConfigured(): boolean {
    return this.adapter !== null;
  }

  async extractTravelIntent(
    userMessage: string,
    knownStopNames: string[]
  ): Promise<{ ok: true; intent: ExtractedTravelIntent } | { ok: false; reason: string }> {
    if (!this.adapter) {
      return { ok: false, reason: 'GEMINI_NOT_CONFIGURED' };
    }

    const systemInstruction = [
      'You are the MoveSmart natural-language travel intent extractor for Lahore public transit.',
      'Extract only the user’s stated origin, destination, budget (PKR), max duration (minutes), max walking distance (km), max transfers, allowed modes, and priority.',
      'Do NOT invent stop IDs, fares, coordinates, routes, or timetables.',
      `Known Lahore stops in the system include: ${knownStopNames.join(', ')}.`,
      'If the user says "prefer fewer transfers" without specifying a number, set maxTransfers to 1 and priority to "balanced".',
      'Respond strictly in JSON matching the schema.',
    ].join('\n');

    try {
      const raw = await this.adapter.generateText({
        model: this.model,
        systemInstruction,
        prompt: `User message: "${userMessage}"`,
        responseMimeType: 'application/json',
        responseSchema: intentResponseSchema,
        temperature: 0.1,
      });

      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(raw);
      } catch {
        logger.warn('Gemini returned malformed JSON during intent extraction');
        return { ok: false, reason: 'INVALID_JSON' };
      }

      const validated = extractedIntentSchema.safeParse(parsedJson);
      if (!validated.success) {
        logger.warn('Gemini intent output failed Zod validation', {
          issues: validated.error.issues,
        });
        return { ok: false, reason: 'VALIDATION_FAILED' };
      }

      return { ok: true, intent: validated.data };
    } catch (err) {
      logger.warn('Gemini API error during intent extraction', {
        error: err instanceof Error ? err.message : String(err),
      });
      return { ok: false, reason: 'GEMINI_API_ERROR' };
    }
  }

  async explainComputedRoutes(
    userMessage: string,
    result: RouteComputationResult
  ): Promise<{ explanation: string; source: 'gemini' | 'fallback' }> {
    const fallback = buildDeterministicFallbackExplanation(result);

    if (!this.adapter) {
      return { explanation: fallback, source: 'fallback' };
    }

    const summarizeRoute = (route: ComputedRoute | null) => {
      if (!route) return null;
      return {
        category: route.category,
        totalFarePkr: route.totalFarePkr,
        totalDurationMinutes: route.totalDurationMinutes,
        totalDistanceKm: route.totalDistanceKm,
        walkingDistanceKm: route.walkingDistanceKm,
        transferCount: route.transferCount,
        deadlineStatus: route.deadlineStatus,
        modesUsed: route.modesUsed.map((m) => m.name),
        warnings: route.warnings,
        segments: route.segments.map((s) => ({
          from: s.fromStop.name,
          to: s.toStop.name,
          mode: s.mode.name,
          routeLabel: s.routeLabel,
          farePkr: s.farePkr,
          durationMinutes: s.totalSegmentDurationMinutes,
          distanceKm: s.distanceKm,
        })),
      };
    };

    const groundedPayload = {
      origin: result.originStop.name,
      destination: result.destinationStop.name,
      sameOriginDestination: result.sameOriginDestination,
      feasibleCandidateCount: result.feasibleCandidateCount,
      rejectedReasons: result.rejectedReasons,
      alternatives: {
        cheapest: summarizeRoute(result.alternatives.cheapest),
        fastest: summarizeRoute(result.alternatives.fastest),
        balanced: summarizeRoute(result.alternatives.balanced),
      },
      dataDisclaimer: result.dataDisclaimer,
    };

    const systemInstruction = [
      'You are MoveSmart’s AI commute advisor for Lahore.',
      'Explain ONLY the already-computed route alternatives provided in the JSON below.',
      'Compare why one option is cheaper, why another is faster, what trade-offs the balanced route makes, what transfers are required, and note the demonstration data limitations.',
      'STRICT RULE: Never invent fares, stop names, durations, coordinates, live arrivals, or safety guarantees not present in the JSON.',
      'Keep the explanation clear, helpful, and under 160 words.',
    ].join('\n');

    try {
      const text = await this.adapter.generateText({
        model: this.model,
        systemInstruction,
        prompt: `User asked: "${userMessage}"\n\nComputed route data (authoritative JSON):\n${JSON.stringify(
          groundedPayload,
          null,
          2
        )}`,
        temperature: 0.2,
      });

      if (!text || !text.trim()) {
        return { explanation: fallback, source: 'fallback' };
      }

      return { explanation: text.trim(), source: 'gemini' };
    } catch (err) {
      logger.warn('Gemini route explanation failed, using deterministic fallback', {
        error: err instanceof Error ? err.message : String(err),
      });
      return { explanation: fallback, source: 'fallback' };
    }
  }

  async classifyDisruptionReport(
    description: string
  ): Promise<ReportClassificationResult | null> {
    if (!this.adapter) return null;

    const systemInstruction =
      'Classify the user’s Lahore transit disruption description into one predefined category. Respond strictly in JSON.';

    try {
      const raw = await this.adapter.generateText({
        model: this.model,
        systemInstruction,
        prompt: `Description: "${description}"`,
        responseMimeType: 'application/json',
        responseSchema: classificationResponseSchema,
        temperature: 0,
      });

      const parsed = JSON.parse(raw);
      const validated = reportClassificationSchema.safeParse(parsed);
      return validated.success ? validated.data : null;
    } catch {
      return null;
    }
  }
}

export const geminiService = new GeminiService();
