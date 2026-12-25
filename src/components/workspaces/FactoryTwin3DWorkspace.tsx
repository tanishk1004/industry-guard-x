import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Layers,
  Plus,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

interface FactoryTwinMachine {
  machine_id: string;
  name: string;
  machine_type: string;
  line_index: number;
  slot_index: number;
  health_score: number;
  temperature: number;
  vibration: number;
  energy_kw: number;
  operational_state: string;
  is_bottleneck: boolean;
  geometry_provenance: string;
}

interface FactoryTwinLayout {
  layout_id: string;
  factory_id: string;
  name: string;
  description: string;
  zone_spacing_factor: number;
  agv_lane_enabled: boolean;
  utility_overlay: 'all' | 'electrical' | 'water' | 'hvac';
  projected_capacity_gain_pct: number;
  created_by: string;
  created_at: string;
}

interface FactoryTwinSnapshot {
  factory?: { factory_id: string; name: string; sector?: string; location?: string };
  factories: Array<{ factory_id: string; name: string }>;
  machines: FactoryTwinMachine[];
  layouts: FactoryTwinLayout[];
  utilities: {
    electrical_kw: number;
    hvac_zones: number;
    water_loops: number;
    warehouse_bays: number;
  };
  bottleneck_count: number;
  model_notice: string;
}

type UtilityMode = 'all' | 'electrical' | 'water' | 'hvac' | 'none';

function healthHex(score: number, state: string): number {
  if (state === 'critical' || score < 55) return 0xef4444;
  if (state === 'warning' || score < 78) return 0xf59e0b;
  return 0x22c55e;
}

function disposeObjectTree(obj: THREE.Object3D) {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    if (mesh.material) {
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((m) => m.dispose());
      } else {
        mesh.material.dispose();
      }
    }
  });
}

export const FactoryTwin3DWorkspace: React.FC = () => {
  const { selectedFactoryId, setSelectedMachineId, setWorkspace, apiFetch, pushToast } = useApp();
  const [snap, setSnap] = useState<FactoryTwinSnapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeFactory, setActiveFactory] = useState<string>('');
  const [selectedLayoutId, setSelectedLayoutId] = useState<string>('LAY-BASE');
  const [utilityMode, setUtilityMode] = useState<UtilityMode>('all');
  const [showEmergencyOverlay, setShowEmergencyOverlay] = useState(false);
  const [selectedMachine, setSelectedMachine] = useState<FactoryTwinMachine | null>(null);

  // Save new layout form
  const [newLayoutName, setNewLayoutName] = useState('');
  const [newLayoutDesc, setNewLayoutDesc] = useState('');
  const [newSpacing, setNewSpacing] = useState('0.88');
  const [newAgv, setNewAgv] = useState(true);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const orbitRef = useRef({ yaw: 0.68, pitch: 0.52, distance: 34, dragging: false, lastX: 0, lastY: 0 });

  const loadSnapshot = useCallback(
    async (facId?: string) => {
      setLoading(true);
      try {
        const effective = facId || (selectedFactoryId !== 'ALL' ? selectedFactoryId : '');
        const q = effective ? `?factory_id=${encodeURIComponent(effective)}` : '';
        const res = await apiFetch<FactoryTwinSnapshot>(`/api/adv7/factory-twin${q}`);
        setSnap(res);
        if (res.factory?.factory_id) setActiveFactory(res.factory.factory_id);
        if (res.machines.length > 0 && !selectedMachine) {
          setSelectedMachine(res.machines[0]);
        }
      } catch (err) {
        pushToast('error', '3D Twin Error', err instanceof Error ? err.message : 'Unable to load factory digital twin.');
      } finally {
        setLoading(false);
      }
    },
    [apiFetch, pushToast, selectedFactoryId, selectedMachine]
  );

  useEffect(() => {
    void loadSnapshot(activeFactory || undefined);
  }, [selectedFactoryId]);

  const activeLayout =
    snap?.layouts.find((l) => l.layout_id === selectedLayoutId) || snap?.layouts[0] || null;

  const handleSaveLayout = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ layout: FactoryTwinLayout }>('/api/adv7/factory-twin/layouts', {
        method: 'POST',
        body: JSON.stringify({
          factory_id: activeFactory || snap?.factory?.factory_id,
          name: newLayoutName,
          description: newLayoutDesc || 'Simulated floor layout scenario',
          zone_spacing_factor: Number(newSpacing),
          agv_lane_enabled: newAgv,
          utility_overlay: utilityMode === 'none' ? 'all' : utilityMode,
        }),
      });
      setNewLayoutName('');
      setNewLayoutDesc('');
      setSelectedLayoutId(res.layout.layout_id);
      pushToast('success', 'Layout Saved', `${res.layout.name} (est. gain ${res.layout.projected_capacity_gain_pct}%)`);
      void loadSnapshot(activeFactory);
    } catch (err) {
      pushToast('error', 'Layout Error', err instanceof Error ? err.message : 'Engineer or Admin role required.');
    }
  };

  // Three.js Full Factory Floor Scene
  useEffect(() => {
    const container = mountRef.current;
    if (!container || !snap) return;

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 460;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1220);
    scene.fog = new THREE.Fog(0x0b1220, 42, 95);

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.2, 160);
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Lighting
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x0f172a, 0.85);
    scene.add(hemi);
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.35);
    keyLight.position.set(18, 28, 16);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -26;
    keyLight.shadow.camera.right = 26;
    keyLight.shadow.camera.top = 26;
    keyLight.shadow.camera.bottom = -26;
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x00c8e8, 0.45);
    rimLight.position.set(-20, 12, -18);
    scene.add(rimLight);

    // Floor Slab & Grid
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(36, 0.5, 24),
      new THREE.MeshStandardMaterial({ color: 0x111a2e, roughness: 0.85, metalness: 0.15 })
    );
    floor.position.y = -0.25;
    floor.receiveShadow = true;
    scene.add(floor);

    const grid = new THREE.GridHelper(36, 36, 0x1e3a5f, 0x172437);
    grid.position.y = 0.01;
    scene.add(grid);

    // Building frame columns
    const colMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.4 });
    [
      [-17.2, -11.2],
      [-17.2, 11.2],
      [17.2, -11.2],
      [17.2, 11.2],
      [0, -11.2],
      [0, 11.2],
    ].forEach(([x, z]) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.45, 7.5, 0.45), colMat);
      col.position.set(x, 3.75, z);
      col.castShadow = true;
      scene.add(col);
    });

    // Rear warehouse rack bays
    const rackMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.5, roughness: 0.55 });
    const crateMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.8 });
    for (let i = 0; i < 4; i++) {
      const rx = -10 + i * 6.5;
      const rz = -9.2;
      const rack = new THREE.Group();
      const post1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 4.2, 0.18), rackMat);
      post1.position.set(-1.6, 2.1, -0.7);
      const post2 = post1.clone();
      post2.position.set(1.6, 2.1, -0.7);
      const post3 = post1.clone();
      post3.position.set(-1.6, 2.1, 0.7);
      const post4 = post1.clone();
      post4.position.set(1.6, 2.1, 0.7);
      rack.add(post1, post2, post3, post4);
      [1.1, 2.5, 3.8].forEach((sy) => {
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.12, 1.5), rackMat);
        shelf.position.y = sy;
        rack.add(shelf);
        const crate = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.75, 1.0), crateMat);
        crate.position.set((i % 2 === 0 ? -0.6 : 0.6), sy + 0.44, 0);
        crate.castShadow = true;
        rack.add(crate);
      });
      rack.position.set(rx, 0, rz);
      scene.add(rack);
    }

    // Production zone markings & spacing from active layout
    const spacing = activeLayout?.zone_spacing_factor ?? 1.0;
    const zoneMat = new THREE.MeshStandardMaterial({
      color: 0x00c8e8,
      emissive: 0x00c8e8,
      emissiveIntensity: 0.12,
      roughness: 0.9,
      transparent: true,
      opacity: 0.18,
    });
    const zoneA = new THREE.Mesh(new THREE.PlaneGeometry(24 * spacing, 5.2), zoneMat);
    zoneA.rotation.x = -Math.PI / 2;
    zoneA.position.set(0, 0.02, -3.2);
    scene.add(zoneA);
    const zoneB = zoneA.clone();
    zoneB.position.set(0, 0.02, 5.2);
    scene.add(zoneB);

    // Central AGV lane + animated AGV cart
    let agvGroup: THREE.Group | null = null;
    if (activeLayout?.agv_lane_enabled ?? true) {
      const lane = new THREE.Mesh(
        new THREE.PlaneGeometry(31, 2.4),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.14 })
      );
      lane.rotation.x = -Math.PI / 2;
      lane.position.set(0, 0.025, 1.0);
      scene.add(lane);

      agvGroup = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(1.8, 0.5, 1.1),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.3, roughness: 0.45 })
      );
      body.position.y = 0.38;
      body.castShadow = true;
      const cargo = new THREE.Mesh(
        new THREE.BoxGeometry(1.0, 0.55, 0.85),
        new THREE.MeshStandardMaterial({ color: 0x00c8e8, roughness: 0.5 })
      );
      cargo.position.y = 0.9;
      agvGroup.add(body, cargo);
      agvGroup.position.set(0, 0, 1.0);
      scene.add(agvGroup);
    }

    // Utility pipe overlays
    const addPipe = (y: number, z: number, color: number) => {
      const pipe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.14, 32, 12),
        new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.25, metalness: 0.6, roughness: 0.3 })
      );
      pipe.rotation.z = Math.PI / 2;
      pipe.position.set(0, y, z);
      scene.add(pipe);
    };
    if (utilityMode === 'all' || utilityMode === 'electrical') addPipe(6.2, -3.2, 0xf59e0b);
    if (utilityMode === 'all' || utilityMode === 'water') addPipe(5.6, 1.0, 0x38bdf8);
    if (utilityMode === 'all' || utilityMode === 'hvac') addPipe(6.5, 5.2, 0x22c55e);

    // Machines placed in parallel lines
    const bottleneckBeacons: THREE.Mesh[] = [];
    const clickableMeshes: THREE.Mesh[] = [];
    const perLine = Math.max(1, Math.ceil(snap.machines.length / 2));

    snap.machines.forEach((m) => {
      const colColor = healthHex(m.health_score, m.operational_state);
      const isSelected = selectedMachine?.machine_id === m.machine_id;
      const baseX = (-((perLine - 1) * 4.4) / 2 + m.slot_index * 4.4) * spacing;
      const baseZ = m.line_index === 0 ? -3.2 : 5.2;

      const grp = new THREE.Group();
      grp.position.set(baseX, 0, baseZ);

      const plinth = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 0.35, 2.2),
        new THREE.MeshStandardMaterial({ color: isSelected ? 0x00c8e8 : 0x1e293b, roughness: 0.7 })
      );
      plinth.position.y = 0.175;
      plinth.receiveShadow = true;
      grp.add(plinth);

      const housing = new THREE.Mesh(
        new THREE.BoxGeometry(2.0, 1.6, 1.6),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.35 })
      );
      housing.position.y = 1.15;
      housing.castShadow = true;
      housing.userData = { machine: m };
      grp.add(housing);
      clickableMeshes.push(housing);

      const statusStrip = new THREE.Mesh(
        new THREE.BoxGeometry(2.08, 0.22, 1.68),
        new THREE.MeshStandardMaterial({ color: colColor, emissive: colColor, emissiveIntensity: 0.55 })
      );
      statusStrip.position.y = 2.0;
      grp.add(statusStrip);

      const motor = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.42, 1.0, 16),
        new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.7, roughness: 0.3 })
      );
      motor.rotation.z = Math.PI / 2;
      motor.position.set(0.65, 1.15, 0.85);
      grp.add(motor);

      if (m.is_bottleneck) {
        const beacon = new THREE.Mesh(
          new THREE.SphereGeometry(0.32, 16, 16),
          new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.9 })
        );
        beacon.position.y = 2.95;
        grp.add(beacon);
        bottleneckBeacons.push(beacon);
      }

      scene.add(grp);
    });

    // Optional SIMULATED emergency hazard radius overlay
    if (showEmergencyOverlay) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(4.6, 5.2, 48),
        new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.65 })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(-2.5, 0.06, -3.2);
      scene.add(ring);

      const fill = new THREE.Mesh(
        new THREE.CircleGeometry(4.6, 48),
        new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.14 })
      );
      fill.rotation.x = -Math.PI / 2;
      fill.position.set(-2.5, 0.05, -3.2);
      scene.add(fill);
    }

    // Orbit & Raycast interaction
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const el = renderer.domElement;

    const onDown = (e: PointerEvent) => {
      orbitRef.current.dragging = true;
      orbitRef.current.lastX = e.clientX;
      orbitRef.current.lastY = e.clientY;
    };
    const onMove = (e: PointerEvent) => {
      if (!orbitRef.current.dragging) return;
      const dx = e.clientX - orbitRef.current.lastX;
      const dy = e.clientY - orbitRef.current.lastY;
      orbitRef.current.lastX = e.clientX;
      orbitRef.current.lastY = e.clientY;
      orbitRef.current.yaw -= dx * 0.007;
      orbitRef.current.pitch = Math.max(0.22, Math.min(1.25, orbitRef.current.pitch + dy * 0.006));
    };
    const onUp = () => {
      orbitRef.current.dragging = false;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      orbitRef.current.distance = Math.max(14, Math.min(58, orbitRef.current.distance + e.deltaY * 0.03));
    };
    const onClick = (e: MouseEvent) => {
      const rect = el.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits[0]?.object?.userData?.machine) {
        setSelectedMachine(hits[0].object.userData.machine as FactoryTwinMachine);
      }
    };

    el.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('click', onClick);

    const onResize = () => {
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 460;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // Animation loop using performance.now()
    let rafId = 0;
    const startTime = performance.now();
    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const t = (now - startTime) * 0.001;

      const { yaw, pitch, distance } = orbitRef.current;
      camera.position.set(
        Math.cos(pitch) * Math.sin(yaw) * distance,
        Math.sin(pitch) * distance,
        Math.cos(pitch) * Math.cos(yaw) * distance
      );
      camera.lookAt(0, 1.0, 0);

      if (agvGroup) {
        agvGroup.position.x = Math.sin(t * 0.35) * 12.5;
      }
      bottleneckBeacons.forEach((b, idx) => {
        const s = 0.85 + Math.sin(t * 4.5 + idx) * 0.25;
        b.scale.set(s, s, s);
      });

      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      el.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('click', onClick);
      window.removeEventListener('resize', onResize);
      disposeObjectTree(scene);
      renderer.dispose();
    };
  }, [snap, activeLayout, utilityMode, showEmergencyOverlay, selectedMachine?.machine_id]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-[#00C8E8]">
            Module 13 · Full Factory 3D Digital Twin Simulator
          </div>
          <h1 className="text-xl font-bold text-[#F8FAFC] mt-0.5 flex items-center gap-2">
            <Building2 className="w-5 h-5 text-[#00C8E8]" />
            {snap?.factory?.name || 'Interactive Plant Floor'}
          </h1>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            {snap?.model_notice || 'Loading approximate procedural 3D factory floor synced with live telemetry...'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={activeFactory}
            onChange={(e) => {
              setActiveFactory(e.target.value);
              void loadSnapshot(e.target.value);
            }}
            className="bg-[#0F192B] border border-slate-700 rounded px-2.5 py-1.5 text-[#F8FAFC]"
          >
            {(snap?.factories || []).map((f) => (
              <option key={f.factory_id} value={f.factory_id}>{f.factory_id} · {f.name}</option>
            ))}
          </select>
          <button
            onClick={() => void loadSnapshot(activeFactory)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#172437] border border-slate-700 text-[#F8FAFC] hover:border-[#00C8E8] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#00C8E8]' : ''}`} />
            Sync
          </button>
        </div>
      </div>

      {/* Controls Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0F192B] border border-slate-800 rounded-lg p-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-mono uppercase text-[#64748B]">Layout:</span>
          <select
            value={selectedLayoutId}
            onChange={(e) => setSelectedLayoutId(e.target.value)}
            className="bg-[#0B1220] border border-slate-700 rounded px-2.5 py-1 text-[#F8FAFC]"
          >
            {(snap?.layouts || []).map((l) => (
              <option key={l.layout_id} value={l.layout_id}>
                {l.name} ({l.projected_capacity_gain_pct >= 0 ? '+' : ''}{l.projected_capacity_gain_pct}% est.)
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Layers className="w-3.5 h-3.5 text-[#00C8E8]" />
          {(['all', 'electrical', 'water', 'hvac', 'none'] as UtilityMode[]).map((u) => (
            <button
              key={u}
              onClick={() => setUtilityMode(u)}
              className={`px-2 py-1 rounded font-mono text-[10px] uppercase border cursor-pointer ${
                utilityMode === u
                  ? 'bg-[#00C8E8]/20 border-[#00C8E8] text-[#00C8E8]'
                  : 'bg-[#0B1220] border-slate-700 text-[#94A3B8]'
              }`}
            >
              {u}
            </button>
          ))}
        </div>

        <button
          onClick={() => setShowEmergencyOverlay((v) => !v)}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border font-mono text-[10px] cursor-pointer ${
            showEmergencyOverlay
              ? 'bg-[#EF4444]/20 border-[#EF4444] text-[#EF4444]'
              : 'bg-[#0B1220] border-slate-700 text-[#94A3B8]'
          }`}
        >
          <ShieldAlert className="w-3.5 h-3.5" />
          SIMULATED Hazard Radius: {showEmergencyOverlay ? 'ON' : 'OFF'}
        </button>
      </div>

      {/* Main 3D Viewport + Machine Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-4 gap-4">
        <div className="xl:col-span-3 bg-[#0F192B] border border-slate-800 rounded-lg overflow-hidden relative">
          <div ref={mountRef} className="w-full h-[460px] cursor-grab active:cursor-grabbing" />
          <div className="absolute bottom-3 left-3 bg-[#0B1220]/85 border border-slate-800 rounded px-2.5 py-1.5 text-[10px] font-mono text-[#94A3B8] flex flex-wrap gap-3">
            <span>Drag to orbit · Scroll to zoom · Click machine to inspect</span>
            <span className="text-[#22C55E]">● Healthy</span>
            <span className="text-[#F59E0B]">● Warning</span>
            <span className="text-[#EF4444]">● Critical / Bottleneck</span>
          </div>
          {showEmergencyOverlay && (
            <div className="absolute top-3 left-3 bg-[#EF4444]/90 text-white rounded px-2.5 py-1 text-[10px] font-mono font-bold">
              SIMULATED EMERGENCY RADIUS OVERLAY (TRAINING ONLY)
            </div>
          )}
        </div>

        {/* Right Inspector & Stats */}
        <div className="space-y-4">
          <div className="bg-[#0F192B] border border-slate-800 rounded-lg p-4 space-y-2.5 text-xs">
            <h3 className="text-sm font-bold text-[#F8FAFC]">Plant Utility Summary</h3>
            <div className="grid grid-cols-2 gap-2 font-mono">
              <div className="bg-[#0B1220] p-2 rounded">
                <div className="text-[9px] text-[#64748B]">ELEC LOAD</div>
                <div className="text-[#F59E0B] font-bold">{snap?.utilities.electrical_kw ?? '—'} kW</div>
              </div>
              <div className="bg-[#0B1220] p-2 rounded">
                <div className="text-[9px] text-[#64748B]">BOTTLENECKS</div>
                <div className="text-[#EF4444] font-bold">{snap?.bottleneck_count ?? 0}</div>
              </div>
              <div className="bg-[#0B1220] p-2 rounded">
                <div className="text-[9px] text-[#64748B]">HVAC ZONES</div>
                <div className="text-[#22C55E] font-bold">{snap?.utilities.hvac_zones ?? 0}</div>
              </div>
              <div className="bg-[#0B1220] p-2 rounded">
                <div className="text-[9px] text-[#64748B]">WATER LOOPS</div>
                <div className="text-[#38BDF8] font-bold">{snap?.utilities.water_loops ?? 0}</div>
              </div>
            </div>
          </div>

          <div className="bg-[#0F192B] border border-slate-800 rounded-lg p-4 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-[#F8FAFC]">Selected Machine</h3>
            {!selectedMachine ? (
              <div className="text-[#94A3B8]">Click any 3D machine unit on the factory floor to inspect its live telemetry.</div>
            ) : (
              <div className="space-y-2.5">
                <div>
                  <div className="font-mono text-[#00C8E8]">{selectedMachine.machine_id}</div>
                  <div className="font-bold text-[#F8FAFC]">{selectedMachine.name}</div>
                  <div className="text-[11px] text-[#94A3B8]">{selectedMachine.machine_type}</div>
                </div>
                {selectedMachine.is_bottleneck && (
                  <div className="bg-[#EF4444]/15 border border-[#EF4444]/40 text-[#EF4444] rounded px-2 py-1 text-[10px] font-mono flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5" /> BOTTLENECK FLAGGED
                  </div>
                )}
                <div className="grid grid-cols-2 gap-2 font-mono">
                  <div className="bg-[#0B1220] p-2 rounded">
                    <div className="text-[9px] text-[#64748B]">HEALTH</div>
                    <div className="font-bold text-[#F8FAFC]">{selectedMachine.health_score}%</div>
                  </div>
                  <div className="bg-[#0B1220] p-2 rounded">
                    <div className="text-[9px] text-[#64748B]">TEMP</div>
                    <div className="font-bold text-[#F8FAFC]">{selectedMachine.temperature}°C</div>
                  </div>
                  <div className="bg-[#0B1220] p-2 rounded">
                    <div className="text-[9px] text-[#64748B]">VIB</div>
                    <div className="font-bold text-[#F8FAFC]">{selectedMachine.vibration}</div>
                  </div>
                  <div className="bg-[#0B1220] p-2 rounded">
                    <div className="text-[9px] text-[#64748B]">POWER</div>
                    <div className="font-bold text-[#F8FAFC]">{selectedMachine.energy_kw} kW</div>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setSelectedMachineId(selectedMachine.machine_id);
                    setWorkspace('digital_twin');
                  }}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded bg-[#00C8E8] text-[#0B1220] font-bold cursor-pointer hover:opacity-90"
                >
                  Open 3D Machine Twin
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Save Layout Scenario Form */}
      <form onSubmit={handleSaveLayout} className="bg-[#0F192B] border border-slate-800 rounded-lg p-4 grid grid-cols-1 md:grid-cols-5 gap-3 items-end text-xs">
        <div className="md:col-span-2">
          <label className="block text-[10px] font-mono uppercase text-[#64748B] mb-1">Save New Floor Layout Scenario</label>
          <input
            required
            value={newLayoutName}
            onChange={(e) => setNewLayoutName(e.target.value)}
            placeholder="e.g. High-Throughput Cell B"
            className="w-full bg-[#0B1220] border border-slate-800 rounded px-2.5 py-2 text-[#F8FAFC]"
          />
        </div>
        <div>
          <label className="block text-[10px] font-mono uppercase text-[#64748B] mb-1">Spacing Factor (0.7–1.4)</label>
          <input
            type="number"
            step="0.05"
            min={0.7}
            max={1.4}
            value={newSpacing}
            onChange={(e) => setNewSpacing(e.target.value)}
            className="w-full bg-[#0B1220] border border-slate-800 rounded px-2.5 py-2 text-[#F8FAFC] font-mono"
          />
        </div>
        <label className="flex items-center gap-2 text-[#CBD5E1] py-2 cursor-pointer">
          <input type="checkbox" checked={newAgv} onChange={(e) => setNewAgv(e.target.checked)} />
          <span>Enable AGV Lane</span>
        </label>
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 py-2 px-4 rounded bg-[#22C55E] text-[#0B1220] font-bold cursor-pointer hover:opacity-90"
        >
          <Plus className="w-3.5 h-3.5" />
          Save Layout
        </button>
      </form>
    </div>
  );
};
