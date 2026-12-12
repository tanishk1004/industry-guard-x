import React, { useMemo, useState } from 'react';
import { Calendar, CheckCircle2, Plus, ShieldCheck, Wrench } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const MaintenanceManagementWorkspace: React.FC = () => {
  const { data, selectedMachineId, apiFetch, refreshData, pushToast } = useApp();
  const [viewMode, setViewMode] = useState<'table' | 'calendar'>('table');
  const [selectedWoId, setSelectedWoId] = useState<string>('');
  const [newTitle, setNewTitle] = useState('');
  const [newDate, setNewDate] = useState(() => new Date(Date.now() + 86400_000).toISOString().slice(0, 10));
  const [techName, setTechName] = useState('R. Vance (Senior Millwright)');
  const [lotoChecked, setLotoChecked] = useState(true);
  const [verifyNotes, setVerifyNotes] = useState('Bearing replaced, laser shaft alignment verified under LOTO.');
  const [postVib, setPostVib] = useState('1.42');
  const [postTemp, setPostTemp] = useState('47.5');

  const workOrders = data?.maintenance_work_orders || [];
  const selectedWo = useMemo(
    () => workOrders.find((w) => w.work_order_id === selectedWoId) || workOrders[0] || null,
    [workOrders, selectedWoId]
  );

  const createWorkOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    try {
      const res = await apiFetch<{ work_order: { work_order_id: string } }>('/api/maintenance/work-orders', {
        method: 'POST',
        body: JSON.stringify({
          machine_id: selectedMachineId,
          title: newTitle.trim(),
          scheduled_date: newDate,
          assigned_technician: techName,
          priority: 'high',
        }),
      });
      await refreshData();
      setSelectedWoId(res.work_order.work_order_id);
      setNewTitle('');
      pushToast('success', 'Work Order Drafted', `${res.work_order.work_order_id} awaiting human LOTO approval.`);
    } catch (err) {
      pushToast('error', 'Create Failed', err instanceof Error ? err.message : 'Sign in required.');
    }
  };

  const approveWorkOrder = async (woId: string) => {
    try {
      await apiFetch(`/api/maintenance/work-orders/${woId}/approve`, {
        method: 'POST',
        body: JSON.stringify({ loto_acknowledged: lotoChecked, assigned_technician: techName }),
      });
      await refreshData();
      pushToast('success', 'Work Order Approved', `${woId} approved under LOTO safety gate.`);
    } catch (err) {
      pushToast('error', 'Approval Failed', err instanceof Error ? err.message : 'Sign in required.');
    }
  };

  const runVerificationAgent = async (woId: string) => {
    try {
      const res = await apiFetch<{ work_order: { verification_result?: { summary: string } } }>(
        `/api/maintenance/work-orders/${woId}/verify`,
        {
          method: 'POST',
          body: JSON.stringify({
            notes: verifyNotes,
            post_vibration_mms: Number(postVib),
            post_temp_c: Number(postTemp),
          }),
        }
      );
      await refreshData();
      pushToast('success', 'AGT-10 Verification Complete', res.work_order.verification_result?.summary || 'Verified.');
    } catch (err) {
      pushToast('error', 'Verification Failed', err instanceof Error ? err.message : 'Approve work order first.');
    }
  };

  // Calendar grid dates for current month
  const calendarDays = useMemo(() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    return Array.from({ length: daysInMonth }, (_, i) => {
      const dStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`;
      const orders = workOrders.filter((w) => w.scheduled_date === dStr);
      return { day: i + 1, date: dStr, orders };
    });
  }, [workOrders]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-[#00C8E8]">
            Human-Approved LOTO Gate & AGT-10 Verification
          </div>
          <h1 className="text-xl font-bold text-[#F8FAFC] mt-0.5">Maintenance Management</h1>
        </div>
        <div className="flex gap-2 text-xs">
          <button
            onClick={() => setViewMode('table')}
            className={`px-3 py-1.5 rounded border cursor-pointer ${
              viewMode === 'table' ? 'bg-[#00C8E8] text-[#0B1220] border-[#00C8E8] font-semibold' : 'bg-[#172437] border-slate-700 text-[#94A3B8]'
            }`}
          >
            Work Order Queue
          </button>
          <button
            onClick={() => setViewMode('calendar')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded border cursor-pointer ${
              viewMode === 'calendar' ? 'bg-[#00C8E8] text-[#0B1220] border-[#00C8E8] font-semibold' : 'bg-[#172437] border-slate-700 text-[#94A3B8]'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" /> Schedule Calendar
          </button>
        </div>
      </div>

      {/* Quick Create Work Order */}
      <form onSubmit={createWorkOrder} className="bg-[#172437] border border-slate-800/80 rounded-lg p-4 grid grid-cols-1 md:grid-cols-4 gap-3">
        <input
          required
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder={`New Work Order for ${selectedMachineId} (e.g. Inspect Drive Bearing)...`}
          className="md:col-span-2 bg-[#0B1220] border border-slate-700 rounded px-3 py-2 text-xs text-[#F8FAFC]"
        />
        <input
          type="date"
          value={newDate}
          onChange={(e) => setNewDate(e.target.value)}
          className="bg-[#0B1220] border border-slate-700 rounded px-3 py-2 text-xs text-[#F8FAFC]"
        />
        <button type="submit" className="inline-flex items-center justify-center gap-1.5 bg-[#00C8E8] text-[#0B1220] text-xs font-semibold rounded px-3 py-2 cursor-pointer">
          <Plus className="w-3.5 h-3.5" /> Draft Work Order
        </button>
      </form>

      {viewMode === 'calendar' ? (
        <div className="bg-[#172437] border border-slate-800/80 rounded-lg p-4">
          <div className="grid grid-cols-7 gap-2 text-xs">
            {calendarDays.map((d) => (
              <div key={d.date} className="min-h-[82px] bg-[#0B1220] border border-slate-800 rounded p-2">
                <div className="font-mono text-[11px] text-[#94A3B8]">{d.day}</div>
                <div className="space-y-1 mt-1">
                  {d.orders.map((o) => (
                    <button
                      key={o.work_order_id}
                      onClick={() => {
                        setSelectedWoId(o.work_order_id);
                        setViewMode('table');
                      }}
                      className="w-full text-left text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#00C8E8]/15 text-[#00C8E8] truncate cursor-pointer"
                    >
                      {o.machine_id}: {o.title}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Work Orders List */}
          <div className="bg-[#172437] border border-slate-800/80 rounded-lg p-4 space-y-2.5 max-h-[540px] overflow-y-auto">
            <h2 className="text-xs font-mono uppercase text-[#94A3B8]">Work Orders ({workOrders.length})</h2>
            {workOrders.map((wo) => (
              <button
                key={wo.work_order_id}
                onClick={() => setSelectedWoId(wo.work_order_id)}
                className={`w-full text-left p-3 rounded border cursor-pointer transition ${
                  selectedWo?.work_order_id === wo.work_order_id
                    ? 'bg-[#00C8E8]/10 border-[#00C8E8]'
                    : 'bg-[#0B1220] border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex justify-between text-[11px] font-mono">
                  <span className="text-[#00C8E8]">{wo.work_order_id} · {wo.machine_id}</span>
                  <span className={wo.status === 'verified' ? 'text-[#22C55E]' : wo.approval_status === 'approved' ? 'text-[#00C8E8]' : 'text-[#F59E0B]'}>
                    {wo.status === 'verified' ? 'VERIFIED' : wo.approval_status.toUpperCase()}
                  </span>
                </div>
                <div className="text-xs font-semibold text-[#F8FAFC] mt-1">{wo.title}</div>
                <div className="text-[11px] text-[#94A3B8] mt-1">
                  Due {wo.scheduled_date} · {wo.assigned_technician}
                </div>
              </button>
            ))}
            {workOrders.length === 0 && (
              <div className="text-xs text-[#94A3B8] py-8 text-center">No work orders yet. Draft one above or run a 10-agent investigation.</div>
            )}
          </div>

          {/* Detail + Approval Gate + AGT-10 Verification */}
          <div className="lg:col-span-2 bg-[#172437] border border-slate-800/80 rounded-lg p-5 space-y-4">
            {selectedWo ? (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
                  <div>
                    <div className="text-xs font-mono text-[#00C8E8]">
                      {selectedWo.work_order_id} · Machine {selectedWo.machine_id} · Priority {selectedWo.priority.toUpperCase()}
                    </div>
                    <h2 className="text-lg font-bold text-[#F8FAFC] mt-1">{selectedWo.title}</h2>
                    <p className="text-xs text-[#94A3B8] mt-1">{selectedWo.description}</p>
                  </div>
                  <div className="text-xs font-mono text-right">
                    <div className="text-[#94A3B8]">Approval: <span className="text-[#F8FAFC]">{selectedWo.approval_status}</span></div>
                    <div className="text-[#94A3B8]">Status: <span className="text-[#00C8E8]">{selectedWo.status}</span></div>
                  </div>
                </div>

                {/* Step 1: Human LOTO Approval Gate */}
                <div className="bg-[#0B1220] border border-slate-800 rounded p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#F8FAFC] flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-[#22C55E]" /> Step 1 · Human Approval & LOTO Safety Gate
                    </span>
                    {selectedWo.approval_status === 'approved' && (
                      <span className="text-[11px] font-mono text-[#22C55E]">APPROVED BY {selectedWo.approved_by}</span>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <input
                      value={techName}
                      onChange={(e) => setTechName(e.target.value)}
                      placeholder="Assign Technician"
                      className="bg-[#172437] border border-slate-700 rounded px-2.5 py-1.5 text-[#F8FAFC]"
                    />
                    <label className="inline-flex items-center gap-2 text-[#CBD5E1]">
                      <input type="checkbox" checked={lotoChecked} onChange={(e) => setLotoChecked(e.target.checked)} />
                      Lockout-Tagout (LOTO) & Zero-Energy Verified
                    </label>
                  </div>
                  {selectedWo.approval_status !== 'approved' && (
                    <button
                      onClick={() => approveWorkOrder(selectedWo.work_order_id)}
                      className="px-3.5 py-2 rounded bg-[#22C55E] text-[#0B1220] text-xs font-semibold cursor-pointer"
                    >
                      Approve Work Order & Dispatch
                    </button>
                  )}
                </div>

                {/* Step 2: Post-Maintenance Evidence & Verification Agent */}
                <div className="bg-[#0B1220] border border-slate-800 rounded p-4 space-y-3">
                  <div className="text-xs font-semibold text-[#F8FAFC] flex items-center gap-2">
                    <Wrench className="w-4 h-4 text-[#00C8E8]" /> Step 2 · Post-Maintenance Evidence & Verification Agent (AGT-10)
                  </div>
                  <textarea
                    rows={2}
                    value={verifyNotes}
                    onChange={(e) => setVerifyNotes(e.target.value)}
                    className="w-full bg-[#172437] border border-slate-700 rounded p-2 text-xs text-[#F8FAFC]"
                  />
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="block text-[11px] text-[#94A3B8] mb-1">Post-Maintenance Vibration (mm/s)</label>
                      <input
                        type="number"
                        step="0.05"
                        value={postVib}
                        onChange={(e) => setPostVib(e.target.value)}
                        className="w-full bg-[#172437] border border-slate-700 rounded px-2.5 py-1.5 font-mono text-[#F8FAFC]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#94A3B8] mb-1">Post-Maintenance Temp (°C)</label>
                      <input
                        type="number"
                        step="0.5"
                        value={postTemp}
                        onChange={(e) => setPostTemp(e.target.value)}
                        className="w-full bg-[#172437] border border-slate-700 rounded px-2.5 py-1.5 font-mono text-[#F8FAFC]"
                      />
                    </div>
                  </div>
                  <button
                    onClick={() => runVerificationAgent(selectedWo.work_order_id)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded bg-[#00C8E8] text-[#0B1220] text-xs font-semibold cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Run Verification Agent (AGT-10)
                  </button>

                  {selectedWo.verification_result && (
                    <div className="mt-2 p-3 rounded bg-[#172437] border border-[#22C55E]/40 text-xs space-y-1">
                      <div className="font-mono text-[#22C55E] font-semibold">
                        VERIFIED RECOVERY · Health Delta +{selectedWo.verification_result.health_delta}% · Vib {selectedWo.verification_result.vibration_delta} mm/s · Temp {selectedWo.verification_result.temperature_delta}°C
                      </div>
                      <div className="text-[#F8FAFC]">{selectedWo.verification_result.summary}</div>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="text-xs text-[#94A3B8] py-12 text-center">Select a work order to review approvals and post-maintenance verification.</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
