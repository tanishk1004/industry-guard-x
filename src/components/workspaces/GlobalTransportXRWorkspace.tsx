import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Camera,
  Car,
  Compass,
  Eye,
  Layers,
  Plane,
  Ship,
  Wrench,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

interface GlobalXRAsset {
  id: string;
  name: string;
  category: 'vehicle' | 'spare_part';
  mode: 'road' | 'air' | 'water' | 'industrial';
  subtype: string;
  manufacturer_ref: string;
  description: string;
  subparts: Array<{ id: string; name: string; function: string; wear_risk: string; inspect_tip: string }>;
  telemetry_profile: Array<{ label: string; unit: string; value: string; status: 'normal' | 'warning' | 'critical' }>;
}

// Procedural composite PBR assemblies (6–12 distinct mechanical parts per asset, zero external 404 deps)
function buildCompositeAsset(assetId: string, xray: boolean): { group: THREE.Group; parts: Array<{ obj: THREE.Object3D; basePos: THREE.Vector3; explodeVec: THREE.Vector3 }> } {
  const root = new THREE.Group();
  const parts: Array<{ obj: THREE.Object3D; basePos: THREE.Vector3; explodeVec: THREE.Vector3 }> = [];

  const add = (obj: THREE.Object3D, explodeVec: [number, number, number]) => {
    root.add(obj);
    parts.push({ obj, basePos: obj.position.clone(), explodeVec: new THREE.Vector3(...explodeVec) });
  };

  const mat = (color: number, metalness: number, roughness: number, op = 1) =>
    new THREE.MeshStandardMaterial({
      color,
      metalness,
      roughness,
      transparent: xray || op < 1,
      opacity: xray ? Math.min(0.45, op) : op,
      depthWrite: !xray,
    });

  const bodyPaint = mat(0x1f6feb, 0.4, 0.35);
  const darkMetal = mat(0x334155, 0.85, 0.4);
  const steel = mat(0x94a3b8, 0.9, 0.25);
  const rubber = mat(0x0f172a, 0.05, 0.92);
  const glass = mat(0x38bdf8, 0.1, 0.1, 0.45);
  const copper = mat(0xd97706, 0.9, 0.28);
  const accentCyan = mat(0x00c8e8, 0.5, 0.3);
  const accentRed = mat(0xef4444, 0.4, 0.35);

  const mkWheel = (x: number, y: number, z: number, r = 0.42, w = 0.24) => {
    const wg = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 24), rubber);
    tire.rotation.z = Math.PI / 2;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.62, r * 0.62, w + 0.03, 18), steel);
    rim.rotation.z = Math.PI / 2;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.24, r * 0.24, w + 0.05, 12), accentCyan);
    hub.rotation.z = Math.PI / 2;
    wg.add(tire, rim, hub);
    wg.position.set(x, y, z);
    return wg;
  };

  if (assetId === 'car') {
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.5, 4.2), bodyPaint);
    chassis.position.set(0, 0.62, 0);
    add(chassis, [0, 0.1, 0]);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.68, 2.2), glass);
    cabin.position.set(0, 1.18, -0.15);
    add(cabin, [0, 0.95, 0]);
    const engine = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.48, 0.95), darkMetal);
    engine.position.set(0, 0.72, 1.4);
    add(engine, [0, 0.5, 1.2]);
    const battery = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.16, 2.0), copper);
    battery.position.set(0, 0.38, -0.2);
    add(battery, [0, -0.5, 0]);
    const rad = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.42, 0.14), steel);
    rad.position.set(0, 0.62, 2.05);
    add(rad, [0, 0.2, 1.6]);
    add(mkWheel(-0.98, 0.42, 1.3), [-0.7, 0, 0.2]);
    add(mkWheel(0.98, 0.42, 1.3), [0.7, 0, 0.2]);
    add(mkWheel(-0.98, 0.42, -1.3), [-0.7, 0, -0.2]);
    add(mkWheel(0.98, 0.42, -1.3), [0.7, 0, -0.2]);
  } else if (assetId === 'bike') {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.42, 1.8), accentRed);
    frame.position.set(0, 0.85, 0);
    add(frame, [0, 0.4, 0]);
    const tank = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.75), bodyPaint);
    tank.position.set(0, 1.15, 0.28);
    add(tank, [0, 0.9, 0.1]);
    const engine = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.48, 16), steel);
    engine.position.set(0, 0.62, 0.05);
    add(engine, [0, -0.2, 0]);
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.1, 12), steel);
    fork.position.set(0, 0.86, 0.85);
    fork.rotation.x = -0.35;
    add(fork, [0, 0.3, 0.9]);
    const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.95, 10), darkMetal);
    handlebar.rotation.z = Math.PI / 2;
    handlebar.position.set(0, 1.38, 0.65);
    add(handlebar, [0, 0.8, 0.4]);
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.1, 12), copper);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(0.24, 0.46, -0.45);
    add(exhaust, [0.7, -0.2, -0.4]);
    add(mkWheel(0, 0.48, 1.05, 0.48, 0.16), [0, 0, 0.8]);
    add(mkWheel(0, 0.48, -1.05, 0.48, 0.2), [0, 0, -0.8]);
  } else if (assetId === 'bus') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.9, 6.4), bodyPaint);
    body.position.set(0, 1.45, 0);
    add(body, [0, 0.5, 0]);
    const windows = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.72, 5.6), glass);
    windows.position.set(0, 1.82, 0.1);
    add(windows, [0, 0.9, 0]);
    const hvac = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.32, 2.2), steel);
    hvac.position.set(0, 2.58, -0.3);
    add(hvac, [0, 1.4, 0]);
    const rearEng = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.85, 1.1), darkMetal);
    rearEng.position.set(0, 0.88, -2.55);
    add(rearEng, [0, 0, -1.5]);
    const airTank = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 1.4, 16), copper);
    airTank.rotation.z = Math.PI / 2;
    airTank.position.set(0, 0.45, 0.4);
    add(airTank, [0, -0.6, 0]);
    add(mkWheel(-1.18, 0.5, 1.9, 0.5, 0.3), [-0.7, 0, 0]);
    add(mkWheel(1.18, 0.5, 1.9, 0.5, 0.3), [0.7, 0, 0]);
    add(mkWheel(-1.18, 0.5, -1.9, 0.5, 0.34), [-0.7, 0, 0]);
    add(mkWheel(1.18, 0.5, -1.9, 0.5, 0.34), [0.7, 0, 0]);
  } else if (assetId === 'tempo') {
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.35, 1.35), accentCyan);
    cab.position.set(0, 1.12, 1.05);
    add(cab, [0, 0.4, 0.9]);
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.58, 0.12), glass);
    windshield.position.set(0, 1.35, 1.72);
    add(windshield, [0, 0.5, 1.4]);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.25, 2.35), darkMetal);
    deck.position.set(0, 0.65, -0.78);
    add(deck, [0, 0.1, -0.4]);
    const cargo = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.15, 2.2), steel);
    cargo.position.set(0, 1.32, -0.78);
    add(cargo, [0, 1.1, -0.4]);
    const motor = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.4, 0.68), copper);
    motor.position.set(0, 0.52, 0.65);
    add(motor, [0, -0.5, 0.3]);
    add(mkWheel(-0.82, 0.38, 1.1, 0.38, 0.2), [-0.6, 0, 0]);
    add(mkWheel(0.82, 0.38, 1.1, 0.38, 0.2), [0.6, 0, 0]);
    add(mkWheel(-0.82, 0.38, -1.25, 0.38, 0.24), [-0.6, 0, 0]);
    add(mkWheel(0.82, 0.38, -1.25, 0.38, 0.24), [0.6, 0, 0]);
  } else if (assetId === 'truck') {
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.0, 2.0), accentRed);
    cab.position.set(0, 1.65, 1.65);
    add(cab, [0, 0.7, 0.8]);
    const engine = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.9, 1.6), darkMetal);
    engine.position.set(0, 1.05, 1.65);
    add(engine, [0, 0.1, 1.5]);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.28, 5.4), darkMetal);
    rail.position.set(0, 0.75, -0.4);
    add(rail, [0, -0.3, 0]);
    const trailer = new THREE.Mesh(new THREE.BoxGeometry(2.3, 2.1, 4.2), steel);
    trailer.position.set(0, 1.9, -1.7);
    add(trailer, [0, 1.2, -0.9]);
    add(mkWheel(-1.12, 0.52, 1.75, 0.52, 0.3), [-0.7, 0, 0]);
    add(mkWheel(1.12, 0.52, 1.75, 0.52, 0.3), [0.7, 0, 0]);
    add(mkWheel(-1.12, 0.52, -0.9, 0.52, 0.34), [-0.7, 0, 0]);
    add(mkWheel(1.12, 0.52, -0.9, 0.52, 0.34), [0.7, 0, 0]);
    add(mkWheel(-1.12, 0.52, -2.25, 0.52, 0.34), [-0.7, 0, 0]);
    add(mkWheel(1.12, 0.52, -2.25, 0.52, 0.34), [0.7, 0, 0]);
  } else if (assetId === 'flight') {
    const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.56, 6.2, 24), steel);
    fuselage.rotation.x = Math.PI / 2;
    fuselage.position.set(0, 1.35, 0);
    add(fuselage, [0, 0.5, 0]);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.35, 24), accentCyan);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 1.35, 3.75);
    add(nose, [0, 0.5, 1.3]);
    const wings = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.14, 1.35), bodyPaint);
    wings.position.set(0, 1.2, 0.25);
    add(wings, [0, -0.1, 0]);
    const tailV = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.55, 1.1), bodyPaint);
    tailV.position.set(0, 2.25, -2.5);
    add(tailV, [0, 1.0, -0.6]);
    const tailH = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.1, 0.65), steel);
    tailH.position.set(0, 1.5, -2.65);
    add(tailH, [0, 0.3, -1.0]);
    const podL = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 1.35, 18), darkMetal);
    podL.rotation.x = Math.PI / 2;
    podL.position.set(-1.65, 0.85, 0.45);
    add(podL, [-0.9, -0.6, 0.3]);
    const podR = podL.clone();
    podR.position.set(1.65, 0.85, 0.45);
    add(podR, [0.9, -0.6, 0.3]);
    const gear = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.8, 10), copper);
    gear.position.set(0, 0.52, 2.2);
    add(gear, [0, -0.6, 0]);
  } else if (assetId === 'boat') {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.85, 5.4), darkMetal);
    hull.position.set(0, 0.62, 0);
    add(hull, [0, -0.4, 0]);
    const bow = new THREE.Mesh(new THREE.ConeGeometry(1.4, 1.8, 4), accentRed);
    bow.rotation.x = Math.PI / 2;
    bow.rotation.z = Math.PI / 4;
    bow.position.set(0, 0.65, 3.3);
    add(bow, [0, -0.1, 1.2]);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.14, 5.0), steel);
    deck.position.set(0, 1.12, 0);
    add(deck, [0, 0.35, 0]);
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.15, 1.7), bodyPaint);
    bridge.position.set(0, 1.76, -0.35);
    add(bridge, [0, 1.2, 0]);
    const windows = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.38, 0.9), glass);
    windows.position.set(0, 2.02, 0.18);
    add(windows, [0, 1.4, 0.4]);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.6, 10), copper);
    mast.position.set(0, 3.05, -0.35);
    add(mast, [0, 2.0, 0]);
    const prop = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.16, 6), copper);
    prop.rotation.x = Math.PI / 2;
    prop.position.set(0, 0.42, -2.95);
    add(prop, [0, -0.3, -1.2]);
    const rudder = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.65, 0.48), accentCyan);
    rudder.position.set(0, 0.42, -3.35);
    add(rudder, [0, -0.3, -1.8]);
  } else if (assetId === 'turbocharger') {
    const comp = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.42, 16, 30), steel);
    comp.position.set(-0.65, 1.25, 0);
    comp.rotation.y = Math.PI / 2;
    add(comp, [-1.2, 0, 0]);
    const chra = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1.1, 20), copper);
    chra.rotation.z = Math.PI / 2;
    chra.position.set(0, 1.25, 0);
    add(chra, [0, 0.6, 0]);
    const turb = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.4, 16, 30), darkMetal);
    turb.position.set(0.68, 1.25, 0);
    turb.rotation.y = Math.PI / 2;
    add(turb, [1.2, 0, 0]);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.3, 16), accentCyan);
    shaft.rotation.z = Math.PI / 2;
    shaft.position.set(0, 1.25, 0);
    add(shaft, [0, -0.6, 0]);
  } else if (assetId === 'jet_turbine' || assetId === 'marine_propeller') {
    const isJet = assetId === 'jet_turbine';
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.62, 0.9, 24), isJet ? darkMetal : copper);
    hub.rotation.x = Math.PI / 2;
    hub.position.set(0, 1.45, 0);
    add(hub, [0, 0, -0.8]);
    const count = isJet ? 12 : 5;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2;
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(isJet ? 0.22 : 0.42, isJet ? 1.35 : 1.15, 0.08),
        isJet ? steel : copper
      );
      blade.position.set(Math.cos(ang) * 1.05, 1.45 + Math.sin(ang) * 1.05, 0);
      blade.rotation.z = ang + Math.PI / 2;
      blade.rotation.y = 0.42;
      add(blade, [Math.cos(ang) * 0.9, Math.sin(ang) * 0.9, 0.35]);
    }
  } else if (assetId === 'brake_caliper') {
    const rotor = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 0.22, 32), steel);
    rotor.rotation.x = Math.PI / 2;
    rotor.position.set(0, 1.45, 0);
    add(rotor, [0, 0, -0.9]);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.42, 20), darkMetal);
    hub.rotation.x = Math.PI / 2;
    hub.position.set(0, 1.45, 0.1);
    add(hub, [0, 0, 0.9]);
    const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.1, 0.58), accentRed);
    caliper.position.set(1.25, 1.65, 0.05);
    add(caliper, [1.2, 0.4, 0.4]);
  } else if (assetId === 'motor_stator') {
    const outer = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.35, 16, 32), darkMetal);
    outer.position.set(0, 1.45, 0);
    add(outer, [0, 0.8, 0]);
    const windings = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.22, 16, 32), copper);
    windings.position.set(0, 1.45, 0.28);
    add(windings, [0, 0, 1.1]);
    const rotor = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 1.6, 20), steel);
    rotor.rotation.x = Math.PI / 2;
    rotor.position.set(0, 1.45, 0);
    add(rotor, [0, 0, -1.2]);
  } else if (assetId === 'hydraulic_pump') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.2, 1.6), bodyPaint);
    body.position.set(0, 1.2, 0);
    add(body, [0, 0.7, 0]);
    const swash = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.28, 20), copper);
    swash.rotation.x = Math.PI / 3;
    swash.position.set(0, 1.2, 0.55);
    add(swash, [0, 0, 1.3]);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 2.2, 16), steel);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.set(0, 1.2, 0.7);
    add(shaft, [0, 0, 1.9]);
    const manifold = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.45, 0.55), darkMetal);
    manifold.position.set(0, 1.95, -0.3);
    add(manifold, [0, 1.3, -0.5]);
  } else {
    // Precision Roller Bearing Unit
    const outer = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.26, 18, 36), steel);
    outer.position.set(0, 1.45, 0);
    add(outer, [0, 0, -1.0]);
    const inner = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.22, 16, 32), darkMetal);
    inner.position.set(0, 1.45, 0);
    add(inner, [0, 0, 1.0]);
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2;
      const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.42, 12), copper);
      roller.rotation.x = Math.PI / 2;
      roller.position.set(Math.cos(ang) * 1.02, 1.45 + Math.sin(ang) * 1.02, 0);
      add(roller, [Math.cos(ang) * 0.75, Math.sin(ang) * 0.75, 0]);
    }
  }

  return { group: root, parts };
}

export const GlobalTransportXRWorkspace: React.FC = () => {
  const { apiFetch, pushToast } = useApp();
  const [assets, setAssets] = useState<GlobalXRAsset[]>([]);
  const [modeFilter, setModeFilter] = useState<'ALL' | 'road' | 'air' | 'water' | 'industrial'>('ALL');
  const [selectedId, setSelectedId] = useState<string>('flight');
  const [explode, setExplode] = useState(0);
  const [xray, setXray] = useState(false);
  const [autoRotate, setAutoRotate] = useState(true);
  const [arMode, setArMode] = useState(false);
  const [arNotice, setArNotice] = useState<string | null>(null);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const explodeRef = useRef(explode);
  const rotateRef = useRef(autoRotate);
  explodeRef.current = explode;
  rotateRef.current = autoRotate;

  useEffect(() => {
    void apiFetch<{ assets: GlobalXRAsset[] }>('/api/xr/global-assets')
      .then((res) => setAssets(res.assets))
      .catch((err) => pushToast('error', 'XR Catalog Error', err instanceof Error ? err.message : 'Unable to load assets.'));
  }, [apiFetch, pushToast]);

  const stopAR = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    setArMode(false);
  };

  useEffect(() => () => stopAR(), []);

  const toggleAR = async () => {
    if (arMode) {
      stopAR();
      return;
    }
    setArNotice(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setArNotice('Camera unavailable in this browser context. Showing interactive 3D VR inspection mode.');
      return;
    }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      streamRef.current = s;
      if (videoRef.current) videoRef.current.srcObject = s;
      setArMode(true);
    } catch {
      setArNotice('Camera permission blocked or absent. Continuing in full 3D/VR inspection mode.');
    }
  };

  useEffect(() => {
    const host = mountRef.current;
    if (!host) return;
    const width = host.clientWidth || 720;
    const height = host.clientHeight || 460;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(5.4, 3.6, 6.2);
    camera.lookAt(0, 1.1, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    host.innerHTML = '';
    host.appendChild(renderer.domElement);

    const ambient = new THREE.AmbientLight(0xdbeafe, 0.75);
    const dir = new THREE.DirectionalLight(0xffffff, 1.45);
    dir.position.set(6, 10, 8);
    const rim = new THREE.DirectionalLight(0x00c8e8, 0.65);
    rim.position.set(-7, 4, -6);
    scene.add(ambient, dir, rim);

    const grid = new THREE.GridHelper(16, 16, 0x00c8e8, 0x1e293b);
    grid.position.y = 0;
    scene.add(grid);

    const built = buildCompositeAsset(selectedId, xray);
    scene.add(built.group);

    let dragging = false;
    let lastX = 0;
    let rotY = 0.55;
    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      rotY += (e.clientX - lastX) * 0.01;
      lastX = e.clientX;
    };
    const onUp = () => { dragging = false; };
    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    let last = performance.now();
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (rotateRef.current && !dragging) rotY += dt * 0.35;
      built.group.rotation.y = rotY;
      const ex = explodeRef.current;
      built.parts.forEach((p) => {
        p.obj.position.copy(p.basePos).addScaledVector(p.explodeVec, ex);
      });
      renderer.render(scene, camera);
    };
    tick();

    const onResize = () => {
      if (!host) return;
      const w = host.clientWidth || 720;
      const h = host.clientHeight || 460;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(raf);
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('resize', onResize);
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).geometry) (obj as THREE.Mesh).geometry.dispose();
        const m = (obj as THREE.Mesh).material;
        if (Array.isArray(m)) m.forEach((x) => x.dispose());
        else if (m) m.dispose();
      });
      renderer.dispose();
    };
  }, [selectedId, xray]);

  const filtered = assets.filter((a) => modeFilter === 'ALL' || a.mode === modeFilter);
  const selected = assets.find((a) => a.id === selectedId) || filtered[0] || null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-[#00C8E8]">
            Air · Water · Road · Global Industrial Spare Parts
          </div>
          <h1 className="text-xl font-bold text-[#F8FAFC] mt-0.5">
            Global 3D AR/VR Transport & Spare Parts Inspector
          </h1>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            Inspect cars, bikes, buses, tempos, heavy trucks, commercial flights, marine boats, and global precision spare parts with exploded views, X-Ray, and camera AR overlay.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5 text-xs">
          {[
            { id: 'ALL', label: 'All Modes', icon: Compass },
            { id: 'road', label: 'Road (Car/Bike/Bus/Tempo/Truck)', icon: Car },
            { id: 'air', label: 'Air (Flight)', icon: Plane },
            { id: 'water', label: 'Water (Boat)', icon: Ship },
            { id: 'industrial', label: 'Spare Parts', icon: Wrench },
          ].map((m) => {
            const Icon = m.icon;
            return (
              <button
                key={m.id}
                onClick={() => setModeFilter(m.id as typeof modeFilter)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border cursor-pointer ${
                  modeFilter === m.id
                    ? 'bg-[#00C8E8]/15 border-[#00C8E8] text-[#00C8E8]'
                    : 'bg-[#0F192B] border-slate-800 text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> {m.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        {/* Asset selector */}
        <div className="bg-[#0F192B] border border-slate-800 rounded-lg p-3 space-y-2 max-h-[540px] overflow-y-auto text-xs">
          <div className="text-[10px] font-mono uppercase text-[#64748B] px-1">Select Vehicle or Spare Part ({filtered.length})</div>
          {filtered.map((a) => (
            <button
              key={a.id}
              onClick={() => setSelectedId(a.id)}
              className={`w-full text-left p-2.5 rounded border cursor-pointer ${
                selectedId === a.id
                  ? 'bg-[#00C8E8]/15 border-[#00C8E8] text-[#F8FAFC]'
                  : 'bg-[#0B1220] border-slate-800 text-[#94A3B8] hover:border-slate-600'
              }`}
            >
              <div className="flex items-center justify-between text-[10px] font-mono uppercase">
                <span className="text-[#00C8E8]">{a.mode}</span>
                <span className="text-[#64748B]">{a.category.replace('_', ' ')}</span>
              </div>
              <div className="font-semibold text-[#F8FAFC] mt-0.5">{a.name}</div>
              <div className="text-[10px] text-[#94A3B8]">{a.subtype}</div>
            </button>
          ))}
        </div>

        {/* 3D / AR / VR Viewport */}
        <div className="lg:col-span-2 bg-[#0F192B] border border-slate-800 rounded-lg p-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 flex-wrap">
              <button onClick={() => setXray((v) => !v)} className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded border cursor-pointer ${xray ? 'bg-[#00C8E8] text-[#0B1220] border-[#00C8E8] font-bold' : 'bg-[#0B1220] border-slate-700 text-[#CBD5E1]'}`}>
                <Eye className="w-3.5 h-3.5" /> X-Ray
              </button>
              <button onClick={() => setAutoRotate((v) => !v)} className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded border cursor-pointer ${autoRotate ? 'bg-[#22C55E]/20 border-[#22C55E]/50 text-[#22C55E]' : 'bg-[#0B1220] border-slate-700 text-[#CBD5E1]'}`}>
                <Layers className="w-3.5 h-3.5" /> {autoRotate ? 'Auto-Orbit ON' : 'Orbit Paused'}
              </button>
              <button onClick={() => void toggleAR()} className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded border cursor-pointer ${arMode ? 'bg-[#EF4444]/20 border-[#EF4444] text-[#EF4444]' : 'bg-[#0B1220] border-slate-700 text-[#00C8E8]'}`}>
                <Camera className="w-3.5 h-3.5" /> {arMode ? 'Exit AR Camera' : 'AR Camera Overlay'}
              </button>
            </div>
            <label className="flex items-center gap-2 text-[11px] font-mono text-[#CBD5E1]">
              EXPLODE
              <input type="range" min={0} max={1.5} step={0.05} value={explode} onChange={(e) => setExplode(Number(e.target.value))} className="w-24" />
            </label>
          </div>

          {arNotice && (
            <div className="text-[11px] text-[#F59E0B] bg-[#F59E0B]/10 border border-[#F59E0B]/30 rounded px-2.5 py-1.5">
              {arNotice}
            </div>
          )}

          <div className="relative w-full h-[460px] bg-[#08101D] rounded-lg border border-slate-800 overflow-hidden">
            <video ref={videoRef} autoPlay playsInline muted className={`absolute inset-0 w-full h-full object-cover ${arMode ? 'opacity-65' : 'hidden'}`} />
            <div ref={mountRef} className="relative w-full h-full cursor-grab active:cursor-grabbing" />
            <div className="absolute bottom-2 left-2 px-2 py-1 rounded bg-[#0B1220]/85 border border-slate-700 text-[10px] font-mono text-[#94A3B8]">
              Drag horizontally to rotate · Procedural 3D schematic (VR/AR-ready)
            </div>
          </div>
        </div>

        {/* Subparts & Telemetry */}
        <div className="bg-[#0F192B] border border-slate-800 rounded-lg p-3.5 space-y-3 text-xs max-h-[540px] overflow-y-auto">
          {selected ? (
            <>
              <div>
                <div className="text-[10px] font-mono uppercase text-[#00C8E8]">{selected.mode} · {selected.manufacturer_ref}</div>
                <h2 className="text-sm font-bold text-[#F8FAFC] mt-0.5">{selected.name}</h2>
                <p className="text-[#94A3B8] mt-1 leading-relaxed">{selected.description}</p>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {selected.telemetry_profile.map((tp) => (
                  <div key={tp.label} className="bg-[#0B1220] border border-slate-800 rounded p-2">
                    <div className="text-[10px] font-mono text-[#64748B]">{tp.label}</div>
                    <div className={`font-mono font-bold ${tp.status === 'warning' ? 'text-[#F59E0B]' : tp.status === 'critical' ? 'text-[#EF4444]' : 'text-[#22C55E]'}`}>
                      {tp.value} {tp.unit}
                    </div>
                  </div>
                ))}
              </div>
              <div className="space-y-2">
                <div className="text-[10px] font-mono uppercase text-[#64748B]">Inspectable Sub-Components</div>
                {selected.subparts.map((sp) => (
                  <div key={sp.id} className="bg-[#0B1220] border border-slate-800 rounded p-2.5 space-y-0.5">
                    <div className="font-semibold text-[#F8FAFC]">{sp.name}</div>
                    <div className="text-[11px] text-[#94A3B8]">{sp.function}</div>
                    <div className="text-[10px] text-[#F59E0B]">Risk: {sp.wear_risk}</div>
                    <div className="text-[10px] text-[#22C55E]">Tip: {sp.inspect_tip}</div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="text-[#94A3B8]">Select a vehicle or spare part to inspect.</div>
          )}
        </div>
      </div>
    </div>
  );
};
