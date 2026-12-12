import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Compass, Info, ShieldCheck, Headset } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { buildProceduralMachine } from '../three/machineBuilders';

const STATIONS = [
  { id: 'M001', label: 'M001 Motor Bay', pos: new THREE.Vector3(-4.5, 0, -1.5), cam: new THREE.Vector3(-4.5, 2.2, 2.8) },
  { id: 'M002', label: 'M002 Pump Skid', pos: new THREE.Vector3(0, 0, -1.5), cam: new THREE.Vector3(0, 2.2, 2.8) },
  { id: 'M003', label: 'M003 Conveyor Line', pos: new THREE.Vector3(4.8, 0, -1.5), cam: new THREE.Vector3(4.8, 2.2, 3.0) },
  { id: 'CONTROL', label: 'Control Console', pos: new THREE.Vector3(0, 0, 4.5), cam: new THREE.Vector3(0, 2.5, 8.2) },
];

export const VRFactoryWorkspace: React.FC = () => {
  const { data, selectedMachineId, setSelectedMachineId, setWorkspace } = useApp();
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [vrSupported, setVrSupported] = useState(false);
  const [activeStation, setActiveStation] = useState('M001');
  const targetStationRef = useRef<{ pos: THREE.Vector3; cam: THREE.Vector3 } | null>(null);

  const machines = data?.machines || [];
  const focusedMachine = machines.find((m) => m.machine_id === selectedMachineId) || machines[0];

  useEffect(() => {
    if (typeof navigator !== 'undefined' && 'xr' in navigator && navigator.xr) {
      navigator.xr
        .isSessionSupported('immersive-vr')
        .then((ok) => setVrSupported(ok))
        .catch(() => setVrSupported(false));
    }
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container || !data) return;

    const canvasProbe = document.createElement('canvas').getContext('webgl2');
    if (!canvasProbe) return;
    const dbg = canvasProbe.getExtension('WEBGL_debug_renderer_info');
    const gpuStr = String(canvasProbe.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : canvasProbe.RENDERER));
    canvasProbe.getExtension('WEBGL_lose_context')?.loseContext();
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpuStr);

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 480;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1220);
    scene.fog = new THREE.FogExp2(0x0b1220, 0.025);

    const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 100);
    camera.position.set(0, 4.2, 9.5);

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

    scene.add(new THREE.HemisphereLight(0xcbeafe, 0x0f172a, 0.75));
    const dir = new THREE.DirectionalLight(0xfff7ed, 1.8);
    dir.position.set(6, 10, 6);
    scene.add(dir);

    // Virtual factory floor & safety aisles
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 16),
      new THREE.MeshStandardMaterial({ color: 0x111c2d, roughness: 0.85, metalness: 0.15 })
    );
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    const grid = new THREE.GridHelper(24, 24, 0x1e3a5f, 0x172437);
    grid.position.y = 0.01;
    scene.add(grid);

    // Place 3 Machine Stations
    const builtModels: Array<{ dispose: () => void }> = [];
    const stationDefs = [
      { id: 'M001', x: -4.5, z: -1.5 },
      { id: 'M002', x: 0, z: -1.5 },
      { id: 'M003', x: 4.8, z: -1.5 },
    ];
    for (const s of stationDefs) {
      const comps = data.machine_components.filter((c) => c.machine_id === s.id);
      const built = buildProceduralMachine(s.id, comps);
      built.root.position.set(s.x, 0, s.z);
      built.root.scale.setScalar(0.88);
      scene.add(built.root);
      builtModels.push(built);

      // Floor safety ring
      const mState = data.machines.find((m) => m.machine_id === s.id)?.operational_state || 'running';
      const ringColor = mState === 'critical' ? 0xef4444 : mState === 'warning' ? 0xf59e0b : 0x22c55e;
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(1.75, 1.88, 36),
        new THREE.MeshBasicMaterial({ color: ringColor, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(s.x, 0.02, s.z);
      scene.add(ring);
    }

    // Control Room Desk & Safety Briefing Board
    const desk = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.95, 0.8),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.6 })
    );
    desk.position.set(0, 0.48, 4.5);
    scene.add(desk);

    const screen = new THREE.Mesh(
      new THREE.BoxGeometry(2.0, 0.85, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x00c8e8, emissiveIntensity: 0.3 })
    );
    screen.position.set(0, 1.45, 4.3);
    scene.add(screen);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.9, -1);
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
        const cid = h.object.userData.component_id as string | undefined;
        if (cid && cid.startsWith('CMP-')) {
          const mid = cid.slice(4, 8);
          setSelectedMachineId(mid);
          setActiveStation(mid);
          break;
        }
      }
    };
    renderer.domElement.addEventListener('click', onClick);

    const onResize = () => {
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 480;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let frameId = 0;
    let alive = true;
    const clock = new THREE.Clock();

    const animate = () => {
      if (!alive) return;
      const dt = Math.min(0.1, clock.getDelta());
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
  }, [data?.machines.length, vrSupported]);

  const jumpToStation = (id: string) => {
    setActiveStation(id);
    if (id.startsWith('M00')) setSelectedMachineId(id);
    const st = STATIONS.find((s) => s.id === id);
    if (st) {
      targetStationRef.current = { pos: st.pos.clone(), cam: st.cam.clone() };
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#F8FAFC]">VR Factory Experience</h1>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            Virtual Line A inspection stations · WebXR immersive-vr capability check + desktop walkthrough fallback
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {STATIONS.map((s) => (
            <button
              key={s.id}
              onClick={() => jumpToStation(s.id)}
              className={`px-3 py-1.5 rounded text-xs font-medium border whitespace-nowrap ${
                activeStation === s.id
                  ? 'bg-[#00C8E8] text-[#0B1220] border-[#00C8E8]'
                  : 'bg-[#172437] text-[#94A3B8] border-slate-800 hover:text-[#F8FAFC]'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-[#111C2D] border border-slate-800 rounded-lg px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 text-[#94A3B8]">
          {vrSupported ? <Headset className="w-4 h-4 text-[#22C55E]" /> : <Info className="w-4 h-4 text-[#F59E0B]" />}
          <span>
            {vrSupported
              ? 'WebXR immersive-vr headset detected. VR session ready.'
              : 'No WebXR VR headset detected in this browser. Desktop 3D Factory Walkthrough is active (click stations or drag to navigate).'}
          </span>
        </div>
        <span className="inline-flex items-center gap-1.5 text-[#22C55E]">
          <ShieldCheck className="w-3.5 h-3.5" /> Read-Only Safe Inspection Zone
        </span>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-9 relative h-[480px] bg-[#0B1220] border border-slate-800 rounded-lg overflow-hidden">
          <div ref={mountRef} className="w-full h-full" />
          <div className="absolute top-3 left-3 bg-[#111C2D]/95 border border-slate-800 rounded px-2.5 py-1 text-xs text-[#F8FAFC] pointer-events-none flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5 text-[#00C8E8]" />
            <span>Station: {STATIONS.find((s) => s.id === activeStation)?.label}</span>
          </div>
        </div>

        <div className="xl:col-span-3 bg-[#172437] border border-slate-800 rounded-lg p-4 space-y-3">
          <h3 className="text-sm font-semibold text-[#F8FAFC]">Station Telemetry Panel</h3>
          {focusedMachine ? (
            <div className="space-y-3 text-xs">
              <div>
                <div className="font-mono text-[#00C8E8]">{focusedMachine.machine_id}</div>
                <div className="text-sm font-bold text-[#F8FAFC]">{focusedMachine.name}</div>
                <div className="text-[#94A3B8]">
                  State: {focusedMachine.operational_state.toUpperCase()} · {focusedMachine.simulation_flag ? 'Simulated' : 'Observed'}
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
              <button
                onClick={() => setWorkspace('failure_xray')}
                className="w-full py-2 rounded bg-[#00C8E8] text-[#0B1220] font-semibold"
              >
                Open in AI Failure X-Ray
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
