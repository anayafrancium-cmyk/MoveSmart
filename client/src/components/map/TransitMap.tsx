import { useEffect } from 'react';
import { MapContainer, TileLayer, Polyline, CircleMarker, Tooltip, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import { ComputedRoute, RouteCategory, TransportStop } from '../../types/transit';
import { clsx } from 'clsx';

interface TransitMapProps {
  route?: ComputedRoute | null;
  stops?: TransportStop[];
  availableCategories?: RouteCategory[];
  selectedCategory?: RouteCategory;
  onSelectCategory?: (category: RouteCategory) => void;
  heightClass?: string;
}

const LAHORE_CENTER: [number, number] = [31.5204, 74.3300];

function FitBoundsHelper({ points }: { points: Array<[number, number]> }) {
  const map = useMap();

  useEffect(() => {
    if (points.length === 0) return;
    if (points.length === 1) {
      map.setView(points[0], 13);
      return;
    }
    const bounds = L.latLngBounds(points);
    map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 });
  }, [map, points]);

  return null;
}

export function TransitMap({
  route,
  stops = [],
  availableCategories,
  selectedCategory,
  onSelectCategory,
  heightClass = 'h-[420px]',
}: TransitMapProps) {
  const routePoints: Array<[number, number]> = route
    ? route.segments.flatMap((s) => s.coordinates)
    : stops.map((s) => [s.latitude, s.longitude]);

  // Unique intermediate & endpoint stops from the active route
  const routeStopsMap = new Map<
    string,
    { id: string; name: string; area: string; lat: number; lng: number; role: 'origin' | 'destination' | 'intermediate' }
  >();

  if (route) {
    route.segments.forEach((seg, idx) => {
      if (idx === 0) {
        routeStopsMap.set(seg.fromStop.id, {
          id: seg.fromStop.id,
          name: seg.fromStop.name,
          area: seg.fromStop.area,
          lat: seg.fromStop.latitude,
          lng: seg.fromStop.longitude,
          role: 'origin',
        });
      } else if (!routeStopsMap.has(seg.fromStop.id)) {
        routeStopsMap.set(seg.fromStop.id, {
          id: seg.fromStop.id,
          name: seg.fromStop.name,
          area: seg.fromStop.area,
          lat: seg.fromStop.latitude,
          lng: seg.fromStop.longitude,
          role: 'intermediate',
        });
      }

      const isFinalDest = idx === route.segments.length - 1;
      routeStopsMap.set(seg.toStop.id, {
        id: seg.toStop.id,
        name: seg.toStop.name,
        area: seg.toStop.area,
        lat: seg.toStop.latitude,
        lng: seg.toStop.longitude,
        role: isFinalDest ? 'destination' : 'intermediate',
      });
    });
  }

  const routeStops = Array.from(routeStopsMap.values());

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
        <div>
          <h3 className="text-sm font-bold text-navy-900">
            {route ? `Route Map — ${route.categoryLabel}` : 'Lahore Demonstration Transit Stops'}
          </h3>
          <p className="text-[11px] text-navy-500">
            Schematic approximation: straight-line connections shown where road geometry is unavailable.
          </p>
        </div>

        {availableCategories && onSelectCategory && selectedCategory && (
          <div className="flex items-center gap-1.5">
            {availableCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => onSelectCategory(cat)}
                className={clsx(
                  'rounded-lg px-2.5 py-1 text-xs font-semibold capitalize transition-colors',
                  selectedCategory === cat
                    ? 'bg-teal-700 text-white'
                    : 'border border-slate-200 bg-white text-navy-700 hover:bg-slate-100'
                )}
              >
                {cat}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className={clsx('relative w-full', heightClass)}>
        <MapContainer
          center={LAHORE_CENTER}
          zoom={12}
          className="h-full w-full"
          scrollWheelZoom={false}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          <FitBoundsHelper points={routePoints} />

          {/* Background stop pins when showing overview or non-route stops */}
          {!route &&
            stops.map((stop) => (
              <CircleMarker
                key={stop.id}
                center={[stop.latitude, stop.longitude]}
                radius={6}
                pathOptions={{
                  color: '#102a43',
                  fillColor: '#147d64',
                  fillOpacity: 0.9,
                  weight: 2,
                }}
              >
                <Tooltip direction="top" offset={[0, -6]}>
                  <span className="font-semibold">{stop.name}</span> ({stop.area})
                </Tooltip>
                <Popup>
                  <div className="text-xs">
                    <p className="font-bold text-navy-900">{stop.name}</p>
                    <p className="text-navy-600">{stop.area}</p>
                    <p className="mt-1 text-[11px] text-slate-500">{stop.description}</p>
                  </div>
                </Popup>
              </CircleMarker>
            ))}

          {/* Route segments */}
          {route &&
            route.segments.map((seg) => {
              const isWalk = seg.mode.code === 'walking';
              return (
                <Polyline
                  key={seg.connectionId}
                  positions={seg.coordinates}
                  pathOptions={{
                    color: seg.mode.colorHex,
                    weight: isWalk ? 4 : 6,
                    opacity: 0.9,
                    dashArray: isWalk ? '6 8' : undefined,
                  }}
                >
                  <Tooltip sticky>
                    <div className="text-xs">
                      <strong>{seg.mode.name}</strong>: {seg.fromStop.name} → {seg.toStop.name}
                      <br />
                      PKR {seg.farePkr} · {seg.totalSegmentDurationMinutes} min ({seg.geometryType})
                    </div>
                  </Tooltip>
                </Polyline>
              );
            })}

          {/* Origin, intermediate, destination markers */}
          {route &&
            routeStops.map((stop) => {
              const fill =
                stop.role === 'origin'
                  ? '#0d9488'
                  : stop.role === 'destination'
                    ? '#102a43'
                    : '#ffffff';
              const stroke = stop.role === 'intermediate' ? '#102a43' : '#ffffff';
              const radius = stop.role === 'intermediate' ? 6 : 9;

              return (
                <CircleMarker
                  key={stop.id}
                  center={[stop.lat, stop.lng]}
                  radius={radius}
                  pathOptions={{
                    color: stroke,
                    fillColor: fill,
                    fillOpacity: 1,
                    weight: 2.5,
                  }}
                >
                  <Tooltip permanent={stop.role !== 'intermediate'} direction="top" offset={[0, -8]}>
                    <span className="text-xs font-bold">
                      {stop.role === 'origin'
                        ? `Origin: ${stop.name}`
                        : stop.role === 'destination'
                          ? `Dest: ${stop.name}`
                          : stop.name}
                    </span>
                  </Tooltip>
                  <Popup>
                    <div className="text-xs">
                      <p className="font-bold">{stop.name}</p>
                      <p className="text-slate-600">{stop.area}</p>
                    </div>
                  </Popup>
                </CircleMarker>
              );
            })}
        </MapContainer>
      </div>

      {/* Legend */}
      {route && (
        <div className="flex flex-wrap items-center gap-4 border-t border-slate-100 bg-white px-4 py-2.5 text-xs text-navy-700">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-teal-600 border border-white shadow" /> Origin
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-navy-900 border border-white shadow" /> Destination
          </span>
          {route.modesUsed.map((m) => (
            <span key={m.code} className="inline-flex items-center gap-1.5">
              <span
                className={clsx(
                  'inline-block h-1 w-5 rounded',
                  m.code === 'walking' && 'border-b-2 border-dashed'
                )}
                style={{ backgroundColor: m.code === 'walking' ? 'transparent' : m.colorHex, borderColor: m.colorHex }}
              />
              {m.name}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
