import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Eye, Layers, Pause, Play, RotateCcw, Smartphone } from 'lucide-react';

export type PumpPartKey = 'pressure_ports' | 'piston_barrel' | 'manifold' | 'housing';

interface OilPressureFault3DProps {
  activePartKey: PumpPartKey;
  healthState: 'nominal' | 'fault' | 'recovered';
  oilPressureBar: number;
  bearingTempC: number;
  onSelectPart?: (key: PumpPartKey) => void;
  className?: string;
}

const PART_LABELS: Record<PumpPartKey, string> = {
  pressure_ports: 'High-Pressure Discharge Port & Suction Strainer',
  piston_barrel: 'Axial Piston Barrel & Swashplate',
  manifold: 'Proportional Relief Valve Manifold',
  housing: 'Cast Steel Pump Housing',
};

export const OilPressureFault3D: React.FC<OilPressureFault3DProps> = ({
  activePartKey,
  healthState,
  oilPressureBar,
  bearingTempC,
  onSelectPart,
  className = '',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [explode, setExplode] = useState(0.28);
  const [cutaway, setCutaway] = useState(true);
  const [autoRotate, setAutoRotate] = useState(true);
  const [arMode, setArMode] = useState(false);
  const [arNotice, setArNotice] = useState<string | null>(null);

  const explodeRef = useRef(explode);
  const cutawayRef = useRef(cutaway);
  const autoRotateRef = useRef(autoRotate);
  const activePartRef = useRef<PumpPartKey>(activePartKey);
  const healthRef = useRef(healthState);
  const resetCamRef = useRef<(() => void) | null>(null);

  useEffect(() => { explodeRef.current = explode; }, [explode]);
  useEffect(() => { cutawayRef.current = cutaway; }, [cutaway]);
  useEffect(() => { autoRotateRef.current = autoRotate; }, [autoRotate]);
  useEffect(() => { activePartRef.current = activePartKey; }, [activePartKey]);
  useEffect(() => { healthRef.current = healthState; }, [healthState]);

  // Optional AR Camera preview
  useEffect(() => {
    if (!arMode) {
      setArNotice(null);
      const v = videoRef.current;
      if (v && v.srcObject) {
        (v.srcObject as MediaStream).getTracks().forEach((t) => t.stop());
        v.srcObject = null;
      }
      return;
    }
    let cancelled = false;
    if (!navigator.mediaDevices?.getUserMedia) {
      setArNotice('Camera unavailable in this browser — showing 3D spatial AR overlay mode.');
      return;
    }
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'environment' } })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => {});
        }
        setArNotice(null);
      })
      .catch(() => {
        if (!cancelled) {
          setArNotice('Camera access blocked in preview frame — running 3D AR inspection overlay.');
        }
      });
    return () => {
      cancelled = true;
      const v = videoRef.current;
      if (v && v.srcObject) {
        (v.srcObject as MediaStream).getTracks().forEach((t) => t.stop());
        v.srcObject = null;
      }
    };
  }, [arMode]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 340;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(4.5, 2.8, 5.2);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.minDistance = 2.6;
    controls.maxDistance = 11;
    controls.target.set(0, 0.1, 0);

    resetCamRef.current = () => {
      camera.position.set(4.5, 2.8, 5.2);
      controls.target.set(0, 0.1, 0);
      controls.update();
    };

    // Lighting
    scene.add(new THREE.AmbientLight(0xdbeafe, 0.45));
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.8);
    keyLight.position.set(6, 8, 6);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x00c8e8, 0.9);
    rimLight.position.set(-5, 3, -5);
    scene.add(rimLight);
    const floorGrid = new THREE.GridHelper(10, 16, 0x1e3a5f, 0x0f172a);
    floorGrid.position.y = -1.65;
    scene.add(floorGrid);

    // Materials
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.88, roughness: 0.24 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a348, metalness: 0.85, roughness: 0.28 });
    const darkIronMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.62, roughness: 0.48 });
    const housingMat = new THREE.MeshPhysicalMaterial({
      color: 0x475569,
      metalness: 0.55,
      roughness: 0.36,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    const highlightMaterials: Record<PumpPartKey, THREE.MeshStandardMaterial[]> = {
      pressure_ports: [],
      piston_barrel: [],
      manifold: [],
      housing: [],
    };

    const root = new THREE.Group();
    scene.add(root);

    // Baseplate
    const base = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.26, 2.5), darkIronMat);
    base.position.set(0, -1.5, 0);
    root.add(base);

    // 1. Housing
    const housingGroup = new THREE.Group();
    const outerShell = new THREE.Mesh(new THREE.CylinderGeometry(1.08, 1.08, 2.2, 32), housingMat);
    outerShell.rotation.z = Math.PI / 2;
    housingGroup.add(outerShell);
    const flangeL = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.16, 24), housingMat);
    flangeL.rotation.z = Math.PI / 2;
    flangeL.position.x = -1.06;
    housingGroup.add(flangeL);
    const flangeR = flangeL.clone();
    flangeR.position.x = 1.06;
    housingGroup.add(flangeR);
    root.add(housingGroup);

    // 2. Axial Piston Barrel (rotating)
    const barrelGroup = new THREE.Group();
    const barrelMat = steelMat.clone();
    highlightMaterials.piston_barrel.push(barrelMat);
    const barrelCore = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.66, 1.35, 24), barrelMat);
    barrelCore.rotation.z = Math.PI / 2;
    barrelGroup.add(barrelCore);
    for (let i = 0; i < 7; i++) {
      const ang = (i / 7) * Math.PI * 2;
      const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.75, 14), brassMat.clone());
      piston.rotation.z = Math.PI / 2;
      piston.position.set(0.15, Math.sin(ang) * 0.42, Math.cos(ang) * 0.42);
      barrelGroup.add(piston);
    }
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 3.2, 20), steelMat);
    shaft.rotation.z = Math.PI / 2;
    shaft.position.x = -0.35;
    barrelGroup.add(shaft);
    root.add(barrelGroup);

    // 3. Proportional Relief Valve Manifold
    const manifoldGroup = new THREE.Group();
    const manMat = darkIronMat.clone();
    highlightMaterials.manifold.push(manMat);
    const block = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.25, 1.3), manMat);
    manifoldGroup.add(block);
    const spool = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.9, 18), brassMat.clone());
    spool.position.set(0, 0.85, 0);
    manifoldGroup.add(spool);
    const coil = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.48, 0.45), steelMat.clone());
    coil.position.set(0, 1.25, 0);
    manifoldGroup.add(coil);
    manifoldGroup.position.set(1.58, 0.05, 0);
    root.add(manifoldGroup);

    // 4. High-Pressure Discharge Port & Suction Strainer
    const portsGroup = new THREE.Group();
    const portMat = steelMat.clone();
    highlightMaterials.pressure_ports.push(portMat);
    const disPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 1.2, 20), portMat);
    disPipe.position.set(0, 1.05, 0.35);
    portsGroup.add(disPipe);
    const strainer = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.32, 0.85, 20), portMat);
    strainer.rotation.z = Math.PI / 2;
    strainer.position.set(0, -0.55, 1.15);
    portsGroup.add(strainer);
    const gaugeRim = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.04, 12, 24), brassMat);
    gaugeRim.position.set(0, 1.72, 0.35);
    portsGroup.add(gaugeRim);
    const gaugeFace = new THREE.Mesh(
      new THREE.CircleGeometry(0.19, 24),
      new THREE.MeshBasicMaterial({ color: 0x0f172a })
    );
    gaugeFace.position.set(0, 1.72, 0.36);
    portsGroup.add(gaugeFace);
    root.add(portsGroup);

    const partBasePos: Record<PumpPartKey, THREE.Vector3> = {
      housing: housingGroup.position.clone(),
      piston_barrel: barrelGroup.position.clone(),
      manifold: manifoldGroup.position.clone(),
      pressure_ports: portsGroup.position.clone(),
    };
    const partExplodeVec: Record<PumpPartKey, THREE.Vector3> = {
      housing: new THREE.Vector3(0, 0.8, -1.2),
      piston_barrel: new THREE.Vector3(-0.7, 0, 0.3),
      manifold: new THREE.Vector3(1.15, 0.1, 0),
      pressure_ports: new THREE.Vector3(0, 0.9, 1.05),
    };
    const partGroups: Record<PumpPartKey, THREE.Group> = {
      housing: housingGroup,
      piston_barrel: barrelGroup,
      manifold: manifoldGroup,
      pressure_ports: portsGroup,
    };

    const clock = new THREE.Clock();
    let rafId = 0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      const ex = explodeRef.current;

      (Object.keys(partGroups) as PumpPartKey[]).forEach((k) => {
        partGroups[k].position.lerp(
          partBasePos[k].clone().addScaledVector(partExplodeVec[k], ex),
          0.1
        );
      });

      housingMat.opacity = cutawayRef.current ? 0.28 : 0.88;
      barrelGroup.rotation.x += healthRef.current === 'fault' ? 0.012 : 0.025;

      // Subtle fault shake on high vibration
      if (healthRef.current === 'fault') {
        root.position.y = Math.sin(t * 28) * 0.014;
      } else {
        root.position.y = THREE.MathUtils.lerp(root.position.y, 0, 0.1);
      }

      // Emissive fault / nominal highlighting
      const pulse = 0.55 + Math.sin(t * 5.2) * 0.45;
      const targetColor =
        healthRef.current === 'fault'
          ? new THREE.Color(0xef4444)
          : healthRef.current === 'recovered'
            ? new THREE.Color(0x22c55e)
            : new THREE.Color(0x00c8e8);

      (Object.keys(highlightMaterials) as PumpPartKey[]).forEach((k) => {
        const isActive = k === activePartRef.current;
        highlightMaterials[k].forEach((m) => {
          if (isActive) {
            m.emissive.copy(targetColor);
            m.emissiveIntensity = healthRef.current === 'fault' ? 0.55 + pulse * 0.65 : 0.28 + pulse * 0.18;
          } else {
            m.emissive.setHex(0x000000);
            m.emissiveIntensity = 0;
          }
        });
      });

      housingMat.emissive.setHex(activePartRef.current === 'housing' ? targetColor.getHex() : 0x000000);
      housingMat.emissiveIntensity = activePartRef.current === 'housing' ? 0.35 + pulse * 0.3 : 0;

      controls.autoRotate = autoRotateRef.current;
      controls.autoRotateSpeed = 1.05;
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 340;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(container);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.dispose();
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
          else mesh.material?.dispose();
        }
      });
    };
  }, []);

  const badgeColor =
    healthState === 'fault'
      ? 'text-[#EF4444] border-[#EF4444]/40 bg-[#EF4444]/10'
      : healthState === 'recovered'
        ? 'text-[#22C55E] border-[#22C55E]/40 bg-[#22C55E]/10'
        : 'text-[#00C8E8] border-[#00C8E8]/40 bg-[#00C8E8]/10';

  return (
    <div className={`rounded-xl border border-slate-800 bg-[#060B14] overflow-hidden flex flex-col ${className}`}>
      <div className="px-3.5 py-2 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-2 bg-[#0B1220]">
        <div className="text-[11px] font-mono text-[#E2E8F0] truncate">
          3D Cutaway · {PART_LABELS[activePartKey]}
        </div>
        <div className="flex items-center gap-2 text-[10px] font-mono tabular-nums">
          <span className={`px-2 py-0.5 rounded border ${badgeColor}`}>
            {healthState === 'fault' ? 'FAULT HIGHLIGHT' : healthState === 'recovered' ? 'NOMINAL RECOVERED' : 'MONITORING'}
          </span>
          <span className="text-[#94A3B8]">P: {oilPressureBar.toFixed(2)} bar</span>
          <span className="text-[#94A3B8]">T: {bearingTempC.toFixed(1)} °C</span>
        </div>
      </div>

      {/* Viewport */}
      <div className="relative h-[300px] sm:h-[340px] w-full bg-[radial-gradient(circle_at_50%_40%,#11223d_0%,#050a14_75%)]">
        {arMode && (
          <video
            ref={videoRef}
            playsInline
            muted
            className="absolute inset-0 w-full h-full object-cover opacity-45"
          />
        )}
        <div ref={mountRef} className="relative z-10 w-full h-full" />
        {arNotice && (
          <div className="absolute top-2.5 left-2.5 right-2.5 z-20 rounded bg-[#0B1220]/90 border border-[#F59E0B]/40 px-2.5 py-1.5 text-[10px] font-mono text-[#F59E0B]">
            {arNotice}
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="px-3.5 py-2.5 border-t border-slate-800/80 bg-[#0B1220] space-y-2">
        <div className="flex flex-wrap items-center gap-2 justify-between">
          <div className="flex items-center gap-2 flex-1 min-w-[180px]">
            <Layers className="w-3.5 h-3.5 text-[#00C8E8] shrink-0" />
            <span className="text-[10px] font-mono text-[#94A3B8] shrink-0">Explode</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={explode}
              onChange={(e) => setExplode(Number(e.target.value))}
              aria-label="Exploded view amount"
              className="w-full accent-[#00C8E8] cursor-pointer"
            />
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCutaway((v) => !v)}
              className={`px-2.5 py-1 rounded border text-[10px] font-mono inline-flex items-center gap-1 cursor-pointer ${
                cutaway ? 'border-[#00C8E8] text-[#00C8E8] bg-[#00C8E8]/10' : 'border-slate-700 text-[#94A3B8]'
              }`}
            >
              <Eye className="w-3 h-3" /> Cutaway
            </button>
            <button
              type="button"
              onClick={() => setAutoRotate((v) => !v)}
              className="px-2.5 py-1 rounded border border-slate-700 text-[10px] font-mono text-[#CBD5E1] inline-flex items-center gap-1 hover:border-[#00C8E8] cursor-pointer"
            >
              {autoRotate ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              {autoRotate ? 'Pause' : 'Orbit'}
            </button>
            <button
              type="button"
              onClick={() => setArMode((v) => !v)}
              className={`px-2.5 py-1 rounded border text-[10px] font-mono inline-flex items-center gap-1 cursor-pointer ${
                arMode ? 'border-[#F59E0B] text-[#F59E0B] bg-[#F59E0B]/10' : 'border-slate-700 text-[#CBD5E1]'
              }`}
            >
              <Smartphone className="w-3 h-3" /> AR
            </button>
            <button
              type="button"
              onClick={() => resetCamRef.current?.()}
              aria-label="Reset 3D camera"
              className="px-2 py-1 rounded border border-slate-700 text-[10px] font-mono text-[#CBD5E1] hover:border-[#00C8E8] cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          </div>
        </div>
        {onSelectPart && (
          <div className="flex flex-wrap gap-1.5 pt-1 border-t border-slate-800/60">
            {(Object.keys(PART_LABELS) as PumpPartKey[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => onSelectPart(key)}
                className={`px-2 py-0.5 rounded text-[10px] font-mono transition cursor-pointer ${
                  activePartKey === key
                    ? 'bg-[#00A3FF] text-[#04070D] font-semibold'
                    : 'bg-[#0F192B] text-[#94A3B8] border border-slate-800 hover:border-slate-600'
                }`}
              >
                {key.replace('_', ' ')}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
