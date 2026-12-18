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

export interface GraphEdge {
  id: string;
  connectionCode: string;
  fromStopId: string;
  toStopId: string;
  modeId: string;
  modeCode: string;
  modeName: string;
  modeColorHex: string;
  isPublicTransport: boolean;
  routeLabel: string;
  farePkr: number;
  travelDurationMinutes: number;
  waitingDurationMinutes: number;
  transferDurationMinutes: number;
  distanceKm: number;
  geometryType: 'verified_polyline' | 'schematic';
  routeGeometry: Array<[number, number]> | null;
  dataSource: string;
  verificationStatus: VerificationStatus;
  lastVerifiedAt: string | null;
}

export interface RouteConstraints {
  originStopId: string;
  destinationStopId: string;
  maxBudgetPkr?: number;
  maxDurationMinutes?: number;
  maxWalkingDistanceKm?: number;
  maxTransfers?: number;
  allowedModes?: string[];
  priority?: OptimizationPriority;
  arrivalDeadline?: string;
  uncertaintyBufferMinutes?: number;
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
