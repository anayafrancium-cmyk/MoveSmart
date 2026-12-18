import {
  AssistantResponse,
  DisruptionReportRecord,
  FeedbackRecord,
  JourneyRecord,
  RouteComputationResult,
  RoutePlanPayload,
  TransportMode,
  TransportStop,
  UserProfile,
} from '../types/transit';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

const SESSION_KEY = 'movesmart_session_token';

export function getOrCreateSessionToken(): string {
  try {
    let token = localStorage.getItem(SESSION_KEY);
    if (!token) {
      token = `ms_${crypto.randomUUID()}`;
      localStorage.setItem(SESSION_KEY, token);
    }
    return token;
  } catch {
    return 'ms_ephemeral_session';
  }
}

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(message: string, status: number, code: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const sessionToken = getOrCreateSessionToken();
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'x-session-token': sessionToken,
      ...(init?.headers ?? {}),
    },
  });

  const payload = await response.json().catch(() => null);

  if (!response.ok || !payload?.success) {
    const errMsg = payload?.error?.message || `Request failed with status ${response.status}`;
    const errCode = payload?.error?.code || 'REQUEST_FAILED';
    throw new ApiClientError(errMsg, response.status, errCode, payload?.error?.details);
  }

  return payload.data as T;
}

export const transitApi = {
  async getStops(search?: string): Promise<{ stops: TransportStop[]; dataProvenance: { status: string; disclaimer: string } }> {
    const params = new URLSearchParams({ limit: '100' });
    if (search && search.trim()) params.set('search', search.trim());
    return requestJson(`/stops?${params.toString()}`);
  },

  async findNearbyStops(lat: number, lng: number, limit = 3): Promise<{
    nearbyStops: Array<{ stop: TransportStop; straightLineDistanceKm: number }>;
    proximityDisclaimer: string;
  }> {
    return requestJson(`/stops/nearby?lat=${lat}&lng=${lng}&limit=${limit}`);
  },

  async getModes(): Promise<{ modes: TransportMode[] }> {
    return requestJson('/modes');
  },

  async planRoutes(payload: RoutePlanPayload): Promise<RouteComputationResult> {
    return requestJson('/routes', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async askAssistant(payload: {
    message: string;
    clarificationContext?: Record<string, unknown>;
  }): Promise<AssistantResponse> {
    return requestJson('/assistant', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async startJourney(payload: {
    originStopId: string;
    destinationStopId: string;
    originLabel: string;
    destinationLabel: string;
    routeCategory: 'cheapest' | 'fastest' | 'balanced';
    constraints: Record<string, unknown>;
    selectedRoute: unknown;
    estimatedDurationMinutes: number;
    estimatedFarePkr: number;
  }): Promise<{ journey: JourneyRecord }> {
    return requestJson('/journeys/start', {
      method: 'POST',
      body: JSON.stringify({ ...payload, sessionToken: getOrCreateSessionToken() }),
    });
  },

  async endJourney(
    id: string,
    payload: { status: 'completed' | 'cancelled'; actualDurationMinutes?: number }
  ): Promise<{ journey: JourneyRecord }> {
    return requestJson(`/journeys/${id}/end`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async listJourneys(): Promise<{ journeys: JourneyRecord[] }> {
    return requestJson('/journeys');
  },

  async submitFeedback(payload: {
    journeyId?: string;
    modeId: string;
    estimatedFarePkr: number;
    actualFarePkr: number;
    estimatedDurationMinutes: number;
    actualDurationMinutes: number;
    comments: string;
  }): Promise<{ feedback: FeedbackRecord; notice: string }> {
    return requestJson('/feedback', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async listFeedback(): Promise<{ observations: FeedbackRecord[] }> {
    return requestJson('/feedback');
  },

  async submitReport(payload: {
    category: string;
    description: string;
    modeId?: string;
    stopId?: string;
    latitude?: number;
    longitude?: number;
    useAiClassification?: boolean;
  }): Promise<{ report: DisruptionReportRecord; aggregated: boolean; notice: string }> {
    return requestJson('/reports', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async listReports(filters?: { status?: string; category?: string }): Promise<{ reports: DisruptionReportRecord[] }> {
    const params = new URLSearchParams();
    if (filters?.status) params.set('status', filters.status);
    if (filters?.category) params.set('category', filters.category);
    const qs = params.toString();
    return requestJson(`/reports${qs ? `?${qs}` : ''}`);
  },

  async moderateReport(
    id: string,
    payload: { status: 'verified' | 'rejected'; moderationNotes?: string }
  ): Promise<{ report: DisruptionReportRecord }> {
    return requestJson(`/reports/${id}/moderate`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  async register(payload: { name: string; email: string; password: string }): Promise<{ user: UserProfile }> {
    return requestJson('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async login(payload: { email: string; password: string }): Promise<{ user: UserProfile }> {
    return requestJson('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async logout(): Promise<{ message: string }> {
    return requestJson('/auth/logout', { method: 'POST' });
  },

  async getMe(): Promise<{ user: UserProfile | null }> {
    return requestJson('/auth/me');
  },
};
