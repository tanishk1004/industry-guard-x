import React, { useMemo, useState } from 'react';
import {
  Box,
  Camera,
  Cpu,
  Layers,
  Link2,
  Plus,
  Search,
  Upload,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { UniversalMachineType } from '../../types/app';

export const MachineCatalogueWorkspace: React.FC<{ initialTab?: 'machines' | 'components' }> = ({
  initialTab = 'machines',
}) => {
  const { data, selectedMachineId, setSelectedMachineId, setWorkspace, apiFetch, refreshData, pushToast } = useApp();

  const [tab, setTab] = useState<'machines' | 'components'>(initialTab);
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [showRegister, setShowRegister] = useState(false);

  // Register custom machine form
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<UniversalMachineType>('compressor');
  const [newManufacturer, setNewManufacturer] = useState('Atlas Copco');
  const [newModel, setNewModel] = useState('GA-90 VSD+');
  const [newFactory, setNewFactory] = useState('FAC-01');
  const [newBindDataset, setNewBindDataset] = useState('DS-METROPT3');
  const [busyId, setBusyId] = useState<string | null>(null);

  const machineTypes = data?.universal_machine_types || [];
  const componentCategories = data?.universal_component_categories || [];
  const machines = data?.machines || [];
  const components = data?.machine_components || [];
  const datasets = data?.datasets || [];

  const filteredMachines = useMemo(() => {
    return machines.filter((m) => {
      const typeOk = typeFilter === 'all' || m.machine_type === typeFilter;
      const q = search.trim().toLowerCase();
      const qOk =
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.machine_id.toLowerCase().includes(q) ||
        m.machine_type.toLowerCase().includes(q) ||
        (m.industry || '').toLowerCase().includes(q);
      return typeOk && qOk;
    });
  }, [machines, typeFilter, search]);

  const filteredComponents = useMemo(() => {
    return components.filter((c) => {
      const catOk =
        categoryFilter === 'all' ||
        c.component_type.toLowerCase().includes(categoryFilter.toLowerCase()) ||
        c.component_name.toLowerCase().includes(categoryFilter.toLowerCase());
      const q = search.trim().toLowerCase();
      const qOk =
        !q ||
        c.component_name.toLowerCase().includes(q) ||
        c.component_type.toLowerCase().includes(q) ||
        c.machine_id.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [components, categoryFilter, search]);

  const handleRegisterMachine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setBusyId('register');
    try {
      const res = await apiFetch<{ machine: { machine_id: string; name: string } }>('/api/machines', {
        method: 'POST',
        body: JSON.stringify({
          name: newName.trim(),
          machine_type: newType,
          manufacturer: newManufacturer,
          model: newModel,
          factory_id: newFactory,
        }),
      });
      if (newBindDataset) {
        await apiFetch(`/api/machines/${res.machine.machine_id}/bind-dataset`, {
          method: 'POST',
          body: JSON.stringify({ dataset_id: newBindDataset, sample_mode: 'normal' }),
        });
      }
      await refreshData();
      setSelectedMachineId(res.machine.machine_id);
      setShowRegister(false);
      setNewName('');
      pushToast('success', 'Universal Machine Registered', `${res.machine.machine_id} (${res.machine.name}) created with 3D digital twin.`);
    } catch (err) {
      pushToast('error', 'Registration Failed', err instanceof Error ? err.message : 'Sign in required.');
    } finally {
      setBusyId(null);
    }
  };

  const handleCadUpload = async (machineId: string, file: File) => {
    setBusyId(machineId);
    const fd = new FormData();
    fd.append('file', file);
    fd.append('machine_id', machineId);
    try {
      const res = await apiFetch<{ cad_model: { filename: string; conversion_note: string } }>('/api/cad/upload', {
        method: 'POST',
        body: fd,
      });
      await refreshData();
      setSelectedMachineId(machineId);
      pushToast('success', 'CAD Asset Attached', `${res.cad_model.filename} · ${res.cad_model.conversion_note}`);
    } catch (err) {
      pushToast('error', 'CAD Upload Failed', err instanceof Error ? err.message : 'Sign in required.');
    } finally {
      setBusyId(null);
    }
  };

  const handlePhotoUpload = async (machineId: string, file: File) => {
    setBusyId(machineId);
    const fd = new FormData();
    fd.append('photo', file);
    try {
      await apiFetch<{ machine: { machine_id: string; reference_photo_url?: string } }>(
        `/api/machines/${machineId}/photo`,
        {
          method: 'POST',
          body: fd,
        }
      );
      await refreshData();
      setSelectedMachineId(machineId);
      pushToast('success', 'Plate Photo Uploaded', `Reference photo attached to ${machineId}.`);
    } catch (err) {
      pushToast('error', 'Photo Upload Failed', err instanceof Error ? err.message : 'Sign in required.');
    } finally {
      setBusyId(null);
    }
  };

  const handleBindDataset = async (machineId: string, datasetId: string) => {
    setBusyId(machineId);
    try {
      const res = await apiFetch<{ machine: { machine_id: string; health_score: number; operational_state: string } }>(
        `/api/machines/${machineId}/bind-dataset`,
        {
          method: 'POST',
          body: JSON.stringify({ dataset_id: datasetId, sample_mode: 'dataset_driven' }),
        }
      );
      await refreshData();
      setSelectedMachineId(machineId);
      pushToast(
        'warning',
        `Dataset Bound to ${machineId}`,
        `Health updated to ${res.machine.health_score}% (${res.machine.operational_state}).`
      );
    } catch (err) {
      pushToast('error', 'Dataset Bind Failed', err instanceof Error ? err.message : 'Sign in required.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-[#00C8E8]">
            {machineTypes.length} Universal Machine Classes · {componentCategories.length} Component Categories · Live 3D CAD Support
          </div>
          <h1 className="text-xl font-bold text-[#F8FAFC] mt-0.5">Universal Machine & Component Library</h1>
          <p className="text-xs text-[#94A3B8] mt-1">
            Browse all industrial machine types, attach GLB/STL/OBJ/STEP CAD assemblies, bind datasets to change active telemetry, or inspect 3D component hierarchies.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => setShowRegister((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-[#00C8E8] text-[#0B1220] text-xs font-bold cursor-pointer hover:bg-[#38BDF8]"
          >
            <Plus className="w-3.5 h-3.5" /> Register Universal Machine
          </button>
        </div>
      </div>

      {/* Registration Drawer */}
      {showRegister && (
        <form onSubmit={handleRegisterMachine} className="bg-[#172437] border border-[#00C8E8]/50 rounded-lg p-4 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="block text-[11px] text-[#94A3B8] mb-1">Asset Name</label>
            <input
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Centrifugal Chiller Pump P-12"
              className="w-full bg-[#0B1220] border border-slate-700 rounded px-2.5 py-1.5 text-[#F8FAFC]"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#94A3B8] mb-1">Machine Type ({machineTypes.length} Classes)</label>
            <select
              value={newType}
              onChange={(e) => setNewType(e.target.value as UniversalMachineType)}
              className="w-full bg-[#0B1220] border border-slate-700 rounded px-2.5 py-1.5 text-[#F8FAFC]"
            >
              {machineTypes.map((mt) => (
                <option key={mt.id} value={mt.id}>
                  {mt.label} ({mt.industry})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-[#94A3B8] mb-1">Initial Dataset Binding</label>
            <select
              value={newBindDataset}
              onChange={(e) => setNewBindDataset(e.target.value)}
              className="w-full bg-[#0B1220] border border-slate-700 rounded px-2.5 py-1.5 text-[#F8FAFC]"
            >
              {datasets.map((d) => (
                <option key={d.dataset_id} value={d.dataset_id}>
                  {d.dataset_id} · {d.short_name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-[#94A3B8] mb-1">Manufacturer</label>
            <input
              value={newManufacturer}
              onChange={(e) => setNewManufacturer(e.target.value)}
              className="w-full bg-[#0B1220] border border-slate-700 rounded px-2.5 py-1.5 text-[#F8FAFC]"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#94A3B8] mb-1">Model</label>
            <input
              value={newModel}
              onChange={(e) => setNewModel(e.target.value)}
              className="w-full bg-[#0B1220] border border-slate-700 rounded px-2.5 py-1.5 text-[#F8FAFC]"
            />
          </div>
          <div className="flex items-end gap-2">
            <select
              value={newFactory}
              onChange={(e) => setNewFactory(e.target.value)}
              className="bg-[#0B1220] border border-slate-700 rounded px-2.5 py-1.5 text-[#F8FAFC]"
            >
              {(data?.factories || []).map((f) => (
                <option key={f.factory_id} value={f.factory_id}>
                  {f.factory_id}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={busyId === 'register'}
              className="flex-1 py-1.5 rounded bg-[#00C8E8] text-[#0B1220] font-bold cursor-pointer"
            >
              Create & Spawn 3D Twin
            </button>
          </div>
        </form>
      )}

      {/* Sub-tabs + Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2 text-xs">
          <button
            onClick={() => setTab('machines')}
            className={`px-3 py-1.5 rounded border font-medium cursor-pointer ${
              tab === 'machines' ? 'bg-[#00C8E8] text-[#0B1220] border-[#00C8E8]' : 'bg-[#172437] text-[#CBD5E1] border-slate-700'
            }`}
          >
            Machine Catalogue ({machines.length} Assets / {machineTypes.length} Types)
          </button>
          <button
            onClick={() => setTab('components')}
            className={`px-3 py-1.5 rounded border font-medium cursor-pointer ${
              tab === 'components' ? 'bg-[#00C8E8] text-[#0B1220] border-[#00C8E8]' : 'bg-[#172437] text-[#CBD5E1] border-slate-700'
            }`}
          >
            Component Library ({components.length} Parts / {componentCategories.length} Categories)
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 top-2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search asset, type, component..."
              className="bg-[#0B1220] border border-slate-700 rounded pl-8 pr-3 py-1.5 text-xs text-[#F8FAFC]"
            />
          </div>
          {tab === 'machines' ? (
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="bg-[#0B1220] border border-slate-700 rounded px-2.5 py-1.5 text-xs text-[#F8FAFC]"
            >
              <option value="all">All {machineTypes.length} Machine Types</option>
              {machineTypes.map((mt) => (
                <option key={mt.id} value={mt.id}>
                  {mt.label}
                </option>
              ))}
            </select>
          ) : (
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="bg-[#0B1220] border border-slate-700 rounded px-2.5 py-1.5 text-xs text-[#F8FAFC]"
            >
              <option value="all">All 20 Component Categories</option>
              {componentCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* MACHINE CATALOGUE */}
      {tab === 'machines' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {filteredMachines.map((m) => {
            const isActive = m.machine_id === selectedMachineId;
            return (
              <div
                key={m.machine_id}
                className={`bg-[#172437] border rounded-lg p-4 space-y-3 ${
                  isActive ? 'border-[#00C8E8]' : 'border-slate-800/80'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                      <span className="text-[#00C8E8] font-bold">{m.machine_id}</span>
                      <span className="text-slate-600">·</span>
                      <span className="uppercase text-[#F59E0B]">{m.machine_type}</span>
                      <span className="text-slate-600">·</span>
                      <span className="text-[#94A3B8]">{m.provenance || 'SIMULATED'}</span>
                    </div>
                    <h2 className="text-sm font-bold text-[#F8FAFC] mt-0.5">{m.name}</h2>
                    <div className="text-[11px] text-[#94A3B8]">
                      {m.manufacturer} · {m.model} {m.industry ? `· ${m.industry}` : ''}
                    </div>
                  </div>
                  <Cpu className="w-4 h-4 text-[#00C8E8]" />
                </div>

                <div className="grid grid-cols-4 gap-2 text-[10px] font-mono bg-[#0B1220] border border-slate-800 rounded p-2.5">
                  <div>
                    <div className="text-[#64748B]">HEALTH</div>
                    <div className="text-[#F8FAFC] font-bold">{m.health_score.toFixed(1)}%</div>
                  </div>
                  <div>
                    <div className="text-[#64748B]">TEMP</div>
                    <div className="text-[#F8FAFC] font-bold">{m.temperature.toFixed(1)}°C</div>
                  </div>
                  <div>
                    <div className="text-[#64748B]">VIB</div>
                    <div className="text-[#F8FAFC] font-bold">{m.vibration.toFixed(2)} mm/s</div>
                  </div>
                  <div>
                    <div className="text-[#64748B]">STATE</div>
                    <div className={m.operational_state === 'critical' ? 'text-[#EF4444]' : m.operational_state === 'warning' ? 'text-[#F59E0B]' : 'text-[#22C55E]'}>
                      {m.operational_state.toUpperCase()}
                    </div>
                  </div>
                </div>

                {m.reference_photo_url && (
                  <img
                    src={m.reference_photo_url}
                    alt={`${m.name} reference plate`}
                    className="w-full h-32 object-cover rounded border border-slate-700/80"
                  />
                )}

                {(m.country_of_origin || m.serial_number || m.heater_rating_w || m.supply_voltage_v || m.supply_phase) && (
                  <div className="flex flex-wrap gap-1.5 text-[10px] font-mono">
                    {m.country_of_origin && (
                      <span className="px-2 py-0.5 rounded bg-[#0B1220] border border-[#00C8E8]/40 text-[#00C8E8]">
                        Origin: {m.country_of_origin}
                      </span>
                    )}
                    {m.serial_number && (
                      <span className="px-2 py-0.5 rounded bg-[#0B1220] border border-[#22C55E]/40 text-[#22C55E]">
                        S/N: {m.serial_number}
                      </span>
                    )}
                    {m.heater_rating_w && (
                      <span className="px-2 py-0.5 rounded bg-[#0B1220] border border-[#F59E0B]/40 text-[#F59E0B]">
                        {m.heater_rating_w} W
                      </span>
                    )}
                    {m.supply_voltage_v && (
                      <span className="px-2 py-0.5 rounded bg-[#0B1220] border border-[#F59E0B]/40 text-[#F59E0B]">
                        {m.supply_voltage_v} VAC
                      </span>
                    )}
                    {m.supply_phase && (
                      <span className="px-2 py-0.5 rounded bg-[#0B1220] border border-slate-700 text-[#CBD5E1]">
                        {m.supply_phase}
                      </span>
                    )}
                  </div>
                )}

                {(m.unavailable_specs_note || (!m.reference_photo_url && m.reference_photo_note)) && (
                  <div className="text-[10px] text-[#94A3B8] bg-[#0B1220]/60 border border-slate-800 rounded px-2.5 py-1.5 space-y-0.5">
                    {m.unavailable_specs_note && <div>Specs note: {m.unavailable_specs_note}</div>}
                    {!m.reference_photo_url && m.reference_photo_note && (
                      <div>Photo note: {m.reference_photo_note}</div>
                    )}
                  </div>
                )}

                {m.known_failure_modes && m.known_failure_modes.length > 0 && (
                  <div className="text-[11px] text-[#94A3B8]">
                    Failure Modes: <span className="text-[#CBD5E1]">{m.known_failure_modes.join(', ')}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 text-[11px] pt-1">
                  <select
                    defaultValue={m.associated_datasets?.[0] || 'DS-CWRU'}
                    onChange={(e) => handleBindDataset(m.machine_id, e.target.value)}
                    className="bg-[#0B1220] border border-slate-700 rounded px-2 py-1 text-[#CBD5E1]"
                    title="Bind Dataset & Update Asset State"
                  >
                    {datasets.map((d) => (
                      <option key={d.dataset_id} value={d.dataset_id}>
                        Bind: {d.short_name}
                      </option>
                    ))}
                  </select>

                  <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#0B1220] border border-slate-700 text-[#00C8E8] cursor-pointer hover:border-[#00C8E8]">
                    <Upload className="w-3 h-3" /> Attach CAD (.glb/.stl/.obj/.step)
                    <input
                      type="file"
                      accept=".glb,.gltf,.stl,.obj,.step,.stp,.iges,.igs"
                      className="hidden"
                      onChange={(e) => e.target.files?.[0] && handleCadUpload(m.machine_id, e.target.files[0])}
                    />
                  </label>

                  <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#0B1220] border border-slate-700 text-[#CBD5E1] cursor-pointer hover:border-[#00C8E8]">
                    <Camera className="w-3 h-3" /> {busyId === m.machine_id ? 'Uploading...' : 'Upload Plate Photo'}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => e.target.files?.[0] && handlePhotoUpload(m.machine_id, e.target.files[0])}
                    />
                  </label>

                  <button
                    onClick={() => {
                      setSelectedMachineId(m.machine_id);
                      setWorkspace('digital_twin');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#00C8E8] text-[#0B1220] font-semibold cursor-pointer hover:bg-[#38BDF8] ml-auto"
                  >
                    <Box className="w-3 h-3" /> Open 3D Twin
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* COMPONENT LIBRARY */}
      {tab === 'components' && (
        <div className="space-y-4">
          <div className="bg-[#172437] border border-slate-800/80 rounded-lg p-3">
            <div className="text-[11px] font-mono uppercase text-[#94A3B8] mb-2">
              20 Supported Universal Component Categories
            </div>
            <div className="flex flex-wrap gap-1.5 text-[11px]">
              {componentCategories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setCategoryFilter(categoryFilter === cat ? 'all' : cat)}
                  className={`px-2 py-1 rounded border cursor-pointer ${
                    categoryFilter === cat
                      ? 'bg-[#00C8E8]/20 border-[#00C8E8] text-[#00C8E8]'
                      : 'bg-[#0B1220] border-slate-800 text-[#CBD5E1]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {filteredComponents.map((c) => (
              <div key={c.component_id} className="bg-[#172437] border border-slate-800/80 rounded-lg p-3.5 space-y-2 text-xs">
                <div className="flex items-center justify-between font-mono text-[10px]">
                  <span className="text-[#00C8E8] font-bold">{c.machine_id} · {c.component_type}</span>
                  <span className={c.health_status === 'critical' ? 'text-[#EF4444]' : c.health_status === 'warning' ? 'text-[#F59E0B]' : 'text-[#22C55E]'}>
                    {c.health_status.toUpperCase()}
                  </span>
                </div>
                <div className="font-bold text-[#F8FAFC] flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-[#00C8E8]" /> {c.component_name}
                </div>
                <div className="text-[11px] text-[#94A3B8] font-mono">
                  Mesh: {c.mesh_identifier} · Criticality: {c.metadata.criticality}
                </div>
                <div className="text-[11px] text-[#94A3B8]">
                  Material: {c.metadata.material_spec} · Service: {c.metadata.service_interval_hours}h
                </div>
                <button
                  onClick={() => {
                    setSelectedMachineId(c.machine_id);
                    setWorkspace('failure_xray');
                  }}
                  className="inline-flex items-center gap-1 text-[11px] text-[#00C8E8] hover:underline cursor-pointer"
                >
                  <Link2 className="w-3 h-3" /> Inspect in 3D Failure X-Ray
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
