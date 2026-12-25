import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  AlertTriangle,
  Camera,
  CameraOff,
  Layers,
  Search,
  Wrench,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

interface LayerSpec {
  layer: number;
  name: string;
  key: string;
  color: string;
  summary: string;
}

interface PartItem {
  part_id: string;
  part_number: string;
  name: string;
  layer: number;
  sector_id: string;
  machine_id: string;
  machine_name: string;
  manufacturer_ref: string;
  specs: string;
  material: string;
  failure_modes: string[];
  replacement_procedure: string;
  wear_pct_demo: number;
  fault_highlighted: boolean;
  basis: string;
}

interface MachineProfile {
  machine_id: string;
  name: string;
  sector_id: string;
  sector_name: string;
  archetype: string;
  manufacturer_note: string;
  key_specs: string[];
  maintenance_summary: string;
  manual_ref: string;
  basis: string;
  parts: PartItem[];
}

interface Parts3DResponse {
  layers: LayerSpec[];
  machines: MachineProfile[];
  all_machines_index: Array<{ machine_id: string; name: string; sector_id: string; sector_name: string; archetype: string; basis: string }>;
  parts: PartItem[];
  total_parts: number;
  model_notice: string;
}

function disposeTree(obj: THREE.Object3D) {
  obj.traverse((child) => {
    const m = child as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
    if (m.material) {
      if (Array.isArray(m.material)) m.material.forEach((x) => x.dispose());
      else m.material.dispose();
    }
  });
}

export const UniversalParts3DWorkspace: React.FC = () => {
  const { apiFetch, pushToast } = useApp();
  const [data, setData] = useState<Parts3DResponse | null>(null);
  const [selectedMachineId, setSelectedMachineId] = useState<string>('UM-SILK-01');
  const [selectedLayerFilter, setSelectedLayerFilter] = useState<number | 'ALL'>('ALL');
  const [explode, setExplode] = useState<number>(0.35);
  const [showWearFaults, setShowWearFaults] = useState<boolean>(true);
  const [partQuery, setPartQuery] = useState<string>('');
  const [selectedPart, setSelectedPart] = useState<PartItem | null>(null);
  const [arActive, setArActive] = useState<boolean>(false);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const orbitRef = useRef({ yaw: 0.7, pitch: 0.35, dist: 12, drag: false, lx: 0, ly: 0 });

  const loadParts = useCallback(async (q = '') => {
    try {
      const qs = q.trim() ? `?q=${encodeURIComponent(q.trim())}` : '';
      const res = await apiFetch<Parts3DResponse>(`/api/uni/parts-3d${qs}`);
      setData(res);
      if (!selectedPart && res.parts[0]) {
        setSelectedPart(res.parts[0]);
      }
    } catch (err) {
      pushToast('error', '3D Parts Load Error', err instanceof Error ? err.message : 'Unable to load catalog.');
    }
  }, [apiFetch, pushToast, selectedPart]);

  useEffect(() => {
    void loadParts();
  }, []);

  const stopAr = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    setArActive(false);
  }, []);

  useEffect(() => () => stopAr(), [stopAr]);

  const toggleArCamera = async () => {
    if (arActive) { stopAr(); return; }
    if (!navigator.mediaDevices?.getUserMedia) {
      pushToast('info', 'AR Fallback', 'Camera API unavailable here — interactive 3D inspection remains active.');
      return;
    }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
      streamRef.current = s;
      if (videoRef.current) videoRef.current.srcObject = s;
      setArActive(true);
    } catch {
      pushToast('info', 'AR Camera Unavailable', 'Grant camera permission on a mobile/desktop webcam for AR overlay.');
    }
  };

  const activeMachine = data?.machines.find((m) => m.machine_id === selectedMachineId) || data?.machines[0] || null;
  const visibleLayers = data?.layers || [];

  // Three.js 10-layer exploded machine assembly
  useEffect(() => {
    const el = mountRef.current;
    if (!el || !activeMachine || !data) return;

    const w = el.clientWidth || 720;
    const h = el.clientHeight || 420;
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
    dir.position.set(8, 12, 9);
    dir.castShadow = true;
    scene.add(dir);
    const rim = new THREE.DirectionalLight(0x00c8e8, 0.55);
    rim.position.set(-8, 6, -7);
    scene.add(rim);

    if (!arActive) {
      const grid = new THREE.GridHelper(18, 18, 0x1e3a5f, 0x172437);
      grid.position.y = -2.6;
      scene.add(grid);
    }

    const layerMeshes: Array<{ layer: number; group: THREE.Group; baseAngle: number }> = [];
    const clickable: THREE.Mesh[] = [];

    data.layers.forEach((spec, idx) => {
      if (selectedLayerFilter !== 'ALL' && selectedLayerFilter !== spec.layer) return;
      const part = activeMachine.parts.find((p) => p.layer === spec.layer);
      const isFault = showWearFaults && Boolean(part?.fault_highlighted);
      const isSelected = Boolean(part && selectedPart?.part_id === part.part_id);
      const colorHex = isFault ? 0xef4444 : isSelected ? 0x00c8e8 : new THREE.Color(spec.color).getHex();

      const grp = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({
        color: colorHex,
        metalness: spec.layer <= 4 || spec.layer === 10 ? 0.65 : 0.35,
        roughness: spec.layer === 1 ? 0.5 : 0.32,
        transparent: spec.layer === 1 && selectedLayerFilter === 'ALL',
        opacity: spec.layer === 1 && selectedLayerFilter === 'ALL' ? 0.32 : 0.96,
        emissive: isFault ? 0xef4444 : isSelected ? 0x00c8e8 : 0x000000,
        emissiveIntensity: isFault ? 0.55 : isSelected ? 0.45 : 0,
      });

      let mesh: THREE.Mesh;
      if (spec.layer === 1) {
        mesh = new THREE.Mesh(new THREE.BoxGeometry(5.2, 3.0, 3.2), mat);
      } else if (spec.layer === 2) {
        mesh = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.45, 2.7), mat);
        mesh.position.y = -1.1;
      } else if (spec.layer === 3) {
        mesh = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.5, 1.8), mat);
        mesh.position.set(-1.1, 0, 0);
      } else if (spec.layer === 4) {
        mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 3.6, 24), mat);
        mesh.rotation.z = Math.PI / 2;
      } else if (spec.layer === 5) {
        mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.2, 20), mat);
        mesh.position.set(1.5, 0.25, 0);
      } else if (spec.layer === 6) {
        mesh = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.2, 0.3), mat);
        mesh.position.set(0.2, 0.85, 1.05);
      } else if (spec.layer === 7) {
        mesh = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.14, 12, 28), mat);
        mesh.position.set(-0.9, -0.45, 0.95);
      } else if (spec.layer === 8) {
        mesh = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.5, 0.7), mat);
        mesh.position.set(0.8, -0.75, -0.95);
      } else if (spec.layer === 9) {
        mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.32), mat);
        mesh.position.set(-0.2, 1.0, -0.5);
      } else {
        mesh = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.18, 14, 24), mat);
        mesh.rotation.y = Math.PI / 2;
        mesh.position.set(0.4, 0, 0);
      }
      mesh.castShadow = true;
      mesh.userData = { part: part || null, layer: spec };
      grp.add(mesh);
      clickable.push(mesh);

      const angle = (idx / data.layers.length) * Math.PI * 2;
      const spread = selectedLayerFilter === 'ALL' ? explode * 2.8 : 0;
      const yOffset = selectedLayerFilter === 'ALL' ? (idx - 4.5) * explode * 0.48 : 0;
      grp.position.set(Math.cos(angle) * spread * 0.55, yOffset, Math.sin(angle) * spread * 0.55);
      scene.add(grp);
      layerMeshes.push({ layer: spec.layer, group: grp, baseAngle: angle });
    });

    const ray = new THREE.Raycaster();
    const ptr = new THREE.Vector2();
    const dom = renderer.domElement;

    const onDown = (e: PointerEvent) => {
      orbitRef.current.drag = true;
      orbitRef.current.lx = e.clientX;
      orbitRef.current.ly = e.clientY;
    };
    const onMove = (e: PointerEvent) => {
      if (!orbitRef.current.drag) return;
      orbitRef.current.yaw -= (e.clientX - orbitRef.current.lx) * 0.008;
      orbitRef.current.pitch = Math.max(-0.4, Math.min(1.2, orbitRef.current.pitch + (e.clientY - orbitRef.current.ly) * 0.007));
      orbitRef.current.lx = e.clientX;
      orbitRef.current.ly = e.clientY;
    };
    const onUp = () => { orbitRef.current.drag = false; };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      orbitRef.current.dist = Math.max(5.5, Math.min(22, orbitRef.current.dist + e.deltaY * 0.015));
    };
    const onClick = (e: MouseEvent) => {
      const r = dom.getBoundingClientRect();
      ptr.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      ptr.y = -((e.clientY - r.top) / r.height) * 2 + 1;
      ray.setFromCamera(ptr, camera);
      const hit = ray.intersectObjects(clickable, false)[0];
      if (hit?.object?.userData?.part) {
        setSelectedPart(hit.object.userData.part as PartItem);
      }
    };

    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    dom.addEventListener('wheel', onWheel, { passive: false });
    dom.addEventListener('click', onClick);

    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const t = (now - t0) * 0.001;
      const { yaw, pitch, dist } = orbitRef.current;
      camera.position.set(
        Math.cos(pitch) * Math.sin(yaw) * dist,
        Math.sin(pitch) * dist,
        Math.cos(pitch) * Math.cos(yaw) * dist
      );
      camera.lookAt(0, 0, 0);
      const rot = layerMeshes.find((l) => l.layer === 4);
      if (rot) rot.group.rotation.x = t * 1.4;
      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      dom.removeEventListener('wheel', onWheel);
      dom.removeEventListener('click', onClick);
      disposeTree(scene);
      renderer.dispose();
    };
  }, [activeMachine, data, selectedLayerFilter, explode, showWearFaults, selectedPart?.part_id, arActive]);

  const filteredParts = (data?.parts || []).filter((p) => {
    const q = partQuery.trim().toLowerCase();
    const matchLayer = selectedLayerFilter === 'ALL' || p.layer === selectedLayerFilter;
    const matchQ = !q || `${p.part_number} ${p.name} ${p.machine_name} ${p.material} ${p.specs}`.toLowerCase().includes(q);
    return matchLayer && matchQ;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-[#00C8E8]">
            Global Universal Machine & Spare-Parts 3D AR Inspection
          </div>
          <h1 className="text-xl font-bold text-[#F8FAFC] mt-0.5">10-Layer Machine Assembly & Parts Inspector</h1>
          <p className="text-xs text-[#94A3B8] mt-0.5">{data?.model_notice || 'Loading procedural 10-layer engineering models...'}</p>
        </div>
        <button
          onClick={() => void toggleArCamera()}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-bold cursor-pointer border ${
            arActive ? 'bg-[#EF4444]/20 border-[#EF4444] text-[#EF4444]' : 'bg-[#00C8E8] border-[#00C8E8] text-[#0B1220]'
          }`}
        >
          {arActive ? <CameraOff className="w-3.5 h-3.5" /> : <Camera className="w-3.5 h-3.5" />}
          {arActive ? 'Stop AR Camera' : 'AR Camera Overlay'}
        </button>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-3 bg-[#0F192B] border border-slate-800 rounded-lg p-3 text-xs">
        <select
          value={selectedMachineId}
          onChange={(e) => {
            setSelectedMachineId(e.target.value);
            const found = data?.machines.find((m) => m.machine_id === e.target.value);
            if (found?.parts[0]) setSelectedPart(found.parts[0]);
          }}
          className="bg-[#0B1220] border border-slate-700 rounded px-2.5 py-1.5 text-[#F8FAFC]"
        >
          {(data?.all_machines_index || []).map((m) => (
            <option key={m.machine_id} value={m.machine_id}>{m.name} ({m.basis})</option>
          ))}
        </select>

        <div className="flex items-center gap-2">
          <span className="text-[10px] font-mono uppercase text-[#64748B]">Explode</span>
          <input type="range" min={0} max={1.4} step={0.05} value={explode} onChange={(e) => setExplode(Number(e.target.value))} className="w-28" />
          <span className="font-mono text-[#00C8E8] w-10">{Math.round((explode / 1.4) * 100)}%</span>
        </div>

        <label className="inline-flex items-center gap-1.5 text-[#CBD5E1] cursor-pointer">
          <input type="checkbox" checked={showWearFaults} onChange={(e) => setShowWearFaults(e.target.checked)} />
          <span>Highlight Faults & Wear</span>
        </label>
      </div>

      {/* Layer Selector Pills (1..10) */}
      <div className="flex flex-wrap gap-1.5">
        <button
          onClick={() => setSelectedLayerFilter('ALL')}
          className={`px-2.5 py-1 rounded text-[11px] font-mono border cursor-pointer ${
            selectedLayerFilter === 'ALL' ? 'bg-[#00C8E8]/20 border-[#00C8E8] text-[#00C8E8]' : 'bg-[#0F192B] border-slate-800 text-[#94A3B8]'
          }`}
        >
          ALL 10 LAYERS
        </button>
        {visibleLayers.map((l) => (
          <button
            key={l.layer}
            onClick={() => setSelectedLayerFilter(l.layer)}
            title={l.summary}
            className={`px-2.5 py-1 rounded text-[11px] font-mono border cursor-pointer flex items-center gap-1.5 ${
              selectedLayerFilter === l.layer ? 'bg-[#00C8E8]/20 border-[#00C8E8] text-[#F8FAFC]' : 'bg-[#0F192B] border-slate-800 text-[#94A3B8] hover:border-slate-600'
            }`}
          >
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: l.color }} />
            L{l.layer}: {l.name.split(' ')[0]}
          </button>
        ))}
      </div>

      {/* 3D Viewport + Selected Part Detail */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 bg-[#0F192B] border border-slate-800 rounded-lg overflow-hidden relative h-[420px]">
          <video ref={videoRef} autoPlay playsInline muted className={`absolute inset-0 w-full h-full object-cover ${arActive ? 'opacity-100' : 'opacity-0 pointer-events-none'}`} />
          <div ref={mountRef} className="relative z-10 w-full h-full cursor-grab active:cursor-grabbing" />
          <div className="absolute bottom-2.5 left-3 z-20 bg-[#0B1220]/85 border border-slate-800 rounded px-2.5 py-1 text-[10px] font-mono text-[#94A3B8]">
            Drag 360° · Scroll to zoom · Click layer mesh to inspect spare part · Red = Highlighted wear/fault
          </div>
        </div>

        <div className="bg-[#0F192B] border border-slate-800 rounded-lg p-4 space-y-3 text-xs overflow-y-auto max-h-[420px]">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#F8FAFC] flex items-center gap-1.5">
              <Wrench className="w-4 h-4 text-[#00C8E8]" /> Component Inspector
            </h3>
            {selectedPart && (
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded border border-slate-700 text-[#F59E0B]">
                L{selectedPart.layer} · {selectedPart.basis}
              </span>
            )}
          </div>
          {!selectedPart ? (
            <div className="text-[#94A3B8]">Select a 3D layer or click any part row below.</div>
          ) : (
            <div className="space-y-2.5">
              <div>
                <div className="font-mono text-[#00C8E8]">{selectedPart.part_number}</div>
                <div className="text-base font-bold text-[#F8FAFC]">{selectedPart.name}</div>
                <div className="text-[11px] text-[#94A3B8]">{selectedPart.machine_name}</div>
              </div>
              {selectedPart.fault_highlighted && (
                <div className="bg-[#EF4444]/15 border border-[#EF4444]/40 text-[#EF4444] rounded p-2 text-[11px] flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 shrink-0" /> Simulated Wear / Fault Highlighted ({selectedPart.wear_pct_demo}% wear)
                </div>
              )}
              <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
                <div className="bg-[#0B1220] p-2 rounded">
                  <div className="text-[9px] text-[#64748B]">MATERIAL</div>
                  <div className="text-[#F8FAFC]">{selectedPart.material}</div>
                </div>
                <div className="bg-[#0B1220] p-2 rounded">
                  <div className="text-[9px] text-[#64748B]">WEAR (DEMO)</div>
                  <div className={selectedPart.wear_pct_demo >= 60 ? 'text-[#EF4444] font-bold' : 'text-[#22C55E] font-bold'}>
                    {selectedPart.wear_pct_demo}%
                  </div>
                </div>
              </div>
              <div className="text-[#CBD5E1]"><strong className="text-[#94A3B8]">Specs:</strong> {selectedPart.specs}</div>
              <div className="text-[#CBD5E1]"><strong className="text-[#94A3B8]">Failure Modes:</strong> {selectedPart.failure_modes.join(', ')}</div>
              <div className="bg-[#0B1220] border border-slate-800 rounded p-2.5 text-[#22C55E]">
                <div className="text-[10px] font-mono uppercase text-[#64748B] mb-0.5">Maintenance / Replacement Procedure</div>
                {selectedPart.replacement_procedure}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Searchable Spare Parts Table */}
      <div className="bg-[#0F192B] border border-slate-800 rounded-lg p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[#F8FAFC] flex items-center gap-1.5">
            <Layers className="w-4 h-4 text-[#00C8E8]" /> Searchable Universal Spare-Parts Catalogue ({filteredParts.length})
          </h2>
          <div className="relative w-full sm:w-80">
            <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 top-2.5" />
            <input
              value={partQuery}
              onChange={(e) => setPartQuery(e.target.value)}
              placeholder="Search part number, silk, plodder, bearing..."
              className="w-full bg-[#0B1220] border border-slate-700 rounded pl-8 pr-3 py-1.5 text-xs text-[#F8FAFC]"
            />
          </div>
        </div>
        <div className="overflow-x-auto max-h-72 overflow-y-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#0B1220] text-[#64748B] font-mono text-[10px] uppercase sticky top-0">
              <tr>
                <th className="text-left px-3 py-2">Part No.</th>
                <th className="text-left px-3 py-2">Name</th>
                <th className="text-left px-3 py-2">Layer</th>
                <th className="text-left px-3 py-2">Machine</th>
                <th className="text-left px-3 py-2">Material</th>
                <th className="text-left px-3 py-2">Wear (Demo)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filteredParts.map((p) => (
                <tr
                  key={p.part_id}
                  onClick={() => {
                    setSelectedMachineId(p.machine_id);
                    setSelectedPart(p);
                  }}
                  className={`cursor-pointer hover:bg-[#172437]/60 ${selectedPart?.part_id === p.part_id ? 'bg-[#00C8E8]/10' : ''}`}
                >
                  <td className="px-3 py-2 font-mono text-[#00C8E8]">{p.part_number}</td>
                  <td className="px-3 py-2 text-[#F8FAFC] font-medium">{p.name}</td>
                  <td className="px-3 py-2 font-mono">L{p.layer}</td>
                  <td className="px-3 py-2 text-[#94A3B8]">{p.machine_name}</td>
                  <td className="px-3 py-2 text-[#CBD5E1]">{p.material}</td>
                  <td className="px-3 py-2 font-mono">
                    <span className={p.fault_highlighted ? 'text-[#EF4444] font-bold' : 'text-[#22C55E]'}>
                      {p.wear_pct_demo}%{p.fault_highlighted ? ' ⚠' : ''}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
