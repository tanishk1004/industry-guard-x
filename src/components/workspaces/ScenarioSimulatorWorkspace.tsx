import React, { useState } from 'react';
import { FlaskConical, Play, RotateCcw } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { BarMetricChart } from '../Charts';

const SCENARIOS = [
  { id: 'normal_operation', label: 'Normal Operation (Baseline)' },
  { id: 'bearing_abnormality', label: 'Bearing Abnormality (BPFI/BPFO Spike)' },
  { id: 'temperature_rise', label: 'Motor Overheating / Cooling Loss' },
  { id: 'vibration_increase', label: 'Rotor Imbalance / Vibration Spike' },
  { id: 'abnormal_acoustic', label: 'Abnormal Acoustic Cavitation / Scrape' },
  { id: 'rpm_reduction', label: 'Shaft Speed / Torque Droop' },
  { id: 'equipment_shutdown', label: 'Emergency Equipment Shutdown' },
  { id: 'combined_fault', label: 'Combined Multi-System Degradation' },
] as const;

export const ScenarioSimulatorWorkspace: React.FC = () => {
  const { data, selectedMachineId, setSelectedMachineId, apiFetch, refreshData, pushToast } = useApp();
  const [scenario, setScenario] = useState<string>('bearing_abnormality');
  const [severityMult, setSeverityMult] = useState<number>(1.4);
  const [busy, setBusy] = useState(false);

  const applyToLiveTelemetry = async () => {
    setBusy(true);
    try {
      await apiFetch(`/api/machines/${selectedMachineId}/scenario`, {
        method: 'POST',
        body: JSON.stringify({ scenario }),
      });
      await refreshData();
      pushToast('warning', 'Simulated Scenario Applied', `${selectedMachineId} now streaming '${scenario}' (simulation_flag=true).`);
    } catch (err) {
      pushToast('error', 'Scenario Error', err instanceof Error ? err.message : 'Sign in required.');
    } finally {
      setBusy(false);
    }
  };

  const runStrategyComparison = async () => {
    setBusy(true);
    try {
      await apiFetch('/api/simulation/run', {
        method: 'POST',
        body: JSON.stringify({
          machine_id: selectedMachineId,
          scenario_type: scenario,
          severity_multiplier: severityMult,
        }),
      });
      await refreshData();
      pushToast('success', 'Comparison Simulated', 'Generated baseline vs abnormal vs maintenance strategy outcomes.');
    } catch (err) {
      pushToast('error', 'Simulation Error', err instanceof Error ? err.message : 'Sign in required.');
    } finally {
      setBusy(false);
    }
  };

  const latestSim = (data?.simulations || []).find((s) => s.machine_id === selectedMachineId) || data?.simulations?.[0] || null;

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-[#F59E0B]">
            Deterministic Engineering Scenario Engine (simulation_flag=true)
          </div>
          <h1 className="text-xl font-bold text-[#F8FAFC] mt-0.5">Failure Simulation Lab</h1>
          <p className="text-xs text-[#94A3B8] mt-1">
            Inject calibrated fault modes into telemetry streams or compare preventive vs reactive vs deferred maintenance strategies.
          </p>
        </div>

        <button
          onClick={async () => {
            try {
              await apiFetch('/api/demo/reset', { method: 'POST' });
              await refreshData();
              pushToast('success', 'Baseline Restored', 'All machines returned to normal_operation.');
            } catch (err) {
              pushToast('error', 'Reset Failed', err instanceof Error ? err.message : 'Sign in required.');
            }
          }}
          className="inline-flex items-center gap-2 px-3 py-2 rounded-md bg-[#172437] border border-slate-700 text-xs text-[#F8FAFC] cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Restore All Baselines
        </button>
      </div>

      {/* Controls */}
      <div className="bg-[#172437] border border-slate-800/80 rounded-lg p-4 grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
        <div>
          <label className="block text-[11px] font-mono text-[#94A3B8] mb-1">Target Machine</label>
          <select
            value={selectedMachineId}
            onChange={(e) => setSelectedMachineId(e.target.value)}
            className="w-full bg-[#0B1220] border border-slate-700 rounded px-3 py-2 text-xs text-[#F8FAFC]"
          >
            {(data?.machines || []).map((m) => (
              <option key={m.machine_id} value={m.machine_id}>
                {m.machine_id} · {m.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-mono text-[#94A3B8] mb-1">Fault Scenario</label>
          <select
            value={scenario}
            onChange={(e) => setScenario(e.target.value)}
            className="w-full bg-[#0B1220] border border-slate-700 rounded px-3 py-2 text-xs text-[#F8FAFC]"
          >
            {SCENARIOS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-mono text-[#94A3B8] mb-1">Severity Multiplier ({severityMult}x)</label>
          <input
            type="range"
            min="1"
            max="2.5"
            step="0.1"
            value={severityMult}
            onChange={(e) => setSeverityMult(Number(e.target.value))}
            className="w-full"
          />
        </div>

        <div className="flex gap-2">
          <button
            onClick={applyToLiveTelemetry}
            disabled={busy}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded bg-[#F59E0B] text-[#0B1220] text-xs font-semibold cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" /> Inject Live
          </button>
          <button
            onClick={runStrategyComparison}
            disabled={busy}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded bg-[#00C8E8] text-[#0B1220] text-xs font-semibold cursor-pointer"
          >
            <FlaskConical className="w-3.5 h-3.5" /> Simulate Compare
          </button>
        </div>
      </div>

      {latestSim && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-[#172437] border border-slate-800/80 rounded-lg p-4 space-y-3">
            <h2 className="text-sm font-semibold text-[#F8FAFC]">
              Baseline vs Abnormal Projection — {latestSim.machine_id} ({latestSim.scenario_type})
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="border-b border-slate-800 text-[#94A3B8] font-mono">
                  <tr>
                    <th className="py-2">Metric</th>
                    <th className="py-2 text-right">Baseline</th>
                    <th className="py-2 text-right">Simulated Fault</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-mono">
                  {Object.keys(latestSim.baseline_metrics).map((k) => (
                    <tr key={k}>
                      <td className="py-2 text-[#94A3B8]">{k}</td>
                      <td className="py-2 text-right text-[#22C55E]">{latestSim.baseline_metrics[k]}</td>
                      <td className="py-2 text-right text-[#EF4444]">{latestSim.abnormal_metrics[k]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <BarMetricChart
            title="Maintenance Strategy Cost Comparison (Simulated USD)"
            subtitle="Decision support across Preventive, Condition-Based, and Reactive repair"
            items={latestSim.strategy_comparison.map((s) => ({
              label: `${s.strategy} (${s.estimated_downtime_hrs}h downtime · ${Math.round(s.failure_probability_30d * 100)}% 30d fail risk)`,
              value: s.estimated_cost_usd,
              color: s.failure_probability_30d > 0.4 ? '#EF4444' : s.failure_probability_30d > 0.15 ? '#F59E0B' : '#22C55E',
              unit: ' USD',
            }))}
          />
        </div>
      )}
    </div>
  );
};
