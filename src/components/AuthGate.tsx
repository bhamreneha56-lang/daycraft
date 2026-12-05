import React, { useEffect, useState } from 'react';
import { Flame, User, KeyRound } from 'lucide-react';
import { apiFetch, setStoredToken } from '../utils/api';
import { StreakLogo } from './StreakLogo';
import { PasswordInput } from './PasswordInput';

interface AuthGateProps {
  hasUser: boolean;
  onAuthenticated: (username: string) => void;
}

export const AuthGate: React.FC<AuthGateProps> = ({ hasUser, onAuthenticated }) => {
  const [mode, setMode] = useState<'login' | 'signup' | 'forgot'>(hasUser ? 'login' : 'signup');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setMode(hasUser ? 'login' : 'signup');
  }, [hasUser]);

  const isSignup = mode === 'signup';
  const isForgot = mode === 'forgot';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if ((isSignup || isForgot) && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const endpoint = isSignup
        ? '/api/auth/setup'
        : isForgot
        ? '/api/auth/forgot-password'
        : '/api/auth/login';
      const payload = isForgot ? { username, newPassword: password } : { username, password };
      const data = await apiFetch<{ token: string; user: { username: string } }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setStoredToken(data.token);
      onAuthenticated(data.user.username);
    } catch (err: any) {
      setError(err.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ backgroundColor: 'var(--bg-app)' }}>
      <div className="card modal-pop w-full max-w-md p-8 space-y-6">
        <div className="flex flex-col items-center text-center space-y-2">
          <StreakLogo size={62} />
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>
            <Flame className="w-3.5 h-3.5" />
            <span>Streak • IST Personal Tracker</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight">
            {isSignup ? 'Create Your Account' : isForgot ? 'Reset Your Password' : 'Welcome Back'}
          </h1>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            {isSignup
              ? 'Create a username & password to start tracking your daily streaks and focus.'
              : isForgot
              ? 'Enter your username and choose a new password directly.'
              : 'Enter your username & password to unlock your dashboard.'}
          </p>
        </div>

        {/* Mode Switcher: Sign In vs Create Account vs Forgot Password */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl" style={{ backgroundColor: 'var(--bg-subtle)' }}>
          {([
            { id: 'login', label: 'Sign In' },
            { id: 'signup', label: 'Create Account' },
            { id: 'forgot', label: 'Forgot Password' },
          ] as const).map((tab) => {
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setMode(tab.id);
                  if (tab.id === 'forgot') {
                    setPassword('');
                    setConfirmPassword('');
                  }
                  setError('');
                }}
                className="py-2 px-1 rounded-lg text-[11px] sm:text-xs font-semibold cursor-pointer transition-all truncate"
                style={{
                  backgroundColor: active ? 'var(--bg-card)' : 'transparent',
                  color: active ? 'var(--text-main)' : 'var(--text-muted)',
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-muted)' }}>
              Username
            </label>
            <div className="relative">
              <User className="w-4 h-4 absolute left-3.5 top-3" style={{ color: 'var(--text-muted)' }} />
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter username"
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border text-sm outline-none"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                {isForgot ? 'New Password' : 'Password'}
              </label>
              {mode === 'login' && (
                <button
                  type="button"
                  onClick={() => {
                    setMode('forgot');
                    setPassword('');
                    setConfirmPassword('');
                    setError('');
                  }}
                  className="text-[11px] font-semibold underline cursor-pointer"
                  style={{ color: 'var(--accent)' }}
                >
                  Forgot password?
                </button>
              )}
              {isForgot && (
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setPassword('');
                    setConfirmPassword('');
                    setError('');
                  }}
                  className="text-[11px] font-semibold underline cursor-pointer"
                  style={{ color: 'var(--accent)' }}
                >
                  Back to Sign In
                </button>
              )}
            </div>
            <PasswordInput
              required
              value={password}
              onChange={setPassword}
              placeholder={isForgot ? 'Enter new password' : 'Enter password'}
              leftIcon={<KeyRound className="w-4 h-4 absolute left-3.5 top-3" style={{ color: 'var(--text-muted)' }} />}
              className="w-full pl-10 py-2.5 rounded-xl border text-sm outline-none"
              inputStyle={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
            />
          </div>

          {(isSignup || isForgot) && (
            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-muted)' }}>
                {isForgot ? 'Confirm New Password' : 'Confirm Password'}
              </label>
              <PasswordInput
                required
                value={confirmPassword}
                onChange={setConfirmPassword}
                placeholder="Repeat password"
                leftIcon={<KeyRound className="w-4 h-4 absolute left-3.5 top-3" style={{ color: 'var(--text-muted)' }} />}
                className="w-full pl-10 py-2.5 rounded-xl border text-sm outline-none"
                inputStyle={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
              />
            </div>
          )}

          {error && (
            <div className="text-xs px-3 py-2 rounded-lg font-medium" style={{ backgroundColor: 'rgba(201,115,91,0.15)', color: 'var(--falling)' }}>
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-xl text-sm font-semibold text-white transition-opacity hover:opacity-95 cursor-pointer disabled:opacity-60"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            {loading
              ? 'Verifying...'
              : isSignup
              ? 'Create Account & Enter'
              : isForgot
              ? 'Set New Password & Sign In'
              : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
};
