import { TransportStop } from '../types/transit.js';

export interface StopMatchResult {
  status: 'matched' | 'ambiguous' | 'not_found';
  matchedStop: TransportStop | null;
  candidates: TransportStop[];
}

const STOP_SYNONYMS: Record<string, string[]> = {
  pu: ['punjab university', 'pu new campus', 'quaid-e-azam campus', 'new campus'],
  liberty: ['liberty market', 'liberty chowk', 'gulberg liberty'],
  kalma: ['kalma chowk'],
  thokar: ['thokar niaz baig', 'thokar'],
  railway: ['lahore junction', 'railway station', 'train station'],
  airport: ['allama iqbal', 'airport'],
  dha: ['dha phase 5', 'lums'],
  emporium: ['emporium mall', 'johar town', 'expo centre'],
  mall: ['mall road', 'regal chowk'],
  anarkali: ['anarkali'],
  chauburji: ['chauburji'],
  canal: ['canal station', 'canal metrobus'],
  gulberg: ['gulberg main boulevard', 'liberty market'],
};

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function matchStopByName(query: string | null | undefined, stops: TransportStop[]): StopMatchResult {
  if (!query || !query.trim()) {
    return { status: 'not_found', matchedStop: null, candidates: [] };
  }

  const q = normalize(query);
  if (!q) {
    return { status: 'not_found', matchedStop: null, candidates: [] };
  }

  // 1. Exact full name or code match
  const exact = stops.find(
    (s) => normalize(s.name) === q || normalize(s.code.replace(/^stop_/, '')) === q
  );
  if (exact) {
    return { status: 'matched', matchedStop: exact, candidates: [exact] };
  }

  // 2. Score every stop by token overlap, substring match, and known synonyms
  const queryTokens = q.split(' ').filter((t) => t.length >= 2);
  const scored: Array<{ stop: TransportStop; score: number }> = [];

  for (const stop of stops) {
    const nameNorm = normalize(stop.name);
    const areaNorm = normalize(stop.area);
    let score = 0;

    if (nameNorm.includes(q)) score += 60;
    if (areaNorm.includes(q)) score += 35;

    for (const token of queryTokens) {
      if (nameNorm.includes(token)) score += 20;
      else if (areaNorm.includes(token)) score += 12;
    }

    for (const [alias, targets] of Object.entries(STOP_SYNONYMS)) {
      if (q.includes(alias)) {
        for (const target of targets) {
          if (nameNorm.includes(target) || areaNorm.includes(target)) {
            score += 25;
            break;
          }
        }
      }
    }

    if (score > 0) {
      scored.push({ stop, score });
    }
  }

  scored.sort((a, b) => b.score - a.score || a.stop.name.localeCompare(b.stop.name));

  if (scored.length === 0) {
    return { status: 'not_found', matchedStop: null, candidates: [] };
  }

  if (scored.length === 1) {
    return { status: 'matched', matchedStop: scored[0].stop, candidates: [scored[0].stop] };
  }

  const top = scored[0];
  const second = scored[1];

  // If multiple stops contain the entire query phrase in their name, it's genuinely ambiguous
  const nameMatchesForQuery = scored.filter((s) => normalize(s.stop.name).includes(q));
  if (nameMatchesForQuery.length > 1) {
    return {
      status: 'ambiguous',
      matchedStop: null,
      candidates: nameMatchesForQuery.slice(0, 4).map((s) => s.stop),
    };
  }

  // Clear winner if top score significantly exceeds runner-up (e.g. >= 55 and 25+ points ahead)
  if (top.score >= 55 && top.score - second.score >= 25) {
    return { status: 'matched', matchedStop: top.stop, candidates: [top.stop] };
  }

  // Otherwise ambiguous — return top 4 candidates for user clarification
  return {
    status: 'ambiguous',
    matchedStop: null,
    candidates: scored.slice(0, 4).map((s) => s.stop),
  };
}

export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 100) / 100;
}
