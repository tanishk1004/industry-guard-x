import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { AlertTriangle, Building2, Flame, MapPin, Search } from 'lucide-react';
import { useApp } from '../../context/AppContext';

interface IndiaStateEntry {
  code: string;
  name: string;
  type: 'State' | 'Union Territory';
  mapX: number;
  mapY: number;
  hubs: string[];
  categories: string[];
  sample_factory_name: string;
  connectivity: string;
  basis: string;
}

interface IndiaResponse {
  total_states_uts: number;
  categories: string[];
  entries: IndiaStateEntry[];
  all_entries: IndiaStateEntry[];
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

export const IndiaFactory3DWorkspace: React.FC = () => {
  const { apiFetch, pushToast, setWorkspace } = useApp();
  const [data, setData] = useState<IndiaResponse | null>(null);
  const [selectedCode, setSelectedCode] = useState<string>('KA');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [query, setQuery] = useState<string>('');
  const [faultInjected, setFaultInjected] = useState<boolean>(false);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const orbitRef = useRef({ yaw: 0.65, pitch: 0.5, dist: 24, drag: false, lx: 0, ly: 0 });

  const loadIndia = useCallback(async () => {
    try {
      const p = new URLSearchParams();
      if (categoryFilter !== 'ALL') p.set('category', categoryFilter);
      if (query.trim()) p.set('q', query.trim());
      setData(await apiFetch<IndiaResponse>(`/api/uni/india-factories?${p.toString()}`));
    } catch (err) {
      pushToast('error', 'India Factory Load Error', err instanceof Error ? err.message : 'Unable to load directory.');
    }
  }, [apiFetch, categoryFilter, pushToast, query]);

  useEffect(() => {
    void loadIndia();
  }, [loadIndia]);

  const activeState =
    data?.all_entries.find((s) => s.code === selectedCode) ||
    data?.entries[0] ||
    data?.all_entries[0] ||
    null;

  // Three.js animated factory simulator with conveyor belt + robotic arm
  useEffect(() => {
    const el = mountRef.current;
    if (!el || !activeState) return;
    const w = el.clientWidth || 720;
    const h = el.clientHeight || 360;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1220);
    const camera = new THREE.PerspectiveCamera(42, w / h, 0.2, 120);
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xdbeafe, 0x0f172a, 0.9));
    const dir = new THREE.DirectionalLight(0xffffff, 1.3);
    dir.position.set(14, 20, 12);
    dir.castShadow = true;
    scene.add(dir);

    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(24, 0.4, 15),
      new THREE.MeshStandardMaterial({ color: 0x111a2e, roughness: 0.85 })
    );
    floor.position.y = -0.2;
    floor.receiveShadow = true;
    scene.add(floor);
    scene.add(new THREE.GridHelper(24, 24, 0x1e3a5f, 0x172437));

    // Conveyor belt + moving workpieces
    const beltFrame = new THREE.Mesh(
      new THREE.BoxGeometry(14, 0.6, 1.8),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.4 })
    );
    beltFrame.position.set(0, 0.8, 0);
    beltFrame.castShadow = true;
    scene.add(beltFrame);

    const items: THREE.Mesh[] = [];
    for (let i = 0; i < 5; i++) {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.9, 0.65, 0.9),
        new THREE.MeshStandardMaterial({ color: i === 2 && faultInjected ? 0xef4444 : 0x00c8e8, roughness: 0.4 })
      );
      box.position.set(-5.5 + i * 2.8, 1.45, 0);
      box.castShadow = true;
      scene.add(box);
      items.push(box);
    }

    // Articulated robotic arm
    const robotBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.9, 1.1, 0.7, 16),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.4, roughness: 0.4 })
    );
    robotBase.position.set(0, 0.35, -3.4);
    scene.add(robotBase);
    const robotPivot = new THREE.Group();
    robotPivot.position.set(0, 0.7, -3.4);
    const arm1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 3.2, 0.45),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.45, roughness: 0.35 })
    );
    arm1.position.y = 1.6;
    const arm2 = new THREE.Mesh(
      new THREE.BoxGeometry(0.35, 0.35, 2.8),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.6, roughness: 0.3 })
    );
    arm2.position.set(0, 3.1, 1.2);
    robotPivot.add(arm1, arm2);
    scene.add(robotPivot);

    // 4 Process Machines flanking the line
    const beaconMat = new THREE.MeshStandardMaterial({
      color: faultInjected ? 0xef4444 : 0x22c55e,
      emissive: faultInjected ? 0xef4444 : 0x22c55e,
      emissiveIntensity: 0.7,
    });
    const beaconMeshes: THREE.Mesh[] = [];
    [[-6, 3.8], [-2, 3.8], [2, 3.8], [6, 3.8]].forEach(([x, z], idx) => {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 2.1, 1.8),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.4 })
      );
      m.position.set(x, 1.05, z);
      m.castShadow = true;
      scene.add(m);
      const b = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 14, 14),
        idx === 1 ? beaconMat : new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 0.4 })
      );
      b.position.set(x, 2.4, z);
      scene.add(b);
      if (idx === 1) beaconMeshes.push(b);
    });

    const dom = renderer.domElement;
    const onDown = (e: PointerEvent) => { orbitRef.current.drag = true; orbitRef.current.lx = e.clientX; orbitRef.current.ly = e.clientY; };
    const onMove = (e: PointerEvent) => {
      if (!orbitRef.current.drag) return;
      orbitRef.current.yaw -= (e.clientX - orbitRef.current.lx) * 0.008;
      orbitRef.current.pitch = Math.max(0.2, Math.min(1.25, orbitRef.current.pitch + (e.clientY - orbitRef.current.ly) * 0.007));
      orbitRef.current.lx = e.clientX; orbitRef.current.ly = e.clientY;
    };
    const onUp = () => { orbitRef.current.drag = false; };
    const onWheel = (e: WheelEvent) => { e.preventDefault(); orbitRef.current.dist = Math.max(10, Math.min(38, orbitRef.current.dist + e.deltaY * 0.02)); };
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
      camera.lookAt(0, 1.0, 0);

      const speed = faultInjected ? 0.35 : 1.5;
      items.forEach((box, idx) => {
        const pos = ((t * speed + idx * 2.8) % 14) - 7;
        box.position.x = pos;
      });
      robotPivot.rotation.y = Math.sin(t * (faultInjected ? 0.3 : 1.1)) * 0.55;
      beaconMeshes.forEach((b) => {
        const s = 0.85 + Math.sin(t * 6) * 0.3;
        b.scale.set(s, s, s);
      });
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
  }, [activeState?.code, faultInjected]);

  const matchingCodes = new Set((data?.entries || []).map((e) => e.code));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-[#00C8E8]">
            India Universal 3D Factory Simulator · All 28 States & 8 Union Territories
          </div>
          <h1 className="text-xl font-bold text-[#F8FAFC] mt-0.5 flex items-center gap-2">
            <Building2 className="w-5 h-5 text-[#00C8E8]" />
            State-Wise Industrial Clusters & Simulated 3D Plant Twin
          </h1>
          <p className="text-xs text-[#94A3B8] mt-0.5">{data?.disclaimer || 'Loading India industrial cluster map...'}</p>
        </div>
        <button
          onClick={() => setFaultInjected((v) => !v)}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-bold border cursor-pointer ${
            faultInjected ? 'bg-[#EF4444] border-[#EF4444] text-white' : 'bg-[#F59E0B]/15 border-[#F59E0B]/50 text-[#F59E0B]'
          }`}
        >
          <Flame className="w-3.5 h-3.5" />
          {faultInjected ? 'Clear SIMULATED Fault' : 'Inject SIMULATED Conveyor Fault'}
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2.5 text-xs">
        <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="bg-[#0F192B] border border-slate-700 rounded px-2.5 py-1.5 text-[#F8FAFC]">
          <option value="ALL">All 16 Factory Categories</option>
          {(data?.categories || []).map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 top-2" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search state, city hub (Mysuru, Surat, Pune, Jamshedpur)..." className="w-full bg-[#0F192B] border border-slate-700 rounded pl-8 pr-3 py-1.5 text-[#F8FAFC]" />
        </div>
        <span className="font-mono text-[11px] text-[#94A3B8]">
          Matching: {data?.entries.length ?? 0} / {data?.total_states_uts ?? 36} States & UTs
        </span>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Interactive India SVG Map */}
        <div className="xl:col-span-5 bg-[#0F192B] border border-slate-800 rounded-lg p-3 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-[#F8FAFC] flex items-center gap-1.5"><MapPin className="w-4 h-4 text-[#00C8E8]" /> India State/UT Discovery Map</span>
            <span className="text-[10px] font-mono text-[#F59E0B]">CLICK PIN</span>
          </div>
          <svg viewBox="0 0 600 680" className="w-full h-[380px] bg-[#0B1220] rounded border border-slate-800">
            {/* Simplified India landmass silhouette */}
            <path
              d="M195,55 L260,65 L285,125 L260,165 L350,210 L440,205 L560,180 L555,260 L500,335 L430,310 L395,380 L325,455 L265,555 L220,630 L175,565 L145,445 L95,355 L110,275 L155,180 Z"
              fill="#172437"
              stroke="#334155"
              strokeWidth="2"
            />
            {(data?.all_entries || []).map((st) => {
              const matched = matchingCodes.has(st.code);
              const selected = activeState?.code === st.code;
              return (
                <g key={st.code} onClick={() => setSelectedCode(st.code)} className="cursor-pointer">
                  <circle
                    cx={st.mapX}
                    cy={st.mapY}
                    r={selected ? 11 : matched ? 7 : 4}
                    fill={selected ? '#00C8E8' : matched ? '#22C55E' : '#475569'}
                    fillOpacity={selected ? 0.35 : 0.25}
                  />
                  <circle
                    cx={st.mapX}
                    cy={st.mapY}
                    r={selected ? 5.5 : matched ? 4 : 2.5}
                    fill={selected ? '#00C8E8' : matched ? '#22C55E' : '#64748B'}
                  />
                  {(selected || ['KA', 'GJ', 'MH', 'TN', 'DL', 'WB', 'AS', 'UP'].includes(st.code)) && (
                    <text x={st.mapX + 8} y={st.mapY + 3} fill={selected ? '#F8FAFC' : '#94A3B8'} fontSize="10" fontFamily="monospace">
                      {st.code}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        {/* Live Three.js Simulated Factory Floor + State Details */}
        <div className="xl:col-span-7 space-y-4">
          <div className="bg-[#0F192B] border border-slate-800 rounded-lg overflow-hidden relative">
            <div ref={mountRef} className="w-full h-[300px] cursor-grab active:cursor-grabbing" />
            <div className="absolute top-2.5 left-3 bg-[#0B1220]/90 border border-slate-700 rounded px-2.5 py-1 text-[10px] font-mono text-[#F59E0B]">
              SIMULATED 3D DEMONSTRATION FACTORY · {activeState?.code} ({activeState?.sample_factory_name})
            </div>
            {faultInjected && (
              <div className="absolute top-2.5 right-3 bg-[#EF4444]/90 text-white rounded px-2.5 py-1 text-[10px] font-mono flex items-center gap-1">
                <AlertTriangle className="w-3 h-3" /> SIMULATED FAULT: CONVEYOR SLOWDOWN
              </div>
            )}
          </div>

          {activeState && (
            <div className="bg-[#0F192B] border border-slate-800 rounded-lg p-4 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] font-mono text-[#00C8E8]">{activeState.code} · {activeState.type}</span>
                  <h2 className="text-base font-bold text-[#F8FAFC]">{activeState.name}</h2>
                  <div className="text-[11px] text-[#94A3B8]">{activeState.sample_factory_name}</div>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded border border-[#F59E0B]/40 text-[#F59E0B]">
                  {activeState.basis} · {activeState.connectivity}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[11px]">
                <div className="bg-[#0B1220] p-2 rounded">
                  <div className="text-[9px] text-[#64748B]">LINE SPEED</div>
                  <div className={faultInjected ? 'text-[#EF4444] font-bold' : 'text-[#22C55E] font-bold'}>
                    {faultInjected ? '0.35 m/s' : '1.50 m/s'}
                  </div>
                </div>
                <div className="bg-[#0B1220] p-2 rounded">
                  <div className="text-[9px] text-[#64748B]">MOTOR TEMP</div>
                  <div className={faultInjected ? 'text-[#EF4444] font-bold' : 'text-[#F8FAFC] font-bold'}>
                    {faultInjected ? '89°C' : '54°C'}
                  </div>
                </div>
                <div className="bg-[#0B1220] p-2 rounded">
                  <div className="text-[9px] text-[#64748B]">VIBRATION</div>
                  <div className={faultInjected ? 'text-[#EF4444] font-bold' : 'text-[#22C55E] font-bold'}>
                    {faultInjected ? '7.8 mm/s' : '1.6 mm/s'}
                  </div>
                </div>
                <div className="bg-[#0B1220] p-2 rounded">
                  <div className="text-[9px] text-[#64748B]">EFFICIENCY</div>
                  <div className={faultInjected ? 'text-[#F59E0B] font-bold' : 'text-[#00C8E8] font-bold'}>
                    {faultInjected ? '58%' : '91%'}
                  </div>
                </div>
              </div>
              <div className="text-[#CBD5E1]"><strong className="text-[#94A3B8]">Industrial Hubs:</strong> {activeState.hubs.join(', ')}</div>
              <div className="flex flex-wrap gap-1.5">
                {activeState.categories.map((cat) => (
                  <span key={cat} className="px-2 py-0.5 rounded bg-[#0B1220] border border-slate-700 text-[10px] font-mono text-[#00C8E8]">{cat}</span>
                ))}
              </div>
              <div className="flex gap-2 pt-1">
                <button onClick={() => setWorkspace('universal_parts_3d')} className="px-3 py-1.5 rounded bg-[#00C8E8] text-[#0B1220] font-bold cursor-pointer">
                  Inspect Internal Parts (10-Layer 3D)
                </button>
                <button onClick={() => setWorkspace('sensor_fault_sim')} className="px-3 py-1.5 rounded bg-[#172437] border border-slate-700 text-[#F8FAFC] cursor-pointer hover:border-[#00C8E8]">
                  Launch Fault Simulation Studio
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* State List Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2 text-xs">
        {(data?.entries || []).map((st) => (
          <button
            key={st.code}
            onClick={() => setSelectedCode(st.code)}
            className={`text-left p-2.5 rounded border cursor-pointer transition ${
              activeState?.code === st.code
                ? 'bg-[#00C8E8]/15 border-[#00C8E8] text-[#F8FAFC]'
                : 'bg-[#0F192B] border-slate-800 text-[#94A3B8] hover:border-slate-600'
            }`}
          >
            <div className="font-mono text-[10px] text-[#00C8E8]">{st.code}</div>
            <div className="font-semibold truncate">{st.name}</div>
          </button>
        ))}
      </div>
    </div>
  );
};
