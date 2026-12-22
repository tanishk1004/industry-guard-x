import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Compass, Database, Headset, Info, Link2, Navigation, ShieldCheck, Sparkles } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { buildProceduralMachine } from '../three/machineBuilders';

interface StationNode {
  id: string;
  label: string;
  pos: THREE.Vector3;
  cam: THREE.Vector3;
}

export const VRFactoryWorkspace: React.FC = () => {
  const { data, selectedMachineId, setSelectedMachineId, setWorkspace, apiFetch, refreshData, pushToast } = useApp();
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [vrSupported, setVrSupported] = useState(false);
  const [activeStation, setActiveStation] = useState<string>(selectedMachineId || 'M001');
  const [selectedDatasetId, setSelectedDatasetId] = useState<string>('DS-CWRU');
  const [datasetBusy, setDatasetBusy] = useState(false);
  const targetStationRef = useRef<{ pos: THREE.Vector3; cam: THREE.Vector3 } | null>(null);
  const ringMaterialsRef = useRef<Map<string, THREE.MeshBasicMaterial>>(new Map());

  const machines = data?.machines || [];
  const datasets = data?.datasets || [];
  const focusedMachine = machines.find((m) => m.machine_id === selectedMachineId) || machines[0];

  const stations = useMemo<StationNode[]>(() => {
    const cols = 6;
    const spacingX = 4.6;
    const spacingZ = 4.8;
    const rowsCount = Math.max(1, Math.ceil(machines.length / cols));
    const startZ = -((rowsCount - 1) * spacingZ) / 2 - 1.5;

    const nodes: StationNode[] = machines.map((m, idx) => {
      const row = Math.floor(idx / cols);
      const col = idx % cols;
      const itemsInRow = row === rowsCount - 1 ? machines.length - row * cols : cols;
      const x = (col - (itemsInRow - 1) / 2) * spacingX;
      const z = startZ + row * spacingZ;
      return {
        id: m.machine_id,
        label: `${m.machine_id} · ${m.name}`,
        pos: new THREE.Vector3(x, 0, z),
        cam: new THREE.Vector3(x, 2.35, z + 3.9),
      };
    });

    const controlZ = startZ + rowsCount * spacingZ + 0.8;
    nodes.push({
      id: 'CONTROL',
      label: 'Plant Control Console',
      pos: new THREE.Vector3(0, 0, controlZ),
      cam: new THREE.Vector3(0, 3.2, controlZ + 4.8),
    });

    return nodes;
  }, [machines]);

  const linkedMachinesForDataset = useMemo(
    () => machines.filter((m) => (m.associated_datasets || []).includes(selectedDatasetId)),
    [machines, selectedDatasetId]
  );

  const selectedDataset = useMemo(
    () => datasets.find((d) => d.dataset_id === selectedDatasetId) || datasets[0],
    [datasets, selectedDatasetId]
  );

  useEffect(() => {
    if (typeof navigator !== 'undefined' && 'xr' in navigator && navigator.xr) {
      navigator.xr
        .isSessionSupported('immersive-vr')
        .then((ok) => setVrSupported(ok))
        .catch(() => setVrSupported(false));
    }
  }, []);

  // Build 3D VR factory floor for all backend machines
  useEffect(() => {
    const container = mountRef.current;
    if (!container || !data || machines.length === 0) return;

    const canvasProbe = document.createElement('canvas').getContext('webgl2');
    if (!canvasProbe) return;
    const dbg = canvasProbe.getExtension('WEBGL_debug_renderer_info');
    const gpuStr = String(canvasProbe.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : canvasProbe.RENDERER));
    canvasProbe.getExtension('WEBGL_lose_context')?.loseContext();
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpuStr);

    const cols = 6;
    const rowsCount = Math.max(1, Math.ceil(machines.length / cols));
    const floorW = Math.max(32, cols * 5.2);
    const floorD = Math.max(22, rowsCount * 5.8 + 10);

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 500;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1220);
    scene.fog = new THREE.FogExp2(0x0b1220, 0.015);

    const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 140);
    camera.position.set(0, 8.5, floorD * 0.52);

    const renderer = new THREE.WebGLRenderer({ antialias: !isSoftwareGl, powerPreference: 'high-performance' });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.xr.enabled = vrSupported;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    pmrem.dispose();

    scene.add(new THREE.HemisphereLight(0xcbeafe, 0x0f172a, 0.8));
    const dir = new THREE.DirectionalLight(0xfff7ed, 1.85);
    dir.position.set(8, 14, 10);
    scene.add(dir);

    // Virtual factory floor & safety aisles
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(floorW, floorD),
      new THREE.MeshStandardMaterial({ color: 0x111c2d, roughness: 0.85, metalness: 0.15 })
    );
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    const grid = new THREE.GridHelper(Math.max(floorW, floorD), 36, 0x1e3a5f, 0x172437);
    grid.position.y = 0.01;
    scene.add(grid);

    const builtModels: Array<{ dispose: () => void; rotatingParts: THREE.Object3D[]; machineId: string }> = [];
    const ringMap = new Map<string, THREE.MeshBasicMaterial>();
    ringMaterialsRef.current = ringMap;

    const machineStations = stations.filter((s) => s.id !== 'CONTROL');
    for (const s of machineStations) {
      const m = data.machines.find((mm) => mm.machine_id === s.id);
      if (!m) continue;
      const comps = data.machine_components.filter((c) => c.machine_id === m.machine_id);
      const built = buildProceduralMachine(m.machine_id, comps, m.machine_type);
      built.root.position.set(s.pos.x, 0, s.pos.z);
      built.root.scale.setScalar(0.84);
      built.root.traverse((obj) => {
        obj.userData.machine_id = m.machine_id;
      });
      scene.add(built.root);
      builtModels.push({ dispose: built.dispose, rotatingParts: built.rotatingParts, machineId: m.machine_id });

      const ringColor =
        m.operational_state === 'critical'
          ? 0xef4444
          : m.operational_state === 'warning'
            ? 0xf59e0b
            : m.operational_state === 'offline' || m.operational_state === 'maintenance'
              ? 0x64748b
              : 0x22c55e;
      const ringMat = new THREE.MeshBasicMaterial({ color: ringColor, side: THREE.DoubleSide });
      ringMap.set(m.machine_id, ringMat);
      const ring = new THREE.Mesh(new THREE.RingGeometry(1.7, 1.84, 36), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(s.pos.x, 0.02, s.pos.z);
      ring.userData.machine_id = m.machine_id;
      scene.add(ring);
    }

    // Control Room Desk & Safety Briefing Board
    const ctrl = stations.find((s) => s.id === 'CONTROL');
    const cz = ctrl?.pos.z ?? 6.5;
    const desk = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 0.95, 0.8),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.6 })
    );
    desk.position.set(0, 0.48, cz);
    scene.add(desk);

    const screen = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 0.9, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x00c8e8, emissiveIntensity: 0.35 })
    );
    screen.position.set(0, 1.48, cz - 0.2);
    scene.add(screen);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.9, 0);
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.enableDamping = !isSoftwareGl;
    controls.addEventListener('start', () => {
      targetStationRef.current = null;
    });

    const raycaster = new THREE.Raycaster();
    const ptr = new THREE.Vector2();
    const onClick = (e: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      ptr.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      ptr.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ptr, camera);
      const hits = raycaster.intersectObjects(scene.children, true);
      for (const h of hits) {
        const mid = h.object.userData.machine_id as string | undefined;
        if (mid) {
          setSelectedMachineId(mid);
          setActiveStation(mid);
          const st = stations.find((s) => s.id === mid);
          if (st) {
            targetStationRef.current = { pos: st.pos.clone(), cam: st.cam.clone() };
          }
          break;
        }
      }
    };
    renderer.domElement.addEventListener('click', onClick);

    const onResize = () => {
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 500;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let frameId = 0;
    let alive = true;
    let lastTimeMs = performance.now();

    const animate = () => {
      if (!alive) return;
      const nowMs = performance.now();
      const dt = Math.min(0.1, (nowMs - lastTimeMs) / 1000);
      lastTimeMs = nowMs;
      for (const bm of builtModels) {
        for (const rp of bm.rotatingParts) {
          rp.rotation.x += dt * 1.4;
        }
      }
      if (targetStationRef.current) {
        camera.position.lerp(targetStationRef.current.cam, 1 - Math.exp(-5 * dt));
        controls.target.lerp(targetStationRef.current.pos.clone().setY(0.95), 1 - Math.exp(-5 * dt));
        if (camera.position.distanceTo(targetStationRef.current.cam) < 0.05) {
          targetStationRef.current = null;
        }
      }
      controls.update();
      renderer.render(scene, camera);
      if (isSoftwareGl) {
        frameId = window.setTimeout(() => requestAnimationFrame(animate), 80);
      } else {
        frameId = requestAnimationFrame(animate);
      }
    };
    animate();

    return () => {
      alive = false;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('click', onClick);
      controls.dispose();
      env.dispose();
      builtModels.forEach((b) => b.dispose());
      renderer.dispose();
    };
  }, [machines.length, vrSupported]);

  // Update VR floor safety ring colors live without resetting camera
  useEffect(() => {
    for (const m of machines) {
      const mat = ringMaterialsRef.current.get(m.machine_id);
      if (!mat) continue;
      const colorHex =
        m.operational_state === 'critical'
          ? 0xef4444
          : m.operational_state === 'warning'
            ? 0xf59e0b
            : m.operational_state === 'offline' || m.operational_state === 'maintenance'
              ? 0x64748b
              : 0x22c55e;
      mat.color.setHex(colorHex);
    }
  }, [machines]);

  const jumpToStation = (id: string) => {
    setActiveStation(id);
    if (id !== 'CONTROL') setSelectedMachineId(id);
    const st = stations.find((s) => s.id === id);
    if (st) {
      targetStationRef.current = { pos: st.pos.clone(), cam: st.cam.clone() };
    }
  };

  const handleBindDatasetInVr = async () => {
    if (!focusedMachine || !selectedDatasetId) return;
    setDatasetBusy(true);
    try {
      const res = await apiFetch<{
        machine: { machine_id: string; name: string; health_score: number; operational_state: string };
      }>(`/api/machines/${focusedMachine.machine_id}/bind-dataset`, {
        method: 'POST',
        body: JSON.stringify({ dataset_id: selectedDatasetId, sample_mode: 'dataset_driven' }),
      });
      await refreshData();
      jumpToStation(focusedMachine.machine_id);
      pushToast(
        res.machine.operational_state === 'critical' ? 'error' : 'warning',
        `VR Station Bound to ${selectedDatasetId}`,
        `${res.machine.machine_id} (${res.machine.name}) updated: Health ${res.machine.health_score}% (${res.machine.operational_state.toUpperCase()}).`
      );
    } catch (err) {
      pushToast('error', 'VR Dataset Bind Failed', err instanceof Error ? err.message : 'Sign in required.');
    } finally {
      setDatasetBusy(false);
    }
  };

  const handleExtractDatasetInVr = async () => {
    if (!selectedDatasetId) return;
    setDatasetBusy(true);
    try {
      const res = await apiFetch<{ samples_count: number }>(`/api/datasets/${selectedDatasetId}/extract-realistic`, {
        method: 'POST',
        body: JSON.stringify({ sample_count: 240 }),
      });
      await refreshData();
      pushToast('success', 'VR Dataset Batch Ready', `Extracted ${res.samples_count} samples for ${selectedDatasetId}.`);
    } catch (err) {
      pushToast('error', 'Extraction Failed', err instanceof Error ? err.message : 'Sign in required.');
    } finally {
      setDatasetBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#F8FAFC]">VR Factory Experience</h1>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            All {machines.length} factory stations across 3 lines & all {datasets.length} datasets · WebXR immersive-vr + 3D walkthrough
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={activeStation}
            onChange={(e) => jumpToStation(e.target.value)}
            className="bg-[#172437] border border-slate-700 rounded px-3 py-1.5 text-xs text-[#F8FAFC] max-w-xs"
          >
            {stations.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>

          <button
            onClick={() => jumpToStation('CONTROL')}
            className={`px-3 py-1.5 rounded text-xs font-medium border whitespace-nowrap cursor-pointer ${
              activeStation === 'CONTROL'
                ? 'bg-[#00C8E8] text-[#0B1220] border-[#00C8E8]'
                : 'bg-[#172437] text-[#94A3B8] border-slate-800 hover:text-[#F8FAFC]'
            }`}
          >
            Control Console
          </button>
        </div>
      </div>

      {/* All 28 Datasets Integration Bar for VR Factory */}
      <div className="bg-[#172437] border border-slate-800/80 rounded-lg p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 font-mono uppercase text-[11px] text-[#00C8E8]">
              <Database className="w-3.5 h-3.5" /> All {datasets.length} Datasets VR Station Switcher:
            </span>
            <select
              value={selectedDatasetId}
              onChange={(e) => setSelectedDatasetId(e.target.value)}
              className="bg-[#0B1220] border border-slate-700 rounded px-2.5 py-1.5 text-xs text-[#F8FAFC] max-w-sm"
            >
              {datasets.map((ds) => (
                <option key={ds.dataset_id} value={ds.dataset_id}>
                  {ds.dataset_id} · {ds.short_name} ({ds.modality_category || ds.modality}) — {ds.ingested_samples} samples
                </option>
              ))}
            </select>

            {focusedMachine && (
              <button
                onClick={handleBindDatasetInVr}
                disabled={datasetBusy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#00C8E8] text-[#0B1220] font-semibold hover:bg-[#38BDF8] disabled:opacity-50 cursor-pointer"
              >
                <Link2 className="w-3.5 h-3.5" />
                {datasetBusy ? 'Binding...' : `Bind to ${focusedMachine.machine_id} Bay`}
              </button>
            )}

            <button
              onClick={handleExtractDatasetInVr}
              disabled={datasetBusy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#0B1220] border border-[#F59E0B]/60 text-[#F59E0B] hover:bg-[#F59E0B]/10 disabled:opacity-50 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Extract Schema Batch
            </button>

            {linkedMachinesForDataset[0] && (
              <button
                onClick={() => jumpToStation(linkedMachinesForDataset[0].machine_id)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#0B1220] border border-slate-700 text-[#CBD5E1] hover:border-[#00C8E8] cursor-pointer"
              >
                <Navigation className="w-3.5 h-3.5 text-[#00C8E8]" />
                Fly to Linked Bay ({linkedMachinesForDataset[0].machine_id})
              </button>
            )}
          </div>
        </div>

        {selectedDataset && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#94A3B8] border-t border-slate-800/70 pt-2">
            <span>
              <strong className="text-[#F8FAFC]">{selectedDataset.name}</strong> · {selectedDataset.verified_samples_label}
            </span>
            {linkedMachinesForDataset.length > 0 && (
              <div className="flex flex-wrap items-center gap-1">
                <span>Dataset Bays:</span>
                {linkedMachinesForDataset.map((lm) => (
                  <button
                    key={lm.machine_id}
                    onClick={() => jumpToStation(lm.machine_id)}
                    className={`px-2 py-0.5 rounded border font-mono cursor-pointer ${
                      lm.machine_id === activeStation
                        ? 'bg-[#00C8E8]/20 border-[#00C8E8] text-[#00C8E8]'
                        : 'bg-[#0B1220] border-slate-700 text-[#CBD5E1] hover:border-[#00C8E8]'
                    }`}
                  >
                    {lm.machine_id}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="bg-[#111C2D] border border-slate-800 rounded-lg px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 text-[#94A3B8]">
          {vrSupported ? <Headset className="w-4 h-4 text-[#22C55E]" /> : <Info className="w-4 h-4 text-[#F59E0B]" />}
          <span>
            {vrSupported
              ? 'WebXR immersive-vr headset detected. VR session ready.'
              : 'Desktop 3D Factory Walkthrough is active across all bays (click any machine or select from dropdown to fly camera).'}
          </span>
        </div>
        <span className="inline-flex items-center gap-1.5 text-[#22C55E]">
          <ShieldCheck className="w-3.5 h-3.5" /> Read-Only Safe Inspection Zone
        </span>
      </div>

      {focusedMachine && typeof focusedMachine.oil_level_pct === 'number' && focusedMachine.oil_level_pct <= 40 && (
        <div className="bg-[#F59E0B]/15 border border-[#F59E0B]/70 rounded-lg px-3 py-2 text-xs text-[#F59E0B] flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold">
            VR ALERT: LOW LUBRICATION DETECTED · {focusedMachine.machine_id} ({focusedMachine.name}) · Oil Level: {focusedMachine.oil_level_pct}%
          </span>
          <span className="font-mono text-[10px]">
            {focusedMachine.simulation_flag ? 'SIMULATED' : 'CONNECTED_LIVE'} · Highlighting Sump & Hook Bay
          </span>
        </div>
      )}

      {focusedMachine?.active_injected_faults && focusedMachine.active_injected_faults.length > 0 && (
        <div className="bg-[#EF4444]/15 border border-[#EF4444]/70 rounded-lg px-3 py-2 text-xs text-[#EF4444] flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold">
            VR FAULT SYNC · {focusedMachine.machine_id}: {focusedMachine.active_injected_faults.map((f) => `${f.fault_type.replace(/_/g, ' ')} @ ${f.component_id}`).join(' · ')}
          </span>
          <span className="font-mono text-[10px]">
            SIMULATED · T: {focusedMachine.temperature}°C · Vib: {focusedMachine.vibration} mm/s
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-9 relative h-[500px] bg-[#0B1220] border border-slate-800 rounded-lg overflow-hidden">
          <div ref={mountRef} className="w-full h-full" />
          <div className="absolute top-3 left-3 bg-[#111C2D]/95 border border-slate-800 rounded px-2.5 py-1 text-xs text-[#F8FAFC] pointer-events-none flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5 text-[#00C8E8]" />
            <span>Station: {stations.find((s) => s.id === activeStation)?.label || activeStation}</span>
          </div>
          <div className="absolute bottom-3 left-3 right-3 flex flex-wrap gap-1.5 pointer-events-auto max-h-20 overflow-y-auto">
            {machines.map((m) => (
              <button
                key={m.machine_id}
                onClick={() => jumpToStation(m.machine_id)}
                className={`px-2 py-1 rounded text-[10px] font-mono border cursor-pointer ${
                  activeStation === m.machine_id
                    ? 'bg-[#00C8E8] text-[#0B1220] border-[#00C8E8] font-bold'
                    : m.operational_state === 'critical'
                      ? 'bg-[#EF4444]/20 text-[#FCA5A5] border-[#EF4444]/50'
                      : m.operational_state === 'warning'
                        ? 'bg-[#F59E0B]/20 text-[#FCD34D] border-[#F59E0B]/50'
                        : 'bg-[#111C2D]/90 text-[#CBD5E1] border-slate-700 hover:border-[#00C8E8]'
                }`}
              >
                {m.machine_id} ({m.health_score}%)
              </button>
            ))}
          </div>
        </div>

        <div className="xl:col-span-3 bg-[#172437] border border-slate-800 rounded-lg p-4 space-y-3">
          <h3 className="text-sm font-semibold text-[#F8FAFC]">Station Telemetry Panel</h3>
          {focusedMachine ? (
            <div className="space-y-3 text-xs">
              <div>
                <div className="font-mono text-[#00C8E8]">{focusedMachine.machine_id} · {focusedMachine.factory_id}</div>
                <div className="text-sm font-bold text-[#F8FAFC]">{focusedMachine.name}</div>
                <div className="text-[#94A3B8]">
                  State: {focusedMachine.operational_state.toUpperCase()} · {focusedMachine.provenance || (focusedMachine.simulation_flag ? 'SIMULATED' : 'OBSERVED')}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="bg-[#0B1220] border border-slate-800 rounded p-2">
                  <div className="text-[#94A3B8]">Health</div>
                  <div className="font-mono tabular-nums text-[#F8FAFC] font-semibold">{focusedMachine.health_score}%</div>
                </div>
                <div className="bg-[#0B1220] border border-slate-800 rounded p-2">
                  <div className="text-[#94A3B8]">Vibration</div>
                  <div className="font-mono tabular-nums text-[#F8FAFC] font-semibold">{focusedMachine.vibration} mm/s</div>
                </div>
                <div className="bg-[#0B1220] border border-slate-800 rounded p-2">
                  <div className="text-[#94A3B8]">Temp</div>
                  <div className="font-mono tabular-nums text-[#F8FAFC] font-semibold">{focusedMachine.temperature} °C</div>
                </div>
                <div className="bg-[#0B1220] border border-slate-800 rounded p-2">
                  <div className="text-[#94A3B8]">Speed</div>
                  <div className="font-mono tabular-nums text-[#F8FAFC] font-semibold">{focusedMachine.rpm} RPM</div>
                </div>
              </div>
              <div className="bg-[#0B1220] border border-slate-800 rounded p-2.5 text-[11px] space-y-1">
                <div className="text-[#94A3B8] font-medium">Associated Datasets:</div>
                <div className="font-mono text-[#00C8E8]">{(focusedMachine.associated_datasets || []).join(', ') || 'None'}</div>
              </div>
              <div className="grid grid-cols-1 gap-2">
                <button
                  onClick={() => setWorkspace('ar_inspection')}
                  className="w-full py-2 rounded bg-[#111C2D] border border-[#00C8E8]/60 text-[#00C8E8] font-semibold cursor-pointer"
                >
                  Inspect Bay in AR Mode
                </button>
                <button
                  onClick={() => setWorkspace('failure_xray')}
                  className="w-full py-2 rounded bg-[#00C8E8] text-[#0B1220] font-semibold cursor-pointer"
                >
                  Open in AI Failure X-Ray
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
