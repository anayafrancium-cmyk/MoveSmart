import { useState } from 'react';
import { Shield, User, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import { AlertBanner } from '../components/common/AlertBanner';

export function AccountPage() {
  const { user, loading, login, register, logout } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register(name, email, password);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-md px-4 py-12 text-center text-sm text-navy-600">
        Loading account session…
      </div>
    );
  }

  if (user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-10 sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-700">
              <User className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-navy-900">{user.name}</h1>
                <Badge tone={user.role === 'admin' ? 'amber' : 'teal'}>{user.role}</Badge>
              </div>
              <p className="text-sm text-navy-600">{user.email}</p>
            </div>
          </div>

          {user.role === 'admin' && (
            <AlertBanner tone="info" title="Moderator Access Enabled">
              You can verify or reject pending community disruption reports on the Reports page.
            </AlertBanner>
          )}

          <div className="border-t border-slate-100 pt-4">
            <Button variant="outline" onClick={() => logout()}>
              <LogOut className="h-4 w-4" />
              Sign Out
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md px-4 py-10 sm:px-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
        <div className="flex items-center gap-2">
          <Shield className="h-5 w-5 text-teal-700" />
          <h1 className="text-xl font-bold text-navy-900">
            {mode === 'login' ? 'Sign In to MoveSmart' : 'Create MoveSmart Account'}
          </h1>
        </div>

        <div className="flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`flex-1 rounded-lg py-2 ${
              mode === 'login' ? 'bg-white text-navy-900 shadow-sm' : 'text-navy-600'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`flex-1 rounded-lg py-2 ${
              mode === 'register' ? 'bg-white text-navy-900 shadow-sm' : 'text-navy-600'
            }`}
          >
            Register
          </button>
        </div>

        {error && <AlertBanner tone="error">{error}</AlertBanner>}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'register' && (
            <div>
              <label htmlFor="auth-name" className="block text-xs font-semibold text-navy-700">
                Full Name
              </label>
              <input
                id="auth-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-navy-900"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs font-semibold text-navy-700">
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-navy-900"
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="block text-xs font-semibold text-navy-700">
              Password (min 8 characters)
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-navy-900"
            />
          </div>

          <Button type="submit" loading={submitting} className="w-full">
            {mode === 'login' ? 'Sign In' : 'Create Account'}
          </Button>
        </form>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-navy-600 space-y-1">
          <p className="font-semibold text-navy-800">Local Hackathon Demo Accounts (Seeded):</p>
          <p>Commuter: <code>demo@movesmart.pk</code> / <code>DemoPass123!</code></p>
          <p>Moderator: <code>admin@movesmart.pk</code> / <code>AdminPass123!</code></p>
        </div>
      </div>
    </div>
  );
}
