import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Camera, CameraOff, Car, Compass, Plane, Ship, Train, Wrench } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { VisualAssetEntry, resolveVisualForQuery } from '../../data/visualLibrary';
import { UniversalAssetImage } from '../visuals/PartIllustration';
import { UniversalAssetModal } from '../visuals/UniversalAssetModal';

interface VehicleSystem {
  system: string;
  label: string;
  components: string[];
  inspection_note: string;
}

interface VehicleSpec {
  vehicle_id: string;
  name: string;
  mode: 'road' | 'railway' | 'aviation' | 'water' | 'industrial_public';
  category: string;
  geometry: string;
  key_specs: string[];
  systems: VehicleSystem[];
  spare_parts: string[];
  common_faults: string[];
  basis: string;
}

interface TransportResponse {
  total: number;
  vehicles: VehicleSpec[];
  modes: string[];
  disclaimer: string;
}

function disposeTree(obj: THREE.Object3D) {
  obj.traverse((c) => {
    const m = c as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
    if (m.material) {
      if (Array.isArray(m.material)) m.material.forEach((x) => x.dispose());
      else m.material.dispose();
    }
  });
}

export const UniversalTransport3DWorkspace: React.FC = () => {
  const { apiFetch, pushToast } = useApp();
  const [data, setData] = useState<TransportResponse | null>(null);
  const [modeFilter, setModeFilter] = useState<string>('ALL');
  const [selectedId, setSelectedId] = useState<string>('TR-LOCO');
  const [activeSystem, setActiveSystem] = useState<string>('engine_motor');
  const [explode, setExplode] = useState<number>(0.25);
  const [arActive, setArActive] = useState<boolean>(false);
  const [modalAsset, setModalAsset] = useState<VisualAssetEntry | null>(null);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const orbitRef = useRef({ yaw: 0.72, pitch: 0.34, dist: 11, drag: false, lx: 0, ly: 0 });

  const load = useCallback(async () => {
    try {
      const qs = modeFilter !== 'ALL' ? `?mode=${encodeURIComponent(modeFilter)}` : '';
      const res = await apiFetch<TransportResponse>(`/api/uni/transport-3d${qs}`);
      setData(res);
      if (res.vehicles.length && !res.vehicles.some((v) => v.vehicle_id === selectedId)) {
        setSelectedId(res.vehicles[0].vehicle_id);
      }
    } catch (err) {
      pushToast('error', 'Transport 3D Error', err instanceof Error ? err.message : 'Unable to load vehicles.');
    }
  }, [apiFetch, modeFilter, pushToast, selectedId]);

  useEffect(() => {
    void load();
  }, [modeFilter]);

  const stopAr = useCallback(() => {
    if (streamRef.current) { streamRef.current.getTracks().forEach((t) => t.stop()); streamRef.current = null; }
    if (videoRef.current) videoRef.current.srcObject = null;
    setArActive(false);
  }, []);

  useEffect(() => () => stopAr(), [stopAr]);

  const toggleAr = async () => {
    if (arActive) { stopAr(); return; }
    if (!navigator.mediaDevices?.getUserMedia) {
      pushToast('info', 'AR Fallback', 'Camera API unavailable — 3D rotation and exploded view remain active.');
      return;
    }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
      streamRef.current = s;
      if (videoRef.current) videoRef.current.srcObject = s;
      setArActive(true);
    } catch {
      pushToast('info', 'AR Camera Unavailable', 'Enable camera permission to project the vehicle overlay.');
    }
  };

  const activeVehicle = data?.vehicles.find((v) => v.vehicle_id === selectedId) || data?.vehicles[0] || null;
  const activeSysObj = activeVehicle?.systems.find((s) => s.system === activeSystem) || activeVehicle?.systems[0] || null;

  useEffect(() => {
    const el = mountRef.current;
    if (!el || !activeVehicle) return;
    const w = el.clientWidth || 720;
    const h = el.clientHeight || 400;

    const scene = new THREE.Scene();
    scene.background = arActive ? null : new THREE.Color(0x0b1220);
    const camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 100);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: arActive });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xe0f2fe, 0x0f172a, 0.95));
    const dir = new THREE.DirectionalLight(0xffffff, 1.35);
    dir.position.set(10, 14, 10);
    scene.add(dir);

    if (!arActive) {
      const grid = new THREE.GridHelper(20, 20, 0x1e3a5f, 0x172437);
      grid.position.y = -1.6;
      scene.add(grid);
    }

    const g = activeVehicle.geometry;
    const bodyColor =
      g === 'aircraft' || g === 'helicopter' ? 0xe2e8f0 :
      g === 'ship' ? 0x0e7490 :
      g === 'locomotive' || g === 'metro' ? 0xf59e0b :
      g === 'ev' ? 0x10b981 : 0x3b82f6;

    const shellMat = new THREE.MeshStandardMaterial({ color: bodyColor, metalness: 0.55, roughness: 0.35, transparent: true, opacity: activeSystem === 'safety' ? 0.92 : 0.48 });
    const coreMat = (key: string, hex: number) =>
      new THREE.MeshStandardMaterial({
        color: activeSystem === key ? 0x00c8e8 : hex,
        emissive: activeSystem === key ? 0x00c8e8 : 0x000000,
        emissiveIntensity: activeSystem === key ? 0.65 : 0,
        metalness: 0.6,
        roughness: 0.3,
      });

    // Vehicle outer chassis
    const bodyDims: [number, number, number] =
      g === 'locomotive' || g === 'metro' || g === 'bus' ? [7.0, 1.8, 2.0] :
      g === 'truck' ? [5.8, 1.7, 2.1] :
      g === 'ship' ? [7.2, 1.4, 2.4] :
      g === 'aircraft' ? [7.4, 1.2, 1.3] :
      g === 'helicopter' ? [4.4, 1.3, 1.4] :
      g === 'elevator' ? [2.2, 3.0, 2.2] :
      [4.2, 1.15, 1.9];

    const body = new THREE.Mesh(new THREE.BoxGeometry(...bodyDims), shellMat);
    body.position.y = 0.2 + explode * 1.4;
    scene.add(body);

    if (g === 'aircraft') {
      const wings = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.16, 7.6), shellMat);
      wings.position.set(0.2, 0.1 + explode * 1.4, 0);
      scene.add(wings);
    }
    let rotor: THREE.Mesh | null = null;
    if (g === 'helicopter') {
      rotor = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.1, 0.28), coreMat('engine_motor', 0x94a3b8));
      rotor.position.set(0, 1.2 + explode * 1.8, 0);
      scene.add(rotor);
    }

    // Internal subsystem blocks
    const engine = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 1.1), coreMat('engine_motor', 0xf59e0b));
    engine.position.set(-1.1 - explode * 0.8, 0, 0);
    scene.add(engine);

    const gearbox = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.1, 18), coreMat('transmission', 0x64748b));
    gearbox.rotation.z = Math.PI / 2;
    gearbox.position.set(0.3, -0.1, 0);
    scene.add(gearbox);

    const battery = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.35, 1.2), coreMat('battery_charging', 0x10b981));
    battery.position.set(0.8, -0.55 - explode * 0.6, 0);
    scene.add(battery);

    const cooling = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.75, 1.3), coreMat('cooling_lube', 0x38bdf8));
    cooling.position.set(-2.0 - explode * 1.2, 0.1, 0);
    scene.add(cooling);

    // Wheels / bogies / brake assemblies
    if (g !== 'ship' && g !== 'elevator' && g !== 'helicopter') {
      const wheelPositions: Array<[number, number]> = [[-1.6, 1.05], [-1.6, -1.05], [1.6, 1.05], [1.6, -1.05]];
      wheelPositions.forEach(([x, z]) => {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.35, 20), coreMat('brakes', 0x334155));
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(x, -0.85, z + Math.sign(z) * explode * 0.8);
        scene.add(wheel);
      });
    }

    const dom = renderer.domElement;
    const onDown = (e: PointerEvent) => { orbitRef.current.drag = true; orbitRef.current.lx = e.clientX; orbitRef.current.ly = e.clientY; };
    const onMove = (e: PointerEvent) => {
      if (!orbitRef.current.drag) return;
      orbitRef.current.yaw -= (e.clientX - orbitRef.current.lx) * 0.008;
      orbitRef.current.pitch = Math.max(-0.2, Math.min(1.2, orbitRef.current.pitch + (e.clientY - orbitRef.current.ly) * 0.007));
      orbitRef.current.lx = e.clientX; orbitRef.current.ly = e.clientY;
    };
    const onUp = () => { orbitRef.current.drag = false; };
    const onWheel = (e: WheelEvent) => { e.preventDefault(); orbitRef.current.dist = Math.max(5.5, Math.min(22, orbitRef.current.dist + e.deltaY * 0.02)); };
    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    dom.addEventListener('wheel', onWheel, { passive: false });

    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const t = (now - t0) * 0.001;
      const { yaw, pitch, dist } = orbitRef.current;
      camera.position.set(Math.cos(pitch) * Math.sin(yaw) * dist, Math.sin(pitch) * dist, Math.cos(pitch) * Math.cos(yaw) * dist);
      camera.lookAt(0, 0, 0);
      if (rotor) rotor.rotation.y = t * 8;
      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      dom.removeEventListener('wheel', onWheel);
      disposeTree(scene);
      renderer.dispose();
    };
  }, [activeVehicle, activeSystem, explode, arActive]);

  const MODE_TABS = [
    { id: 'ALL', label: 'All 5 Modes', icon: Compass },
    { id: 'road', label: 'Road (Cars/Bus/EV/Tractor)', icon: Car },
    { id: 'railway', label: 'Railway (Loco/Metro/Freight)', icon: Train },
    { id: 'aviation', label: 'Aviation (Jet/Cargo/Heli)', icon: Plane },
    { id: 'water', label: 'Water (Ships/Boats)', icon: Ship },
    { id: 'industrial_public', label: 'Forklifts/Cranes/Elevators', icon: Wrench },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-[#00C8E8]">
            Universal Transportation & Vehicle Digital Twin (5 Modes · 20 Vehicles)
          </div>
          <h1 className="text-xl font-bold text-[#F8FAFC] mt-0.5">3D AR/VR Vehicle & System Inspector</h1>
          <p className="text-xs text-[#94A3B8] mt-0.5">{data?.disclaimer || 'Loading vehicle catalog...'}</p>
        </div>
        <button
          onClick={() => void toggleAr()}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-bold border cursor-pointer ${
            arActive ? 'bg-[#EF4444]/20 border-[#EF4444] text-[#EF4444]' : 'bg-[#00C8E8] border-[#00C8E8] text-[#0B1220]'
          }`}
        >
          {arActive ? <CameraOff className="w-3.5 h-3.5" /> : <Camera className="w-3.5 h-3.5" />}
          {arActive ? 'Stop AR Camera' : 'AR Camera Overlay'}
        </button>
      </div>

      {/* Mode Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {MODE_TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setModeFilter(t.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs border cursor-pointer ${
                modeFilter === t.id ? 'bg-[#00C8E8]/15 border-[#00C8E8] text-[#00C8E8]' : 'bg-[#0F192B] border-slate-800 text-[#94A3B8]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {activeVehicle && (() => {
        const tv = resolveVisualForQuery(`${activeVehicle.name} ${activeVehicle.category} ${activeVehicle.mode}`);
        return (
          <div className="rounded-xl border border-slate-800 bg-[#0F192B] p-3 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
            <div className="md:col-span-4">
              <UniversalAssetImage
                asset={tv}
                aspectClass="aspect-[16/9] rounded-lg border border-slate-800"
                onInspect3D={tv.hasInteractive3D ? () => setModalAsset(tv) : undefined}
              />
            </div>
            <div className="md:col-span-8 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5 max-w-xl">
                <div className="text-[10px] font-mono text-[#00C8E8]">
                  {tv.category} Reference · {tv.hasInteractive3D ? 'Interactive 3D Cutaway Ready' : '2D Reference'}
                </div>
                <div className="text-sm font-bold text-[#F8FAFC]">{tv.title}</div>
                <div className="text-xs text-[#94A3B8]">{tv.subtitle}</div>
              </div>
              <button
                type="button"
                onClick={() => setModalAsset(tv)}
                className="px-3.5 py-2 rounded-lg bg-[#00A3FF] hover:bg-[#00C8E8] text-[#04070D] text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Open Full Cutaway 3D
              </button>
            </div>
          </div>
        );
      })()}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Vehicle Picker */}
        <div className="xl:col-span-3 space-y-1.5 max-h-[420px] overflow-y-auto pr-1">
          {(data?.vehicles || []).map((v) => (
            <button
              key={v.vehicle_id}
              onClick={() => setSelectedId(v.vehicle_id)}
              className={`w-full text-left p-2.5 rounded border text-xs cursor-pointer transition ${
                activeVehicle?.vehicle_id === v.vehicle_id
                  ? 'bg-[#00C8E8]/15 border-[#00C8E8] text-[#F8FAFC]'
                  : 'bg-[#0F192B] border-slate-800 text-[#94A3B8] hover:border-slate-600'
              }`}
            >
              <div className="text-[10px] font-mono text-[#00C8E8] uppercase">{v.category} · {v.basis}</div>
              <div className="font-semibold text-[#F8FAFC] mt-0.5">{v.name}</div>
            </button>
          ))}
        </div>

        {/* 3D Viewport */}
        <div className="xl:col-span-6 space-y-3">
          <div className="bg-[#0F192B] border border-slate-800 rounded-lg overflow-hidden relative h-[360px]">
            <video ref={videoRef} autoPlay playsInline muted className={`absolute inset-0 w-full h-full object-cover ${arActive ? 'opacity-100' : 'opacity-0 pointer-events-none'}`} />
            <div ref={mountRef} className="relative z-10 w-full h-full cursor-grab active:cursor-grabbing" />
            <div className="absolute bottom-2.5 left-3 z-20 bg-[#0B1220]/85 border border-slate-800 rounded px-2.5 py-1 text-[10px] font-mono text-[#94A3B8]">
              Drag 360° · Scroll to zoom · Cyan = Selected System Layer
            </div>
          </div>
          <div className="flex items-center justify-between gap-3 bg-[#0F192B] border border-slate-800 rounded px-3 py-2 text-xs">
            <span className="font-mono text-[#64748B] uppercase text-[10px]">Exploded Assembly</span>
            <input type="range" min={0} max={1.2} step={0.05} value={explode} onChange={(e) => setExplode(Number(e.target.value))} className="flex-1" />
            <span className="font-mono text-[#00C8E8]">{Math.round((explode / 1.2) * 100)}%</span>
          </div>
        </div>

        {/* System Layer Inspector */}
        <div className="xl:col-span-3 bg-[#0F192B] border border-slate-800 rounded-lg p-4 space-y-3 text-xs max-h-[420px] overflow-y-auto">
          {activeVehicle && (
            <>
              <div>
                <div className="font-mono text-[10px] text-[#00C8E8]">{activeVehicle.category} · {activeVehicle.basis}</div>
                <h2 className="text-base font-bold text-[#F8FAFC]">{activeVehicle.name}</h2>
                <div className="text-[11px] text-[#94A3B8] mt-1">{activeVehicle.key_specs.join(' · ')}</div>
              </div>
              <div className="flex flex-wrap gap-1">
                {activeVehicle.systems.map((s) => (
                  <button
                    key={s.system}
                    onClick={() => setActiveSystem(s.system)}
                    className={`px-2 py-1 rounded text-[10px] font-mono border cursor-pointer ${
                      activeSystem === s.system ? 'bg-[#00C8E8]/20 border-[#00C8E8] text-[#00C8E8]' : 'bg-[#0B1220] border-slate-800 text-[#94A3B8]'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
              {activeSysObj && (
                <div className="bg-[#0B1220] border border-slate-800 rounded p-2.5 space-y-1">
                  <div className="font-bold text-[#00C8E8]">{activeSysObj.label}</div>
                  <div className="text-[#CBD5E1]">Parts: {activeSysObj.components.join(', ')}</div>
                  <div className="text-[#22C55E] text-[11px]">{activeSysObj.inspection_note}</div>
                </div>
              )}
              <div>
                <div className="text-[10px] font-mono uppercase text-[#64748B] mb-1">Key Spare Parts</div>
                <div className="flex flex-wrap gap-1">
                  {activeVehicle.spare_parts.map((p) => (
                    <span key={p} className="px-2 py-0.5 rounded bg-[#0B1220] border border-slate-700 text-[10px] text-[#CBD5E1]">{p}</span>
                  ))}
                </div>
              </div>
              <div className="text-[11px] text-[#F59E0B]">
                <strong>Common Faults:</strong> {activeVehicle.common_faults.join(', ')}
              </div>
            </>
          )}
        </div>
      </div>
      {modalAsset && (
        <UniversalAssetModal asset={modalAsset} onClose={() => setModalAsset(null)} />
      )}
    </div>
  );
};
