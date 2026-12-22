import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  FileText,
  FlaskConical,
  Play,
  ShieldAlert,
  Wrench,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Machine3DViewer, TwinViewMode } from '../three/Machine3DViewer';
import { FaultDiagnosisRecord } from '../../types/app';

const ENVIRONMENTS = [
  'Factory Floor',
  'Garment Manufacturing Unit',
  'Automotive Workshop',
  'Bus Depot',
  'Automobile Assembly Plant',
  'Textile Production Facility',
  'Agricultural Field',
  'Construction Site',
  'Warehouse',
  'Power Plant',
  'Custom Industrial Environment',
];

type FaultScenario =
  | 'auto_evaluate'
  | 'low_oil_level'
  | 'bearing_failure'
  | 'motor_overheating'
  | 'machine_not_starting'
  | 'sewing_thread_needle_hook';

export const UniversalTestingLabWorkspace: React.FC = () => {
  const {
    data,
    selectedMachineId,
    setSelectedMachineId,
    selectedComponentId,
    setSelectedComponentId,
    apiFetch,
    refreshData,
    pushToast,
    setWorkspace,
  } = useApp();

  const machines = data?.machines || [];
  const machine = machines.find((m) => m.machine_id === selectedMachineId) || machines[0];
  const components = useMemo(
    () => (data?.machine_components || []).filter((c) => c.machine_id === machine?.machine_id),
    [data?.machine_components, machine?.machine_id]
  );
  const visualizations = useMemo(
    () => (data?.spatial_fault_visualizations || []).filter((v) => v.machine_id === machine?.machine_id),
    [data?.spatial_fault_visualizations, machine?.machine_id]
  );

  const [environment, setEnvironment] = useState<string>('Garment Manufacturing Unit');
  const [scenario, setScenario] = useState<FaultScenario>('low_oil_level');
  const [viewMode, setViewMode] = useState<TwinViewMode>('xray');
  const [explodeFactor, setExplodeFactor] = useState<number>(0.25);
  const [oilOverride, setOilOverride] = useState<number>(22);
  const [tempOverride, setTempOverride] = useState<number>(84);
  const [vibOverride, setVibOverride] = useState<number>(6.8);
  const [results, setResults] = useState<FaultDiagnosisRecord[]>([]);
  const [highlightedIds, setHighlightedIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  if (!machine) return null;

  const runTest = async (chosenScenario: FaultScenario) => {
    setBusy(true);
    try {
      const overrides: Record<string, number | boolean> = { simulation_flag: true };
      if (chosenScenario === 'low_oil_level') overrides.oil_level_pct = oilOverride;
      if (chosenScenario === 'motor_overheating') overrides.temperature = tempOverride;
      if (chosenScenario === 'bearing_failure') {
        overrides.vibration = vibOverride;
        overrides.temperature = Math.max(tempOverride, 74);
      }
      if (chosenScenario === 'machine_not_starting') {
        overrides.rpm = 0;
        overrides.current = 0;
        overrides.voltage_v = 0;
      }

      const res = await apiFetch<{
        diagnoses: FaultDiagnosisRecord[];
        affected_component_ids: string[];
      }>('/api/diagnosis/analyze', {
        method: 'POST',
        body: JSON.stringify({
          machine_id: machine.machine_id,
          scenario: chosenScenario,
          overrides,
          apply_to_twin: chosenScenario !== 'auto_evaluate',
        }),
      });
      setResults(res.diagnoses || []);
      setHighlightedIds(res.affected_component_ids || []);
      if (res.affected_component_ids?.[0]) {
        setSelectedComponentId(res.affected_component_ids[0]);
      }
      await refreshData();
      const firstAlert = res.diagnoses.find((d) => d.severity !== 'info');
      pushToast(
        firstAlert ? (firstAlert.severity === 'critical' ? 'error' : 'warning') : 'success',
        firstAlert ? `${firstAlert.fault_name}` : 'Normal Operation Verified',
        `${machine.machine_id} tested in ${environment} (SIMULATED — physical machine unchanged).`
      );
    } catch (err) {
      pushToast('error', 'Test Failed', err instanceof Error ? err.message : 'Sign in required to run diagnostics.');
    } finally {
      setBusy(false);
    }
  };

  const generateHealthReport = async () => {
    try {
      await apiFetch('/api/reports/generate', {
        method: 'POST',
        body: JSON.stringify({
          report_type: 'machine_health',
          machine_id: machine.machine_id,
          title: `Testing Lab Health Report — ${machine.machine_id} (${environment})`,
        }),
      });
      await refreshData();
      pushToast('success', 'Report Generated', `Health report for ${machine.machine_id} saved to Reports & Analytics.`);
    } catch (err) {
      pushToast('error', 'Report Failed', err instanceof Error ? err.message : 'Sign in required.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-[#00C8E8] flex items-center gap-1.5">
            <FlaskConical className="w-3.5 h-3.5" /> Universal Machine Testing & Fault Diagnosis Lab
          </div>
          <h1 className="text-xl font-bold text-[#F8FAFC] mt-0.5">Virtual Operating Environment & Fault Sandbox</h1>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            All injected tests are strictly labeled <span className="font-mono text-[#F59E0B]">SIMULATED</span> and never represent physical machine changes or live hardware safety verification.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={generateHealthReport}
            className="px-3 py-1.5 rounded bg-[#172437] border border-slate-700 text-xs text-[#F8FAFC] hover:border-[#00C8E8] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-[#00C8E8]" /> Generate Health Report
          </button>
          <button
            onClick={() => setWorkspace('ar_inspection')}
            className="px-3 py-1.5 rounded bg-[#00C8E8] text-[#0B1220] text-xs font-semibold cursor-pointer"
          >
            Open in AR Mode
          </button>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3 bg-[#172437] border border-slate-800 rounded-lg p-3 text-xs">
        <div>
          <label className="block text-[#94A3B8] mb-1">1. Select Machine (M001–M025+)</label>
          <select
            value={machine.machine_id}
            onChange={(e) => setSelectedMachineId(e.target.value)}
            className="w-full bg-[#0B1220] border border-slate-700 rounded px-2.5 py-2 text-[#F8FAFC]"
          >
            {machines.map((m) => (
              <option key={m.machine_id} value={m.machine_id}>
                {m.machine_id} · {m.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[#94A3B8] mb-1">2. Operating Environment</label>
          <select
            value={environment}
            onChange={(e) => setEnvironment(e.target.value)}
            className="w-full bg-[#0B1220] border border-slate-700 rounded px-2.5 py-2 text-[#F8FAFC]"
          >
            {ENVIRONMENTS.map((env) => (
              <option key={env} value={env}>{env}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[#94A3B8] mb-1">3. Fault Diagnostic Scenario</label>
          <select
            value={scenario}
            onChange={(e) => setScenario(e.target.value as FaultScenario)}
            className="w-full bg-[#0B1220] border border-slate-700 rounded px-2.5 py-2 text-[#F8FAFC]"
          >
            <option value="auto_evaluate">Normal Operation / Auto Evaluate</option>
            <option value="low_oil_level">Low Oil Level (Lubrication Alert)</option>
            <option value="bearing_failure">Bearing Vibration & Thermal Fault</option>
            <option value="motor_overheating">Motor / Heater Overheating</option>
            <option value="machine_not_starting">Machine Not Starting (Multi-Cause)</option>
            <option value="sewing_thread_needle_hook">Sewing: Needle / Hook / Thread Check</option>
          </select>
        </div>
        <div className="flex flex-col justify-end gap-1.5">
          <button
            onClick={() => runTest(scenario)}
            disabled={busy}
            className="w-full py-2 rounded bg-[#00C8E8] text-[#0B1220] font-bold hover:bg-[#38BDF8] disabled:opacity-50 inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" /> {busy ? 'Running Test...' : 'Run Fault Test & Broadcast'}
          </button>
        </div>
      </div>

      {/* Parameter Sliders */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-[#111C2D] border border-slate-800 rounded-lg p-3 text-xs">
        <label className="space-y-1">
          <div className="flex justify-between text-[#94A3B8]">
            <span>Simulated Oil Level (%)</span>
            <span className="font-mono text-[#F8FAFC]">{oilOverride}%</span>
          </div>
          <input type="range" min={5} max={100} value={oilOverride} onChange={(e) => setOilOverride(Number(e.target.value))} className="w-full accent-[#F59E0B]" />
        </label>
        <label className="space-y-1">
          <div className="flex justify-between text-[#94A3B8]">
            <span>Simulated Temperature (°C)</span>
            <span className="font-mono text-[#F8FAFC]">{tempOverride} °C</span>
          </div>
          <input type="range" min={30} max={240} value={tempOverride} onChange={(e) => setTempOverride(Number(e.target.value))} className="w-full accent-[#EF4444]" />
        </label>
        <label className="space-y-1">
          <div className="flex justify-between text-[#94A3B8]">
            <span>Simulated Vibration RMS (mm/s)</span>
            <span className="font-mono text-[#F8FAFC]">{vibOverride} mm/s</span>
          </div>
          <input type="range" min={0.5} max={12} step={0.1} value={vibOverride} onChange={(e) => setVibOverride(Number(e.target.value))} className="w-full accent-[#00C8E8]" />
        </label>
      </div>

      {/* Main Split: 3D Viewer + Diagnostic Output */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-7">
          <Machine3DViewer
            machine={machine}
            components={components}
            selectedComponentId={selectedComponentId}
            onSelectComponent={setSelectedComponentId}
            visualizations={visualizations}
            viewMode={viewMode}
            onChangeViewMode={setViewMode}
            explodeFactor={explodeFactor}
            onChangeExplodeFactor={setExplodeFactor}
            highlightedOverrideIds={highlightedIds}
            highlightedOverrideStatus="simulated_projection"
            heightClass="h-[440px]"
          />
        </div>

        <div className="xl:col-span-5 bg-[#172437] border border-slate-800 rounded-lg p-4 space-y-3 overflow-y-auto max-h-[440px]">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <h2 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-[#00C8E8]" /> Evidence-Backed AI Diagnosis
            </h2>
            <span className="text-[10px] font-mono text-[#F59E0B]">SIMULATION MODE</span>
          </div>

          <div className="bg-[#0B1220] border border-slate-800 rounded p-2.5 text-[11px] text-[#CBD5E1] space-y-1">
            <div className="flex justify-between">
              <span className="text-[#94A3B8]">Environment:</span>
              <span className="font-medium text-[#F8FAFC]">{environment}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#94A3B8]">Asset:</span>
              <span className="font-mono text-[#00C8E8]">{machine.manufacturer} {machine.model}</span>
            </div>
            {machine.serial_number && (
              <div className="flex justify-between">
                <span className="text-[#94A3B8]">Plate S/N:</span>
                <span className="font-mono text-[#F8FAFC]">{machine.serial_number}</span>
              </div>
            )}
            {machine.heater_rating_w && (
              <div className="flex justify-between">
                <span className="text-[#94A3B8]">Plate Rating:</span>
                <span className="font-mono text-[#22C55E]">{machine.heater_rating_w} W · {machine.supply_voltage_v} VAC · {machine.supply_phase}</span>
              </div>
            )}
          </div>

          {results.length === 0 ? (
            <div className="text-xs text-[#94A3B8] py-8 text-center">
              Select a scenario above and click <span className="text-[#00C8E8] font-medium">Run Fault Test & Broadcast</span> to evaluate sensor evidence, highlight the affected component in 3D/AR/VR, and push synchronized notifications.
            </div>
          ) : (
            <div className="space-y-3">
              {results.map((dx) => (
                <div
                  key={dx.diagnosis_id}
                  className={`rounded-lg border p-3 text-xs space-y-2 ${
                    dx.severity === 'critical'
                      ? 'bg-[#EF4444]/10 border-[#EF4444]/50'
                      : dx.severity === 'warning' || dx.severity === 'high'
                        ? 'bg-[#F59E0B]/10 border-[#F59E0B]/50'
                        : 'bg-[#22C55E]/10 border-[#22C55E]/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-semibold text-[#F8FAFC] flex items-center gap-1.5">
                      {dx.severity === 'info' ? (
                        <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-[#F59E0B] shrink-0" />
                      )}
                      {dx.fault_name}
                    </div>
                    <span className="font-mono text-[10px] uppercase text-[#F8FAFC]">{dx.status}</span>
                  </div>
                  <div className="text-[11px] font-mono text-[#94A3B8]">
                    Component: {dx.component_id} · Confidence: {Math.round(dx.confidence_level * 100)}% · Priority: {dx.maintenance_priority.toUpperCase()}
                  </div>
                  <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-[#CBD5E1]">
                    {dx.evidence.map((ev, i) => (
                      <li key={i}>{ev}</li>
                    ))}
                  </ul>
                  {dx.possible_root_causes.length > 0 && (
                    <div className="text-[11px] text-[#94A3B8]">
                      <span className="font-semibold text-[#F8FAFC]">Candidate Root Causes: </span>
                      {dx.possible_root_causes.join(' · ')}
                    </div>
                  )}
                  <div className="bg-[#0B1220] rounded p-2 text-[11px] text-[#00C8E8] flex items-start gap-1.5">
                    <Wrench className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{dx.recommended_action}</span>
                  </div>
                  <div className="text-[10px] text-[#F59E0B] flex items-center gap-1">
                    <ShieldAlert className="w-3 h-3" /> Human approval required before any physical maintenance action.
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
