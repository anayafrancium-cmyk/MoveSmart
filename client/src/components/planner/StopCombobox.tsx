import { useState, useRef, useEffect } from 'react';
import { MapPin, Navigation, Search, X, ChevronDown } from 'lucide-react';
import { clsx } from 'clsx';
import { TransportStop } from '../../types/transit';
import { transitApi } from '../../services/api';

interface StopComboboxProps {
  id: string;
  label: string;
  placeholder: string;
  stops: TransportStop[];
  value: string;
  onChange: (stopId: string) => void;
  error?: string;
  allowGeolocation?: boolean;
  disabled?: boolean;
}

const stopTypeLabels: Record<TransportStop['stopType'], string> = {
  metro_station: 'Orange Line',
  metrobus_station: 'Metrobus',
  bus_stop: 'Bus Stop',
  hub: 'Transit Hub',
  landmark: 'Landmark',
};

export function StopCombobox({
  id,
  label,
  placeholder,
  stops,
  value,
  onChange,
  error,
  allowGeolocation = false,
  disabled = false,
}: StopComboboxProps) {
  const selectedStop = stops.find((s) => s.id === value) ?? null;
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  // Optional GPS nearby lookup state
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [nearbyResults, setNearbyResults] = useState<{
    items: Array<{ stop: TransportStop; straightLineDistanceKm: number }>;
    disclaimer: string;
  } | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const filtered = stops.filter((stop) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      stop.name.toLowerCase().includes(q) ||
      stop.area.toLowerCase().includes(q) ||
      stop.stopType.toLowerCase().includes(q)
    );
  });

  const handleSelect = (stop: TransportStop) => {
    onChange(stop.id);
    setQuery('');
    setOpen(false);
    setNearbyResults(null);
  };

  const handleClear = () => {
    onChange('');
    setQuery('');
    setNearbyResults(null);
  };

  const handleUseMyLocation = () => {
    setGeoError(null);
    setNearbyResults(null);

    if (!('geolocation' in navigator)) {
      setGeoError('Geolocation is not supported by your browser. Please search and select a stop manually.');
      return;
    }

    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const data = await transitApi.findNearbyStops(
            pos.coords.latitude,
            pos.coords.longitude,
            3
          );
          setNearbyResults({
            items: data.nearbyStops,
            disclaimer: data.proximityDisclaimer,
          });
        } catch {
          setGeoError('Unable to look up nearby stops from the server. Please select a stop from the list.');
        } finally {
          setGeoLoading(false);
        }
      },
      (err) => {
        setGeoLoading(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGeoError('Location permission was denied. Your location was not stored — please select a stop manually.');
        } else {
          setGeoError('Unable to determine your current location. Please select a stop manually.');
        }
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 }
    );
  };

  return (
    <div ref={containerRef} className="relative space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="block text-xs font-semibold uppercase tracking-wide text-navy-700">
          {label}
        </label>
        {allowGeolocation && (
          <button
            type="button"
            onClick={handleUseMyLocation}
            disabled={geoLoading || disabled}
            title="Uses your browser location once to suggest nearby stops; not stored or tracked in the background."
            className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-medium text-teal-700 hover:bg-teal-50 disabled:opacity-50"
          >
            <Navigation className="h-3 w-3" />
            {geoLoading ? 'Locating…' : 'Use my location'}
          </button>
        )}
      </div>

      <div className="relative">
        <div
          className={clsx(
            'flex items-center rounded-xl border bg-white px-3 py-2.5 text-sm transition-colors focus-within:ring-2 focus-within:ring-teal-500/30',
            error ? 'border-rose-400 focus-within:border-rose-500' : 'border-slate-300 focus-within:border-teal-600'
          )}
        >
          <MapPin className="mr-2 h-4 w-4 shrink-0 text-teal-700" />
          <input
            id={id}
            type="text"
            role="combobox"
            aria-expanded={open}
            aria-controls={`${id}-listbox`}
            aria-autocomplete="list"
            disabled={disabled}
            value={open ? query : selectedStop ? `${selectedStop.name} (${selectedStop.area})` : query}
            placeholder={placeholder}
            onFocus={() => {
              setOpen(true);
              setActiveIndex(0);
            }}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
              setActiveIndex(0);
              if (value && e.target.value === '') {
                onChange('');
              }
            }}
            onKeyDown={(e) => {
              if (!open && (e.key === 'ArrowDown' || e.key === 'Enter')) {
                setOpen(true);
                return;
              }
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIndex((prev) => Math.min(prev + 1, Math.max(0, filtered.length - 1)));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIndex((prev) => Math.max(prev - 1, 0));
              } else if (e.key === 'Enter' && open && filtered[activeIndex]) {
                e.preventDefault();
                handleSelect(filtered[activeIndex]);
              } else if (e.key === 'Escape') {
                setOpen(false);
              }
            }}
            className="w-full bg-transparent text-navy-900 placeholder:text-slate-400 focus:outline-none"
          />
          {(value || query) && (
            <button
              type="button"
              onClick={handleClear}
              aria-label={`Clear ${label}`}
              className="ml-1 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-navy-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-label={`Toggle ${label} options`}
            className="ml-1 rounded-md p-1 text-slate-400 hover:text-navy-700"
          >
            <ChevronDown className="h-4 w-4" />
          </button>
        </div>

        {open && (
          <ul
            id={`${id}-listbox`}
            role="listbox"
            className="absolute z-30 mt-1.5 max-h-64 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg"
          >
            {filtered.length === 0 ? (
              <li className="flex items-center gap-2 px-3 py-3 text-xs text-slate-500">
                <Search className="h-3.5 w-3.5" />
                No matching Lahore stops found.
              </li>
            ) : (
              filtered.map((stop, idx) => (
                <li
                  key={stop.id}
                  role="option"
                  aria-selected={stop.id === value}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handleSelect(stop);
                  }}
                  className={clsx(
                    'flex cursor-pointer items-center justify-between gap-2 px-3 py-2 text-sm',
                    idx === activeIndex ? 'bg-teal-50 text-teal-900' : 'hover:bg-slate-50',
                    stop.id === value && 'font-semibold'
                  )}
                >
                  <div>
                    <div className="text-navy-900">{stop.name}</div>
                    <div className="text-xs text-navy-500">{stop.area}</div>
                  </div>
                  <span className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-navy-700">
                    {stopTypeLabels[stop.stopType]}
                  </span>
                </li>
              ))
            )}
          </ul>
        )}
      </div>

      {allowGeolocation && !nearbyResults && !geoError && (
        <p className="text-[11px] text-navy-500">
          Location is optional and only requested on click to suggest nearby stops (never tracked in background).
        </p>
      )}

      {geoError && <p className="text-xs text-amber-700">{geoError}</p>}

      {nearbyResults && (
        <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-2.5 text-xs">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="font-semibold text-teal-900">Nearest stops (straight-line distance):</span>
            <button
              type="button"
              onClick={() => setNearbyResults(null)}
              className="text-teal-700 hover:underline"
            >
              Dismiss
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {nearbyResults.items.map(({ stop, straightLineDistanceKm }) => (
              <button
                key={stop.id}
                type="button"
                onClick={() => handleSelect(stop)}
                className="rounded-lg border border-teal-300 bg-white px-2.5 py-1 text-left font-medium text-navy-900 hover:bg-teal-100"
              >
                {stop.name} ({straightLineDistanceKm} km)
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-[11px] text-teal-800">{nearbyResults.disclaimer}</p>
        </div>
      )}

      {error && <p className="text-xs font-medium text-rose-600">{error}</p>}
    </div>
  );
}
