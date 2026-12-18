import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';

export function Footer() {
  return (
    <footer className="mt-auto border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Compass className="h-4 w-4 text-teal-700" />
              <span className="text-sm font-bold text-navy-900">MoveSmart Lahore</span>
            </div>
            <p className="max-w-xl text-xs text-navy-500">
              Demonstration dataset only: fares, durations, stops, and schematic paths are illustrative
              hackathon records — not official Punjab Mass Transit Authority schedules or live GPS feeds.
              Map tiles © OpenStreetMap contributors.
            </p>
          </div>
          <div className="flex flex-wrap gap-4 text-xs font-medium text-navy-600">
            <Link to="/planner" className="hover:text-teal-700">
              Journey Planner
            </Link>
            <Link to="/assistant" className="hover:text-teal-700">
              AI Assistant
            </Link>
            <Link to="/journeys" className="hover:text-teal-700">
              Journey Tracking
            </Link>
            <Link to="/reports" className="hover:text-teal-700">
              Community Reports
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
