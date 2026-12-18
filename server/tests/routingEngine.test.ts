import { describe, it, expect } from 'vitest';
import { computeRoutes, ActiveReportForRouting } from '../src/services/routingEngine.js';
import { GraphEdge, TransportStop } from '../src/types/transit.js';

const makeStop = (id: string, name: string, lat: number, lng: number): TransportStop => ({
  id,
  code: `code_${id}`,
  name,
  area: 'Lahore',
  latitude: lat,
  longitude: lng,
  stopType: 'hub',
  description: '',
  lightingInfo: 'Unavailable',
  accessibilityInfo: 'Unavailable',
  isActive: true,
  dataSource: 'test',
  verificationStatus: 'demonstration',
  lastVerifiedAt: null,
});

const makeEdge = (
  id: string,
  fromStopId: string,
  toStopId: string,
  opts: Partial<GraphEdge> = {}
): GraphEdge => ({
  id,
  connectionCode: `conn_${id}`,
  fromStopId,
  toStopId,
  modeId: opts.modeId ?? 'mode_feeder',
  modeCode: opts.modeCode ?? 'feeder_bus',
  modeName: opts.modeName ?? 'Feeder Bus',
  modeColorHex: opts.modeColorHex ?? '#2563eb',
  isPublicTransport: opts.isPublicTransport ?? (opts.modeCode !== 'walking'),
  routeLabel: opts.routeLabel ?? `Line ${id}`,
  farePkr: opts.farePkr ?? 30,
  travelDurationMinutes: opts.travelDurationMinutes ?? 10,
  waitingDurationMinutes: opts.waitingDurationMinutes ?? 4,
  transferDurationMinutes: opts.transferDurationMinutes ?? 2,
  distanceKm: opts.distanceKm ?? 2.5,
  geometryType: 'schematic',
  routeGeometry: null,
  dataSource: 'test',
  verificationStatus: 'demonstration',
  lastVerifiedAt: null,
});

const S_A = makeStop('stop-a', 'Stop A', 31.51, 74.34);
const S_B = makeStop('stop-b', 'Stop B', 31.50, 74.33);
const S_C = makeStop('stop-c', 'Stop C', 31.52, 74.32);
const S_D = makeStop('stop-d', 'Stop D', 31.49, 74.29);
const S_ISOLATED = makeStop('stop-z', 'Isolated Stop Z', 31.60, 74.40);

const baseStops = [S_A, S_B, S_C, S_D, S_ISOLATED];

// Network with 3 distinct paths A -> D:
// 1) Cheapest: A -> B (walk, 0 PKR, 18m, 1.4km) -> D (local_bus, 20 PKR, 20m travel + 5m wait + 0m transfer=25m, 4.0km) => Total 20 PKR, 43 min, 0 public transfers, 1.4 km walk
// 2) Fastest: A -> D (electric_bus, 120 PKR, 14m travel + 3m wait = 17m, 5.2km) => Total 120 PKR, 17 min, 0 transfers, 0 km walk
// 3) Balanced: A -> C (metrobus, 30 PKR, 8m travel + 3m wait = 11m) -> D (feeder_bus, 25 PKR, 10m travel + 4m wait + 2m transfer = 16m) => Total 55 PKR, 27 min, 1 transfer, 0 km walk
const baseEdges: GraphEdge[] = [
  makeEdge('e-walk-ab', 'stop-a', 'stop-b', {
    modeId: 'm-walk',
    modeCode: 'walking',
    modeName: 'Walking',
    isPublicTransport: false,
    routeLabel: 'Walk A to B',
    farePkr: 0,
    travelDurationMinutes: 18,
    waitingDurationMinutes: 0,
    transferDurationMinutes: 0,
    distanceKm: 1.4,
  }),
  makeEdge('e-local-bd', 'stop-b', 'stop-d', {
    modeId: 'm-local',
    modeCode: 'local_bus',
    modeName: 'Local Bus',
    isPublicTransport: true,
    routeLabel: 'Local B-D',
    farePkr: 20,
    travelDurationMinutes: 20,
    waitingDurationMinutes: 5,
    transferDurationMinutes: 2,
    distanceKm: 4.0,
  }),
  makeEdge('e-elec-ad', 'stop-a', 'stop-d', {
    modeId: 'm-elec',
    modeCode: 'electric_bus',
    modeName: 'Electric Bus',
    isPublicTransport: true,
    routeLabel: 'Electric Express',
    farePkr: 120,
    travelDurationMinutes: 14,
    waitingDurationMinutes: 3,
    transferDurationMinutes: 0,
    distanceKm: 5.2,
  }),
  makeEdge('e-metro-ac', 'stop-a', 'stop-c', {
    modeId: 'm-metro',
    modeCode: 'metrobus',
    modeName: 'Metrobus',
    isPublicTransport: true,
    routeLabel: 'Metrobus North',
    farePkr: 30,
    travelDurationMinutes: 8,
    waitingDurationMinutes: 3,
    transferDurationMinutes: 2,
    distanceKm: 2.0,
  }),
  makeEdge('e-feeder-cd', 'stop-c', 'stop-d', {
    modeId: 'm-feeder',
    modeCode: 'feeder_bus',
    modeName: 'Feeder Bus',
    isPublicTransport: true,
    routeLabel: 'Feeder C-D',
    farePkr: 25,
    travelDurationMinutes: 10,
    waitingDurationMinutes: 4,
    transferDurationMinutes: 2,
    distanceKm: 3.1,
  }),
  // Cyclic edge D -> A and C -> A to verify cycle prevention
  makeEdge('e-cycle-da', 'stop-d', 'stop-a', {
    modeId: 'm-local',
    modeCode: 'local_bus',
    modeName: 'Local Bus',
    farePkr: 15,
    travelDurationMinutes: 12,
  }),
  makeEdge('e-cycle-ca', 'stop-c', 'stop-a', {
    modeId: 'm-metro',
    modeCode: 'metrobus',
    modeName: 'Metrobus',
    routeLabel: 'Metrobus South',
    farePkr: 30,
    travelDurationMinutes: 8,
  }),
];

describe('Deterministic Routing Engine', () => {
  it('selects distinct cheapest, fastest, and balanced routes and reconciles totals', () => {
    const result = computeRoutes(baseStops, baseEdges, [], {
      originStopId: 'stop-a',
      destinationStopId: 'stop-d',
      priority: 'balanced',
    });

    expect(result.sameOriginDestination).toBe(false);
    expect(result.feasibleCandidateCount).toBe(3);

    const cheapest = result.alternatives.cheapest!;
    const fastest = result.alternatives.fastest!;
    const balanced = result.alternatives.balanced!;

    expect(cheapest.totalFarePkr).toBe(20);
    expect(cheapest.totalDurationMinutes).toBe(43);
    expect(cheapest.walkingDistanceKm).toBe(1.4);
    expect(cheapest.transferCount).toBe(0); // Walk -> 1st public bus = 0 public transit transfers

    expect(fastest.totalFarePkr).toBe(120);
    expect(fastest.totalDurationMinutes).toBe(17);
    expect(fastest.walkingDistanceKm).toBe(0);
    expect(fastest.transferCount).toBe(0);

    expect(balanced.totalFarePkr).toBe(55);
    expect(balanced.totalDurationMinutes).toBe(27);
    expect(balanced.transferCount).toBe(1);
    expect(balanced.balancedScoreDetails).toBeDefined();

    // Exact segment reconciliation check
    for (const route of [cheapest, fastest, balanced]) {
      const segFareSum = route.segments.reduce((s, seg) => s + seg.farePkr, 0);
      const segDurSum = route.segments.reduce((s, seg) => s + seg.totalSegmentDurationMinutes, 0);
      expect(segFareSum).toBeCloseTo(route.totalFarePkr, 2);
      expect(segDurSum).toBe(route.totalDurationMinutes);
    }
  });

  it('does not count staying on the same public transit corridor as a transfer or double-count wait', () => {
    const continuationEdges: GraphEdge[] = [
      makeEdge('m1', 'stop-a', 'stop-b', {
        modeId: 'm-metro',
        modeCode: 'metrobus',
        modeName: 'Metrobus',
        routeLabel: 'Metrobus Northbound',
        farePkr: 30,
        travelDurationMinutes: 5,
        waitingDurationMinutes: 3,
        transferDurationMinutes: 2,
        distanceKm: 1.8,
      }),
      makeEdge('m2', 'stop-b', 'stop-c', {
        modeId: 'm-metro',
        modeCode: 'metrobus',
        modeName: 'Metrobus',
        routeLabel: 'Metrobus Northbound',
        farePkr: 30,
        travelDurationMinutes: 5,
        waitingDurationMinutes: 3,
        transferDurationMinutes: 2,
        distanceKm: 1.7,
      }),
    ];

    const result = computeRoutes(baseStops, continuationEdges, [], {
      originStopId: 'stop-a',
      destinationStopId: 'stop-c',
    });

    const route = result.alternatives.fastest!;
    expect(route.transferCount).toBe(0);
    // Seg 1: 5 + 3 + 0 = 8; Seg 2 (continuation): 5 + 0 + 0 = 5 => total 13
    expect(route.totalDurationMinutes).toBe(13);
    expect(route.segments[1].waitingDurationMinutes).toBe(0);
    expect(route.segments[1].transferDurationMinutes).toBe(0);
  });

  it('enforces budget, duration, walking distance, transfer, and mode restrictions', () => {
    // Budget <= 60 excludes electric express (120 PKR)
    const budgetRes = computeRoutes(baseStops, baseEdges, [], {
      originStopId: 'stop-a',
      destinationStopId: 'stop-d',
      maxBudgetPkr: 60,
    });
    expect(budgetRes.alternatives.fastest?.totalFarePkr).toBeLessThanOrEqual(60);
    expect(budgetRes.alternatives.fastest?.totalDurationMinutes).toBe(27);

    // Max duration <= 20 excludes cheapest (43m) and balanced (27m), keeping only fastest (17m)
    const durRes = computeRoutes(baseStops, baseEdges, [], {
      originStopId: 'stop-a',
      destinationStopId: 'stop-d',
      maxDurationMinutes: 20,
    });
    expect(durRes.feasibleCandidateCount).toBe(1);
    expect(durRes.alternatives.cheapest?.totalDurationMinutes).toBe(17);

    // Max walking distance 0.5 km excludes A->B(walk 1.4km)->D
    const walkRes = computeRoutes(baseStops, baseEdges, [], {
      originStopId: 'stop-a',
      destinationStopId: 'stop-d',
      maxWalkingDistanceKm: 0.5,
    });
    expect(walkRes.feasibleCandidateCount).toBe(2);
    expect(walkRes.alternatives.cheapest?.totalFarePkr).toBe(55);

    // Max transfers = 0 excludes A->C->D (1 transfer)
    const trRes = computeRoutes(baseStops, baseEdges, [], {
      originStopId: 'stop-a',
      destinationStopId: 'stop-d',
      maxTransfers: 0,
    });
    expect(trRes.feasibleCandidateCount).toBe(2);

    // Mode restriction: only electric_bus
    const modeRes = computeRoutes(baseStops, baseEdges, [], {
      originStopId: 'stop-a',
      destinationStopId: 'stop-d',
      allowedModes: ['electric_bus'],
    });
    expect(modeRes.feasibleCandidateCount).toBe(1);
    expect(modeRes.alternatives.balanced?.modesUsed[0].code).toBe('electric_bus');
  });

  it('handles arrival deadline feasibility, high-risk buffer warnings, and infeasible deadlines', () => {
    const fixedNow = new Date('2026-12-18T10:00:00.000Z');

    // Deadline 22 min away, buffer 10 min => 17m route can arrive (10:17 <= 10:22) but violates buffer => high_risk
    const tightDeadline = new Date(fixedNow.getTime() + 22 * 60_000).toISOString();
    const tightRes = computeRoutes(
      baseStops,
      baseEdges,
      [],
      {
        originStopId: 'stop-a',
        destinationStopId: 'stop-d',
        arrivalDeadline: tightDeadline,
        uncertaintyBufferMinutes: 10,
      },
      { now: fixedNow }
    );
    expect(tightRes.feasibleCandidateCount).toBe(1);
    expect(tightRes.alternatives.fastest?.deadlineStatus).toBe('high_risk');
    expect(tightRes.alternatives.fastest?.latestDepartureTime).toBeDefined();

    // Deadline 10 min away => all routes infeasible
    const impossibleDeadline = new Date(fixedNow.getTime() + 10 * 60_000).toISOString();
    const impossibleRes = computeRoutes(
      baseStops,
      baseEdges,
      [],
      {
        originStopId: 'stop-a',
        destinationStopId: 'stop-d',
        arrivalDeadline: impossibleDeadline,
        uncertaintyBufferMinutes: 5,
      },
      { now: fixedNow }
    );
    expect(impossibleRes.feasibleCandidateCount).toBe(0);
    expect(impossibleRes.alternatives.cheapest).toBeNull();
  });

  it('handles disconnected network, identical origin/destination, and no feasible route', () => {
    const disconnected = computeRoutes(baseStops, baseEdges, [], {
      originStopId: 'stop-a',
      destinationStopId: 'stop-z',
    });
    expect(disconnected.feasibleCandidateCount).toBe(0);
    expect(disconnected.alternatives.cheapest).toBeNull();
    expect(disconnected.rejectedReasons.length).toBeGreaterThan(0);

    const sameStop = computeRoutes(baseStops, baseEdges, [], {
      originStopId: 'stop-a',
      destinationStopId: 'stop-a',
    });
    expect(sameStop.sameOriginDestination).toBe(true);
    expect(sameStop.alternatives.balanced).toBeNull();

    const impossibleBudget = computeRoutes(baseStops, baseEdges, [], {
      originStopId: 'stop-a',
      destinationStopId: 'stop-d',
      maxBudgetPkr: 5,
    });
    expect(impossibleBudget.feasibleCandidateCount).toBe(0);
    expect(impossibleBudget.rejectedReasons[0]).toContain('budget');
  });

  it('never blocks routes for unverified reports, but excludes closures when verified', () => {
    const unverifiedClosure: ActiveReportForRouting = {
      id: 'rep-1',
      category: 'route_closure',
      description: 'Unverified rumor of closure',
      modeId: 'm-elec',
      stopId: null,
      status: 'pending',
      verificationStatus: 'unverified',
      createdAt: new Date().toISOString(),
    };

    const resWithUnverified = computeRoutes(baseStops, baseEdges, [unverifiedClosure], {
      originStopId: 'stop-a',
      destinationStopId: 'stop-d',
    });
    expect(resWithUnverified.excludedByVerifiedClosures).toBe(0);
    expect(resWithUnverified.alternatives.fastest?.totalFarePkr).toBe(120);
    expect(resWithUnverified.alternatives.fastest?.communityAdvisories.length).toBe(1);

    const verifiedClosure: ActiveReportForRouting = {
      ...unverifiedClosure,
      id: 'rep-2',
      status: 'verified',
      verificationStatus: 'verified',
    };

    const resWithVerified = computeRoutes(baseStops, baseEdges, [verifiedClosure], {
      originStopId: 'stop-a',
      destinationStopId: 'stop-d',
    });
    expect(resWithVerified.excludedByVerifiedClosures).toBe(1);
    expect(resWithVerified.alternatives.fastest?.totalDurationMinutes).toBe(27);
  });
});
