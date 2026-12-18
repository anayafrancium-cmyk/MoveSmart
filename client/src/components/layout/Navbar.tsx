import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import {
  Compass,
  Map as MapIcon,
  Sparkles,
  Clock,
  AlertTriangle,
  User,
  Menu,
  X,
  LogOut,
} from 'lucide-react';
import { clsx } from 'clsx';
import { useAuth } from '../../context/AuthContext';

const navItems = [
  { to: '/', label: 'Home', icon: Compass },
  { to: '/planner', label: 'Journey Planner', icon: MapIcon },
  { to: '/assistant', label: 'AI Assistant', icon: Sparkles },
  { to: '/journeys', label: 'My Journeys', icon: Clock },
  { to: '/reports', label: 'Reports', icon: AlertTriangle },
];

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, logout } = useAuth();

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy-900 text-teal-400 shadow-sm">
            <Compass className="h-5 w-5" />
          </div>
          <div>
            <span className="text-lg font-extrabold tracking-tight text-navy-900">
              Move<span className="text-teal-700">Smart</span>
            </span>
            <span className="ml-2 hidden rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-navy-600 sm:inline-block">
              Lahore Demo
            </span>
          </div>
        </Link>

        {/* Desktop nav */}
        <nav className="hidden items-center gap-1 md:flex" aria-label="Main navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  clsx(
                    'flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-teal-50 text-teal-800'
                      : 'text-navy-600 hover:bg-slate-100 hover:text-navy-900'
                  )
                }
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </NavLink>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          {user ? (
            <div className="flex items-center gap-2">
              <Link
                to="/account"
                className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-navy-800 hover:bg-slate-100"
              >
                <User className="h-3.5 w-3.5 text-teal-700" />
                <span>{user.name}</span>
                {user.role === 'admin' && (
                  <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] text-amber-800">
                    Admin
                  </span>
                )}
              </Link>
              <button
                type="button"
                onClick={() => logout()}
                title="Sign out"
                aria-label="Sign out"
                className="rounded-xl p-2 text-navy-500 hover:bg-slate-100 hover:text-navy-900"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <Link
              to="/account"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-navy-800 hover:bg-slate-50"
            >
              <User className="h-4 w-4 text-teal-700" />
              Sign In
            </Link>
          )}
        </div>

        {/* Mobile menu toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={mobileOpen}
          className="rounded-xl p-2 text-navy-700 hover:bg-slate-100 md:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-3 md:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    clsx(
                      'flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium',
                      isActive ? 'bg-teal-50 text-teal-800' : 'text-navy-700 hover:bg-slate-100'
                    )
                  }
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </NavLink>
              );
            })}
            <NavLink
              to="/account"
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                clsx(
                  'flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium',
                  isActive ? 'bg-teal-50 text-teal-800' : 'text-navy-700 hover:bg-slate-100'
                )
              }
            >
              <User className="h-4 w-4" />
              {user ? `Account (${user.name})` : 'Sign In / Register'}
            </NavLink>
          </nav>
        </div>
      )}
    </header>
  );
}
