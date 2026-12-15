import React, { useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { Cloud, CloudOff, LogOut, Mail, RefreshCw, X } from 'lucide-react';
import { isSupabaseConfigured } from '../lib/supabase';
import {
  sendMagicLink,
  signInWithPassword,
  signOutUser,
  signUpWithPassword,
} from '../utils/cloudSync';

interface AuthModalProps {
  user: User | null;
  isSyncing: boolean;
  onClose: () => void;
  onSyncNow: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  user,
  isSyncing,
  onClose,
  onSyncNow,
}) => {
  const [mode, setMode] = useState<'signin' | 'signup' | 'magic'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMsg(null);
    setErr(null);

    try {
      if (mode === 'magic') {
        await sendMagicLink(email);
        setMsg('Magic link sent! Check your email to sign in.');
      } else if (mode === 'signup') {
        await signUpWithPassword(email, password);
        setMsg('Account created! Check your email if confirmation is required.');
      } else {
        await signInWithPassword(email, password);
        onClose();
      }
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-md rounded-2xl border border-[#303030] bg-[#252525] p-5 text-white shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            {isSupabaseConfigured ? (
              <Cloud className="h-5 w-5 text-[#7fa650]" />
            ) : (
              <CloudOff className="h-5 w-5 text-amber-400" />
            )}
            <h3 className="text-base font-extrabold">Cloud Sync &amp; Account</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-[#9e9e9e] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!isSupabaseConfigured ? (
          <div className="space-y-3 text-xs text-[#d1d5db]">
            <p>
              Supabase environment variables (<code className="text-[#7fa650]">VITE_SUPABASE_URL</code> and{' '}
              <code className="text-[#7fa650]">VITE_SUPABASE_ANON_KEY</code>) are not configured yet.
            </p>
            <p className="text-[#9e9e9e]">
              Your games, ratings, and drills are saved locally in this browser. Add your Supabase keys and run{' '}
              <code>supabase/schema.sql</code> to enable cross-device sync across Linux, Windows, and Android.
            </p>
          </div>
        ) : user ? (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl bg-[#313131] p-3.5">
              <div className="text-[#9e9e9e]">Signed in as</div>
              <div className="mt-0.5 text-sm font-bold text-white">{user.email}</div>
              <div className="mt-1 text-[11px] text-[#7fa650]">
                Auto-sync active across Linux, Windows &amp; Android
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={isSyncing}
                onClick={onSyncNow}
                className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#7fa650] py-2.5 font-extrabold text-[#1c1c1c] hover:bg-[#8ec458] disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                {isSyncing ? 'Syncing...' : 'Sync Now'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await signOutUser();
                  onClose();
                }}
                className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#313131] py-2.5 font-bold text-white hover:bg-[#3a3a3a]"
              >
                <LogOut className="h-3.5 w-3.5 text-[#e04f44]" />
                Sign Out
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3 text-xs">
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#1c1c1c] p-1">
              {(
                [
                  { id: 'signin', label: 'Sign In' },
                  { id: 'signup', label: 'Sign Up' },
                  { id: 'magic', label: 'Magic Link' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setMode(tab.id);
                    setMsg(null);
                    setErr(null);
                  }}
                  className={`cursor-pointer rounded-lg py-1.5 font-bold transition ${
                    mode === tab.id
                      ? 'bg-[#7fa650] text-[#1c1c1c]'
                      : 'text-[#9e9e9e] hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div>
              <label className="mb-1 block font-semibold text-[#9e9e9e]">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl bg-[#313131] px-3 py-2.5 text-sm text-white placeholder-[#7d7d7d] focus:ring-1 focus:ring-[#7fa650] focus:outline-none"
              />
            </div>

            {mode !== 'magic' && (
              <div>
                <label className="mb-1 block font-semibold text-[#9e9e9e]">Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl bg-[#313131] px-3 py-2.5 text-sm text-white placeholder-[#7d7d7d] focus:ring-1 focus:ring-[#7fa650] focus:outline-none"
                />
              </div>
            )}

            {err && <p className="font-semibold text-[#e04f44]">{err}</p>}
            {msg && <p className="font-semibold text-[#7fa650]">{msg}</p>}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#7fa650] py-2.5 text-sm font-extrabold text-[#1c1c1c] hover:bg-[#8ec458] disabled:opacity-50"
            >
              {mode === 'magic' && <Mail className="h-4 w-4" />}
              {loading
                ? 'Please wait...'
                : mode === 'signin'
                ? 'Sign In & Sync'
                : mode === 'signup'
                ? 'Create Account'
                : 'Send Magic Link'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
