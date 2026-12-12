import React, { useEffect, useState } from 'react';
import { Lock, Mail, ShieldCheck, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AuthUser, Role } from '../types/app';

export const AuthModal: React.FC = () => {
  const { authModalOpen, setAuthModalOpen, authStatus, setAuthSession, pushToast } = useApp();
  const [mode, setMode] = useState<'gmail' | 'bootstrap' | 'login' | 'register'>('gmail');
  const [email, setEmail] = useState('engineer.ops@gmail.com');
  const [name, setName] = useState('Reliability Engineer');
  const [password, setPassword] = useState('');
  const [adminPasscode, setAdminPasscode] = useState('');
  const [role, setRole] = useState<Role>('engineer');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (authStatus && !authStatus.admin_configured && mode === 'login') {
      setMode('bootstrap');
    }
  }, [authStatus, mode]);

  if (!authModalOpen) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setBusy(true);
    try {
      const endpoint =
        mode === 'gmail'
          ? '/api/auth/gmail-login'
          : mode === 'bootstrap'
            ? '/api/auth/bootstrap-admin'
            : mode === 'register'
              ? '/api/auth/register'
              : '/api/auth/login';

      const payload =
        mode === 'gmail'
          ? { email, name }
          : mode === 'bootstrap'
            ? { email, name, password, admin_passcode: adminPasscode || undefined }
            : mode === 'register'
              ? { email, name, password, role }
              : { email, password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { token?: string; user?: AuthUser; error?: string };
      if (!res.ok || !json.token || !json.user) {
        throw new Error(json.error || 'Authentication failed');
      }
      setAuthSession(json.token, json.user);
      setPassword('');
      pushToast(
        'success',
        mode === 'gmail' ? 'Gmail Session Authenticated' : 'Session Authenticated',
        `Signed in as ${json.user.email} (${json.user.role}).`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to authenticate');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#172437] border border-slate-700 rounded-xl shadow-2xl p-6 space-y-4">
        <div className="flex items-start justify-between border-b border-slate-800 pb-3">
          <div>
            <div className="text-[11px] font-mono uppercase text-[#00C8E8] flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" /> Role-Based Access Control
            </div>
            <h2 className="text-lg font-bold text-[#F8FAFC] mt-0.5">
              {mode === 'gmail'
                ? 'Sign In With Gmail Account'
                : mode === 'bootstrap'
                  ? 'Claim First-Run Admin Account'
                  : mode === 'register'
                    ? 'Register Engineering Account'
                    : 'Sign In to INDUSTRIAL-GUARD X'}
            </h2>
          </div>
          <button onClick={() => setAuthModalOpen(false)} className="text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px]">
          <button
            type="button"
            onClick={() => {
              setMode('gmail');
              if (!email.endsWith('@gmail.com')) setEmail('engineer.ops@gmail.com');
              setErrorMsg(null);
            }}
            className={`py-1.5 px-2 rounded border cursor-pointer flex items-center justify-center gap-1 ${
              mode === 'gmail' ? 'bg-[#00C8E8] text-[#0B1220] border-[#00C8E8] font-semibold' : 'bg-[#0B1220] border-slate-700 text-[#94A3B8]'
            }`}
          >
            <Mail className="w-3 h-3" /> Gmail
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setErrorMsg(null);
            }}
            className={`py-1.5 px-2 rounded border cursor-pointer ${
              mode === 'login' ? 'bg-[#00C8E8] text-[#0B1220] border-[#00C8E8] font-semibold' : 'bg-[#0B1220] border-slate-700 text-[#94A3B8]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setErrorMsg(null);
            }}
            className={`py-1.5 px-2 rounded border cursor-pointer ${
              mode === 'register' ? 'bg-[#00C8E8] text-[#0B1220] border-[#00C8E8] font-semibold' : 'bg-[#0B1220] border-slate-700 text-[#94A3B8]'
            }`}
          >
            Register
          </button>
          {!authStatus?.admin_configured && (
            <button
              type="button"
              onClick={() => {
                setMode('bootstrap');
                setEmail('admin@industrialguard.io');
                setErrorMsg(null);
              }}
              className={`py-1.5 px-2 rounded border cursor-pointer ${
                mode === 'bootstrap' ? 'bg-[#22C55E] text-[#0B1220] border-[#22C55E] font-semibold' : 'bg-[#0B1220] border-slate-700 text-[#94A3B8]'
              }`}
            >
              Claim Admin
            </button>
          )}
        </div>

        {mode === 'gmail' && (
          <div className="bg-[#0B1220] border border-[#00C8E8]/35 rounded p-3 text-xs text-[#CBD5E1] flex items-start gap-2">
            <Mail className="w-4 h-4 text-[#00C8E8] shrink-0 mt-0.5" />
            <span>
              Any valid <span className="font-mono text-[#00C8E8]">@gmail.com</span> address can authenticate immediately into the engineering workspace with an ephemeral server-signed Bearer session.
            </span>
          </div>
        )}

        {mode === 'bootstrap' && (
          <div className="bg-[#0B1220] border border-[#22C55E]/40 rounded p-3 text-xs text-[#CBD5E1] flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-[#22C55E] shrink-0 mt-0.5" />
            <span>
              No administrator exists yet. Choose an email and password (min 6 characters) to claim initial admin privileges and unlock investigations, approvals, and ML training.
            </span>
          </div>
        )}

        {errorMsg && (
          <div className="bg-[#EF4444]/15 border border-[#EF4444]/60 rounded p-2.5 text-xs text-[#EF4444]">
            {errorMsg}
          </div>
        )}

        <form onSubmit={submit} className="space-y-3 text-xs">
          {(mode === 'gmail' || mode === 'bootstrap' || mode === 'register') && (
            <div>
              <label className="block text-[#94A3B8] mb-1">Full Name</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-[#0B1220] border border-slate-700 rounded px-3 py-2 text-[#F8FAFC]"
              />
            </div>
          )}

          <div>
            <label className="block text-[#94A3B8] mb-1">
              {mode === 'gmail' ? 'Gmail Address (@gmail.com)' : 'Work Email'}
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={mode === 'gmail' ? 'your.name@gmail.com' : 'user@company.com'}
              className="w-full bg-[#0B1220] border border-slate-700 rounded px-3 py-2 text-[#F8FAFC]"
            />
          </div>

          {mode !== 'gmail' && (
            <div>
              <label className="block text-[#94A3B8] mb-1">Password (min 6 chars)</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter secure password"
                className="w-full bg-[#0B1220] border border-slate-700 rounded px-3 py-2 text-[#F8FAFC]"
              />
            </div>
          )}

          {mode === 'bootstrap' && authStatus?.env_passcode_configured && (
            <div>
              <label className="block text-[#94A3B8] mb-1">Environment ADMIN_PASSCODE</label>
              <input
                type="password"
                required
                value={adminPasscode}
                onChange={(e) => setAdminPasscode(e.target.value)}
                className="w-full bg-[#0B1220] border border-slate-700 rounded px-3 py-2 text-[#F8FAFC]"
              />
            </div>
          )}

          {mode === 'register' && (
            <div>
              <label className="block text-[#94A3B8] mb-1">Engineering Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as Role)}
                className="w-full bg-[#0B1220] border border-slate-700 rounded px-3 py-2 text-[#F8FAFC]"
              >
                <option value="engineer">Reliability Engineer</option>
                <option value="operator">Plant Operator</option>
                <option value="viewer">Read-Only Auditor</option>
              </select>
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 rounded bg-[#00C8E8] text-[#0B1220] font-bold hover:bg-[#38BDF8] disabled:opacity-50 cursor-pointer"
          >
            {busy
              ? 'Authenticating...'
              : mode === 'gmail'
                ? 'Continue With Gmail'
                : mode === 'bootstrap'
                  ? 'Claim Admin & Sign In'
                  : mode === 'register'
                    ? 'Create Account'
                    : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
};
