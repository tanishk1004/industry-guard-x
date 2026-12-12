import React, { useMemo, useState } from 'react';
import { Activity, Edit3, Plus, Search, Trash2, Wrench } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { TimeSeriesChart } from '../Charts';

export const MachineManagementWorkspace: React.FC = () => {
  const { data, selectedMachineId, setSelectedMachineId, apiFetch, refreshData, pushToast, setWorkspace } = useApp();
  const [filterCat, setFilterCat] = useState<string>('all');
  const [localSearch, setLocalSearch] = useState('');
  const [activeTab, setActiveTab] = useState<'overview' | 'trends' | 'sensors' | 'maintenance' | 'incidents'>('overview');
  const [showAddForm, setShowAddForm] = useState(false);
  const [editMode, setEditMode] = useState(false);

  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<'electric_motor' | 'industrial_pump' | 'conveyor_system' | 'cooling_fan'>('electric_motor');
  const [newManufacturer, setNewManufacturer] = useState('ABB Industrial');
  const [newModel, setNewModel] = useState('M3BP-315');
  const [newHours, setNewHours] = useState('1250');

  const [editName, setEditName] = useState('');
  const [editHours, setEditHours] = useState('');

  const machines = useMemo(() => {
    return (data?.machines || []).filter((m) => {
      const catOk = filterCat === 'all' || m.machine_type === filterCat;
      const qOk =
        !localSearch.trim() ||
        m.name.toLowerCase().includes(localSearch.toLowerCase()) ||
        m.machine_id.toLowerCase().includes(localSearch.toLowerCase());
      return catOk && qOk;
    });
  }, [data?.machines, filterCat, localSearch]);

  const current = useMemo(
    () => (data?.machines || []).find((m) => m.machine_id === selectedMachineId) || machines[0],
    [data?.machines, selectedMachineId, machines]
  );

  const machineReadings = useMemo(
    () => (data?.sensor_readings || []).filter((r) => r.machine_id === current?.machine_id).slice(-24),
    [data?.sensor_readings, current?.machine_id]
  );

  const machineIncidents = useMemo(
    () => (data?.incidents || []).filter((i) => i.machine_id === current?.machine_id),
    [data?.incidents, current?.machine_id]
  );

  const machineHistory = useMemo(
    () => (data?.maintenance_history || []).filter((h) => h.machine_id === current?.machine_id),
    [data?.maintenance_history, current?.machine_id]
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ machine: { machine_id: string } }>('/api/machines', {
        method: 'POST',
        body: JSON.stringify({
          name: newName,
          machine_type: newType,
          manufacturer: newManufacturer,
          model: newModel,
          operating_hours: Number(newHours || 0),
        }),
      });
      await refreshData();
      setSelectedMachineId(res.machine.machine_id);
      setShowAddForm(false);
      setNewName('');
      pushToast('success', 'Asset Registered', `Machine ${res.machine.machine_id} added to registry.`);
    } catch (err) {
      pushToast('error', 'Create Failed', err instanceof Error ? err.message : 'Admin/Engineer role required.');
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!current) return;
    try {
      await apiFetch(`/api/machines/${current.machine_id}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: editName || current.name,
          operating_hours: Number(editHours || current.operating_hours),
        }),
      });
      await refreshData();
      setEditMode(false);
      pushToast('success', 'Asset Updated', `${current.machine_id} configuration saved.`);
    } catch (err) {
      pushToast('error', 'Update Failed', err instanceof Error ? err.message : 'Permission required.');
    }
  };

  const handleDelete = async (machineId: string) => {
    try {
      await apiFetch(`/api/machines/${machineId}`, { method: 'DELETE' });
      await refreshData();
      pushToast('info', 'Asset Removed', `Deleted machine ${machineId}.`);
    } catch (err) {
      pushToast('error', 'Delete Failed', err instanceof Error ? err.message : 'Admin role required.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-[#00C8E8]">Asset Registry & Telemetry Config</div>
          <h1 className="text-xl font-bold text-[#F8FAFC] mt-0.5">Machine Management</h1>
        </div>
        <button
          onClick={() => setShowAddForm((v) => !v)}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md bg-[#00C8E8] text-[#0B1220] text-xs font-semibold hover:bg-[#38BDF8] transition cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          {showAddForm ? 'Cancel' : 'Add Machine Asset'}
        </button>
      </div>

      {showAddForm && (
        <form onSubmit={handleCreate} className="bg-[#172437] border border-[#00C8E8]/40 rounded-lg p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <input
            required
            placeholder="Asset Name (e.g. Cooling Fan C4)"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="bg-[#0B1220] border border-slate-700 rounded px-3 py-2 text-xs text-[#F8FAFC]"
          />
          <select
            value={newType}
            onChange={(e) => setNewType(e.target.value as typeof newType)}
            className="bg-[#0B1220] border border-slate-700 rounded px-3 py-2 text-xs text-[#F8FAFC]"
          >
            <option value="electric_motor">Electric Motor</option>
            <option value="industrial_pump">Industrial Pump</option>
            <option value="conveyor_system">Conveyor System</option>
            <option value="cooling_fan">Cooling Fan</option>
          </select>
          <input
            placeholder="Manufacturer"
            value={newManufacturer}
            onChange={(e) => setNewManufacturer(e.target.value)}
            className="bg-[#0B1220] border border-slate-700 rounded px-3 py-2 text-xs text-[#F8FAFC]"
          />
          <input
            placeholder="Model"
            value={newModel}
            onChange={(e) => setNewModel(e.target.value)}
            className="bg-[#0B1220] border border-slate-700 rounded px-3 py-2 text-xs text-[#F8FAFC]"
          />
          <div className="flex gap-2">
            <input
              type="number"
              placeholder="Hours"
              value={newHours}
              onChange={(e) => setNewHours(e.target.value)}
              className="w-24 bg-[#0B1220] border border-slate-700 rounded px-2.5 py-2 text-xs text-[#F8FAFC]"
            />
            <button type="submit" className="flex-1 bg-[#22C55E] text-[#0B1220] font-semibold text-xs rounded px-3 py-2 cursor-pointer">
              Save
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left List */}
        <div className="bg-[#172437] border border-slate-800/80 rounded-lg p-4 space-y-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-2.5" />
            <input
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Search machine ID or name..."
              className="w-full bg-[#0B1220] border border-slate-800 rounded pl-8 pr-3 py-2 text-xs text-[#F8FAFC]"
            />
          </div>
          <div className="flex flex-wrap gap-1.5 text-[11px]">
            {[
              { id: 'all', label: 'All' },
              { id: 'electric_motor', label: 'Motors' },
              { id: 'industrial_pump', label: 'Pumps' },
              { id: 'conveyor_system', label: 'Conveyors' },
            ].map((c) => (
              <button
                key={c.id}
                onClick={() => setFilterCat(c.id)}
                className={`px-2 py-1 rounded border cursor-pointer ${
                  filterCat === c.id ? 'bg-[#00C8E8]/15 border-[#00C8E8] text-[#00C8E8]' : 'bg-[#0B1220] border-slate-800 text-[#94A3B8]'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          <div className="space-y-2 max-h-[480px] overflow-y-auto">
            {machines.map((m) => (
              <button
                key={m.machine_id}
                onClick={() => setSelectedMachineId(m.machine_id)}
                className={`w-full text-left p-3 rounded border transition cursor-pointer ${
                  current?.machine_id === m.machine_id
                    ? 'bg-[#00C8E8]/10 border-[#00C8E8]'
                    : 'bg-[#0B1220] border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-semibold text-[#00C8E8]">{m.machine_id}</span>
                  <span className="font-mono uppercase text-[10px] text-[#94A3B8]">{m.operational_state}</span>
                </div>
                <div className="text-sm font-semibold text-[#F8FAFC] mt-0.5">{m.name}</div>
                <div className="text-[11px] text-[#94A3B8] mt-1 font-mono">
                  Health {m.health_score.toFixed(1)}% · {m.temperature.toFixed(1)}°C · {m.vibration.toFixed(2)} mm/s
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Right Detail Profile */}
        <div className="lg:col-span-2 bg-[#172437] border border-slate-800/80 rounded-lg p-5 space-y-4">
          {current ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
                <div>
                  <div className="flex items-center gap-2 text-xs font-mono text-[#00C8E8]">
                    <span>{current.machine_id}</span>
                    <span className="text-slate-600">·</span>
                    <span className="uppercase text-[#94A3B8]">{current.machine_type.replace('_', ' ')}</span>
                  </div>
                  <h2 className="text-lg font-bold text-[#F8FAFC] mt-0.5">{current.name}</h2>
                  <p className="text-xs text-[#94A3B8]">
                    {current.manufacturer} {current.model} · Installed {current.installation_date} · {current.operating_hours.toLocaleString()} hrs
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      setEditName(current.name);
                      setEditHours(String(current.operating_hours));
                      setEditMode((v) => !v);
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-[#0B1220] border border-slate-700 text-xs text-[#F8FAFC] hover:border-[#00C8E8] cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button
                    onClick={() => handleDelete(current.machine_id)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-[#0B1220] border border-slate-700 text-xs text-[#EF4444] hover:border-[#EF4444] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                </div>
              </div>

              {editMode && (
                <form onSubmit={handleUpdate} className="bg-[#0B1220] border border-slate-700 rounded p-3 flex flex-wrap items-center gap-3">
                  <input
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="flex-1 min-w-[180px] bg-[#172437] border border-slate-700 rounded px-2.5 py-1.5 text-xs text-[#F8FAFC]"
                  />
                  <input
                    type="number"
                    value={editHours}
                    onChange={(e) => setEditHours(e.target.value)}
                    className="w-32 bg-[#172437] border border-slate-700 rounded px-2.5 py-1.5 text-xs text-[#F8FAFC]"
                  />
                  <button type="submit" className="px-3 py-1.5 rounded bg-[#00C8E8] text-[#0B1220] text-xs font-semibold cursor-pointer">
                    Apply Changes
                  </button>
                </form>
              )}

              {/* Tabs */}
              <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-2 text-xs">
                {(['overview', 'trends', 'sensors', 'maintenance', 'incidents'] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => setActiveTab(t)}
                    className={`px-3 py-1.5 rounded capitalize cursor-pointer ${
                      activeTab === t ? 'bg-[#00C8E8] text-[#0B1220] font-semibold' : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>

              {activeTab === 'overview' && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                  <div className="bg-[#0B1220] border border-slate-800 rounded p-3">
                    <div className="text-[#94A3B8]">Health Score</div>
                    <div className="text-xl font-mono font-bold text-[#F8FAFC] mt-1">{current.health_score.toFixed(1)}%</div>
                  </div>
                  <div className="bg-[#0B1220] border border-slate-800 rounded p-3">
                    <div className="text-[#94A3B8]">Temperature</div>
                    <div className="text-xl font-mono font-bold text-[#F8FAFC] mt-1">{current.temperature.toFixed(1)}°C</div>
                  </div>
                  <div className="bg-[#0B1220] border border-slate-800 rounded p-3">
                    <div className="text-[#94A3B8]">Vibration RMS</div>
                    <div className="text-xl font-mono font-bold text-[#F8FAFC] mt-1">{current.vibration.toFixed(2)} mm/s</div>
                  </div>
                  <div className="bg-[#0B1220] border border-slate-800 rounded p-3">
                    <div className="text-[#94A3B8]">Motor Current</div>
                    <div className="text-xl font-mono font-bold text-[#F8FAFC] mt-1">{current.current.toFixed(1)} A</div>
                  </div>
                  <div className="bg-[#0B1220] border border-slate-800 rounded p-3">
                    <div className="text-[#94A3B8]">Shaft Speed</div>
                    <div className="text-xl font-mono font-bold text-[#F8FAFC] mt-1">{Math.round(current.rpm)} RPM</div>
                  </div>
                  <div className="bg-[#0B1220] border border-slate-800 rounded p-3">
                    <div className="text-[#94A3B8]">Active Scenario</div>
                    <div className="text-sm font-mono font-semibold text-[#00C8E8] mt-1">{current.simulation_scenario}</div>
                  </div>
                </div>
              )}

              {activeTab === 'trends' && (
                <div className="space-y-4">
                  <TimeSeriesChart
                    title="Telemetry History (Simulated)"
                    labels={machineReadings.map((r) => new Date(r.timestamp).toLocaleTimeString())}
                    series={[
                      { name: 'Health %', color: '#00C8E8', values: machineReadings.map((r) => r.health_score) },
                      { name: 'Temp °C', color: '#EF4444', values: machineReadings.map((r) => r.temperature) },
                    ]}
                  />
                </div>
              )}

              {activeTab === 'sensors' && (
                <div className="space-y-2">
                  {(current.sensors || []).map((s) => (
                    <div key={s.sensor_id} className="bg-[#0B1220] border border-slate-800 rounded p-3 flex items-center justify-between text-xs">
                      <div>
                        <div className="font-semibold text-[#F8FAFC]">
                          <span className="font-mono text-[#00C8E8] mr-2">{s.sensor_id}</span>
                          {s.name}
                        </div>
                        <div className="text-[#94A3B8] font-mono text-[11px] mt-0.5">
                          Normal {s.min_normal}–{s.max_normal} {s.unit} · Warn {s.warning_threshold} · Crit {s.critical_threshold} · {s.sampling_hz} Hz
                        </div>
                      </div>
                      <Activity className="w-4 h-4 text-[#22C55E]" />
                    </div>
                  ))}
                  {(!current.sensors || current.sensors.length === 0) && (
                    <div className="text-xs text-[#94A3B8] py-4">No dedicated sensor channel mappings configured for this asset yet.</div>
                  )}
                </div>
              )}

              {activeTab === 'maintenance' && (
                <div className="space-y-2">
                  {machineHistory.map((h) => (
                    <div key={h.history_id} className="bg-[#0B1220] border border-slate-800 rounded p-3 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#F8FAFC] flex items-center gap-1.5">
                          <Wrench className="w-3.5 h-3.5 text-[#00C8E8]" /> {h.action_taken}
                        </span>
                        <span className="font-mono text-[#22C55E]">
                          Health {h.pre_health}% → {h.post_health}%
                        </span>
                      </div>
                      <div className="text-[#94A3B8] mt-1">
                        Technician: {h.technician} · Outcome: {h.outcome}
                      </div>
                    </div>
                  ))}
                  {machineHistory.length === 0 && <div className="text-xs text-[#94A3B8] py-4">No completed maintenance history for this asset.</div>}
                </div>
              )}

              {activeTab === 'incidents' && (
                <div className="space-y-2">
                  {machineIncidents.map((inc) => (
                    <div key={inc.incident_id} className="bg-[#0B1220] border border-slate-800 rounded p-3 text-xs flex items-center justify-between">
                      <div>
                        <div className="font-mono text-[#00C8E8]">{inc.incident_id} · {inc.severity.toUpperCase()}</div>
                        <div className="font-semibold text-[#F8FAFC] mt-0.5">{inc.title}</div>
                      </div>
                      <button
                        onClick={() => setWorkspace('incidents')}
                        className="text-[#00C8E8] hover:underline font-medium cursor-pointer"
                      >
                        Investigate
                      </button>
                    </div>
                  ))}
                  {machineIncidents.length === 0 && <div className="text-xs text-[#94A3B8] py-4">No incidents logged for {current.machine_id}.</div>}
                </div>
              )}
            </>
          ) : (
            <div className="text-xs text-[#94A3B8] py-12 text-center">Select a machine from the registry.</div>
          )}
        </div>
      </div>
    </div>
  );
};
