import React, { useMemo, useState } from 'react';
import { GitFork, RefreshCw, ShieldAlert, Wrench } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const ComponentKnowledgeGraphWorkspace: React.FC = () => {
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

  const [busy, setBusy] = useState(false);
  const machines = data?.machines || [];
  const machine = machines.find((m) => m.machine_id === selectedMachineId) || machines[0];
  const components = useMemo(
    () => (data?.machine_components || []).filter((c) => c.machine_id === machine?.machine_id),
    [data?.machine_components, machine?.machine_id]
  );

  const activeComp = components.find((c) => c.component_id === selectedComponentId) || components[0] || null;

  // Deterministic circular/tiered node layout inside SVG viewBox 820x420
  const layout = useMemo(() => {
    const pos = new Map<string, { x: number; y: number }>();
    const cx = 410;
    const cy = 210;
    const rx = 310;
    const ry = 155;
    components.forEach((c, idx) => {
      if (idx === 0) {
        pos.set(c.component_id, { x: cx, y: cy });
      } else {
        const angle = ((idx - 1) / Math.max(1, components.length - 1)) * Math.PI * 2 - Math.PI / 2;
        pos.set(c.component_id, {
          x: Math.round(cx + Math.cos(angle) * rx),
          y: Math.round(cy + Math.sin(angle) * ry),
        });
      }
    });

    const edges: Array<{ from: string; to: string }> = [];
    const seen = new Set<string>();
    for (const c of components) {
      if (c.parent_component_id && pos.has(c.parent_component_id)) {
        const key = `${c.parent_component_id}->${c.component_id}`;
        if (!seen.has(key)) {
          seen.add(key);
          edges.push({ from: c.parent_component_id, to: c.component_id });
        }
      }
      for (const linked of c.connected_component_ids || []) {
        if (pos.has(linked)) {
          const key = `${c.component_id}->${linked}`;
          const rev = `${linked}->${c.component_id}`;
          if (!seen.has(key) && !seen.has(rev)) {
            seen.add(key);
            edges.push({ from: c.component_id, to: linked });
          }
        }
      }
    }
    return { pos, edges };
  }, [components]);

  if (!machine) return null;

  const updateComponentStatus = async (status: 'healthy' | 'warning' | 'critical') => {
    if (!activeComp) return;
    setBusy(true);
    try {
      const res = await apiFetch<{ downstream_affected: string[] }>(
        `/api/digital-twin/components/${activeComp.component_id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            health_status: status,
            simulate_only: true,
            action_note: `Manual knowledge graph state update by engineer.`,
          }),
        }
      );
      await refreshData();
      pushToast(
        status === 'critical' ? 'error' : status === 'warning' ? 'warning' : 'success',
        `Updated ${activeComp.component_name}`,
        res.downstream_affected.length > 0
          ? `Downstream dependencies flagged predicted_risk: ${res.downstream_affected.join(', ')}`
          : `Status synced live across 3D Twin, AR, and VR.`
      );
    } catch (err) {
      pushToast('error', 'Update Failed', err instanceof Error ? err.message : 'Sign in required.');
    } finally {
      setBusy(false);
    }
  };

  const upstream = activeComp?.parent_component_id
    ? components.filter((c) => c.component_id === activeComp.parent_component_id)
    : [];
  const downstream = activeComp
    ? components.filter(
        (c) =>
          c.parent_component_id === activeComp.component_id ||
          (activeComp.connected_component_ids || []).includes(c.component_id)
      )
    : [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-[#00C8E8] flex items-center gap-1.5">
            <GitFork className="w-3.5 h-3.5" /> Universal Component Knowledge Graph
          </div>
          <h1 className="text-xl font-bold text-[#F8FAFC] mt-0.5">Component Dependency & Fault Propagation Map</h1>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={machine.machine_id}
            onChange={(e) => setSelectedMachineId(e.target.value)}
            className="bg-[#172437] border border-slate-700 rounded px-3 py-1.5 text-xs text-[#F8FAFC]"
          >
            {machines.map((m) => (
              <option key={m.machine_id} value={m.machine_id}>
                {m.machine_id} · {m.name}
              </option>
            ))}
          </select>
          <button
            onClick={() => setWorkspace('digital_twin')}
            className="px-3 py-1.5 rounded bg-[#00C8E8] text-[#0B1220] text-xs font-semibold cursor-pointer"
          >
            Inspect in 3D Twin
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-8 bg-[#0B1220] border border-slate-800 rounded-lg p-3 overflow-x-auto">
          <svg viewBox="0 0 820 420" className="w-full min-w-[640px] h-[420px]">
            {layout.edges.map((e, i) => {
              const p1 = layout.pos.get(e.from);
              const p2 = layout.pos.get(e.to);
              if (!p1 || !p2) return null;
              const isRelated = activeComp && (e.from === activeComp.component_id || e.to === activeComp.component_id);
              return (
                <line
                  key={i}
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke={isRelated ? '#00C8E8' : '#334155'}
                  strokeWidth={isRelated ? 2.4 : 1.2}
                  strokeDasharray={isRelated ? undefined : '4 3'}
                />
              );
            })}
            {components.map((c) => {
              const p = layout.pos.get(c.component_id);
              if (!p) return null;
              const selected = activeComp?.component_id === c.component_id;
              const color =
                c.health_status === 'critical'
                  ? '#EF4444'
                  : c.health_status === 'warning'
                    ? '#F59E0B'
                    : c.health_status === 'predicted_risk'
                      ? '#A855F7'
                      : '#22C55E';
              return (
                <g
                  key={c.component_id}
                  onClick={() => setSelectedComponentId(c.component_id)}
                  className="cursor-pointer"
                >
                  <rect
                    x={p.x - 74}
                    y={p.y - 22}
                    width={148}
                    height={44}
                    rx={6}
                    fill={selected ? '#1E293B' : '#111C2D'}
                    stroke={selected ? '#00C8E8' : color}
                    strokeWidth={selected ? 2.5 : 1.4}
                  />
                  <circle cx={p.x - 58} cy={p.y} r={5} fill={color} />
                  <text x={p.x - 46} y={p.y - 4} fill="#F8FAFC" fontSize="10" fontWeight="600">
                    {c.component_name.slice(0, 19)}
                  </text>
                  <text x={p.x - 46} y={p.y + 10} fill="#94A3B8" fontSize="9" fontFamily="monospace">
                    L{c.layer_number || 3} · {c.health_status.toUpperCase()}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="xl:col-span-4 bg-[#172437] border border-slate-800 rounded-lg p-4 space-y-3 text-xs">
          {activeComp ? (
            <>
              <div>
                <div className="font-mono text-[10px] text-[#00C8E8]">
                  {activeComp.component_id} · Layer {activeComp.layer_number || 3}
                </div>
                <h2 className="text-base font-bold text-[#F8FAFC] mt-0.5">{activeComp.component_name}</h2>
                <p className="text-[#94A3B8] mt-1">
                  {activeComp.metadata.function_description || `${activeComp.component_type} assembly on ${machine.name}.`}
                </p>
              </div>

              <div className="bg-[#0B1220] border border-slate-800 rounded p-2.5 space-y-1">
                <div><span className="text-[#94A3B8]">Geometry Provenance:</span> <span className="font-mono text-[#F59E0B]">{activeComp.metadata.geometry_provenance || 'procedural_schematic'}</span></div>
                <div><span className="text-[#94A3B8]">Material Spec:</span> <span className="text-[#F8FAFC]">{activeComp.metadata.material_spec}</span></div>
                <div><span className="text-[#94A3B8]">Sensors Mapped:</span> <span className="font-mono text-[#00C8E8]">{activeComp.associated_sensor_ids.join(', ') || 'None'}</span></div>
                {activeComp.metadata.maintenance_instructions && (
                  <div className="pt-1 text-[#CBD5E1] flex items-start gap-1.5">
                    <Wrench className="w-3.5 h-3.5 text-[#00C8E8] shrink-0 mt-0.5" />
                    <span>{activeComp.metadata.maintenance_instructions}</span>
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="font-semibold text-[#F8FAFC]">Upstream / Parent ({upstream.length})</div>
                <div className="text-[#94A3B8]">
                  {upstream.length ? upstream.map((u) => u.component_name).join(', ') : 'Root assembly'}
                </div>
                <div className="font-semibold text-[#F8FAFC] pt-1">Connected / Downstream ({downstream.length})</div>
                <div className="flex flex-wrap gap-1">
                  {downstream.length === 0 ? (
                    <span className="text-[#94A3B8]">Leaf component</span>
                  ) : (
                    downstream.map((d) => (
                      <button
                        key={d.component_id}
                        onClick={() => setSelectedComponentId(d.component_id)}
                        className="px-2 py-0.5 rounded bg-[#0B1220] border border-slate-700 text-[10px] text-[#00C8E8] cursor-pointer"
                      >
                        {d.component_name.slice(0, 22)}
                      </button>
                    ))
                  )}
                </div>
              </div>

              <div className="border-t border-slate-800 pt-3 space-y-2">
                <div className="font-semibold text-[#F8FAFC] flex items-center gap-1.5">
                  <RefreshCw className="w-3.5 h-3.5 text-[#00C8E8]" /> Update Component State (Syncs 3D/AR/VR)
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    disabled={busy}
                    onClick={() => updateComponentStatus('healthy')}
                    className="py-1.5 rounded bg-[#22C55E]/20 border border-[#22C55E]/60 text-[#22C55E] font-semibold cursor-pointer disabled:opacity-50"
                  >
                    Healthy / Replace
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => updateComponentStatus('warning')}
                    className="py-1.5 rounded bg-[#F59E0B]/20 border border-[#F59E0B]/60 text-[#F59E0B] font-semibold cursor-pointer disabled:opacity-50"
                  >
                    Mark Warning
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => updateComponentStatus('critical')}
                    className="py-1.5 rounded bg-[#EF4444]/20 border border-[#EF4444]/60 text-[#EF4444] font-semibold cursor-pointer disabled:opacity-50"
                  >
                    Mark Faulty
                  </button>
                </div>
                <div className="text-[10px] text-[#94A3B8] flex items-center gap-1">
                  <ShieldAlert className="w-3 h-3 text-[#F59E0B]" /> Marking a component faulty flags connected nodes as predicted_risk in real time.
                </div>
              </div>
            </>
          ) : (
            <p className="text-[#94A3B8]">Select a node in the dependency graph to inspect details.</p>
          )}
        </div>
      </div>
    </div>
  );
};
