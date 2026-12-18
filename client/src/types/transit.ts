export type VerificationStatus = 'verified' | 'demonstration' | 'community_reported' | 'unverified';
export type RouteCategory = 'cheapest' | 'fastest' | 'balanced';
export type OptimizationPriority = 'cheapest' | 'fastest' | 'balanced';
export type DeadlineStatus = 'not_applicable' | 'feasible' | 'high_risk';

export interface TransportMode {
  id: string;
  code: string;
  name: string;
  description: string;
  colorHex: string;
  isPublicTransport: boolean;
  isActive: boolean;
}

export interface TransportStop {
  id: string;
  code: string;
  name: string;
  area: string;
  latitude: number;
  longitude: number;
  stopType: 'metro_station' | 'metrobus_station' | 'bus_stop' | 'hub' | 'landmark';
  description: string;
  lightingInfo: string;
  accessibilityInfo: string;
  isActive: boolean;
  dataSource: string;
  verificationStatus: VerificationStatus;
  lastVerifiedAt: string | null;
}

export interface RouteSegment {
  sequence: number;
  connectionId: string;
  fromStop: {
    id: string;
    name: string;
    area: string;
    latitude: number;
    longitude: number;
    lightingInfo: string;
    accessibilityInfo: string;
  };
  toStop: {
    id: string;
    name: string;
    area: string;
    latitude: number;
    longitude: number;
    lightingInfo: string;
    accessibilityInfo: string;
  };
  mode: {
    id: string;
    code: string;
    name: string;
    colorHex: string;
    isPublicTransport: boolean;
  };
  routeLabel: string;
  farePkr: number;
  travelDurationMinutes: number;
  waitingDurationMinutes: number;
  transferDurationMinutes: number;
  totalSegmentDurationMinutes: number;
  distanceKm: number;
  isTransfer: boolean;
  geometryType: 'verified_polyline' | 'schematic';
  coordinates: Array<[number, number]>;
  instruction: string;
  dataSource: string;
  verificationStatus: VerificationStatus;
}

export interface DisruptionNotice {
  id: string;
  category: string;
  description: string;
  verificationStatus: 'unverified' | 'verified' | 'rejected';
  status: string;
  createdAt: string;
}

export interface ComputedRoute {
  routeSignature: string;
  category: RouteCategory;
  categoryLabel: string;
  originStop: TransportStop;
  destinationStop: TransportStop;
  totalFarePkr: number;
  totalDurationMinutes: number;
  totalDistanceKm: number;
  walkingDistanceKm: number;
  transferCount: number;
  modesUsed: Array<{ code: string; name: string; colorHex: string }>;
  estimatedArrivalTime: string | null;
  latestDepartureTime: string | null;
  deadlineStatus: DeadlineStatus;
  uncertaintyBufferMinutes: number;
  balancedScoreDetails?: {
    normalizedScore: number;
    weights: { fare: number; duration: number; transfers: number; walking: number };
    methodologyNote: string;
  };
  segments: RouteSegment[];
  warnings: string[];
  verifiedDisruptions: DisruptionNotice[];
  communityAdvisories: DisruptionNotice[];
  dataDisclaimer: string;
}

export interface RouteComputationResult {
  originStop: TransportStop;
  destinationStop: TransportStop;
  sameOriginDestination: boolean;
  preferredPriority: OptimizationPriority;
  alternatives: {
    cheapest: ComputedRoute | null;
    fastest: ComputedRoute | null;
    balanced: ComputedRoute | null;
  };
  feasibleCandidateCount: number;
  rejectedReasons: string[];
  excludedByVerifiedClosures: number;
  geometryDisclaimer: string;
  dataDisclaimer: string;
}

export interface RoutePlanPayload {
  originStopId: string;
  destinationStopId: string;
  maxBudgetPkr?: number;
  maxDurationMinutes?: number;
  maxWalkingDistanceKm?: number;
  maxTransfers?: number;
  allowedModes?: string[];
  priority: OptimizationPriority;
  arrivalDeadline?: string;
  uncertaintyBufferMinutes?: number;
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
    priority: OptimizationPriority;
  };
  clarification?: {
    field: 'origin' | 'destination' | 'both';
    originCandidates: TransportStop[];
    destinationCandidates: TransportStop[];
  };
  routeResult?: RouteComputationResult;
}

export interface JourneyRecord {
  id: string;
  userId: string | null;
  sessionToken: string | null;
  originStopId: string;
  destinationStopId: string;
  originLabel: string;
  destinationLabel: string;
  constraints: Record<string, unknown>;
  selectedRoute: ComputedRoute;
  routeCategory: RouteCategory;
  journeyStatus: 'in_progress' | 'completed' | 'cancelled';
  startedAt: string;
  completedAt: string | null;
  estimatedDurationMinutes: number;
  actualDurationMinutes: number | null;
  estimatedFarePkr: number;
  createdAt: string;
}

export interface DisruptionReportRecord {
  id: string;
  userId: string | null;
  category: 'service_disruption' | 'route_closure' | 'unusual_delay' | 'crowding' | 'accessibility_issue' | 'other';
  description: string;
  modeId: string | null;
  modeName: string | null;
  modeCode: string | null;
  stopId: string | null;
  stopName: string | null;
  latitude: number | null;
  longitude: number | null;
  status: 'pending' | 'verified' | 'rejected' | 'expired';
  verificationStatus: 'unverified' | 'verified' | 'rejected';
  aiSuggestedCategory: string | null;
  reportCount: number;
  provenance: string;
  moderationNotes: string | null;
  moderatedAt: string | null;
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface FeedbackRecord {
  id: string;
  journeyId: string | null;
  modeId: string;
  modeName: string;
  estimatedFarePkr: number;
  actualFarePkr: number;
  estimatedDurationMinutes: number;
  actualDurationMinutes: number;
  comments: string;
  observationStatus: string;
  createdAt: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: 'commuter' | 'admin';
  createdAt: string;
}
