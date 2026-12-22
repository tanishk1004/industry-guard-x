import React, { useMemo, useState } from 'react';
import { Radio, Send, Server, ShieldAlert, Wifi } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const LiveSensorMonitoringWorkspace: React.FC = () => {
  const { data, selectedMachineId, setSelectedMachineId, apiFetch, refreshData, pushToast, wsConnected } = useApp();

  const machines = data?.machines || [];
  const gateways = data?.sensor_gateways || [];
  const machine = machines.find((m) => m.machine_id === selectedMachineId) || machines[0];

  const [sensorTypeFilter, setSensorTypeFilter] = useState<string>('all');
  const [ingestType, setIngestType] = useState<string>('oil_level');
  const [ingestValue, setIngestValue] = useState<string>('28');
  const [ingestProtocol, setIngestProtocol] = useState<string>('HTTP_API');
  const [busy, setBusy] = useState(false);

  const allSensors = useMemo(() => {
    const base = machine ? machine.sensors : [];
    if (sensorTypeFilter === 'all') return base;
    return base.filter((s) => s.type === sensorTypeFilter);
  }, [machine, sensorTypeFilter]);

  if (!machine) return null;

  const handleIngest = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(ingestValue);
    if (!Number.isFinite(num)) return;
    setBusy(true);
    try {
      await apiFetch('/api/sensors/ingest', {
        method: 'POST',
        body: JSON.stringify({
          machine_id: machine.machine_id,
          sensor_type: ingestType,
          value: num,
          protocol: ingestProtocol,
          is_live_hardware: false,
        }),
      });
      await refreshData();
      pushToast('warning', 'Sensor Payload Ingested', `${machine.machine_id} ${ingestType}=${num} via ${ingestProtocol} (SIMULATED test mode).`);
    } catch (err) {
      pushToast('error', 'Ingestion Failed', err instanceof Error ? err.message : 'Sign in required.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-[#00C8E8] flex items-center gap-1.5">
            <Radio className="w-3.5 h-3.5" /> Universal IoT Sensor Monitoring & Protocol Hub
          </div>
          <h1 className="text-xl font-bold text-[#F8FAFC] mt-0.5">Live Sensor Matrix & Industrial Gateways</h1>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className={`px-2.5 py-1 rounded border font-mono ${wsConnected ? 'bg-[#22C55E]/15 border-[#22C55E]/50 text-[#22C55E]' : 'bg-[#F59E0B]/15 border-[#F59E0B]/50 text-[#F59E0B]'}`}>
            <Wifi className="w-3 h-3 inline mr-1" />
            {wsConnected ? 'WS STREAM ACTIVE' : 'WS RECONNECTING'}
          </span>
          <select
            value={machine.machine_id}
            onChange={(e) => setSelectedMachineId(e.target.value)}
            className="bg-[#172437] border border-slate-700 rounded px-2.5 py-1.5 text-[#F8FAFC]"
          >
            {machines.map((m) => (
              <option key={m.machine_id} value={m.machine_id}>
                {m.machine_id} · {m.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Industrial IoT Protocol Gateways */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {gateways.map((gw) => (
          <div key={gw.gateway_id} className="bg-[#172437] border border-slate-800 rounded-lg p-3 text-xs space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[#F8FAFC] flex items-center gap-1.5">
                <Server className="w-3.5 h-3.5 text-[#00C8E8]" /> {gw.protocol}
              </span>
              <span
                className={`font-mono text-[10px] uppercase ${
                  gw.status === 'connected_live'
                    ? 'text-[#22C55E]'
                    : gw.status === 'simulated_active'
                      ? 'text-[#F59E0B]'
                      : 'text-[#94A3B8]'
                }`}
              >
                {gw.status.replace(/_/g, ' ')}
              </span>
            </div>
            <div className="text-[#CBD5E1] font-medium">{gw.name}</div>
            <div className="font-mono text-[10px] text-[#00C8E8] truncate">{gw.endpoint}</div>
            <div className="text-[11px] text-[#94A3B8]">{gw.notes}</div>
          </div>
        ))}
      </div>

      {/* Honest Data Separation Notice */}
      <div className="bg-[#F59E0B]/10 border border-[#F59E0B]/40 rounded-lg px-3 py-2 text-xs text-[#F59E0B] flex items-center gap-2">
        <ShieldAlert className="w-4 h-4 shrink-0" />
        <span>
          Physical sensors are not attached to this browser sandbox. Readings flagged <span className="font-mono font-bold">SIMULATED</span> come from the deterministic fallback engine. External MQTT / OPC UA / Modbus bridges should POST authenticated readings to <span className="font-mono">/api/sensors/ingest</span> with <span className="font-mono">is_live_hardware: true</span>.
        </span>
      </div>

      {/* Sensor Table + Ingestion Tester */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-8 bg-[#172437] border border-slate-800 rounded-lg p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#F8FAFC]">
              Mapped Sensors — {machine.machine_id} ({allSensors.length})
            </h2>
            <select
              value={sensorTypeFilter}
              onChange={(e) => setSensorTypeFilter(e.target.value)}
              className="bg-[#0B1220] border border-slate-700 rounded px-2 py-1 text-xs text-[#F8FAFC]"
            >
              <option value="all">All Sensor Types</option>
              {Array.from(new Set(machine.sensors.map((s) => s.type))).map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-[#94A3B8] font-mono text-[10px] uppercase">
                <tr>
                  <th className="py-2 pr-3">Sensor ID</th>
                  <th className="py-2 pr-3">Type</th>
                  <th className="py-2 pr-3">Value</th>
                  <th className="py-2 pr-3">Normal Range</th>
                  <th className="py-2 pr-3">Warn / Crit</th>
                  <th className="py-2 pr-3">Protocol</th>
                  <th className="py-2">Origin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {allSensors.map((s) => {
                  const val = s.last_value ?? (
                    s.type === 'temperature' ? machine.temperature
                      : s.type === 'vibration' ? machine.vibration
                        : s.type === 'rpm' ? machine.rpm
                          : s.type === 'current' ? machine.current
                            : s.type === 'pressure' ? machine.pressure
                              : s.type === 'oil_level' ? machine.oil_level_pct
                                : s.type === 'oil_pressure' ? machine.oil_pressure_bar
                                  : undefined
                  );
                  const isLowMetric = s.type === 'oil_level' || s.type === 'oil_pressure' || s.type === 'voltage';
                  const warnHit = typeof val === 'number' && (isLowMetric ? val <= s.warning_threshold : val >= s.warning_threshold);
                  const critHit = typeof val === 'number' && (isLowMetric ? val <= s.critical_threshold : val >= s.critical_threshold);
                  return (
                    <tr key={s.sensor_id}>
                      <td className="py-2 pr-3 font-mono text-[11px] text-[#00C8E8]">{s.sensor_id}</td>
                      <td className="py-2 pr-3 text-[#F8FAFC]">{s.type}</td>
                      <td className={`py-2 pr-3 font-mono tabular-nums font-semibold ${critHit ? 'text-[#EF4444]' : warnHit ? 'text-[#F59E0B]' : 'text-[#22C55E]'}`}>
                        {typeof val === 'number' ? `${val} ${s.unit}` : 'N/A'}
                      </td>
                      <td className="py-2 pr-3 font-mono text-[#94A3B8]">{s.min_normal}–{s.max_normal} {s.unit}</td>
                      <td className="py-2 pr-3 font-mono text-[#94A3B8]">{s.warning_threshold} / {s.critical_threshold}</td>
                      <td className="py-2 pr-3 font-mono text-[10px] text-[#CBD5E1]">{s.protocol || 'SIMULATED'}</td>
                      <td className="py-2 font-mono text-[10px]">
                        <span className={s.source_mode === 'connected_live' ? 'text-[#22C55E]' : 'text-[#F59E0B]'}>
                          {s.source_mode === 'connected_live' ? 'CONNECTED_LIVE' : 'SIMULATED'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <form onSubmit={handleIngest} className="xl:col-span-4 bg-[#172437] border border-slate-800 rounded-lg p-4 space-y-3 text-xs h-fit">
          <h2 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-1.5">
            <Send className="w-4 h-4 text-[#00C8E8]" /> Test HTTP Gateway Ingestion
          </h2>
          <p className="text-[#94A3B8]">
            Push a reading through <span className="font-mono text-[#00C8E8]">POST /api/sensors/ingest</span> to verify automatic threshold evaluation and live AR/VR notification broadcast.
          </p>
          <div>
            <label className="block text-[#94A3B8] mb-1">Sensor Type</label>
            <select
              value={ingestType}
              onChange={(e) => setIngestType(e.target.value)}
              className="w-full bg-[#0B1220] border border-slate-700 rounded px-2.5 py-2 text-[#F8FAFC]"
            >
              {['oil_level', 'oil_pressure', 'temperature', 'vibration', 'current', 'voltage', 'pressure', 'rpm', 'humidity', 'acoustic', 'torque', 'flow', 'proximity', 'position', 'load', 'speed'].map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[#94A3B8] mb-1">Measured Value (numeric)</label>
            <input
              type="number"
              step="any"
              required
              value={ingestValue}
              onChange={(e) => setIngestValue(e.target.value)}
              className="w-full bg-[#0B1220] border border-slate-700 rounded px-2.5 py-2 text-[#F8FAFC] font-mono"
            />
          </div>
          <div>
            <label className="block text-[#94A3B8] mb-1">Source Protocol Label</label>
            <select
              value={ingestProtocol}
              onChange={(e) => setIngestProtocol(e.target.value)}
              className="w-full bg-[#0B1220] border border-slate-700 rounded px-2.5 py-2 text-[#F8FAFC]"
            >
              {['HTTP_API', 'MQTT', 'OPC_UA', 'MODBUS_TCP', 'WEBSOCKET'].map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full py-2 rounded bg-[#00C8E8] text-[#0B1220] font-bold hover:bg-[#38BDF8] disabled:opacity-50 cursor-pointer"
          >
            {busy ? 'Ingesting...' : 'Send Test Sensor Reading'}
          </button>
        </form>
      </div>
    </div>
  );
};
