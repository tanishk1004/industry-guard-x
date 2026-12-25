import React, { useEffect, useState } from 'react';
import { Lock, ShieldCheck, Users } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PresenceUser } from '../../types/app';

interface DirectoryUser {
  user_id: string;
  email: string;
  name: string;
  role: string;
  extended_role?: string;
  auth_provider?: string;
  created_at: string;
  last_login_at?: string;
}

const ROLE_MATRIX = [
  { role: 'Super Administrator', access: 'Full platform, RBAC, OAuth, dataset & system governance' },
  { role: 'Administrator', access: 'Users, machines, CAD uploads, datasets, work order approvals' },
  { role: 'Industrial Engineer', access: 'Digital twins, fault diagnosis, AI agents, simulations, reports' },
  { role: 'Maintenance Engineer', access: 'AR/VR inspection, component status updates, work orders & LOTO' },
  { role: 'Machine Operator', access: 'Live monitoring, sensor alerts, fault reporting & routine checks' },
  { role: 'Viewer', access: 'Read-only access to dashboards, machines, and reports' },
];

export const AccessManagementWorkspace: React.FC = () => {
  const { authStatus, setAuthModalOpen, data, apiFetch, pushToast } = useApp();
  const [users, setUsers] = useState<DirectoryUser[]>([]);
  const [presence, setPresence] = useState<PresenceUser[]>([]);

  useEffect(() => {
    setPresence(data?.presence_users || []);
  }, [data?.presence_users]);

  const loadUsers = async () => {
    try {
      const res = await apiFetch<{ users: DirectoryUser[]; presence_users: PresenceUser[] }>('/api/users');
      setUsers(res.users || []);
      setPresence(res.presence_users || []);
    } catch {
      // Unauthenticated / viewer cannot list user directory
    }
  };

  useEffect(() => {
    if (authStatus?.authenticated && (authStatus.user?.role === 'admin' || authStatus.user?.role === 'engineer')) {
      void loadUsers();
    }
  }, [authStatus?.authenticated, authStatus?.user?.role]);

  const updateRole = async (userId: string, role: string, extendedRole: string) => {
    try {
      await apiFetch(`/api/users/${userId}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role, extended_role: extendedRole }),
      });
      await loadUsers();
      pushToast('success', 'Role Updated', 'RBAC permissions persisted and audited.');
    } catch (err) {
      pushToast('error', 'Role Update Failed', err instanceof Error ? err.message : 'Admin access required.');
    }
  };

  const updateAccessTier = async (userId: string, accessTier: string) => {
    try {
      await apiFetch(`/api/users/${userId}/access`, {
        method: 'PATCH',
        body: JSON.stringify({ access_tier: accessTier, account_verified: true }),
      });
      await loadUsers();
      pushToast('success', 'Access Tier Updated', `Assigned ${accessTier} permissions and logged audit event.`);
    } catch (err) {
      pushToast('error', 'Access Tier Update Failed', err instanceof Error ? err.message : 'Admin access required.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-[#00C8E8] flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5" /> Multi-User Collaboration & RBAC
          </div>
          <h1 className="text-xl font-bold text-[#F8FAFC] mt-0.5">User & Access Management</h1>
        </div>
        <button
          onClick={() => setAuthModalOpen(true)}
          className="px-3 py-1.5 rounded bg-[#00C8E8] text-[#0B1220] text-xs font-semibold cursor-pointer"
        >
          {authStatus?.authenticated ? 'Switch / Manage Session' : 'Sign In / Google OAuth'}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Live WebSocket Presence */}
        <div className="bg-[#172437] border border-slate-800 rounded-lg p-4 space-y-3 text-xs">
          <h2 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#22C55E]" /> Connected Live Sessions ({presence.length})
          </h2>
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {presence.length === 0 ? (
              <p className="text-[#94A3B8]">No live presence sessions reported yet.</p>
            ) : (
              presence.map((p) => (
                <div key={p.client_id} className="bg-[#0B1220] border border-slate-800 rounded p-2.5 flex items-center justify-between">
                  <div>
                    <div className="font-semibold text-[#F8FAFC]">{p.name}</div>
                    <div className="text-[11px] text-[#94A3B8] font-mono">{p.email}</div>
                  </div>
                  <div className="text-right font-mono text-[10px]">
                    <div className="text-[#00C8E8] uppercase">{p.role}</div>
                    <div className="text-[#94A3B8]">{p.active_workspace || 'dashboard'} · {p.active_machine_id || 'M001'}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Google OAuth 2.0 Config Status */}
        <div className="bg-[#172437] border border-slate-800 rounded-lg p-4 space-y-3 text-xs">
          <h2 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#00C8E8]" /> Google OAuth 2.0 Verification Status
          </h2>
          <div className="bg-[#0B1220] border border-slate-800 rounded p-3 space-y-1.5">
            <div>
              Server Status:{' '}
              <span className={`font-mono font-semibold ${authStatus?.google_oauth_configured ? 'text-[#22C55E]' : 'text-[#F59E0B]'}`}>
                {authStatus?.google_oauth_configured ? 'GOOGLE_CLIENT_ID CONFIGURED (REAL OAUTH ENABLED)' : 'AWAITING GOOGLE_CLIENT_ID SECRET'}
              </span>
            </div>
            <p className="text-[#94A3B8] leading-relaxed">
              Verified Google Sign-In uses Google Identity Services ID tokens validated server-side against Google&apos;s <span className="font-mono">tokeninfo</span> endpoint. Passwords are never requested or stored for Google accounts.
            </p>
          </div>
        </div>
      </div>

      {/* Role Matrix */}
      <div className="bg-[#172437] border border-slate-800 rounded-lg p-4 space-y-3">
        <h2 className="text-sm font-semibold text-[#F8FAFC]">Supported Role-Based Access Levels (6 Tiers)</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
          {ROLE_MATRIX.map((r) => (
            <div key={r.role} className="bg-[#0B1220] border border-slate-800 rounded p-3">
              <div className="font-semibold text-[#00C8E8]">{r.role}</div>
              <div className="text-[#94A3B8] mt-1">{r.access}</div>
            </div>
          ))}
        </div>
      </div>

      {/* User Directory */}
      <div className="bg-[#172437] border border-slate-800 rounded-lg p-4 space-y-3 text-xs">
        <h2 className="text-sm font-semibold text-[#F8FAFC]">Registered Accounts ({users.length})</h2>
        {!authStatus?.authenticated ? (
          <p className="text-[#94A3B8]">Sign in as an Administrator or Engineer to inspect registered accounts.</p>
        ) : users.length === 0 ? (
          <p className="text-[#94A3B8]">No registered accounts visible for current role.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="border-b border-slate-800 text-[#94A3B8] font-mono text-[10px] uppercase">
                <tr>
                  <th className="py-2 pr-3">Name</th>
                  <th className="py-2 pr-3">Email</th>
                  <th className="py-2 pr-3">Auth Provider</th>
                  <th className="py-2 pr-3">Role</th>
                  <th className="py-2 pr-3">Admin Assign</th>
                  <th className="py-2">3-Role Access Tier</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {users.map((u) => (
                  <tr key={u.user_id}>
                    <td className="py-2 pr-3 text-[#F8FAFC] font-medium">{u.name}</td>
                    <td className="py-2 pr-3 font-mono text-[#00C8E8]">{u.email}</td>
                    <td className="py-2 pr-3 font-mono text-[10px] text-[#CBD5E1]">{u.auth_provider || 'local'}</td>
                    <td className="py-2 pr-3 font-mono uppercase text-[#22C55E]">{u.extended_role || u.role}</td>
                    <td className="py-2 pr-3">
                      {authStatus.user?.role === 'admin' ? (
                        <select
                          value={u.role}
                          onChange={(e) => updateRole(u.user_id, e.target.value, e.target.value)}
                          className="bg-[#0B1220] border border-slate-700 rounded px-2 py-1 text-[11px] text-[#F8FAFC]"
                        >
                          <option value="admin">admin</option>
                          <option value="engineer">engineer</option>
                          <option value="operator">operator</option>
                          <option value="viewer">viewer</option>
                        </select>
                      ) : (
                        <span className="text-[#64748B]">Admin only</span>
                      )}
                    </td>
                    <td className="py-2">
                      {authStatus.user?.role === 'admin' ? (
                        <select
                          defaultValue={
                            u.role === 'admin' ? 'admin_global' : u.role === 'engineer' ? 'engineering' : u.role === 'operator' ? 'factory_monitoring' : 'general_user'
                          }
                          onChange={(e) => void updateAccessTier(u.user_id, e.target.value)}
                          className="bg-[#0B1220] border border-slate-700 rounded px-2 py-1 text-[11px] text-[#00C8E8]"
                        >
                          <option value="admin_global">Admin – Global Control</option>
                          <option value="factory_monitoring">Factory Monitoring</option>
                          <option value="engineering">Engineering</option>
                          <option value="general_user">General User</option>
                        </select>
                      ) : (
                        <span className="text-[#64748B]">Admin only</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
