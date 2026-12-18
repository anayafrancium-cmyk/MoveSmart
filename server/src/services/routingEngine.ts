import {
  ComputedRoute,
  DeadlineStatus,
  DisruptionNotice,
  GraphEdge,
  OptimizationPriority,
  RouteCategory,
  RouteComputationResult,
  RouteConstraints,
  RouteSegment,
  TransportStop,
} from '../types/transit.js';

export interface ActiveReportForRouting {
  id: string;
  category: string;
  description: string;
  modeId: string | null;
  stopId: string | null;
  status: 'pending' | 'verified' | 'rejected' | 'expired';
  verificationStatus: 'unverified' | 'verified' | 'rejected';
  createdAt: string;
}

export interface RoutingEngineOptions {
  maxHops?: number;
  maxRawCandidates?: number;
  timeBudgetMs?: number;
  now?: Date;
  balancedWeights?: {
    fare: number;
    duration: number;
    transfers: number;
    walking: number;
  };
}

interface EvaluatedCandidate {
  signature: string;
  segments: RouteSegment[];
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
  warnings: string[];
  verifiedDisruptions: DisruptionNotice[];
  communityAdvisories: DisruptionNotice[];
}

const DEFAULT_WEIGHTS = {
  fare: 0.35,
  duration: 0.40,
  transfers: 0.15,
  walking: 0.10,
};

const DATA_DISCLAIMER =
  'Estimates are derived from the MoveSmart Lahore Demonstration Dataset (illustrative fares, travel intervals, and schematic links — not official timetables or live GPS feeds).';

const GEOMETRY_DISCLAIMER =
  'Where verified road/rail polylines are unavailable, map connections are displayed as schematic straight-line approximations between stop coordinates.';

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function buildInstruction(edge: GraphEdge, isTransfer: boolean, isContinuation: boolean): string {
  if (edge.modeCode === 'walking') {
    return `${edge.routeLabel || 'Walk'} (${edge.distanceKm} km, approx. ${edge.travelDurationMinutes} min)`;
  }
  if (isContinuation) {
    return `Stay onboard ${edge.modeName} (${edge.routeLabel || 'same corridor'})`;
  }
  if (isTransfer) {
    return `Transfer to ${edge.modeName} (${edge.routeLabel || 'corridor service'})`;
  }
  return `Board ${edge.modeName} (${edge.routeLabel || 'corridor service'})`;
}

function evaluateEdgeSequence(
  edges: GraphEdge[],
  stopsById: Map<string, TransportStop>,
  reports: ActiveReportForRouting[],
  constraints: RouteConstraints,
  now: Date
): EvaluatedCandidate {
  const segments: RouteSegment[] = [];
  const modesMap = new Map<string, { code: string; name: string; colorHex: string }>();

  let totalFarePkr = 0;
  let totalDurationMinutes = 0;
  let totalDistanceKm = 0;
  let walkingDistanceKm = 0;
  let transferCount = 0;

  // Track last boarded public transit service to compute transfers accurately
  // and avoid double-counting wait/transfer times when continuing on the same corridor.
  let lastPublicService: { modeCode: string; routeLabel: string } | null = null;
  let prevEdgeWasPublic = false;

  for (let i = 0; i < edges.length; i++) {
    const edge = edges[i];
    const fromStop = stopsById.get(edge.fromStopId)!;
    const toStop = stopsById.get(edge.toStopId)!;

    let isTransfer = false;
    let isContinuation = false;
    let appliedWaiting = edge.waitingDurationMinutes;
    let appliedTransfer = 0;

    if (edge.isPublicTransport) {
      const sameServiceAsLast =
        lastPublicService !== null &&
        lastPublicService.modeCode === edge.modeCode &&
        lastPublicService.routeLabel === edge.routeLabel &&
        prevEdgeWasPublic;

      if (sameServiceAsLast) {
        // Continuing on the same transit service without alighting
        isContinuation = true;
        appliedWaiting = 0;
        appliedTransfer = 0;
      } else if (lastPublicService !== null) {
        // Transitioning from one public transport service to a different one
        isTransfer = true;
        transferCount += 1;
        appliedTransfer = i === 0 ? 0 : edge.transferDurationMinutes;
      } else {
        // First public transport leg (even if preceded by an initial walk)
        appliedTransfer = 0;
      }

      lastPublicService = { modeCode: edge.modeCode, routeLabel: edge.routeLabel };
      prevEdgeWasPublic = true;
    } else {
      // Walking segment
      appliedWaiting = 0;
      appliedTransfer = i > 0 && prevEdgeWasPublic ? edge.transferDurationMinutes : 0;
      prevEdgeWasPublic = false;
      walkingDistanceKm += edge.distanceKm;
    }

    const totalSegmentDurationMinutes =
      edge.travelDurationMinutes + appliedWaiting + appliedTransfer;

    totalFarePkr += edge.farePkr;
    totalDurationMinutes += totalSegmentDurationMinutes;
    totalDistanceKm += edge.distanceKm;

    if (!modesMap.has(edge.modeCode)) {
      modesMap.set(edge.modeCode, {
        code: edge.modeCode,
        name: edge.modeName,
        colorHex: edge.modeColorHex,
      });
    }

    const coordinates: Array<[number, number]> =
      edge.routeGeometry && edge.routeGeometry.length >= 2
        ? edge.routeGeometry
        : [
            [fromStop.latitude, fromStop.longitude],
            [toStop.latitude, toStop.longitude],
          ];

    segments.push({
      sequence: i + 1,
      connectionId: edge.id,
      fromStop: {
        id: fromStop.id,
        name: fromStop.name,
        area: fromStop.area,
        latitude: fromStop.latitude,
        longitude: fromStop.longitude,
        lightingInfo: fromStop.lightingInfo,
        accessibilityInfo: fromStop.accessibilityInfo,
      },
      toStop: {
        id: toStop.id,
        name: toStop.name,
        area: toStop.area,
        latitude: toStop.latitude,
        longitude: toStop.longitude,
        lightingInfo: toStop.lightingInfo,
        accessibilityInfo: toStop.accessibilityInfo,
      },
      mode: {
        id: edge.modeId,
        code: edge.modeCode,
        name: edge.modeName,
        colorHex: edge.modeColorHex,
        isPublicTransport: edge.isPublicTransport,
      },
      routeLabel: edge.routeLabel,
      farePkr: roundTo(edge.farePkr, 2),
      travelDurationMinutes: edge.travelDurationMinutes,
      waitingDurationMinutes: appliedWaiting,
      transferDurationMinutes: appliedTransfer,
      totalSegmentDurationMinutes,
      distanceKm: roundTo(edge.distanceKm, 3),
      isTransfer,
      geometryType: edge.geometryType,
      coordinates,
      instruction: buildInstruction(edge, isTransfer, isContinuation),
      dataSource: edge.dataSource,
      verificationStatus: edge.verificationStatus,
    });
  }

  // Deadline calculation
  const uncertaintyBufferMinutes = constraints.arrivalDeadline
    ? (constraints.uncertaintyBufferMinutes ?? 10)
    : 0;
  let estimatedArrivalTime: string | null = new Date(
    now.getTime() + totalDurationMinutes * 60_000
  ).toISOString();
  let latestDepartureTime: string | null = null;
  let deadlineStatus: DeadlineStatus = 'not_applicable';

  const warnings: string[] = [];

  if (constraints.arrivalDeadline) {
    const deadlineMs = Date.parse(constraints.arrivalDeadline);
    if (!Number.isNaN(deadlineMs)) {
      const latestDepMs = deadlineMs - (totalDurationMinutes + uncertaintyBufferMinutes) * 60_000;
      latestDepartureTime = new Date(latestDepMs).toISOString();

      if (now.getTime() + totalDurationMinutes * 60_000 > deadlineMs) {
        // Handled by hard filter too, kept for defensive consistency
        deadlineStatus = 'high_risk';
      } else if (latestDepMs < now.getTime()) {
        deadlineStatus = 'high_risk';
        warnings.push(
          `Tight deadline: arriving by ${new Date(deadlineMs).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          })} leaves less than the ${uncertaintyBufferMinutes}-minute uncertainty buffer.`
        );
      } else {
        deadlineStatus = 'feasible';
      }
    }
  }

  // Collect matching disruptions & unverified community advisories along route stops/modes
  const routeStopIds = new Set<string>();
  const routeModeIds = new Set<string>();
  for (const seg of segments) {
    routeStopIds.add(seg.fromStop.id);
    routeStopIds.add(seg.toStop.id);
    routeModeIds.add(seg.mode.id);
  }

  const verifiedDisruptions: DisruptionNotice[] = [];
  const communityAdvisories: DisruptionNotice[] = [];

  for (const report of reports) {
    const matchesStop = report.stopId !== null && routeStopIds.has(report.stopId);
    const matchesMode = report.modeId !== null && routeModeIds.has(report.modeId);

    if (!matchesStop && !matchesMode) continue;

    const notice: DisruptionNotice = {
      id: report.id,
      category: report.category,
      description: report.description,
      verificationStatus: report.verificationStatus,
      status: report.status,
      createdAt: report.createdAt,
    };

    if (report.verificationStatus === 'verified' && report.status === 'verified') {
      verifiedDisruptions.push(notice);
    } else if (report.status === 'pending') {
      communityAdvisories.push(notice);
    }
  }

  if (verifiedDisruptions.length > 0) {
    warnings.push(
      `${verifiedDisruptions.length} verified disruption notice(s) affect stops or modes on this route.`
    );
  }
  if (communityAdvisories.length > 0) {
    warnings.push(
      `${communityAdvisories.length} unverified community report(s) mention stops or modes on this route (treat as advisory only).`
    );
  }

  const hasSchematic = segments.some((s) => s.geometryType === 'schematic');
  if (hasSchematic) {
    warnings.push('Map path uses straight-line schematic approximation where road geometry is unavailable.');
  }

  return {
    signature: edges.map((e) => e.id).join('>'),
    segments,
    totalFarePkr: roundTo(totalFarePkr, 2),
    totalDurationMinutes,
    totalDistanceKm: roundTo(totalDistanceKm, 2),
    walkingDistanceKm: roundTo(walkingDistanceKm, 2),
    transferCount,
    modesUsed: Array.from(modesMap.values()),
    estimatedArrivalTime,
    latestDepartureTime,
    deadlineStatus,
    uncertaintyBufferMinutes,
    warnings,
    verifiedDisruptions,
    communityAdvisories,
  };
}

function toComputedRoute(
  candidate: EvaluatedCandidate,
  category: RouteCategory,
  originStop: TransportStop,
  destinationStop: TransportStop,
  balancedScoreDetails?: ComputedRoute['balancedScoreDetails']
): ComputedRoute {
  const labels: Record<RouteCategory, string> = {
    cheapest: 'Cheapest Option',
    fastest: 'Fastest Option',
    balanced: 'Balanced Recommendation',
  };

  return {
    routeSignature: candidate.signature,
    category,
    categoryLabel: labels[category],
    originStop,
    destinationStop,
    totalFarePkr: candidate.totalFarePkr,
    totalDurationMinutes: candidate.totalDurationMinutes,
    totalDistanceKm: candidate.totalDistanceKm,
    walkingDistanceKm: candidate.walkingDistanceKm,
    transferCount: candidate.transferCount,
    modesUsed: candidate.modesUsed,
    estimatedArrivalTime: candidate.estimatedArrivalTime,
    latestDepartureTime: candidate.latestDepartureTime,
    deadlineStatus: candidate.deadlineStatus,
    uncertaintyBufferMinutes: candidate.uncertaintyBufferMinutes,
    ...(balancedScoreDetails ? { balancedScoreDetails } : {}),
    segments: candidate.segments,
    warnings: candidate.warnings,
    verifiedDisruptions: candidate.verifiedDisruptions,
    communityAdvisories: candidate.communityAdvisories,
    dataDisclaimer: DATA_DISCLAIMER,
  };
}

function runShortestPathDijkstra(
  originId: string,
  destinationId: string,
  adjacency: Map<string, GraphEdge[]>,
  weightFn: (edge: GraphEdge) => number
): GraphEdge[] | null {
  const dist = new Map<string, number>();
  const prevEdge = new Map<string, GraphEdge>();
  const visited = new Set<string>();
  const queue: Array<{ stopId: string; cost: number }> = [{ stopId: originId, cost: 0 }];
  dist.set(originId, 0);

  while (queue.length > 0) {
    queue.sort((a, b) => a.cost - b.cost);
    const current = queue.shift()!;
    if (visited.has(current.stopId)) continue;
    visited.add(current.stopId);

    if (current.stopId === destinationId) {
      const path: GraphEdge[] = [];
      let cursor = destinationId;
      while (cursor !== originId) {
        const edge = prevEdge.get(cursor);
        if (!edge) return null;
        path.unshift(edge);
        cursor = edge.fromStopId;
      }
      return path;
    }

    const neighbors = adjacency.get(current.stopId) ?? [];
    for (const edge of neighbors) {
      if (visited.has(edge.toStopId)) continue;
      const alt = current.cost + Math.max(0, weightFn(edge));
      if (alt < (dist.get(edge.toStopId) ?? Number.POSITIVE_INFINITY)) {
        dist.set(edge.toStopId, alt);
        prevEdge.set(edge.toStopId, edge);
        queue.push({ stopId: edge.toStopId, cost: alt });
      }
    }
  }

  return null;
}

export function computeRoutes(
  stops: TransportStop[],
  edges: GraphEdge[],
  reports: ActiveReportForRouting[],
  constraints: RouteConstraints,
  options: RoutingEngineOptions = {}
): RouteComputationResult {
  const now = options.now ?? new Date();
  const maxHops = options.maxHops ?? 7;
  const maxRawCandidates = options.maxRawCandidates ?? 300;
  const timeBudgetMs = options.timeBudgetMs ?? 250;
  const weights = options.balancedWeights ?? DEFAULT_WEIGHTS;

  const stopsById = new Map<string, TransportStop>();
  for (const s of stops) {
    if (s.isActive) stopsById.set(s.id, s);
  }

  const originStop = stopsById.get(constraints.originStopId);
  const destinationStop = stopsById.get(constraints.destinationStopId);

  if (!originStop) {
    throw new Error(`ORIGIN_NOT_FOUND:${constraints.originStopId}`);
  }
  if (!destinationStop) {
    throw new Error(`DESTINATION_NOT_FOUND:${constraints.destinationStopId}`);
  }

  const preferredPriority: OptimizationPriority = constraints.priority ?? 'balanced';

  if (originStop.id === destinationStop.id) {
    return {
      originStop,
      destinationStop,
      sameOriginDestination: true,
      preferredPriority,
      alternatives: {
        cheapest: null,
        fastest: null,
        balanced: null,
      },
      feasibleCandidateCount: 0,
      rejectedReasons: ['Origin and destination refer to the same stop; no journey segments are needed.'],
      excludedByVerifiedClosures: 0,
      geometryDisclaimer: GEOMETRY_DISCLAIMER,
      dataDisclaimer: DATA_DISCLAIMER,
    };
  }

  // Verified route closures exclude affected edges
  const verifiedClosures = reports.filter(
    (r) =>
      r.status === 'verified' &&
      r.verificationStatus === 'verified' &&
      r.category === 'route_closure'
  );

  const allowedModeSet = constraints.allowedModes?.length
    ? new Set(constraints.allowedModes)
    : null;

  let excludedByVerifiedClosures = 0;
  const adjacency = new Map<string, GraphEdge[]>();

  for (const edge of edges) {
    if (!stopsById.has(edge.fromStopId) || !stopsById.has(edge.toStopId)) continue;
    if (allowedModeSet && !allowedModeSet.has(edge.modeCode)) continue;

    const closedByVerifiedReport = verifiedClosures.some((closure) => {
      const touchesStop =
        closure.stopId !== null &&
        (closure.stopId === edge.fromStopId || closure.stopId === edge.toStopId);
      const matchesMode = closure.modeId === null || closure.modeId === edge.modeId;
      if (closure.stopId !== null) {
        return touchesStop && matchesMode;
      }
      return closure.modeId !== null && closure.modeId === edge.modeId;
    });

    if (closedByVerifiedReport) {
      excludedByVerifiedClosures += 1;
      continue;
    }

    const list = adjacency.get(edge.fromStopId) ?? [];
    list.push(edge);
    adjacency.set(edge.fromStopId, list);
  }

  // Sort neighbors deterministically for reproducible search ordering
  for (const [stopId, list] of adjacency.entries()) {
    list.sort(
      (a, b) =>
        a.travelDurationMinutes +
        a.waitingDurationMinutes -
        (b.travelDurationMinutes + b.waitingDurationMinutes) || a.farePkr - b.farePkr
    );
    adjacency.set(stopId, list);
  }

  // Collect raw simple paths using bounded DFS + Dijkstra seeds
  const rawPathsBySig = new Map<string, GraphEdge[]>();

  const addRawPath = (path: GraphEdge[]) => {
    if (path.length === 0) return;
    const sig = path.map((e) => e.id).join('>');
    if (!rawPathsBySig.has(sig)) {
      rawPathsBySig.set(sig, [...path]);
    }
  };

  // Seed optimal single-objective paths via Dijkstra
  const minFarePath = runShortestPathDijkstra(originStop.id, destinationStop.id, adjacency, (e) => e.farePkr);
  if (minFarePath) addRawPath(minFarePath);

  const minTimePath = runShortestPathDijkstra(
    originStop.id,
    destinationStop.id,
    adjacency,
    (e) => e.travelDurationMinutes + e.waitingDurationMinutes
  );
  if (minTimePath) addRawPath(minTimePath);

  // Bounded DFS for multi-criteria exploration (with safe pruning)
  const startTime = Date.now();
  const originId = originStop.id;
  const destinationId = destinationStop.id;
  const visited = new Set<string>([originId]);
  const currentPath: GraphEdge[] = [];

  function dfs(
    currentStopId: string,
    accFare: number,
    accDuration: number,
    accWalkKm: number
  ): void {
    if (rawPathsBySig.size >= maxRawCandidates) return;
    if (Date.now() - startTime > timeBudgetMs) return;

    if (currentStopId === destinationId) {
      addRawPath(currentPath);
      return;
    }

    if (currentPath.length >= maxHops) return;

    const outgoing = adjacency.get(currentStopId) ?? [];
    for (const edge of outgoing) {
      if (visited.has(edge.toStopId)) continue;

      const nextFare = accFare + edge.farePkr;
      if (constraints.maxBudgetPkr !== undefined && nextFare > constraints.maxBudgetPkr) continue;

      // Minimum possible duration contribution of this edge (travel time alone)
      const nextMinDuration = accDuration + edge.travelDurationMinutes;
      if (
        constraints.maxDurationMinutes !== undefined &&
        nextMinDuration > constraints.maxDurationMinutes
      ) {
        continue;
      }

      const nextWalkKm = accWalkKm + (edge.modeCode === 'walking' ? edge.distanceKm : 0);
      if (
        constraints.maxWalkingDistanceKm !== undefined &&
        nextWalkKm > constraints.maxWalkingDistanceKm
      ) {
        continue;
      }

      visited.add(edge.toStopId);
      currentPath.push(edge);
      dfs(edge.toStopId, nextFare, nextMinDuration, nextWalkKm);
      currentPath.pop();
      visited.delete(edge.toStopId);

      if (rawPathsBySig.size >= maxRawCandidates || Date.now() - startTime > timeBudgetMs) {
        return;
      }
    }
  }

  dfs(originStop.id, 0, 0, 0);

  // Evaluate and apply hard constraints
  const rejectedReasonsSet = new Set<string>();
  const feasible: EvaluatedCandidate[] = [];
  const deadlineMs = constraints.arrivalDeadline ? Date.parse(constraints.arrivalDeadline) : NaN;

  for (const rawPath of rawPathsBySig.values()) {
    const evaluated = evaluateEdgeSequence(rawPath, stopsById, reports, constraints, now);

    let rejected = false;
    if (
      constraints.maxBudgetPkr !== undefined &&
      evaluated.totalFarePkr > constraints.maxBudgetPkr
    ) {
      rejectedReasonsSet.add(`Exceeded maximum budget of PKR ${constraints.maxBudgetPkr}`);
      rejected = true;
    }
    if (
      constraints.maxDurationMinutes !== undefined &&
      evaluated.totalDurationMinutes > constraints.maxDurationMinutes
    ) {
      rejectedReasonsSet.add(
        `Exceeded maximum duration of ${constraints.maxDurationMinutes} minutes`
      );
      rejected = true;
    }
    if (
      constraints.maxWalkingDistanceKm !== undefined &&
      evaluated.walkingDistanceKm > constraints.maxWalkingDistanceKm
    ) {
      rejectedReasonsSet.add(
        `Exceeded maximum walking distance of ${constraints.maxWalkingDistanceKm} km`
      );
      rejected = true;
    }
    if (
      constraints.maxTransfers !== undefined &&
      evaluated.transferCount > constraints.maxTransfers
    ) {
      rejectedReasonsSet.add(`Exceeded maximum transfers of ${constraints.maxTransfers}`);
      rejected = true;
    }
    if (!Number.isNaN(deadlineMs)) {
      const estimatedArrivalMs = now.getTime() + evaluated.totalDurationMinutes * 60_000;
      if (estimatedArrivalMs > deadlineMs) {
        rejectedReasonsSet.add('Cannot reach destination before the requested arrival deadline');
        rejected = true;
      }
    }

    if (!rejected) {
      feasible.push(evaluated);
    }
  }

  if (feasible.length === 0) {
    if (rawPathsBySig.size === 0) {
      rejectedReasonsSet.add(
        allowedModeSet
          ? 'No connected path exists between these stops using the selected transportation modes.'
          : 'No connected path exists between the selected origin and destination stops.'
      );
    }

    return {
      originStop,
      destinationStop,
      sameOriginDestination: false,
      preferredPriority,
      alternatives: {
        cheapest: null,
        fastest: null,
        balanced: null,
      },
      feasibleCandidateCount: 0,
      rejectedReasons: Array.from(rejectedReasonsSet),
      excludedByVerifiedClosures,
      geometryDisclaimer: GEOMETRY_DISCLAIMER,
      dataDisclaimer: DATA_DISCLAIMER,
    };
  }

  // 1. Cheapest
  const byCheapest = [...feasible].sort(
    (a, b) =>
      a.totalFarePkr - b.totalFarePkr ||
      a.totalDurationMinutes - b.totalDurationMinutes ||
      a.transferCount - b.transferCount ||
      a.walkingDistanceKm - b.walkingDistanceKm
  );
  const cheapestCandidate = byCheapest[0];

  // 2. Fastest
  const byFastest = [...feasible].sort(
    (a, b) =>
      a.totalDurationMinutes - b.totalDurationMinutes ||
      a.transferCount - b.transferCount ||
      a.totalFarePkr - b.totalFarePkr ||
      a.walkingDistanceKm - b.walkingDistanceKm
  );
  const fastestCandidate = byFastest[0];

  // 3. Balanced (min-max normalized weighted score)
  const fares = feasible.map((c) => c.totalFarePkr);
  const durations = feasible.map((c) => c.totalDurationMinutes);
  const transfers = feasible.map((c) => c.transferCount);
  const walks = feasible.map((c) => c.walkingDistanceKm);

  const minFare = Math.min(...fares);
  const maxFare = Math.max(...fares);
  const minDur = Math.min(...durations);
  const maxDur = Math.max(...durations);
  const minTr = Math.min(...transfers);
  const maxTr = Math.max(...transfers);
  const minWalk = Math.min(...walks);
  const maxWalk = Math.max(...walks);

  const norm = (val: number, min: number, max: number) =>
    max === min ? 0 : (val - min) / (max - min);

  const scored = feasible
    .map((candidate) => {
      const score =
        weights.fare * norm(candidate.totalFarePkr, minFare, maxFare) +
        weights.duration * norm(candidate.totalDurationMinutes, minDur, maxDur) +
        weights.transfers * norm(candidate.transferCount, minTr, maxTr) +
        weights.walking * norm(candidate.walkingDistanceKm, minWalk, maxWalk);
      return { candidate, score: roundTo(score, 4) };
    })
    .sort(
      (a, b) =>
        a.score - b.score ||
        a.candidate.transferCount - b.candidate.transferCount ||
        a.candidate.totalDurationMinutes - b.candidate.totalDurationMinutes
    );

  // Prefer a genuinely distinct balanced option if multiple candidates exist and a runner-up is distinct
  let balancedPick = scored[0];
  if (
    scored.length > 2 &&
    (balancedPick.candidate.signature === cheapestCandidate.signature ||
      balancedPick.candidate.signature === fastestCandidate.signature)
  ) {
    const distinctPick = scored.find(
      (s) =>
        s.candidate.signature !== cheapestCandidate.signature &&
        s.candidate.signature !== fastestCandidate.signature
    );
    if (distinctPick && distinctPick.score - scored[0].score <= 0.35) {
      balancedPick = distinctPick;
    }
  }

  const balancedDetails: ComputedRoute['balancedScoreDetails'] = {
    normalizedScore: balancedPick.score,
    weights,
    methodologyNote:
      'Balanced route minimizes a min-max normalized weighted score across fare (35%), duration (40%), transfers (15%), and walking distance (10%) among feasible candidates. Weights reflect a heuristic trade-off rather than objective truth.',
  };

  return {
    originStop,
    destinationStop,
    sameOriginDestination: false,
    preferredPriority,
    alternatives: {
      cheapest: toComputedRoute(cheapestCandidate, 'cheapest', originStop, destinationStop),
      fastest: toComputedRoute(fastestCandidate, 'fastest', originStop, destinationStop),
      balanced: toComputedRoute(
        balancedPick.candidate,
        'balanced',
        originStop,
        destinationStop,
        balancedDetails
      ),
    },
    feasibleCandidateCount: feasible.length,
    rejectedReasons: Array.from(rejectedReasonsSet),
    excludedByVerifiedClosures,
    geometryDisclaimer: GEOMETRY_DISCLAIMER,
    dataDisclaimer: DATA_DISCLAIMER,
  };
}
