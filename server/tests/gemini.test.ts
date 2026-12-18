import { describe, it, expect, vi } from 'vitest';
import { GeminiService, GeminiClientAdapter } from '../src/services/geminiService.js';
import { handleAssistantQuery } from '../src/services/assistantService.js';
import { computeRoutes } from '../src/services/routingEngine.js';
import { GraphEdge, TransportStop } from '../src/types/transit.js';

const stopLiberty: TransportStop = {
  id: '11111111-1111-4111-8111-111111111111',
  code: 'stop_liberty_market',
  name: 'Liberty Market',
  area: 'Gulberg III',
  latitude: 31.5112,
  longitude: 74.3426,
  stopType: 'hub',
  description: '',
  lightingInfo: 'Available',
  accessibilityInfo: 'Unavailable',
  isActive: true,
  dataSource: 'test',
  verificationStatus: 'demonstration',
  lastVerifiedAt: null,
};

const stopPU: TransportStop = {
  id: '22222222-2222-4222-8222-222222222222',
  code: 'stop_pu_new_campus',
  name: 'PU New Campus (Quaid-e-Azam Campus)',
  area: 'Canal Bank',
  latitude: 31.4988,
  longitude: 74.2966,
  stopType: 'hub',
  description: '',
  lightingInfo: 'Available',
  accessibilityInfo: 'Unavailable',
  isActive: true,
  dataSource: 'test',
  verificationStatus: 'demonstration',
  lastVerifiedAt: null,
};

const stopGulbergA: TransportStop = {
  ...stopLiberty,
  id: '33333333-3333-4333-8333-333333333333',
  code: 'stop_gulberg_main',
  name: 'Gulberg Main Boulevard',
  area: 'Gulberg II',
};

const stopGulbergB: TransportStop = {
  ...stopLiberty,
  id: '44444444-4444-4444-8444-444444444444',
  code: 'stop_gulberg_galleria',
  name: 'Gulberg Galleria Stop',
  area: 'Gulberg III',
};

const testStops = [stopLiberty, stopPU, stopGulbergA, stopGulbergB];

const testEdges: GraphEdge[] = [
  {
    id: 'edge-1',
    connectionCode: 'c1',
    fromStopId: stopLiberty.id,
    toStopId: stopPU.id,
    modeId: 'mode-elec',
    modeCode: 'electric_bus',
    modeName: 'Electric Bus',
    modeColorHex: '#0d9488',
    isPublicTransport: true,
    routeLabel: 'E-04',
    farePkr: 85,
    travelDurationMinutes: 19,
    waitingDurationMinutes: 4,
    transferDurationMinutes: 0,
    distanceKm: 5.4,
    geometryType: 'schematic',
    routeGeometry: null,
    dataSource: 'test',
    verificationStatus: 'demonstration',
    lastVerifiedAt: null,
  },
];

describe('Gemini Service & AI Assistant', () => {
  it('handles missing API key gracefully and falls back cleanly', async () => {
    const ai = new GeminiService({ apiKey: '', adapter: null });
    expect(ai.isConfigured()).toBe(false);

    const extracted = await ai.extractTravelIntent('From Liberty Market to PU New Campus', []);
    expect(extracted.ok).toBe(false);
    if (!extracted.ok) {
      expect(extracted.reason).toBe('GEMINI_NOT_CONFIGURED');
    }

    const assistantRes = await handleAssistantQuery(
      { message: 'I want to go from Liberty Market to PU New Campus' },
      {
        gemini: ai,
        getStops: async () => testStops,
        planJourney: async (c) => computeRoutes(testStops, testEdges, [], c),
      }
    );

    // Heuristic from-to fallback resolves stops and returns deterministic explanation
    expect(assistantRes.status).toBe('completed');
    expect(assistantRes.explanationSource).toBe('fallback');
    expect(assistantRes.routeResult?.alternatives.balanced?.totalFarePkr).toBe(85);
  });

  it('rejects malformed JSON from Gemini without crashing', async () => {
    const badJsonAdapter: GeminiClientAdapter = {
      generateText: vi.fn().mockResolvedValue('NOT VALID JSON {{{'),
    };
    const ai = new GeminiService({ adapter: badJsonAdapter });

    const res = await ai.extractTravelIntent('Take me somewhere', []);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.reason).toBe('INVALID_JSON');
    }
  });

  it('rejects model-generated unsupported mode values via Zod', async () => {
    const unsupportedAdapter: GeminiClientAdapter = {
      generateText: vi.fn().mockResolvedValue(
        JSON.stringify({
          originText: 'Liberty Market',
          destinationText: 'PU New Campus',
          allowedModes: ['helicopter_express'],
          clarificationNeeded: false,
        })
      ),
    };
    const ai = new GeminiService({ adapter: unsupportedAdapter });

    const res = await ai.extractTravelIntent('Take helicopter from Liberty to PU', []);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.reason).toBe('VALIDATION_FAILED');
    }
  });

  it('handles Gemini API failure gracefully with fallback explanation', async () => {
    const failingAdapter: GeminiClientAdapter = {
      generateText: vi.fn().mockRejectedValue(new Error('429 Too Many Requests')),
    };
    const ai = new GeminiService({ adapter: failingAdapter });

    const routeResult = computeRoutes(testStops, testEdges, [], {
      originStopId: stopLiberty.id,
      destinationStopId: stopPU.id,
    });

    const explained = await ai.explainComputedRoutes('Explain my route', routeResult);
    expect(explained.source).toBe('fallback');
    expect(explained.explanation).toContain('PKR 85');
    expect(explained.explanation).toContain('Liberty Market');
  });

  it('triggers clarification when stop location matches are ambiguous', async () => {
    const ambiguousAdapter: GeminiClientAdapter = {
      generateText: vi.fn().mockResolvedValue(
        JSON.stringify({
          originText: 'Gulberg',
          destinationText: 'PU New Campus',
          maxBudgetPkr: 100,
          maxTransfers: 1,
          priority: 'balanced',
          clarificationNeeded: false,
        })
      ),
    };
    const ai = new GeminiService({ adapter: ambiguousAdapter });

    const res = await handleAssistantQuery(
      { message: 'Travel from Gulberg to PU New Campus with 100 PKR budget' },
      {
        gemini: ai,
        getStops: async () => testStops,
        planJourney: async (c) => computeRoutes(testStops, testEdges, [], c),
      }
    );

    expect(res.status).toBe('needs_clarification');
    expect(res.clarification?.field).toBe('origin');
    expect(res.clarification?.originCandidates.length).toBeGreaterThan(1);
    expect(res.extractedConstraints.maxBudgetPkr).toBe(100);
  });
});
