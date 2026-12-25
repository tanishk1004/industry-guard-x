import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Lock, Mail, ShieldCheck, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AuthUser, Role } from '../types/app';

interface GoogleAccountsIdApi {
  initialize: (cfg: {
    client_id: string;
    callback: (r: { credential: string }) => void;
    error_callback?: (err: { type?: string; message?: string }) => void;
    use_fedcm_for_prompt?: boolean;
    use_fedcm_for_button?: boolean;
    auto_select?: boolean;
    cancel_on_tap_outside?: boolean;
    ux_mode?: 'popup' | 'redirect';
  }) => void;
  renderButton?: (
    parent: HTMLElement,
    options: {
      theme?: 'outline' | 'filled_blue' | 'filled_black';
      size?: 'large' | 'medium' | 'small';
      text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
      width?: number;
    }
  ) => void;
  prompt?: (cb?: (notification: { isNotDisplayed: () => boolean; isSkippedMoment: () => boolean; getNotDisplayedReason?: () => string }) => void) => void;
}

export const AuthModal: React.FC = () => {
  const { authModalOpen, setAuthModalOpen, authStatus, setAuthSession, pushToast } = useApp();
  const [mode, setMode] = useState<'gmail' | 'bootstrap' | 'login' | 'register'>('gmail');
  const [email, setEmail] = useState('engineer.mfg@gmail.com');
  const [name, setName] = useState('Engineering / Manufacturer');
  const [gmailPortal, setGmailPortal] = useState<'factory_monitor' | 'engineering_manufacturer' | 'general_user'>('engineering_manufacturer');
  const [password, setPassword] = useState('');
  const [adminPasscode, setAdminPasscode] = useState('');
  const [role, setRole] = useState<Role>('engineer');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [googleBtnReady, setGoogleBtnReady] = useState(false);
  const googleBtnRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (authStatus && !authStatus.admin_configured && mode === 'login') {
      setMode('bootstrap');
    }
  }, [authStatus, mode]);

  const finishGoogleOAuth = useCallback(
    async (credential: string) => {
      setErrorMsg(null);
      setBusy(true);
      try {
        const res = await fetch('/api/auth/google-oauth', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ credential }),
        });
        const json = (await res.json()) as { token?: string; user?: AuthUser; error?: string };
        if (!res.ok || !json.token || !json.user) throw new Error(json.error || 'Google OAuth failed');
        setAuthSession(json.token, json.user);
        pushToast('success', 'Google OAuth Verified', `Signed in as ${json.user.email}.`);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Google OAuth failed');
      } finally {
        setBusy(false);
      }
    },
    [pushToast, setAuthSession]
  );

  useEffect(() => {
    if (!authModalOpen || mode !== 'gmail' || !authStatus?.google_oauth_configured || !authStatus?.google_client_id) {
      setGoogleBtnReady(false);
      return;
    }
    const clientId = authStatus.google_client_id;
    let cancelled = false;

    const mountGsi = () => {
      if (cancelled || !googleBtnRef.current) return;
      const w = window as unknown as { google?: { accounts?: { id?: GoogleAccountsIdApi } } };
      const gsi = w.google?.accounts?.id;
      if (!gsi) return;
      try {
        // Explicitly disable FedCM because embedded preview iframes do not grant
        // the `identity-credentials-get` Permissions-Policy feature.
        gsi.initialize({
          client_id: clientId,
          callback: (resp) => {
            if (resp?.credential) void finishGoogleOAuth(resp.credential);
          },
          error_callback: (err) => {
            setErrorMsg(
              `Google OAuth popup was blocked (${err?.type || 'access_blocked'}). Add ${window.location.origin} to Authorized JavaScript Origins in Google Cloud, or sign in instantly with your @gmail.com address below.`
            );
          },
          use_fedcm_for_prompt: false,
          use_fedcm_for_button: false,
          auto_select: false,
          ux_mode: 'popup',
        });
        googleBtnRef.current.innerHTML = '';
        if (gsi.renderButton) {
          gsi.renderButton(googleBtnRef.current, {
            theme: 'outline',
            size: 'large',
            text: 'continue_with',
            width: Math.min(360, googleBtnRef.current.clientWidth || 340),
          });
          setGoogleBtnReady(true);
        }
      } catch {
        setGoogleBtnReady(false);
      }
    };

    const existing = document.querySelector<HTMLScriptElement>('script[src="https://accounts.google.com/gsi/client"]');
    const w = window as unknown as { google?: { accounts?: { id?: GoogleAccountsIdApi } } };
    if (w.google?.accounts?.id) {
      mountGsi();
    } else if (existing) {
      existing.addEventListener('load', mountGsi, { once: true });
      return () => {
        cancelled = true;
        existing.removeEventListener('load', mountGsi);
      };
    } else {
      const sc = document.createElement('script');
      sc.src = 'https://accounts.google.com/gsi/client';
      sc.async = true;
      sc.defer = true;
      sc.onload = mountGsi;
      sc.onerror = () => {
        if (!cancelled) setErrorMsg('Could not load Google Sign-In script. Use legacy Gmail or work email login below.');
      };
      document.head.appendChild(sc);
    }

    return () => {
      cancelled = true;
    };
  }, [authModalOpen, authStatus?.google_client_id, authStatus?.google_oauth_configured, finishGoogleOAuth, mode]);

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
          ? { email, name, login_portal: gmailPortal }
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
          <div className="bg-[#0B1220] border border-[#00C8E8]/35 rounded p-3 text-xs text-[#CBD5E1] space-y-2">
            <div className="flex items-start gap-2">
              <Mail className="w-4 h-4 text-[#00C8E8] shrink-0 mt-0.5" />
              <span>
                {authStatus?.google_oauth_configured ? (
                  <>
                    <strong className="text-[#22C55E]">Google OAuth 2.0 Active.</strong> Verified Google ID tokens are validated server-side via <span className="font-mono text-[#00C8E8]">/api/auth/google-oauth</span>. No passwords are requested or stored.
                  </>
                ) : (
                  <>
                    <strong className="text-[#F59E0B]">Google Cloud OAuth Pending:</strong> Verified Google pop-up OAuth requires setting <span className="font-mono text-[#00C8E8]">GOOGLE_CLIENT_ID</span> in Secrets. To authenticate right now without waiting, enter your <span className="font-mono text-[#00C8E8]">@gmail.com</span> address below and click <strong>Continue With Gmail</strong>.
                  </>
                )}
              </span>
            </div>
            {authStatus?.google_oauth_configured && (
              <div className="space-y-2 pt-1">
                <div ref={googleBtnRef} className="w-full flex justify-center min-h-[40px]" />
                {!googleBtnReady && (
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      const isEmbedded = (() => {
                        try {
                          return window.self !== window.top;
                        } catch {
                          return true;
                        }
                      })();
                      const w = window as unknown as { google?: { accounts?: { id?: GoogleAccountsIdApi } } };
                      const gsi = w.google?.accounts?.id;
                      if (!gsi || !authStatus.google_client_id) {
                        setErrorMsg('Google Sign-In is still loading. Please try again in a moment.');
                        return;
                      }
                      try {
                        gsi.initialize({
                          client_id: authStatus.google_client_id,
                          callback: (resp) => {
                            if (resp?.credential) void finishGoogleOAuth(resp.credential);
                          },
                          use_fedcm_for_prompt: false,
                          use_fedcm_for_button: false,
                          auto_select: false,
                          ux_mode: 'popup',
                        });
                        if (isEmbedded) {
                          setErrorMsg('Embedded preview blocks One Tap prompts. Click the rendered Google button above or open the app in a new tab.');
                          return;
                        }
                        gsi.prompt?.((notification) => {
                          if (notification.isNotDisplayed() || notification.isSkippedMoment()) {
                            setErrorMsg('Google Sign-In prompt was blocked by browser settings. Use the Google button or email sign-in below.');
                          }
                        });
                      } catch {
                        setErrorMsg('Unable to start Google OAuth prompt in this browser frame. Use email sign-in below.');
                      }
                    }}
                    className="w-full py-2 rounded bg-white text-[#0B1220] font-semibold hover:bg-slate-200 cursor-pointer"
                  >
                    Sign in with Google (OAuth 2.0)
                  </button>
                )}
              </div>
            )}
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
          {mode === 'gmail' && (
            <div className="space-y-2">
              <label className="block text-[#94A3B8]">Select Gmail Access Portal (Any @gmail.com Allowed)</label>
              <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                {([
                  ['factory_monitor', 'Factory Monitor'],
                  ['engineering_manufacturer', 'Eng / Manufacturer'],
                  ['general_user', 'General User'],
                ] as const).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setGmailPortal(id)}
                    className={`py-1.5 px-1.5 rounded border cursor-pointer font-medium ${
                      gmailPortal === id
                        ? 'bg-[#00C8E8]/20 text-[#00C8E8] border-[#00C8E8]'
                        : 'bg-[#0B1220] text-[#94A3B8] border-slate-700 hover:text-[#F8FAFC]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="bg-[#0B1220] border border-slate-800 rounded p-2 text-[10px] text-[#94A3B8] leading-relaxed space-y-0.5">
                <div className="text-[#CBD5E1] font-semibold">Recommended Strong Institutional Mail IDs:</div>
                <div>Admin HQ: <span className="font-mono text-[#22C55E]">igx.global.admin.control@gmail.com</span> (requires password/admin claim)</div>
                <div>Manufacturer Eng: <span className="font-mono text-[#00C8E8]">igx.mfg.reliability.eng@gmail.com</span></div>
              </div>
            </div>
          )}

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
