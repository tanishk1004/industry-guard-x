import React from 'react';
import { Database, LogOut, RotateCcw, Shield, UserCheck } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const SettingsWorkspace: React.FC = () => {
  const { authStatus, setAuthModalOpen, clearAuthSession, data, apiFetch, refreshData, pushToast } = useApp();

  const resetDemo = async () => {
    try {
      await apiFetch('/api/demo/reset', { method: 'POST' });
      await refreshData();
      pushToast('success', 'Demo State Reset', 'Restored clean baseline telemetry and machines.');
    } catch (err) {
      pushToast('error', 'Reset Failed', err instanceof Error ? err.message : 'Sign in required.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="border-b border-slate-800/80 pb-4">
        <div className="text-[11px] font-mono uppercase tracking-wider text-[#00C8E8]">
          Security, RBAC, Persistence & Audit Trail
        </div>
        <h1 className="text-xl font-bold text-[#F8FAFC] mt-0.5">System Settings & Provenance</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Session & RBAC Card */}
        <div className="bg-[#172437] border border-slate-800/80 rounded-lg p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
            <h2 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2">
              <Shield className="w-4 h-4 text-[#00C8E8]" /> Authentication & Role Access
            </h2>
            {authStatus?.authenticated ? (
              <span className="font-mono text-[#22C55E]">ACTIVE SESSION</span>
            ) : (
              <span className="font-mono text-[#F59E0B]">VIEWER (READ-ONLY)</span>
            )}
          </div>

          {authStatus?.authenticated && authStatus.user ? (
            <div className="space-y-2">
              <div className="text-[#F8FAFC]">
                Signed in as <span className="font-semibold">{authStatus.user.name}</span> ({authStatus.user.email})
              </div>
              <div className="font-mono text-[#00C8E8]">Role: {authStatus.user.role.toUpperCase()}</div>
              <button
                onClick={clearAuthSession}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#0B1220] border border-slate-700 text-[#EF4444] cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" /> Sign Out
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-[#94A3B8]">
                {authStatus?.admin_configured
                  ? 'Sign in with an Admin, Engineer, or Operator account to create machines, trigger investigations, approve work orders, and train models.'
                  : 'First-run admin bootstrap is available. Claim the initial administrator account to unlock full operational control.'}
              </p>
              <button
                onClick={() => setAuthModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-[#00C8E8] text-[#0B1220] font-semibold cursor-pointer"
              >
                <UserCheck className="w-3.5 h-3.5" />
                {authStatus?.admin_configured ? 'Sign In / Register' : 'Claim First-Run Admin Account'}
              </button>
            </div>
          )}
        </div>

        {/* Architecture & Environment Provenance */}
        <div className="bg-[#172437] border border-slate-800/80 rounded-lg p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
            <h2 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2">
              <Database className="w-4 h-4 text-[#00C8E8]" /> Runtime & Persistence Provenance
            </h2>
          </div>
          <div className="space-y-1.5 text-[#CBD5E1]">
            <div>
              Store Mode: <span className="font-mono text-[#00C8E8]">{authStatus?.persistence_mode || 'Indexed Local Document Store'}</span>
            </div>
            <div>
              Gemini Multimodal Reasoning:{' '}
              <span className={`font-mono ${authStatus?.gemini_configured ? 'text-[#22C55E]' : 'text-[#F59E0B]'}`}>
                {authStatus?.gemini_configured ? 'GEMINI_API_KEY Configured' : 'Deterministic Fallback (Set GEMINI_API_KEY for Vision/LLM)'}
              </span>
            </div>
            <div className="text-[#94A3B8] leading-relaxed pt-1">
              Note: This runtime executes Node.js/Express + WebSocket + Three.js on port 3000 with persistent JSON document indexing (`./data/industrial_guard_x.json`). Offline PyTorch/scikit-learn scripts are provided in `/ml_pipelines/train_all.py`.
            </div>
          </div>
          <button
            onClick={resetDemo}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#0B1220] border border-slate-700 text-[#F8FAFC] cursor-pointer hover:border-[#00C8E8]"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset Simulated Factory State
          </button>
        </div>
      </div>

      {/* Audit Log Viewer */}
      <div className="bg-[#172437] border border-slate-800/80 rounded-lg p-4 space-y-3">
        <h2 className="text-sm font-semibold text-[#F8FAFC]">Security & Operations Audit Trail</h2>
        <div className="overflow-x-auto max-h-72 overflow-y-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 text-[#94A3B8] font-mono uppercase text-[10px]">
              <tr>
                <th className="py-2 pr-3">Timestamp</th>
                <th className="py-2 pr-3">User</th>
                <th className="py-2 pr-3">Action</th>
                <th className="py-2 pr-3">Resource</th>
                <th className="py-2">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {(data?.audit_logs || []).map((a) => (
                <tr key={a.audit_id}>
                  <td className="py-2 pr-3 font-mono text-[11px] text-[#94A3B8] whitespace-nowrap">
                    {new Date(a.timestamp).toLocaleString()}
                  </td>
                  <td className="py-2 pr-3 font-mono text-[#00C8E8]">{a.user_email}</td>
                  <td className="py-2 pr-3 font-mono text-[#F8FAFC]">{a.action}</td>
                  <td className="py-2 pr-3 font-mono text-[#94A3B8]">{a.resource_id}</td>
                  <td className="py-2 text-[#CBD5E1]">{a.details}</td>
                </tr>
              ))}
              {(data?.audit_logs || []).length === 0 && (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-[#94A3B8]">
                    No audit entries logged yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
