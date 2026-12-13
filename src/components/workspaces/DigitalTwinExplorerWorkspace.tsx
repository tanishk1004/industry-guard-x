import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  Filter,
  HelpCircle,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  SkipBack,
  SkipForward,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Machine3DViewer, TwinViewMode } from '../three/Machine3DViewer';
import { TimeSeriesChart } from '../Charts';
import { FailureSimulation3DRecord } from '../../types/app';

export const DigitalTwinExplorerWorkspace: React.FC<{ initialMode?: TwinViewMode }> = ({ initialMode = 'xray' }) => {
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

  const [viewMode, setViewMode] = useState<TwinViewMode>(initialMode);
  const [explodeFactor, setExplodeFactor] = useState<number>(initialMode === 'exploded' ? 0.75 : 0);
  const [isolatedId, setIsolatedId] = useState<string | null>(null);
  const [hiddenIds, setHiddenIds] = useState<Set<string>>(new Set());
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [progressionSim, setProgressionSim] = useState<FailureSimulation3DRecord | null>(null);
  const [stageIdx, setStageIdx] = useState<number>(0);
  const [playingTimeline, setPlayingTimeline] = useState<boolean>(false);
  const [simLoading, setSimLoading] = useState<boolean>(false);

  const machines = data?.machines || [];
  const machine = machines.find((m) => m.machine_id === selectedMachineId) || machines[0];
  const components = useMemo(
    () => (data?.machine_components || []).filter((c) => c.machine_id === machine?.machine_id),
    [data?.machine_components, machine?.machine_id]
  );
  const selectedComponent = components.find((c) => c.component_id === selectedComponentId) || components[0] || null;
  const activeVisualizations = useMemo(
    () => (data?.spatial_fault_visualizations || []).filter((v) => v.machine_id === machine?.machine_id),
    [data?.spatial_fault_visualizations, machine?.machine_id]
  );
  const latestInvestigation = useMemo(
    () => (data?.investigations || []).find((inv) => inv.machine_id === machine?.machine_id),
    [data?.investigations, machine?.machine_id]
  );
  const componentEvidence = useMemo(
    () =>
      (data?.evidence_records || []).filter(
        (e) => e.machine_id === machine?.machine_id && (!selectedComponent || e.component_id === selectedComponent.component_id)
      ),
    [data?.evidence_records, machine?.machine_id, selectedComponent]
  );
  const machineReadings = useMemo(
    () => (data?.sensor_readings || []).filter((r) => r.machine_id === machine?.machine_id).slice(-24),
    [data?.sensor_readings, machine?.machine_id]
  );

  React.useEffect(() => {
    if (!playingTimeline || !progressionSim) return;
    const timer = window.setInterval(() => {
      setStageIdx((prev) => {
        const total = progressionSim.simulation_results.stages.length;
        if (prev + 1 >= total) {
          setPlayingTimeline(false);
          return prev;
        }
        return prev + 1;
      });
    }, 1800);
    return () => clearInterval(timer);
  }, [playingTimeline, progressionSim]);

  if (!machine) return null;

  const currentStage = progressionSim?.simulation_results.stages[stageIdx] || null;

  const handleGenerateProgression = async () => {
    setSimLoading(true);
    try {
      const targetComp = selectedComponent?.component_id || components[0]?.component_id;
      const res = await apiFetch<{ simulation: FailureSimulation3DRecord }>('/api/3d-simulation/run', {
        method: 'POST',
        body: JSON.stringify({
          machine_id: machine.machine_id,
          component_id: targetComp,
          scenario_type: machine.simulation_scenario || 'bearing_degradation',
          parameters: { severity_multiplier: 1.3, rpm_factor: 1.0, ambient_temp_c: 27, load_percent: 88 },
        }),
      });
      setProgressionSim(res.simulation);
      setStageIdx(0);
      setViewMode('heatmap');
      await refreshData();
      pushToast('info', 'Failure Progression Ready', 'Simulated spatial propagation stages loaded (simulation_flag=true).');
    } catch (err) {
      pushToast('error', 'Simulation Failed', err instanceof Error ? err.message : 'Unable to run 3D progression');
    } finally {
      setSimLoading(false);
    }
  };

  const toggleHidden = (id: string) => {
    setHiddenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const healthMeta = (status: string) => {
    switch (status) {
      case 'critical':
        return { color: 'text-[#EF4444]', label: 'Critical', Icon: AlertTriangle };
      case 'warning':
        return { color: 'text-[#F59E0B]', label: 'Warning', Icon: AlertTriangle };
      case 'predicted_risk':
        return { color: 'text-[#A855F7]', label: 'Predicted Risk', Icon: Sparkles };
      case 'unknown':
        return { color: 'text-[#94A3B8]', label: 'Unknown', Icon: HelpCircle };
      default:
        return { color: 'text-[#22C55E]', label: 'Healthy', Icon: CheckCircle2 };
    }
  };

  return (
    <div className="space-y-4">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#F8FAFC]">
            {viewMode === 'xray' ? 'AI Failure X-Ray Mode' : 'Interactive 3D Machine Digital Twin'}
          </h1>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            {machine.machine_id} · {machine.name} · {components.length} registered meshes · Origin: {machine.data_origin}
            {machine.simulation_flag ? ' (Simulated)' : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowLabels((v) => !v)}
            className="px-3 py-1.5 text-xs font-medium rounded border border-slate-800 bg-[#172437] text-[#F8FAFC] hover:border-[#00C8E8] whitespace-nowrap"
          >
            {showLabels ? 'Hide 3D Markers' : 'Show 3D Markers'}
          </button>
          <button
            onClick={handleGenerateProgression}
            disabled={simLoading}
            className="px-3 py-1.5 text-xs font-medium rounded bg-[#3478F6] hover:bg-[#2563EB] text-white whitespace-nowrap disabled:opacity-50"
          >
            {simLoading ? 'Computing...' : 'Load Failure Progression'}
          </button>
          <button
            onClick={() => setWorkspace('ar_inspection')}
            className="px-3 py-1.5 text-xs font-medium rounded bg-[#00C8E8] text-[#0B1220] hover:bg-[#22D3EE] whitespace-nowrap"
          >
            Open AR Inspection
          </button>
        </div>
      </div>

      {/* Color & Evidence Legend (Never Hue-Only) */}
      <div className="bg-[#111C2D] border border-slate-800/80 rounded-lg px-4 py-2 flex flex-wrap items-center gap-4 text-xs text-[#94A3B8]">
        <span className="font-semibold text-[#F8FAFC]">Spatial State Key:</span>
        <span className="inline-flex items-center gap-1.5 text-[#22C55E]">
          <CheckCircle2 className="w-3.5 h-3.5" /> Healthy
        </span>
        <span className="inline-flex items-center gap-1.5 text-[#F59E0B]">
          <AlertTriangle className="w-3.5 h-3.5" /> Warning / Inspection Advised
        </span>
        <span className="inline-flex items-center gap-1.5 text-[#EF4444]">
          <ShieldAlert className="w-3.5 h-3.5" /> Observed Critical Fault
        </span>
        <span className="inline-flex items-center gap-1.5 text-[#A855F7]">
          <Sparkles className="w-3.5 h-3.5" /> Predicted Risk / Forecast
        </span>
        <span className="inline-flex items-center gap-1.5 text-[#94A3B8]">
          <HelpCircle className="w-3.5 h-3.5" /> Unknown / Insufficient Evidence
        </span>
      </div>

      {/* 3-Panel Engineering Workstation Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* LEFT PANEL: Machine Selector + Component Tree */}
        <div className="xl:col-span-3 bg-[#172437] border border-slate-800/80 rounded-lg p-3.5 space-y-3">
          <div>
            <label className="block text-[11px] font-medium text-[#94A3B8] mb-1.5">Select Machine Asset ({machines.length})</label>
            <div className="grid grid-cols-1 gap-1.5 max-h-56 overflow-y-auto pr-1">
              {machines.map((m) => (
                <button
                  key={m.machine_id}
                  onClick={() => {
                    setSelectedMachineId(m.machine_id);
                    const firstComp = (data?.machine_components || []).find((c) => c.machine_id === m.machine_id);
                    setSelectedComponentId(firstComp?.component_id || null);
                    setIsolatedId(null);
                    setHiddenIds(new Set());
                    setProgressionSim(null);
                  }}
                  className={`flex items-center justify-between px-3 py-2 rounded border text-left text-xs transition-colors cursor-pointer ${
                    m.machine_id === machine.machine_id
                      ? 'bg-[#0B1220] border-[#00C8E8] text-[#F8FAFC]'
                      : 'bg-[#111C2D] border-slate-800 text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                >
                  <span className="truncate font-medium">
                    {m.machine_id} · {m.name}
                  </span>
                  <span className="font-mono tabular-nums ml-2">{m.health_score}%</span>
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-slate-800 pt-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-[#F8FAFC]">Component Hierarchy ({components.length})</span>
              {(isolatedId || hiddenIds.size > 0) && (
                <button
                  onClick={() => {
                    setIsolatedId(null);
                    setHiddenIds(new Set());
                  }}
                  className="text-[11px] text-[#00C8E8] hover:underline"
                >
                  Show All
                </button>
              )}
            </div>

            <div className="space-y-1 max-h-[380px] overflow-y-auto pr-1">
              {components.map((comp) => {
                const meta = healthMeta(comp.health_status);
                const Icon = meta.Icon;
                const isSel = selectedComponent?.component_id === comp.component_id;
                const isHidden = hiddenIds.has(comp.component_id);
                const isIso = isolatedId === comp.component_id;
                return (
                  <div
                    key={comp.component_id}
                    className={`flex items-center justify-between gap-1 px-2 py-1.5 rounded border text-xs ${
                      isSel ? 'bg-[#0B1220] border-[#00C8E8]' : 'bg-[#111C2D]/60 border-slate-800/70'
                    }`}
                  >
                    <button
                      onClick={() => setSelectedComponentId(comp.component_id)}
                      className="flex-1 flex items-center gap-2 text-left min-w-0"
                    >
                      <Icon className={`w-3.5 h-3.5 shrink-0 ${meta.color}`} />
                      <span className="truncate text-[#F8FAFC]">{comp.component_name}</span>
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => setIsolatedId(isIso ? null : comp.component_id)}
                        title={isIso ? 'Un-isolate' : 'Isolate component'}
                        className={`p-1 rounded ${isIso ? 'text-[#00C8E8]' : 'text-[#94A3B8] hover:text-[#F8FAFC]'}`}
                      >
                        <Filter className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => toggleHidden(comp.component_id)}
                        title={isHidden ? 'Show mesh' : 'Hide mesh'}
                        className="p-1 rounded text-[#94A3B8] hover:text-[#F8FAFC]"
                      >
                        {isHidden ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {latestInvestigation?.unresolved_spatial_mappings && latestInvestigation.unresolved_spatial_mappings.length > 0 && (
            <div className="border-t border-slate-800 pt-2.5 text-[11px] text-[#F59E0B]">
              <div className="font-semibold">Unresolved Spatial Mappings:</div>
              {latestInvestigation.unresolved_spatial_mappings.map((u, i) => (
                <p key={i} className="mt-1 text-[#94A3B8]">
                  {u}
                </p>
              ))}
            </div>
          )}
        </div>

        {/* CENTER PANEL: 3D Viewport + Failure Progression Bar */}
        <div className="xl:col-span-6 space-y-3">
          <Machine3DViewer
            machine={machine}
            components={components}
            selectedComponentId={selectedComponent?.component_id || null}
            onSelectComponent={(id) => setSelectedComponentId(id)}
            visualizations={activeVisualizations}
            viewMode={viewMode}
            onChangeViewMode={(m) => {
              setViewMode(m);
              if (m === 'exploded' && explodeFactor < 0.5) setExplodeFactor(0.75);
              if (m === 'normal' || m === 'xray') setExplodeFactor(0);
            }}
            explodeFactor={explodeFactor}
            onChangeExplodeFactor={setExplodeFactor}
            isolatedComponentId={isolatedId}
            hiddenComponentIds={hiddenIds}
            showLabels={showLabels}
            highlightedOverrideIds={currentStage?.affected_components}
            highlightedOverrideStatus={currentStage?.status}
          />

          {/* Failure Progression Explorer */}
          {progressionSim && (
            <div className="bg-[#172437] border border-slate-800/80 rounded-lg p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-[#F8FAFC]">
                    Failure Progression Timeline (Simulated / Predicted Projection)
                  </h3>
                  <p className="text-xs text-[#94A3B8]">
                    Illustrative multi-stage spatial propagation — simulation_flag=true
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setStageIdx((i) => Math.max(0, i - 1))}
                    className="p-1.5 rounded border border-slate-800 bg-[#111C2D] text-[#F8FAFC]"
                    aria-label="Previous stage"
                  >
                    <SkipBack className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setPlayingTimeline((p) => !p)}
                    className="px-3 py-1.5 rounded bg-[#00C8E8] text-[#0B1220] text-xs font-semibold inline-flex items-center gap-1"
                  >
                    {playingTimeline ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    {playingTimeline ? 'Pause' : 'Play'}
                  </button>
                  <button
                    onClick={() => setStageIdx((i) => Math.min(progressionSim.simulation_results.stages.length - 1, i + 1))}
                    className="p-1.5 rounded border border-slate-800 bg-[#111C2D] text-[#F8FAFC]"
                    aria-label="Next stage"
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => {
                      setPlayingTimeline(false);
                      setStageIdx(0);
                    }}
                    className="p-1.5 rounded border border-slate-800 bg-[#111C2D] text-[#94A3B8]"
                    aria-label="Reset timeline"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-5 gap-1.5">
                {progressionSim.simulation_results.stages.map((st, idx) => (
                  <button
                    key={st.stage_index}
                    onClick={() => setStageIdx(idx)}
                    className={`p-2 rounded border text-left transition-colors ${
                      idx === stageIdx
                        ? 'bg-[#0B1220] border-[#00C8E8] text-[#F8FAFC]'
                        : 'bg-[#111C2D] border-slate-800 text-[#94A3B8]'
                    }`}
                  >
                    <div className="font-mono text-[10px] tabular-nums">+{st.time_offset_hours}h</div>
                    <div className="text-[11px] font-medium truncate mt-0.5">{st.stage_name.split(':')[1] || st.stage_name}</div>
                    <div className="text-[10px] uppercase mt-0.5 text-[#A855F7]">{st.status.replace('_', ' ')}</div>
                  </button>
                ))}
              </div>

              {currentStage && (
                <div className="bg-[#0B1220] border border-slate-800 rounded p-3 text-xs space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-[#F8FAFC]">{currentStage.stage_name}</span>
                    <span className="font-mono tabular-nums text-[#94A3B8]">
                      Vib: {currentStage.vibration_mms} mm/s · Temp: {currentStage.temperature_c} °C · Risk: {currentStage.risk_score}/100 · Uncertainty: ±{Math.round(currentStage.uncertainty * 100)}%
                    </span>
                  </div>
                  <p className="text-[#94A3B8]">{currentStage.summary}</p>
                  <p className="text-[11px] text-[#64748B]">
                    Assumptions: {progressionSim.assumptions.join(' | ')}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* RIGHT PANEL: Selected Component Evidence & Inspection */}
        <div className="xl:col-span-3 bg-[#172437] border border-slate-800/80 rounded-lg p-4 space-y-4">
          {selectedComponent ? (
            <>
              <div>
                <div className="text-[11px] font-mono text-[#00C8E8]">
                  {selectedComponent.component_id} · mesh:{selectedComponent.mesh_identifier}
                </div>
                <h3 className="text-base font-bold text-[#F8FAFC] mt-0.5">{selectedComponent.component_name}</h3>
                <div className="text-xs text-[#94A3B8] mt-1">
                  {selectedComponent.metadata.material_spec} · Criticality: {selectedComponent.metadata.criticality}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="bg-[#0B1220] border border-slate-800 rounded p-2.5">
                  <div className="text-[#94A3B8]">Component State</div>
                  <div className={`font-semibold mt-0.5 uppercase ${healthMeta(selectedComponent.health_status).color}`}>
                    {healthMeta(selectedComponent.health_status).label}
                  </div>
                </div>
                <div className="bg-[#0B1220] border border-slate-800 rounded p-2.5">
                  <div className="text-[#94A3B8]">Service Interval</div>
                  <div className="font-mono tabular-nums text-[#F8FAFC] mt-0.5">
                    {selectedComponent.metadata.service_interval_hours.toLocaleString()} hrs
                  </div>
                </div>
              </div>

              {/* Active Spatial Overlay Info */}
              {(() => {
                const viz = activeVisualizations.find((v) => v.component_id === selectedComponent.component_id);
                if (!viz) {
                  return (
                    <div className="bg-[#111C2D] border border-slate-800 rounded p-3 text-xs text-[#94A3B8]">
                      No active AI fault overlay mapped to this component mesh. Run a 10-Agent Investigation or simulated bearing fault to map live evidence.
                    </div>
                  );
                }
                return (
                  <div className="bg-[#0B1220] border border-slate-800 rounded p-3 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#F8FAFC]">{viz.fault_type}</span>
                      <span className="font-mono text-[11px] uppercase text-[#EF4444]">{viz.severity}</span>
                    </div>
                    <div className="text-[#94A3B8]">
                      Classification: {viz.observed_or_predicted} · Confidence: {Math.round(viz.confidence * 100)}% · Uncertainty: ±{Math.round(viz.uncertainty * 100)}%
                    </div>
                    <div className="text-[11px] text-[#94A3B8]">
                      Provenance: {viz.simulation_flag ? 'Simulated Telemetry/Signal' : 'Uploaded/Observed Evidence'}
                    </div>
                    <div className="text-[11px] text-[#00C8E8]">
                      Evidence IDs: {viz.evidence_references.join(', ') || 'None'}
                    </div>
                  </div>
                );
              })()}

              {/* Evidence List */}
              <div className="space-y-2">
                <h4 className="text-xs font-semibold text-[#F8FAFC] flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-[#00C8E8]" />
                  Evidence & AI Findings ({componentEvidence.length})
                </h4>
                {componentEvidence.length === 0 ? (
                  <p className="text-xs text-[#94A3B8]">No component-specific evidence recorded yet.</p>
                ) : (
                  <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                    {componentEvidence.slice(0, 5).map((ev) => (
                      <div key={ev.evidence_id} className="bg-[#111C2D] border border-slate-800 rounded p-2.5 text-xs space-y-1">
                        <div className="flex items-center justify-between font-mono text-[10px] text-[#94A3B8]">
                          <span>{ev.evidence_id} · {ev.modality.toUpperCase()}</span>
                          <span>{ev.simulation_flag ? 'SIMULATED' : 'OBSERVED'}</span>
                        </div>
                        <p className="text-[#F8FAFC]">{ev.summary}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {latestInvestigation && (
                <div className="border-t border-slate-800 pt-3 space-y-2 text-xs">
                  <div className="font-semibold text-[#F8FAFC]">Competing Root-Cause Hypotheses</div>
                  {latestInvestigation.hypotheses.slice(0, 2).map((h) => (
                    <div key={h.hypothesis_id} className="bg-[#111C2D] border border-slate-800 rounded p-2 space-y-1">
                      <div className="flex justify-between font-medium text-[#F8FAFC]">
                        <span>#{h.rank} {h.fault_title}</span>
                        <span className="font-mono tabular-nums text-[#00C8E8]">{Math.round(h.confidence * 100)}%</span>
                      </div>
                      <p className="text-[11px] text-[#94A3B8]">Verify: {h.recommended_verification}</p>
                    </div>
                  ))}
                  <button
                    onClick={() => setWorkspace('incidents')}
                    className="w-full py-2 px-3 rounded bg-[#00C8E8]/15 border border-[#00C8E8]/40 text-[#00C8E8] font-medium inline-flex items-center justify-center gap-1.5 hover:bg-[#00C8E8]/25"
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    Inspect Full Incident & Work Order
                  </button>
                </div>
              )}
            </>
          ) : (
            <p className="text-xs text-[#94A3B8]">Select a 3D component mesh to inspect telemetry and evidence.</p>
          )}
        </div>
      </div>

      {/* BOTTOM PANEL: Telemetry Time-Series */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <TimeSeriesChart
          title={`${machine.machine_id} Vibration Trend (mm/s)`}
          subtitle={`Origin: ${machine.data_origin} · simulation_flag=${machine.simulation_flag}`}
          labels={machineReadings.map((r) => r.timestamp.slice(11, 19))}
          series={[{ name: 'Vibration RMS', color: '#00C8E8', values: machineReadings.map((r) => r.vibration) }]}
          unit=" mm/s"
        />
        <TimeSeriesChart
          title={`${machine.machine_id} Temperature Trend (°C)`}
          subtitle={`Current operational state: ${machine.operational_state}`}
          labels={machineReadings.map((r) => r.timestamp.slice(11, 19))}
          series={[{ name: 'Temperature', color: '#F59E0B', values: machineReadings.map((r) => r.temperature) }]}
          unit=" °C"
        />
      </div>
    </div>
  );
};
