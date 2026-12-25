import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Eye,
  Layers,
  Pause,
  Play,
  RotateCcw,
  X,
} from 'lucide-react';
import { Interactive3DArchetype, VisualAssetEntry } from '../../data/visualLibrary';
import { UniversalAssetImage } from './PartIllustration';

interface PartMeta {
  key: string;
  label: string;
  layer: string;
  mesh: THREE.Object3D;
  basePos: THREE.Vector3;
  explodeVec: THREE.Vector3;
}

interface UniversalAssetModalProps {
  asset: VisualAssetEntry | null;
  faultPartKey?: string | null;
  faultLabel?: string | null;
  faultExplanation?: string | null;
  onClose: () => void;
}

function createExtrudedGear(radius: number, teeth: number, thickness: number, mat: THREE.Material): THREE.Mesh {
  const shape = new THREE.Shape();
  const outerR = radius;
  const rootR = radius * 0.84;
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.22;
    const a2 = a0 + step * 0.42;
    const a3 = a0 + step * 0.62;
    const a4 = a0 + step * 0.82;
    if (i === 0) shape.moveTo(Math.cos(a0) * rootR, Math.sin(a0) * rootR);
    else shape.lineTo(Math.cos(a0) * rootR, Math.sin(a0) * rootR);
    shape.lineTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
    shape.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
    shape.lineTo(Math.cos(a3) * rootR, Math.sin(a3) * rootR);
    shape.lineTo(Math.cos(a4) * rootR, Math.sin(a4) * rootR);
  }
  shape.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, radius * 0.26, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: thickness * 0.08,
    bevelSize: radius * 0.025,
    bevelSegments: 2,
  });
  geom.center();
  const m = new THREE.Mesh(geom, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function buildAssembly(archetype: Interactive3DArchetype): {
  root: THREE.Group;
  parts: PartMeta[];
  housing: THREE.Object3D[];
  spinTargets: Array<{ obj: THREE.Object3D; axis: 'x' | 'y' | 'z'; speed: number }>;
} {
  const root = new THREE.Group();
  const parts: PartMeta[] = [];
  const housing: THREE.Object3D[] = [];
  const spinTargets: Array<{ obj: THREE.Object3D; axis: 'x' | 'y' | 'z'; speed: number }> = [];

  const steelMat = () => new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.88, roughness: 0.24 });
  const darkIronMat = () => new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.55, roughness: 0.52 });
  const brassMat = () => new THREE.MeshStandardMaterial({ color: 0xd4a348, metalness: 0.86, roughness: 0.28 });
  const copperMat = () => new THREE.MeshStandardMaterial({ color: 0xc26d38, metalness: 0.85, roughness: 0.3 });
  const blueAccentMat = () => new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.65, roughness: 0.35 });
  const housingMat = () => new THREE.MeshPhysicalMaterial({
    color: 0x475569,
    metalness: 0.52,
    roughness: 0.44,
    transparent: true,
    opacity: 0.92,
  });

  const registerPart = (
    key: string,
    label: string,
    layer: string,
    obj: THREE.Object3D,
    explodeVec: [number, number, number],
    isHousing = false
  ) => {
    obj.userData = { partKey: key, label, layer };
    root.add(obj);
    parts.push({
      key,
      label,
      layer,
      mesh: obj,
      basePos: obj.position.clone(),
      explodeVec: new THREE.Vector3(explodeVec[0], explodeVec[1], explodeVec[2]),
    });
    if (isHousing) housing.push(obj);
  };

  switch (archetype) {
    case 'gearbox': {
      const base = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.4, 2.2), darkIronMat());
      base.position.set(0, -1.1, 0);
      base.receiveShadow = true;
      registerPart('oil_sump', 'Oil Sump & Base', 'Lubrication', base, [0, -1.1, 0]);

      const cover = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.5, 1.9), housingMat());
      cover.position.set(0, 0.1, 0);
      registerPart('housing', 'Split Cast Housing', 'Structural Cover', cover, [0, 1.8, 0], true);

      const gearGroup = new THREE.Group();
      const bigGear = createExtrudedGear(0.95, 22, 0.42, steelMat());
      bigGear.position.set(-0.55, 0, 0);
      const pinion = createExtrudedGear(0.55, 14, 0.42, brassMat());
      pinion.position.set(0.88, 0, 0);
      gearGroup.add(bigGear, pinion);
      registerPart('gear_mesh', 'Helical Gear Mesh', 'Transmission', gearGroup, [0, 0.65, 1.1]);
      spinTargets.push({ obj: bigGear, axis: 'z', speed: 0.7 }, { obj: pinion, axis: 'z', speed: -1.1 });

      const inShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 3.1, 20), steelMat());
      inShaft.rotation.x = Math.PI / 2;
      inShaft.position.set(0.88, 0, 0);
      registerPart('input_shaft', 'Input Pinion Shaft', 'Drive Shaft', inShaft, [0.9, 0, -1.3]);

      const brg = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.11, 14, 28), steelMat());
      brg.position.set(-0.55, 0, 0.78);
      registerPart('rolling_elements', 'Output Taper Bearing', 'Bearings', brg, [-0.8, 0, 1.4]);
      break;
    }
    case 'bearing': {
      const outer = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.24, 22, 48), darkIronMat());
      registerPart('outer_race', 'Outer Bearing Race', 'Housing Interface', outer, [0, 0, -1.2], true);

      const inner = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.2, 20, 40), steelMat());
      registerPart('inner_race', 'Inner Race & Bore', 'Shaft Interface', inner, [0, 0, 1.2]);

      const ballsGroup = new THREE.Group();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const ball = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 18), steelMat());
        ball.position.set(Math.cos(a) * 1.05, Math.sin(a) * 1.05, 0);
        ballsGroup.add(ball);
      }
      registerPart('rolling_elements', 'Chrome Steel Balls (10x)', 'Rolling Elements', ballsGroup, [0, 0, 0]);
      spinTargets.push({ obj: ballsGroup, axis: 'z', speed: 0.9 });

      const cage = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.08, 10, 40), brassMat());
      registerPart('brass_cage', 'Brass Retainer Cage', 'Separator', cage, [0, 1.2, 0.5]);
      spinTargets.push({ obj: cage, axis: 'z', speed: 0.45 });
      break;
    }
    case 'motor': {
      const frame = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 2.5, 28), housingMat());
      body.rotation.z = Math.PI / 2;
      frame.add(body);
      for (let i = 0; i < 10; i++) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.06, 0.28), darkIronMat());
        const a = (i / 10) * Math.PI * 2;
        fin.position.set(0, Math.sin(a) * 1.12, Math.cos(a) * 1.12);
        fin.rotation.x = -a;
        frame.add(fin);
      }
      registerPart('housing', 'Finned Cast Frame', 'Enclosure', frame, [0, 1.4, 0], true);

      const stator = new THREE.Group();
      const c1 = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.16, 16, 36), copperMat());
      c1.rotation.y = Math.PI / 2;
      c1.position.x = -0.68;
      const c2 = c1.clone();
      c2.position.x = 0.68;
      stator.add(c1, c2);
      registerPart('stator_windings', 'Copper Stator Windings', 'Electrical', stator, [0, 0, 1.4]);

      const rotor = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 1.85, 24), steelMat());
      rotor.rotation.z = Math.PI / 2;
      registerPart('rotor', 'Squirrel-Cage Rotor', 'Rotating Core', rotor, [0, -0.6, 0]);
      spinTargets.push({ obj: rotor, axis: 'x', speed: 2.2 });

      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 3.6, 20), steelMat());
      shaft.rotation.z = Math.PI / 2;
      shaft.position.x = 0.45;
      registerPart('drive_shaft', 'Drive Output Shaft', 'Mechanical', shaft, [1.5, 0, 0]);

      const termBox = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.48, 0.72), blueAccentMat());
      termBox.position.set(0, 1.25, 0);
      registerPart('terminal_box', 'Power Terminal Box', 'Electrical I/O', termBox, [0, 2.1, 0]);
      break;
    }
    case 'turbine': {
      const shroud = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.14, 12, 42), housingMat());
      registerPart('shroud', 'Stator Diffuser Shroud', 'Casing', shroud, [0, 0, -1.6], true);

      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.58, 1.2, 24), darkIronMat());
      hub.rotation.x = Math.PI / 2;
      registerPart('rotor_hub', 'Forged Rotor Hub', 'Core Shaft', hub, [0, 0, 0.5]);

      const blades = new THREE.Group();
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.05, 0.08), steelMat());
        b.position.set(Math.cos(a) * 0.88, Math.sin(a) * 0.88, 0);
        b.rotation.z = a - Math.PI / 2;
        b.rotation.y = 0.48;
        blades.add(b);
      }
      registerPart('turbine_blades', 'Airfoil Blade Stage (14x)', 'Impeller', blades, [0, 0, 1.2]);
      spinTargets.push({ obj: blades, axis: 'z', speed: 1.6 });

      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 3.1, 20), steelMat());
      shaft.rotation.x = Math.PI / 2;
      registerPart('shaft', 'Main Turbine Shaft', 'Transmission', shaft, [0, 0, -1.1]);
      break;
    }
    case 'hydraulic_pump': {
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.7, 1.8), housingMat());
      registerPart('housing', 'Cast Steel Pump Body', 'Casing', body, [0, 1.4, 0], true);

      const barrel = new THREE.Group();
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.66, 1.2, 24), brassMat());
      drum.rotation.z = Math.PI / 2;
      barrel.add(drum);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.1, 14), steelMat());
        p.rotation.z = Math.PI / 2;
        p.position.set(0.35, Math.sin(a) * 0.42, Math.cos(a) * 0.42);
        barrel.add(p);
      }
      registerPart('piston_barrel', 'Axial Piston Barrel', 'Displacement', barrel, [-1.2, 0, 0.8]);
      spinTargets.push({ obj: barrel, axis: 'x', speed: 1.4 });

      const manifold = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.5, 1.25), steelMat());
      manifold.position.set(1.55, 0.05, 0);
      registerPart('manifold', 'Proportional Valve Block', 'Hydraulics', manifold, [1.5, 0, 0]);

      const port1 = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.65, 14), blueAccentMat());
      port1.position.set(1.55, 1.0, 0.25);
      registerPart('pressure_ports', 'High-Pressure Port', 'Fluid I/O', port1, [1.5, 1.2, 0.6]);
      break;
    }
    case 'brake_assembly': {
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.48, 1.48, 0.28, 42), steelMat());
      disc.rotation.x = Math.PI / 2;
      registerPart('brake_disc', 'Ventilated Brake Disc', 'Friction Rotor', disc, [-0.5, 0, -0.9]);
      spinTargets.push({ obj: disc, axis: 'z', speed: 0.7 });

      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 0.78, 28), darkIronMat());
      hub.rotation.x = Math.PI / 2;
      registerPart('wheel_hub', 'Forged Wheel Hub', 'Axle Mount', hub, [0, 0, 0.9]);

      const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.45, 0.72), blueAccentMat());
      caliper.position.set(1.25, 0.2, 0);
      registerPart('brake_caliper', 'Dual-Piston Caliper', 'Clamping', caliper, [1.5, 0.4, 0]);

      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.05, 0.48), copperMat());
      pad.position.set(1.0, 0.2, 0);
      registerPart('brake_pads', 'Friction Brake Pads', 'Wear Element', pad, [1.1, 0, 0.85]);
      break;
    }
    case 'silk_reeling': {
      const trough = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.55, 1.55), darkIronMat());
      trough.position.set(0, -0.85, 0);
      registerPart('reeling_basin', 'Heated Cocoon Basin', 'Thermal Bath', trough, [0, -1.0, 0]);

      const frame = new THREE.Mesh(new THREE.BoxGeometry(3.5, 1.5, 0.35), housingMat());
      frame.position.set(0, 0.2, -0.55);
      registerPart('frame', 'Stainless Mill Frame', 'Structure', frame, [0, 0, -1.5], true);

      const rollers = new THREE.Group();
      for (let i = -1; i <= 1; i++) {
        const r = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.85, 22), brassMat());
        r.rotation.z = Math.PI / 2;
        r.position.set(i * 1.12, 0.15, 0.2);
        rollers.add(r);
      }
      registerPart('tension_rollers', 'Heated Brass Tension Rollers', 'Filament Guide', rollers, [0, 0.75, 1.1]);
      spinTargets.push({ obj: rollers, axis: 'x', speed: 1.4 });

      const spools = new THREE.Group();
      for (let i = -1; i <= 1; i++) {
        const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.58, 22), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.1, roughness: 0.65 }));
        sp.rotation.z = Math.PI / 2;
        sp.position.set(i * 1.12, 0.95, 0.05);
        spools.add(sp);
      }
      registerPart('takeup_spools', 'Raw Silk Take-Up Spools', 'Winding', spools, [0, 1.5, 0]);
      break;
    }
    case 'soap_plodder': {
      const hopper = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.42, 1.0, 4), housingMat());
      hopper.rotation.y = Math.PI / 4;
      hopper.position.set(-1.15, 1.05, 0);
      registerPart('hopper', 'Inlet Feed Hopper', 'Feed Stage', hopper, [-0.5, 1.5, 0], true);

      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 2.8, 26), housingMat());
      barrel.rotation.z = Math.PI / 2;
      registerPart('barrel', 'Jacketed Extrusion Barrel', 'Compression', barrel, [0, 0.9, -0.8], true);

      const auger = new THREE.Group();
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 2.6, 18), steelMat());
      core.rotation.z = Math.PI / 2;
      auger.add(core);
      for (let i = 0; i < 6; i++) {
        const fin = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.06, 10, 22), brassMat());
        fin.rotation.y = Math.PI / 2;
        fin.position.x = -1.0 + i * 0.4;
        auger.add(fin);
      }
      registerPart('screw_auger', 'Helical Screw Auger', 'Extrusion', auger, [0, 0, 1.3]);
      spinTargets.push({ obj: auger, axis: 'x', speed: 1.5 });

      const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.58, 0.85, 24), blueAccentMat());
      nose.rotation.z = -Math.PI / 2;
      nose.position.set(1.8, 0, 0);
      registerPart('die_cone', 'Vacuum Nose Cone & Die', 'Forming', nose, [1.5, 0, 0]);
      break;
    }
    case 'robotic_arm': {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.12, 0.48, 28), darkIronMat());
      base.position.set(0, -1.15, 0);
      registerPart('base_turret', 'Swivel Base Turret', 'Base Axis', base, [0, -1.0, 0]);

      const lower = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.85, 0.45), steelMat());
      lower.position.set(0, -0.15, 0);
      lower.rotation.z = -0.22;
      registerPart('lower_arm', 'Lower Articulated Arm', 'Link 2', lower, [-0.7, 0, 0]);

      const elbow = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.65, 22), brassMat());
      elbow.rotation.x = Math.PI / 2;
      elbow.position.set(0.2, 0.72, 0);
      registerPart('elbow_joint', 'Elbow Harmonic Drive', 'Servo Joint', elbow, [0, 0.9, 1.1]);
      spinTargets.push({ obj: elbow, axis: 'z', speed: 0.9 });

      const upper = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.34, 0.34), blueAccentMat());
      upper.position.set(1.0, 0.82, 0);
      registerPart('forearm', 'Forearm & Wrist Link', 'Link 3', upper, [1.1, 0.4, 0]);

      const gripper = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.52, 0.48), steelMat());
      gripper.position.set(1.98, 0.82, 0);
      registerPart('gripper', 'End-Effector Gripper', 'Tooling', gripper, [1.8, 0.4, 0]);
      break;
    }
    case 'valve':
    default: {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 2.2, 24), housingMat());
      body.rotation.z = Math.PI / 2;
      registerPart('housing', 'Flanged Valve Body', 'Pressure Shell', body, [0, -0.7, -0.8], true);

      const plug = new THREE.Mesh(new THREE.SphereGeometry(0.54, 24, 24), brassMat());
      registerPart('valve_seat', 'Ball / Gate Closure Seat', 'Flow Control', plug, [0, 0, 1.2]);

      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.5, 18), steelMat());
      stem.position.set(0, 0.95, 0);
      registerPart('stem', 'Valve Stem & Packing', 'Sealing', stem, [0, 1.0, 0]);

      const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.1, 12, 32), blueAccentMat());
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(0, 1.65, 0);
      registerPart('handwheel', 'Manual / Actuator Wheel', 'Control', wheel, [0, 1.8, 0]);
      spinTargets.push({ obj: wheel, axis: 'y', speed: 0.7 });
      break;
    }
  }

  return { root, parts, housing, spinTargets };
}

export const UniversalAssetModal: React.FC<UniversalAssetModalProps> = ({
  asset,
  faultPartKey,
  faultLabel,
  faultExplanation,
  onClose,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [explode, setExplode] = useState(0.18);
  const [cutaway, setCutaway] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [dockOpen, setDockOpen] = useState(true);
  const [selectedPart, setSelectedPart] = useState<string | null>(faultPartKey || null);
  const [webglFallback, setWebglFallback] = useState(false);

  const explodeTargetRef = useRef(explode);
  explodeTargetRef.current = explode;
  const cutawayRef = useRef(cutaway);
  cutawayRef.current = cutaway;
  const playingRef = useRef(playing);
  playingRef.current = playing;
  const faultRef = useRef(faultPartKey || null);
  faultRef.current = faultPartKey || null;
  const selectedRef = useRef(selectedPart);
  selectedRef.current = selectedPart;

  useEffect(() => {
    setSelectedPart(faultPartKey || null);
  }, [faultPartKey, asset?.id]);

  useEffect(() => {
    if (!asset) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [asset, onClose]);

  useEffect(() => {
    if (!asset || !asset.hasInteractive3D || !asset.archetype3D) return;
    const el = mountRef.current;
    if (!el) return;

    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setWebglFallback(true);
      return;
    }

    let isSoftwareGl = false;
    try {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2') || probe.getContext('webgl');
      if (!gl) {
        setWebglFallback(true);
        return;
      }
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      setWebglFallback(true);
      return;
    }

    setWebglFallback(false);
    const width = el.clientWidth || 840;
    const height = el.clientHeight || 460;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060b14);
    scene.fog = new THREE.FogExp2(0x060b14, 0.045);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(4.8, 2.8, 5.4);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: !isSoftwareGl, powerPreference: 'high-performance' });
    } catch {
      setWebglFallback(true);
      return;
    }
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    // Three-point warm/cool industrial lighting rig
    scene.add(new THREE.HemisphereLight(0xcbe8ff, 0x0f172a, 0.9));
    const key = new THREE.DirectionalLight(0xfff4e6, 2.1);
    key.position.set(6, 9, 5);
    key.castShadow = !isSoftwareGl;
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x00a3ff, 1.15);
    rim.position.set(-6, 3, -5);
    scene.add(rim);

    // Subtle grounded engineering grid
    const grid = new THREE.GridHelper(18, 24, 0x1e3a5f, 0x0f172a);
    grid.position.y = -1.65;
    scene.add(grid);

    const built = buildAssembly(asset.archetype3D);
    scene.add(built.root);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 2.6;
    controls.maxDistance = 12;

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const onPointerDown = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(built.root.children, true);
      if (hits.length > 0) {
        let cur: THREE.Object3D | null = hits[0].object;
        while (cur && !cur.userData?.partKey) cur = cur.parent;
        if (cur?.userData?.partKey) {
          setSelectedPart(String(cur.userData.partKey));
        }
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFallback(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const onResize = () => {
      if (!mountRef.current) return;
      const w = mountRef.current.clientWidth || width;
      const h = mountRef.current.clientHeight || height;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // Pre-allocated scratch helpers (zero GC in render loop)
    const _targetPos = new THREE.Vector3();
    let curExplode = 0.18;
    let rafId = 0;
    let lastT = performance.now();

    const applyHighlight = (part: PartMeta, isFault: boolean, isSel: boolean, pulse: number) => {
      part.mesh.traverse((child) => {
        const mesh = child as THREE.Mesh;
        if (!mesh.isMesh) return;
        const mat = mesh.material as THREE.MeshStandardMaterial;
        if (!mat || !('emissive' in mat)) return;
        if (isFault) {
          mat.emissive.setHex(0xf59e0b);
          mat.emissiveIntensity = 0.35 + 0.35 * pulse;
        } else if (isSel) {
          mat.emissive.setHex(0x00a3ff);
          mat.emissiveIntensity = 0.45;
        } else {
          mat.emissive.setHex(0x000000);
          mat.emissiveIntensity = 0;
        }
      });
    };

    const tick = (now: number) => {
      const dt = Math.min((now - lastT) / 1000, 0.05);
      lastT = now;

      curExplode = THREE.MathUtils.damp(curExplode, explodeTargetRef.current, 6, dt);
      const pulse = 0.5 + 0.5 * Math.sin(now * 0.0045);

      for (const p of built.parts) {
        _targetPos.copy(p.basePos).addScaledVector(p.explodeVec, curExplode);
        p.mesh.position.copy(_targetPos);
        const isFault = Boolean(faultRef.current && p.key === faultRef.current);
        const isSel = Boolean(selectedRef.current && p.key === selectedRef.current);
        applyHighlight(p, isFault, isSel, pulse);
      }

      for (const h of built.housing) {
        h.traverse((child) => {
          const m = child as THREE.Mesh;
          if (!m.isMesh) return;
          const mat = m.material as THREE.MeshPhysicalMaterial;
          if (mat && 'opacity' in mat) {
            mat.opacity = cutawayRef.current ? 0.24 : 0.92;
            mat.depthWrite = !cutawayRef.current;
          }
        });
      }

      if (playingRef.current) {
        for (const s of built.spinTargets) {
          s.obj.rotation[s.axis] += dt * s.speed;
        }
      }

      controls.update();
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      controls.dispose();
      built.root.traverse((child) => {
        const m = child as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        if (m.material) {
          if (Array.isArray(m.material)) m.material.forEach((x) => x.dispose());
          else m.material.dispose();
        }
      });
      envTex.dispose();
      renderer.dispose();
    };
  }, [asset]);

  if (!asset) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#04070D]/90 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`Interactive inspector for ${asset.title}`}
    >
      <div className="relative w-full max-w-6xl rounded-xl border border-slate-800 bg-[#0B1220] overflow-hidden shadow-2xl flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-slate-800/90 px-5 py-3.5 bg-[#0F192B]">
          <div className="min-w-0">
            <div className="text-[11px] font-mono text-[#00C8E8] truncate">
              {asset.category} · {asset.hasInteractive3D ? 'Interactive 3D Assembly' : '2D Reference Schematic'}
            </div>
            <h2 className="text-base sm:text-lg font-bold text-[#F8FAFC] truncate">{asset.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg border border-slate-700 text-[#CBD5E1] hover:border-[#00C8E8] hover:text-[#F8FAFC] transition cursor-pointer shrink-0"
            aria-label="Close inspector"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 min-h-0 overflow-y-auto lg:overflow-hidden">
          {/* Primary 3D Viewport */}
          <div className="lg:col-span-8 relative min-h-[340px] lg:min-h-[500px] bg-[#060B14] border-b lg:border-b-0 lg:border-r border-slate-800">
            {asset.hasInteractive3D && !webglFallback ? (
              <div ref={mountRef} className="w-full h-full min-h-[340px] lg:min-h-[500px]" />
            ) : (
              <div className="p-6 h-full flex flex-col items-center justify-center gap-3">
                <UniversalAssetImage asset={asset} aspectClass="aspect-[16/10] w-full max-w-2xl rounded-lg border border-slate-800" showModeLabel />
                <div className="text-xs text-[#94A3B8] text-center">
                  {asset.hasInteractive3D
                    ? '2D reference shown because WebGL is unavailable or reduced motion is enabled.'
                    : 'No standalone 3D mesh assigned — showing high-resolution 2D engineering reference.'}
                </div>
              </div>
            )}

            {/* Fault notice banner when opened from sensor/fault simulation */}
            {faultLabel && (
              <div className="absolute top-3 left-3 right-3 sm:right-auto sm:max-w-md rounded-lg border border-[#F59E0B]/60 bg-[#0B1220]/95 px-3.5 py-2 text-xs">
                <div className="flex items-center gap-1.5 font-semibold text-[#F59E0B]">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  Fault Highlight: {faultLabel}
                </div>
                {faultExplanation && <p className="text-[#CBD5E1] mt-1 leading-snug">{faultExplanation}</p>}
                <p className="text-[10px] text-[#94A3B8] mt-1">
                  Visual highlight assists inspection — an image alone never confirms a physical fault.
                </p>
              </div>
            )}

            {/* Collapsible Bottom Control Dock (Zero side-panel occlusion) */}
            {asset.hasInteractive3D && !webglFallback && (
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 w-[94%] max-w-xl flex flex-col items-center">
                <button
                  type="button"
                  onClick={() => setDockOpen((v) => !v)}
                  className="mb-1 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-t border border-b-0 border-slate-700 bg-[#0B1220]/95 text-[10px] font-mono text-[#94A3B8] hover:text-[#00C8E8] cursor-pointer"
                >
                  {dockOpen ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
                  {dockOpen ? 'Hide Controls' : 'Show Controls'}
                </button>
                {dockOpen && (
                  <div className="w-full flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-700 bg-[#0B1220]/95 px-3.5 py-2 text-xs">
                    <label className="flex items-center gap-2 text-[#CBD5E1] min-w-[160px] flex-1">
                      <Layers className="w-3.5 h-3.5 text-[#00C8E8] shrink-0" />
                      <span className="font-mono text-[10px] whitespace-nowrap">Explode</span>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.02}
                        value={explode}
                        onChange={(e) => setExplode(Number(e.target.value))}
                        className="w-full accent-[#00C8E8]"
                      />
                    </label>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setCutaway((v) => !v)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border text-[11px] font-medium cursor-pointer transition whitespace-nowrap ${
                          cutaway ? 'border-[#00C8E8] bg-[#00C8E8]/15 text-[#00C8E8]' : 'border-slate-700 text-[#CBD5E1] hover:border-slate-500'
                        }`}
                      >
                        <Eye className="w-3 h-3" />
                        Cutaway
                      </button>
                      <button
                        type="button"
                        onClick={() => setPlaying((v) => !v)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-700 text-[#CBD5E1] hover:border-[#00C8E8] text-[11px] cursor-pointer whitespace-nowrap"
                      >
                        {playing ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                        {playing ? 'Pause' : 'Play'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setExplode(0);
                          setCutaway(false);
                          setSelectedPart(null);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-700 text-[#94A3B8] hover:text-[#F8FAFC] text-[11px] cursor-pointer"
                        title="Reset assembly"
                      >
                        <RotateCcw className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Engineering Specifications Sidebar */}
          <div className="lg:col-span-4 p-5 space-y-5 overflow-y-auto text-xs bg-[#0B1220]">
            {asset.photoUrl && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-mono text-[#94A3B8]">Reference Photography (2D)</div>
                <UniversalAssetImage asset={asset} aspectClass="aspect-[16/10] rounded-lg border border-slate-800" showModeLabel={false} />
              </div>
            )}

            <div className="space-y-2">
              <div className="text-[11px] font-mono text-[#00C8E8]">Technical Specifications</div>
              <ul className="space-y-1 text-[#CBD5E1]">
                {asset.specs.map((sp) => (
                  <li key={sp} className="border-b border-slate-800/70 pb-1 last:border-0">
                    {sp}
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-mono text-[#00C8E8]">Internal Components ({asset.components.length})</div>
              <div className="space-y-1">
                {asset.components.map((comp) => (
                  <div key={comp} className="flex items-center justify-between py-1 border-b border-slate-800/60 last:border-0 text-[#E2E8F0]">
                    <span>{comp}</span>
                    {selectedPart && comp.toLowerCase().includes(selectedPart.split('_')[0]) && (
                      <span className="text-[10px] font-mono text-[#F59E0B]">Selected</span>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-mono text-[#00C8E8]">Associated Sensor Locations</div>
              <div className="space-y-1 text-[#94A3B8]">
                {asset.sensors.map((s) => (
                  <div key={s}>{s}</div>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-mono text-[#F59E0B]">Common Fault Modes</div>
              <div className="space-y-1 text-[#CBD5E1]">
                {asset.commonFaults.map((f) => (
                  <div key={f}>{f}</div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
