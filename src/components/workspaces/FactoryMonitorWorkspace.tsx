import React, { useMemo, useState } from 'react';
import { Activity, AlertTriangle, ArrowRight, Eye, Layers, Thermometer, Wind } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { MachineRecord } from '../../types/app';

export const FactoryMonitorWorkspace: React.FC = () => {
  const { data, selectedFactoryId, selectedMachineId, setSelectedMachineId, setWorkspace } = useApp();
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const machines = useMemo(() => {
    const all = data?.machines || [];
    if (selectedFactoryId === 'ALL') return all;
    return all.filter((m) => m.factory_id === selectedFactoryId);
  }, [data?.machines, selectedFactoryId]);

  const focusedMachine: MachineRecord | undefined = useMemo(
    () => machines.find((m) => m.machine_id === (hoveredId || selectedMachineId)) || machines[0],
    [machines, hoveredId, selectedMachineId]
  );

  const stateStyle = (state: MachineRecord['operational_state']) => {
    switch (state) {
      case 'critical':
        return { stroke: '#EF4444', fill: '#3B1117', badge: 'text-[#EF4444]', label: 'CRITICAL' };
      case 'warning':
        return { stroke: '#F59E0B', fill: '#33220B', badge: 'text-[#F59E0B]', label: 'WARNING' };
      case 'maintenance':
        return { stroke: '#00C8E8', fill: '#0D2939', badge: 'text-[#00C8E8]', label: 'MAINTENANCE' };
      case 'offline':
        return { stroke: '#64748B', fill: '#172437', badge: 'text-[#94A3B8]', label: 'OFFLINE' };
      default:
        return { stroke: '#22C55E', fill: '#0F2B1D', badge: 'text-[#22C55E]', label: 'RUNNING' };
    }
  };

  // Deterministic SCADA floor coordinates
  const bayPositions: Record<string, { x: number; y: number; bay: string }> = {
    M001: { x: 110, y: 120, bay: 'BAY A1 · DRIVE MOTOR' },
    M002: { x: 375, y: 120, bay: 'BAY A2 · COOLANT PUMP' },
    M003: { x: 640, y: 120, bay: 'BAY B1 · CONVEYOR DRIVE' },
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-[#00C8E8]">
            SCADA Floor Mimic · Live Telemetry (Simulated)
          </div>
          <h1 className="text-xl font-bold text-[#F8FAFC] mt-0.5">Interactive Factory Floor Monitor</h1>
          <p className="text-xs text-[#94A3B8] mt-1">
            Inspect industrial bay topology, electrical/network links, cooling auxiliaries, and real-time operational states.
          </p>
        </div>

        <div className="flex items-center gap-4 text-[11px] font-mono">
          <span className="text-[#22C55E]">● RUNNING</span>
          <span className="text-[#F59E0B]">● WARNING</span>
          <span className="text-[#EF4444]">● CRITICAL</span>
          <span className="text-[#00C8E8]">● MAINTENANCE</span>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* Interactive 2D SCADA Floor Map */}
        <div className="xl:col-span-2 bg-[#172437] border border-slate-800/80 rounded-lg p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-[#F8FAFC]">Assembly Line A & Auxiliary Cooling Loop</h2>
            <span className="text-[11px] font-mono text-[#94A3B8]">CLICK ASSET TO INSPECT</span>
          </div>

          <div className="bg-[#0B1220] border border-slate-800 rounded-lg overflow-hidden">
            <svg viewBox="0 0 880 420" className="w-full h-auto">
              {/* Architectural Grid */}
              <defs>
                <pattern id="scadaGrid" width="40" height="40" patternUnits="userSpaceOnUse">
                  <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#1E293B" strokeWidth="0.7" />
                </pattern>
              </defs>
              <rect width="880" height="420" fill="url(#scadaGrid)" />

              {/* Safety perimeter */}
              <rect x="24" y="24" width="832" height="372" fill="none" stroke="#334155" strokeWidth="1.5" strokeDasharray="6 4" rx="8" />
              <text x="40" y="48" fill="#64748B" fontSize="11" className="font-mono">
                ZONE 01 · HIGH-VOLTAGE DRIVE & FLUID LOOP (LOTO PROTECTED)
              </text>

              {/* Power & Ethernet Bus */}
              <path d="M 190 175 L 375 175 L 640 175" stroke="#00C8E8" strokeWidth="2.5" strokeDasharray="8 4" fill="none" opacity="0.7" />
              <path d="M 190 225 L 190 315 L 455 315 L 455 225" stroke="#38BDF8" strokeWidth="2" fill="none" opacity="0.55" />
              <path d="M 720 225 L 720 315 L 455 315" stroke="#38BDF8" strokeWidth="2" fill="none" opacity="0.55" />

              {/* Auxiliary Units */}
              <g>
                <rect x="100" y="290" width="180" height="62" rx="6" fill="#131F31" stroke="#334155" strokeWidth="1.5" />
                <text x="115" y="315" fill="#94A3B8" fontSize="11" className="font-mono">AUX-CF01 · COOLING BANK</text>
                <text x="115" y="335" fill="#22C55E" fontSize="11" className="font-mono">FLOW: NOMINAL · 24.1°C INTAKE</text>
              </g>

              <g>
                <rect x="365" y="290" width="180" height="62" rx="6" fill="#131F31" stroke="#00C8E8" strokeOpacity="0.5" strokeWidth="1.5" />
                <text x="380" y="315" fill="#00C8E8" fontSize="11" className="font-mono">EDGE PLC GATEWAY · OPC-UA</text>
                <text x="380" y="335" fill="#94A3B8" fontSize="11" className="font-mono">1000 Hz VIB / 16 kHz ACOUSTIC</text>
              </g>

              <g>
                <rect x="630" y="290" width="180" height="62" rx="6" fill="#131F31" stroke="#334155" strokeWidth="1.5" />
                <text x="645" y="315" fill="#94A3B8" fontSize="11" className="font-mono">QA VISION ARCH · STATION 04</text>
                <text x="645" y="335" fill="#22C55E" fontSize="11" className="font-mono">ACTIVE · GEMINI DEFECT SCAN</text>
              </g>

              {/* Clickable Machines */}
              {machines.map((m, idx) => {
                const pos = bayPositions[m.machine_id] || {
                  x: 110 + (idx % 3) * 265,
                  y: 120 + Math.floor(idx / 3) * 140,
                  bay: `BAY ${m.machine_id}`,
                };
                const st = stateStyle(m.operational_state);
                const isSelected = m.machine_id === selectedMachineId;
                return (
                  <g
                    key={m.machine_id}
                    transform={`translate(${pos.x}, ${pos.y})`}
                    onClick={() => setSelectedMachineId(m.machine_id)}
                    onMouseEnter={() => setHoveredId(m.machine_id)}
                    onMouseLeave={() => setHoveredId(null)}
                    className="cursor-pointer"
                  >
                    <rect
                      width="195"
                      height="112"
                      rx="8"
                      fill={st.fill}
                      stroke={isSelected ? '#00C8E8' : st.stroke}
                      strokeWidth={isSelected ? 2.5 : 1.5}
                    />
                    <text x="12" y="22" fill="#94A3B8" fontSize="10" className="font-mono">
                      {pos.bay}
                    </text>
                    <text x="12" y="42" fill="#F8FAFC" fontSize="13" fontWeight="700">
                      {m.machine_id} · {m.name.slice(0, 18)}
                    </text>
                    <text x="12" y="64" fill={st.stroke} fontSize="11" fontWeight="600" className="font-mono">
                      STATE: {st.label}
                    </text>
                    <text x="12" y="84" fill="#CBD5E1" fontSize="11" className="font-mono">
                      HLTH {m.health_score.toFixed(0)}% · {m.temperature.toFixed(1)}°C
                    </text>
                    <text x="12" y="100" fill="#94A3B8" fontSize="10" className="font-mono">
                      VIB {m.vibration.toFixed(2)} mm/s · {Math.round(m.rpm)} RPM
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Inspection Side Panel */}
        <div className="bg-[#172437] border border-slate-800/80 rounded-lg p-4 flex flex-col justify-between">
          {focusedMachine ? (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-2 border-b border-slate-800 pb-3">
                <div>
                  <span className="text-[11px] font-mono text-[#00C8E8]">{focusedMachine.machine_id}</span>
                  <h3 className="text-base font-bold text-[#F8FAFC]">{focusedMachine.name}</h3>
                  <p className="text-xs text-[#94A3B8]">
                    {focusedMachine.manufacturer} · {focusedMachine.model}
                  </p>
                </div>
                <span className={`text-xs font-mono font-semibold uppercase ${stateStyle(focusedMachine.operational_state).badge}`}>
                  {focusedMachine.operational_state}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="bg-[#0B1220] border border-slate-800 rounded p-2.5">
                  <div className="flex items-center gap-1.5 text-[#94A3B8]">
                    <Activity className="w-3.5 h-3.5 text-[#00C8E8]" /> Health
                  </div>
                  <div className="text-base font-mono font-bold text-[#F8FAFC] mt-1">{focusedMachine.health_score.toFixed(1)}%</div>
                </div>
                <div className="bg-[#0B1220] border border-slate-800 rounded p-2.5">
                  <div className="flex items-center gap-1.5 text-[#94A3B8]">
                    <Thermometer className="w-3.5 h-3.5 text-[#EF4444]" /> Temperature
                  </div>
                  <div className="text-base font-mono font-bold text-[#F8FAFC] mt-1">{focusedMachine.temperature.toFixed(1)}°C</div>
                </div>
                <div className="bg-[#0B1220] border border-slate-800 rounded p-2.5">
                  <div className="flex items-center gap-1.5 text-[#94A3B8]">
                    <AlertTriangle className="w-3.5 h-3.5 text-[#F59E0B]" /> Vibration
                  </div>
                  <div className="text-base font-mono font-bold text-[#F8FAFC] mt-1">{focusedMachine.vibration.toFixed(2)} mm/s</div>
                </div>
                <div className="bg-[#0B1220] border border-slate-800 rounded p-2.5">
                  <div className="flex items-center gap-1.5 text-[#94A3B8]">
                    <Wind className="w-3.5 h-3.5 text-[#22C55E]" /> Speed / Current
                  </div>
                  <div className="text-base font-mono font-bold text-[#F8FAFC] mt-1">
                    {Math.round(focusedMachine.rpm)} RPM
                  </div>
                </div>
              </div>

              <div className="bg-[#0B1220] border border-slate-800 rounded p-3 text-xs space-y-1">
                <div className="text-[11px] font-mono uppercase text-[#94A3B8]">Telemetry Provenance</div>
                <div className="text-[#F8FAFC]">
                  Scenario: <span className="font-mono text-[#00C8E8]">{focusedMachine.simulation_scenario}</span>
                </div>
                <div className="text-[#94A3B8]">
                  Origin: {focusedMachine.data_origin} · simulation_flag={String(focusedMachine.simulation_flag)}
                </div>
              </div>

              <div className="space-y-2 pt-2">
                <button
                  onClick={() => {
                    setSelectedMachineId(focusedMachine.machine_id);
                    setWorkspace('failure_xray');
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-md bg-[#00C8E8] text-[#0B1220] text-xs font-semibold hover:bg-[#38BDF8] transition cursor-pointer"
                >
                  <Layers className="w-3.5 h-3.5" />
                  Inspect in 3D Failure X-Ray Mode
                </button>
                <button
                  onClick={() => {
                    setSelectedMachineId(focusedMachine.machine_id);
                    setWorkspace('multimodal_lab');
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-md bg-[#0B1220] border border-slate-700 text-[#F8FAFC] text-xs font-medium hover:border-[#00C8E8] transition cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  Open Multimodal Diagnostics
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <div className="text-xs text-[#94A3B8] py-12 text-center">No machines selected.</div>
          )}
        </div>
      </div>
    </div>
  );
};
