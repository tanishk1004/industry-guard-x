import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ArrowLeft,
  ChevronRight,
  Cpu,
  RotateCcw,
} from 'lucide-react';

interface IntroPartSpec {
  id: string;
  name: string;
  category: string;
  description: string;
  specLine: string;
  accent: number;
  basePos: [number, number, number];
}

const INTRO_PARTS: IntroPartSpec[] = [
  {
    id: 'gearbox',
    name: 'Industrial Gearbox',
    category: 'Power Transmission',
    description: 'Precision-cut helical reduction stage converting high-speed motor torque into smooth, reliable industrial drive force.',
    specLine: 'Helical · Hardened Alloy · High-Torque Stage',
    accent: 0x00c8e8,
    basePos: [-6.4, 2.3, 1.8],
  },
  {
    id: 'electric_motor',
    name: 'Electric Motor',
    category: 'Primary Drive',
    description: 'Finned three-phase stator and balanced rotor assembly delivering continuous mechanical power across factories and transit.',
    specLine: '3-Phase IE3/IE4 · Finned Cast Frame',
    accent: 0x00a3ff,
    basePos: [6.4, 2.2, 1.6],
  },
  {
    id: 'ball_bearing',
    name: 'Ball Bearing',
    category: 'Precision Motion',
    description: 'Hardened inner and outer raceways carrying low-friction steel rolling elements that keep shafts spinning silently under load.',
    specLine: 'AISI 52100 · Deep-Groove Low-Friction',
    accent: 0xcbd5e1,
    basePos: [-7.2, -1.3, 2.8],
  },
  {
    id: 'turbine',
    name: 'Turbine Rotor',
    category: 'Energy & Aviation',
    description: 'Balanced airfoil bladed hub engineered for extreme rotational velocity, thermal endurance, and aerodynamic efficiency.',
    specLine: 'Multi-Blade Hub · Balanced Dynamic Assembly',
    accent: 0x38bdf8,
    basePos: [7.1, -1.2, 2.4],
  },
  {
    id: 'hydraulic_pump',
    name: 'Hydraulic Pump',
    category: 'Fluid Power',
    description: 'High-pressure axial fluid manifold converting mechanical rotation into controlled hydraulic force for presses and heavy rigs.',
    specLine: 'High-Pressure Manifold · Precision Seals',
    accent: 0x0ea5e9,
    basePos: [-4.6, -2.9, 3.6],
  },
  {
    id: 'piston',
    name: 'Piston Assembly',
    category: 'Reciprocating Core',
    description: 'Forged crown, compression rings, wrist pin, and connecting rod turning thermal expansion into dependable linear stroke.',
    specLine: 'Forged Crown · Triple Ring Pack',
    accent: 0xf59e0b,
    basePos: [4.6, -2.8, 3.4],
  },
  {
    id: 'robot_arm',
    name: 'Industrial Robotic Arm',
    category: 'Autonomous Automation',
    description: 'Articulated multi-axis servo manipulator performing repeatable welding, inspection, assembly, and material handling.',
    specLine: '6-Axis Articulated · Servo Precision',
    accent: 0xf59e0b,
    basePos: [-5.1, 3.7, -2.2],
  },
  {
    id: 'conveyor_drive',
    name: 'Conveyor Drive Assembly',
    category: 'Material Flow',
    description: 'Driven drum pulley, pillow-block bearings, and tensioned belt path linking entire production floors into one rhythm.',
    specLine: 'Head Drive Drum · Continuous Duty',
    accent: 0x22c55e,
    basePos: [5.2, 3.6, -2.1],
  },
];

const MACHINE_PART_QUOTES: Array<{ headline: string; text: string; theme: string }> = [
  {
    headline: 'No gear, no grid. No bearing, no flight.',
    text: 'Precision machine parts silently move every city, factory, hospital, and highway in today’s world.',
    theme: 'BACKBONE OF TODAY',
  },
  {
    headline: 'One micron changes everything.',
    text: 'A single microscopic flaw inside a steel bearing decides whether a production line powers forward or stands still.',
    theme: 'PRECISION',
  },
  {
    headline: 'Big industry never fails all at once.',
    text: 'It starts with one overlooked valve, seal, or gear tooth—catching it early keeps the world running.',
    theme: 'FORESIGHT',
  },
  {
    headline: 'Behind every modern comfort is a spare part.',
    text: 'From morning power and clean water to high-speed rail and cargo ships, engineered parts make daily life possible.',
    theme: 'CONTINUITY',
  },
  {
    headline: 'Machines don’t run on luck—they run on intelligence.',
    text: 'Pairing real-world components with sensors and 3D digital twins turns emergency repairs into calm control.',
    theme: 'INTELLIGENCE',
  },
];

// Create a subtle procedural brushed-metal bump/roughness texture with zero external network fetches
function createBrushedMetalTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y++) {
      const shade = 108 + Math.floor(Math.sin(y * 1.7) * 18 + (Math.random() - 0.5) * 28);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(0, y, 256, 1);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// Build a genuine extruded toothed industrial gear
function createGearMesh(
  outerRadius: number,
  innerRadius: number,
  teeth: number,
  depth: number,
  material: THREE.Material
): THREE.Mesh {
  const shape = new THREE.Shape();
  const rootR = outerRadius - outerRadius * 0.14;
  const step = (Math.PI * 2) / teeth;

  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.18;
    const a2 = a0 + step * 0.34;
    const a3 = a0 + step * 0.62;
    const a4 = a0 + step * 0.78;
    if (i === 0) shape.moveTo(Math.cos(a0) * rootR, Math.sin(a0) * rootR);
    else shape.lineTo(Math.cos(a0) * rootR, Math.sin(a0) * rootR);
    shape.lineTo(Math.cos(a1) * rootR, Math.sin(a1) * rootR);
    shape.lineTo(Math.cos(a2) * outerRadius, Math.sin(a2) * outerRadius);
    shape.lineTo(Math.cos(a3) * outerRadius, Math.sin(a3) * outerRadius);
    shape.lineTo(Math.cos(a4) * rootR, Math.sin(a4) * rootR);
  }
  shape.closePath();

  const hole = new THREE.Path();
  hole.absarc(0, 0, innerRadius, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 2,
    curveSegments: 12,
  });
  geo.center();
  return new THREE.Mesh(geo, material);
}

// Build authentic procedural 3D sub-assemblies for each selectable floating spare part
function buildPartAssembly(
  id: string,
  metalMat: THREE.Material,
  darkMat: THREE.Material,
  accentMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();

  if (id === 'gearbox') {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.0, 0.9), darkMat);
    const gear1 = createGearMesh(0.45, 0.14, 12, 0.25, metalMat);
    gear1.position.set(-0.28, 0.05, 0.5);
    const gear2 = createGearMesh(0.32, 0.1, 9, 0.25, accentMat);
    gear2.position.set(0.38, -0.08, 0.5);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.2, 16), metalMat);
    shaft.rotation.z = Math.PI / 2;
    g.add(housing, gear1, gear2, shaft);
  } else if (id === 'electric_motor') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.5, 24), darkMat);
    body.rotation.z = Math.PI / 2;
    g.add(body);
    for (let i = -3; i <= 3; i++) {
      const fin = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.06, 24), metalMat);
      fin.rotation.z = Math.PI / 2;
      fin.position.x = i * 0.18;
      g.add(fin);
    }
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.3, 16), metalMat);
    shaft.rotation.z = Math.PI / 2;
    const jbox = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.35, 0.4), accentMat);
    jbox.position.set(0, 0.68, 0);
    g.add(shaft, jbox);
  } else if (id === 'ball_bearing') {
    const outer = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.14, 14, 36), metalMat);
    const inner = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.11, 14, 32), darkMat);
    g.add(outer, inner);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 14), accentMat);
      ball.position.set(Math.cos(a) * 0.585, Math.sin(a) * 0.585, 0);
      g.add(ball);
    }
  } else if (id === 'turbine') {
    const hub = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.9, 20), accentMat);
    hub.rotation.x = Math.PI / 2;
    g.add(hub);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.06, 10, 32), darkMat);
    g.add(ring);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.68, 0.04), metalMat);
      blade.position.set(Math.cos(a) * 0.52, Math.sin(a) * 0.52, 0);
      blade.rotation.z = a - Math.PI / 2;
      blade.rotation.y = 0.45;
      g.add(blade);
    }
  } else if (id === 'hydraulic_pump') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.52, 1.15, 20), metalMat);
    body.rotation.z = Math.PI / 2;
    const flange = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.15, 1.15), darkMat);
    flange.position.x = -0.62;
    const port1 = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.48, 12), accentMat);
    port1.position.set(0.15, 0.58, 0.18);
    const port2 = port1.clone();
    port2.position.set(0.15, 0.58, -0.18);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.9, 12), metalMat);
    shaft.rotation.z = Math.PI / 2;
    shaft.position.x = -0.9;
    g.add(body, flange, port1, port2, shaft);
  } else if (id === 'piston') {
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.68, 24), metalMat);
    crown.position.y = 0.35;
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.49, 0.025, 8, 28), i === 0 ? accentMat : darkMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.56 - i * 0.11;
      g.add(ring);
    }
    const rod = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.05, 0.14), metalMat);
    rod.position.y = -0.35;
    const bigEnd = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.07, 10, 20), darkMat);
    bigEnd.position.y = -0.85;
    g.add(crown, rod, bigEnd);
  } else if (id === 'robot_arm') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.3, 18), darkMat);
    base.position.y = -0.55;
    const arm1 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.95, 0.22), accentMat);
    arm1.position.set(0, -0.05, 0);
    arm1.rotation.z = -0.35;
    const joint = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 14), metalMat);
    joint.position.set(0.16, 0.38, 0);
    const arm2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.8, 0.16), metalMat);
    arm2.position.set(0.5, 0.55, 0);
    arm2.rotation.z = -1.15;
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, 0.12), darkMat);
    grip.position.set(0.92, 0.72, 0);
    g.add(base, arm1, joint, arm2, grip);
  } else {
    // conveyor_drive
    const drum1 = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.9, 18), metalMat);
    drum1.rotation.x = Math.PI / 2;
    drum1.position.x = -0.6;
    const drum2 = drum1.clone();
    drum2.position.x = 0.6;
    const belt = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.08, 0.86), darkMat);
    belt.position.y = 0.27;
    const beltBot = belt.clone();
    beltBot.position.y = -0.27;
    const drive = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.45, 16), accentMat);
    drive.rotation.x = Math.PI / 2;
    drive.position.set(-0.6, 0, 0.68);
    g.add(drum1, drum2, belt, beltBot, drive);
  }

  return g;
}

function disposeTree(root: THREE.Object3D) {
  root.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
    if (m.material) {
      if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
      else m.material.dispose();
    }
  });
}

export const CinematicIntroScreen: React.FC<{ onEnter: () => void }> = ({ onEnter }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [initStep, setInitStep] = useState<string>('INITIALISING INDUSTRIAL INTELLIGENCE...');
  const [sceneReady, setSceneReady] = useState<boolean>(false);
  const [fallbackMode, setFallbackMode] = useState<boolean>(false);
  const [exiting, setExiting] = useState<boolean>(false);
  const [quoteIdx, setQuoteIdx] = useState<number>(0);
  const [selectedPartId, setSelectedPartId] = useState<string | null>(null);

  const selectedRef = useRef<string | null>(null);
  const exitingRef = useRef<boolean>(false);
  const inspectOrbitRef = useRef({ yaw: 0.4, pitch: 0.2, zoom: 1.0, drag: false, lx: 0, ly: 0 });

  useEffect(() => {
    selectedRef.current = selectedPartId;
    inspectOrbitRef.current = { yaw: 0.35, pitch: 0.18, zoom: 1.0, drag: false, lx: 0, ly: 0 };
  }, [selectedPartId]);

  useEffect(() => {
    exitingRef.current = exiting;
  }, [exiting]);

  // Rotate inspiring machine-part quotes smoothly
  useEffect(() => {
    const id = window.setInterval(() => {
      setQuoteIdx((prev) => (prev + 1) % MACHINE_PART_QUOTES.length);
    }, 5200);
    return () => clearInterval(id);
  }, []);

  const triggerEnter = useCallback(() => {
    if (exitingRef.current) return;
    setSelectedPartId(null);
    setExiting(true);
    window.setTimeout(() => {
      onEnter();
    }, 880);
  }, [onEnter]);

  // Keyboard accessibility: Enter to proceed, Escape to skip / close part inspector
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (selectedRef.current) setSelectedPartId(null);
        else triggerEnter();
      } else if (e.key === 'Enter' && !selectedRef.current) {
        triggerEnter();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [triggerEnter]);

  // Three.js Cinematic Hero Scene
  useEffect(() => {
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      setFallbackMode(true);
      setSceneReady(true);
      return;
    }

    const container = mountRef.current;
    if (!container) return;

    let isSoftwareGl = false;
    try {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2') || probe.getContext('webgl');
      if (!gl) {
        setFallbackMode(true);
        setSceneReady(true);
        return;
      }
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      setFallbackMode(true);
      setSceneReady(true);
      return;
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: !isSoftwareGl, powerPreference: 'high-performance' });
    } catch {
      setFallbackMode(true);
      setSceneReady(true);
      return;
    }

    setInitStep('ASSEMBLING BRUSHED-METAL GEAR CORE...');
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setSize(w, h);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.22;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setFallbackMode(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x04070d);
    scene.fog = new THREE.FogExp2(0x04070d, 0.032);

    // Studio PBR environment reflections so brushed steel & graphite gears gleam authentically
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 140);
    camera.position.set(0, 1.4, 22);

    // Cinematic Lighting (electric blue rim, crisp silver key, subtle amber bounce)
    scene.add(new THREE.HemisphereLight(0x93c5fd, 0x090f1d, 0.6));
    const keyLight = new THREE.DirectionalLight(0xe2e8f0, 2.1);
    keyLight.position.set(10, 14, 14);
    keyLight.castShadow = true;
    scene.add(keyLight);
    const blueRim = new THREE.DirectionalLight(0x00a3ff, 1.9);
    blueRim.position.set(-14, 6, -8);
    scene.add(blueRim);
    const cyanBack = new THREE.PointLight(0x00c8e8, 2.2, 34);
    cyanBack.position.set(0, 0, -4);
    scene.add(cyanBack);
    const amberAccent = new THREE.PointLight(0xf59e0b, 1.2, 22);
    amberAccent.position.set(6, -4, 6);
    scene.add(amberAccent);

    const brushedTex = createBrushedMetalTexture();
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      metalness: 0.88,
      roughness: 0.24,
      bumpMap: brushedTex,
      bumpScale: 0.03,
    });
    const graphiteMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.78,
      roughness: 0.38,
      bumpMap: brushedTex,
      bumpScale: 0.025,
    });
    const electricBlueMat = new THREE.MeshStandardMaterial({
      color: 0x00a3ff,
      emissive: 0x0088ee,
      emissiveIntensity: 0.55,
      metalness: 0.65,
      roughness: 0.2,
    });

    // Subtle futuristic factory floor plane
    const grid = new THREE.GridHelper(60, 48, 0x004e7c, 0x0d1b2f);
    grid.position.y = -6.2;
    scene.add(grid);

    // Central Hero Gear Assembly
    const heroAssembly = new THREE.Group();
    heroAssembly.position.set(0, 0.2, -5.2);
    const mainGear = createGearMesh(4.2, 2.4, 24, 0.65, graphiteMat);
    const innerRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.55, 0.14, 16, 48),
      steelMat
    );
    const energyRing = new THREE.Mesh(
      new THREE.TorusGeometry(4.75, 0.04, 10, 80),
      electricBlueMat
    );
    const energyRing2 = new THREE.Mesh(
      new THREE.TorusGeometry(5.55, 0.028, 8, 96),
      new THREE.MeshBasicMaterial({ color: 0x00c8e8, transparent: true, opacity: 0.45 })
    );
    energyRing2.rotation.x = Math.PI * 0.22;

    const satGearA = createGearMesh(1.65, 0.65, 14, 0.48, steelMat);
    satGearA.position.set(-5.3, -1.6, 0.4);
    const satGearB = createGearMesh(1.35, 0.5, 12, 0.48, steelMat);
    satGearB.position.set(5.1, 1.8, 0.35);
    const satGearC = createGearMesh(1.0, 0.38, 10, 0.42, graphiteMat);
    satGearC.position.set(3.4, -3.5, 0.6);

    heroAssembly.add(mainGear, innerRing, energyRing, energyRing2, satGearA, satGearB, satGearC);
    scene.add(heroAssembly);

    // Flanking Articulated Background Industrial Robotic Arms
    const buildBgRobot = (side: -1 | 1) => {
      const base = new THREE.Group();
      base.position.set(side * 10.6, -5.8, -7.8);
      const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.25, 1.2, 20), graphiteMat);
      pedestal.position.y = 0.6;
      const shoulder = new THREE.Group();
      shoulder.position.y = 1.4;
      const lowerArm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 3.8, 0.55), steelMat);
      lowerArm.position.y = 1.9;
      const joint = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.8, 18), electricBlueMat);
      joint.rotation.z = Math.PI / 2;
      joint.position.y = 3.8;
      const elbow = new THREE.Group();
      elbow.position.y = 3.8;
      const upperArm = new THREE.Mesh(new THREE.BoxGeometry(0.4, 3.1, 0.4), graphiteMat);
      upperArm.position.set(-side * 1.4, 0.5, 0);
      upperArm.rotation.z = side * 1.2;
      elbow.add(upperArm);
      shoulder.add(lowerArm, joint, elbow);
      base.add(pedestal, shoulder);
      scene.add(base);
      return { base, shoulder, elbow };
    };
    const bgRobotL = buildBgRobot(-1);
    const bgRobotR = buildBgRobot(1);

    // Glowing holographic circuit connection lines linking core to spare parts
    const circuitLineMat = new THREE.LineBasicMaterial({
      color: 0x00a3ff,
      transparent: true,
      opacity: 0.24,
    });
    const circuitLineGeos: THREE.BufferGeometry[] = [];
    INTRO_PARTS.forEach((spec) => {
      const pts = [
        new THREE.Vector3(0, 0.2, -5.2),
        new THREE.Vector3(spec.basePos[0] * 0.5, spec.basePos[1] * 0.6, -1.6),
        new THREE.Vector3(...spec.basePos),
      ];
      const curve = new THREE.QuadraticBezierCurve3(pts[0], pts[1], pts[2]);
      const geo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(18));
      circuitLineGeos.push(geo);
      scene.add(new THREE.Line(geo, circuitLineMat));
    });

    // Holographic vertical scanning ring
    const scanRing = new THREE.Mesh(
      new THREE.TorusGeometry(6.4, 0.025, 8, 96),
      new THREE.MeshBasicMaterial({ color: 0x00c8e8, transparent: true, opacity: 0.35 })
    );
    scanRing.rotation.x = Math.PI / 2;
    scene.add(scanRing);

    // Digital Data Particles & subtle circuit connections
    const particleCount = 340;
    const pPos = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      pPos[i * 3] = (Math.random() - 0.5) * 32;
      pPos[i * 3 + 1] = (Math.random() - 0.5) * 18;
      pPos[i * 3 + 2] = (Math.random() - 0.5) * 20 - 3;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    const particles = new THREE.Points(
      pGeo,
      new THREE.PointsMaterial({ color: 0x38bdf8, size: 0.085, transparent: true, opacity: 0.72 })
    );
    scene.add(particles);

    setInitStep('MOUNTING INTERACTIVE SPARE PARTS...');
    // 8 Interactive Floating 3D Machine Spare Parts
    const partNodes: Array<{
      spec: IntroPartSpec;
      group: THREE.Group;
      basePos: THREE.Vector3;
      hitMesh: THREE.Mesh;
      phase: number;
    }> = [];
    const hitTargets: THREE.Mesh[] = [];

    INTRO_PARTS.forEach((spec, idx) => {
      const aMat = new THREE.MeshStandardMaterial({
        color: spec.accent,
        emissive: spec.accent,
        emissiveIntensity: 0.25,
        metalness: 0.65,
        roughness: 0.28,
      });
      const grp = buildPartAssembly(spec.id, steelMat, graphiteMat, aMat);
      grp.position.set(...spec.basePos);
      grp.scale.setScalar(0.88);
      const hitMesh = new THREE.Mesh(
        new THREE.SphereGeometry(1.15, 10, 10),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitMesh.userData = { partId: spec.id };
      grp.add(hitMesh);
      hitTargets.push(hitMesh);
      scene.add(grp);
      partNodes.push({
        spec,
        group: grp,
        basePos: new THREE.Vector3(...spec.basePos),
        hitMesh,
        phase: idx * 0.9,
      });
    });

    // Pointer / Orbit / Click raycast
    const ray = new THREE.Raycaster();
    const ptr = new THREE.Vector2();
    const mouseParallax = { x: 0, y: 0 };
    const dom = renderer.domElement;

    const onMoveGlobal = (e: PointerEvent) => {
      mouseParallax.x = (e.clientX / window.innerWidth - 0.5) * 2;
      mouseParallax.y = (e.clientY / window.innerHeight - 0.5) * 2;
      if (inspectOrbitRef.current.drag && selectedRef.current) {
        inspectOrbitRef.current.yaw += (e.clientX - inspectOrbitRef.current.lx) * 0.01;
        inspectOrbitRef.current.pitch += (e.clientY - inspectOrbitRef.current.ly) * 0.01;
        inspectOrbitRef.current.lx = e.clientX;
        inspectOrbitRef.current.ly = e.clientY;
      }
    };
    const onDown = (e: PointerEvent) => {
      inspectOrbitRef.current.drag = true;
      inspectOrbitRef.current.lx = e.clientX;
      inspectOrbitRef.current.ly = e.clientY;
    };
    const onUp = () => { inspectOrbitRef.current.drag = false; };
    const onWheel = (e: WheelEvent) => {
      if (!selectedRef.current) return;
      e.preventDefault();
      inspectOrbitRef.current.zoom = Math.max(0.65, Math.min(1.65, inspectOrbitRef.current.zoom - e.deltaY * 0.001));
    };
    const onClick = (e: MouseEvent) => {
      if (selectedRef.current || exitingRef.current) return;
      const rect = dom.getBoundingClientRect();
      ptr.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      ptr.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      ray.setFromCamera(ptr, camera);
      const hit = ray.intersectObjects(hitTargets, false)[0];
      if (hit?.object?.userData?.partId) {
        setSelectedPartId(hit.object.userData.partId as string);
      }
    };
    const onResize = () => {
      const nw = container.clientWidth || window.innerWidth;
      const nh = container.clientHeight || window.innerHeight;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };

    window.addEventListener('pointermove', onMoveGlobal);
    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);
    dom.addEventListener('wheel', onWheel, { passive: false });
    dom.addEventListener('click', onClick);
    window.addEventListener('resize', onResize);

    setSceneReady(true);

    let raf = 0;
    const t0 = performance.now();
    let exitProgress = 0;
    const targetCamPos = new THREE.Vector3();
    const targetLookAt = new THREE.Vector3();

    const animate = (now: number) => {
      raf = requestAnimationFrame(animate);
      const t = (now - t0) * 0.001;

      if (exitingRef.current) {
        exitProgress = Math.min(1, exitProgress + 0.032);
      }

      // Smooth cinematic opening dolly-in from z=22 -> z=13.2
      const introEase = 1 - Math.pow(1 - Math.min(1, t / 2.2), 3);
      const baseCamZ = 22 - introEase * 8.8 - exitProgress * 6.5;

      const selId = selectedRef.current;
      const selNode = selId ? partNodes.find((n) => n.spec.id === selId) : null;

      // Rotate hero gears & holographic scanning ring
      const gearSpeed = exitingRef.current ? 1.8 : 0.16;
      mainGear.rotation.z = t * gearSpeed;
      satGearA.rotation.z = -t * gearSpeed * 1.72;
      satGearB.rotation.z = -t * gearSpeed * 2.0;
      satGearC.rotation.z = t * gearSpeed * 2.4;
      energyRing.rotation.z = -t * 0.12;
      energyRing2.rotation.y = t * 0.18;
      scanRing.position.y = Math.sin(t * 0.7) * 4.5;
      particles.rotation.y = t * 0.025;
      // Smooth flanking robotic arm articulation
      bgRobotL.shoulder.rotation.z = -0.25 + Math.sin(t * 0.65) * 0.18;
      bgRobotL.elbow.rotation.z = Math.cos(t * 0.9) * 0.22;
      bgRobotR.shoulder.rotation.z = 0.25 - Math.sin(t * 0.65 + 1.1) * 0.18;
      bgRobotR.elbow.rotation.z = -Math.cos(t * 0.9 + 1.1) * 0.22;
      circuitLineMat.opacity = selNode ? 0.08 : (0.2 + Math.sin(t * 1.4) * 0.08) * (1 - exitProgress);

      // Floating & exit outward dispersal of spare parts
      partNodes.forEach((n) => {
        const isSel = selNode?.spec.id === n.spec.id;
        if (isSel) {
          n.group.position.lerp(new THREE.Vector3(0, 0.15, 7.6), 0.1);
          n.group.rotation.y += (inspectOrbitRef.current.yaw - n.group.rotation.y) * 0.15;
          n.group.rotation.x += (inspectOrbitRef.current.pitch - n.group.rotation.x) * 0.15;
          n.group.scale.lerp(new THREE.Vector3().setScalar(1.65 * inspectOrbitRef.current.zoom), 0.1);
        } else {
          const outMult = 1 + exitProgress * 2.6;
          const floatY = Math.sin(t * 1.1 + n.phase) * 0.28;
          const dest = new THREE.Vector3(
            n.basePos.x * outMult,
            n.basePos.y * outMult + floatY,
            n.basePos.z + (selNode ? -4 : 0)
          );
          n.group.position.lerp(dest, 0.08);
          n.group.rotation.y = t * 0.38 + n.phase;
          n.group.rotation.x = Math.sin(t * 0.45 + n.phase) * 0.18;
          n.group.scale.lerp(new THREE.Vector3().setScalar(selNode ? 0.55 : 0.88), 0.08);
        }
      });

      if (selNode) {
        targetCamPos.set(0, 0.2, 12.2);
        targetLookAt.set(0, 0.15, 7.6);
      } else {
        targetCamPos.set(mouseParallax.x * 1.2, 0.8 - mouseParallax.y * 0.7, baseCamZ);
        targetLookAt.set(0, 0.2, -2);
      }
      camera.position.lerp(targetCamPos, 0.06);
      camera.lookAt(targetLookAt);

      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMoveGlobal);
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      dom.removeEventListener('wheel', onWheel);
      dom.removeEventListener('click', onClick);
      dom.removeEventListener('webglcontextlost', onContextLost);
      window.removeEventListener('resize', onResize);
      circuitLineGeos.forEach((g) => g.dispose());
      circuitLineMat.dispose();
      brushedTex.dispose();
      envTex.dispose();
      disposeTree(scene);
      renderer.dispose();
    };
  }, []);

  const selectedPart = INTRO_PARTS.find((p) => p.id === selectedPartId) || null;
  const activeQuote = MACHINE_PART_QUOTES[quoteIdx];

  return (
    <div
      className={`fixed inset-0 z-[100] bg-[#04070D] text-[#F8FAFC] overflow-hidden select-none transition-opacity duration-700 ${
        exiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      role="dialog"
      aria-label="INDUSTRIAL-GUARD X Cinematic Introduction"
    >
      {/* 3D Canvas Layer */}
      {!fallbackMode && (
        <div
          ref={mountRef}
          className={`absolute inset-0 w-full h-full ${selectedPart ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'}`}
        />
      )}

      {/* Static fallback gradient & geometric emblem if WebGL / Reduced Motion */}
      {fallbackMode && (
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(0,163,255,0.16),rgba(4,7,13,0.98)_65%)]" />
      )}

      {/* Subtle cinematic vignette & ambient scan */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_32%,rgba(4,7,13,0.82)_100%)]" />
      <div className="pointer-events-none absolute inset-y-0 w-40 bg-gradient-to-r from-transparent via-[#00A3FF]/10 to-transparent igx-beam-horiz" />

      {/* Exit blue scanning sweep */}
      {exiting && (
        <div className="pointer-events-none fixed inset-x-0 top-0 h-24 bg-gradient-to-b from-transparent via-[#00C8E8]/60 to-transparent igx-scan-sweep z-50" />
      )}

      {/* Loading Indicator (only briefly before first Three.js frame) */}
      {!sceneReady && (
        <div className="absolute inset-0 z-40 bg-[#04070D] flex flex-col items-center justify-center gap-3">
          <Cpu className="w-7 h-7 text-[#00A3FF] animate-pulse" />
          <div className="text-xs font-mono tracking-[0.26em] text-[#00C8E8]">{initStep}</div>
        </div>
      )}

      {/* Top Navigation Bar */}
      <header className="relative z-20 flex items-center justify-between px-6 sm:px-10 pt-6">
        <div className="flex items-center gap-2.5 text-[11px] font-mono tracking-[0.22em] text-[#94A3B8]">
          <span className="w-2 h-2 rounded-sm bg-[#00A3FF] shadow-[0_0_10px_#00A3FF]" />
          <span className="text-[#E2E8F0]">IGX</span>
          <span className="hidden sm:inline opacity-60">· GLOBAL DIGITAL TWIN PLATFORM</span>
        </div>
        <button
          onClick={triggerEnter}
          className="px-3.5 py-1.5 rounded border border-slate-700/80 bg-[#0B1220]/70 backdrop-blur-sm text-[11px] font-mono tracking-wider text-[#CBD5E1] hover:border-[#00C8E8] hover:text-[#00C8E8] transition cursor-pointer"
        >
          Skip Intro
        </button>
      </header>

      {/* Center Hero Title Reveal (fades gracefully when inspecting a 3D part) */}
      {!selectedPart && (
        <div className="relative z-20 h-[calc(100vh-195px)] flex flex-col items-center justify-center text-center px-4 pointer-events-none">
          <div className="space-y-4 max-w-4xl pointer-events-auto">
            <div className="text-[11px] font-mono tracking-[0.28em] text-[#38BDF8] uppercase">
              Global Industrial Intelligence & Autonomous Fault Management
            </div>

            <h1 className="text-4xl sm:text-6xl lg:text-7xl font-extrabold tracking-[0.06em] leading-none bg-gradient-to-b from-white via-[#CBD5E1] to-[#64748B] bg-clip-text text-transparent drop-shadow-[0_4px_24px_rgba(0,163,255,0.28)]">
              INDUSTRIAL-GUARD{' '}
              <span className="text-[#00C8E8] igx-x-energy inline-block">X</span>
            </h1>

            <p className="text-sm sm:text-lg font-medium tracking-[0.18em] text-[#E2E8F0]/90 uppercase">
              &ldquo;Intelligence Beyond Machines.&rdquo;
            </p>

            {/* Primary CTA */}
            <div className="pt-3">
              <button
                onClick={triggerEnter}
                className="group relative inline-flex items-center gap-3 px-8 py-4 rounded-lg bg-gradient-to-r from-[#0077CC] via-[#00A3FF] to-[#00C8E8] p-[1.5px] shadow-[0_0_32px_rgba(0,163,255,0.45)] hover:shadow-[0_0_48px_rgba(0,200,232,0.7)] hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#00C8E8]"
              >
                <span className="flex items-center gap-3 px-7 py-3 rounded-[6px] bg-[#060C18]/92 group-hover:bg-[#060C18]/65 transition text-xs sm:text-sm font-mono font-bold tracking-[0.22em] text-white">
                  ENTER INDUSTRIAL-GUARD X
                  <ChevronRight className="w-4 h-4 text-[#00C8E8] group-hover:translate-x-1 transition-transform" />
                </span>
              </button>
            </div>

            {/* Catchy Machine-Parts Captions Showcase */}
            <div className="pt-6 max-w-2xl mx-auto space-y-2">
              <div className="text-[10px] font-mono tracking-[0.24em] text-[#F59E0B] uppercase">
                {activeQuote.theme} · Why Machine Parts Matter Today
              </div>
              <div key={quoteIdx} className="space-y-1 transition-opacity duration-500">
                <p className="text-sm sm:text-base font-bold text-white tracking-wide">
                  &ldquo;{activeQuote.headline}&rdquo;
                </p>
                <p className="text-xs sm:text-sm text-[#CBD5E1]/90 leading-relaxed">
                  {activeQuote.text}
                </p>
              </div>
              <div className="flex items-center justify-center gap-2 pt-2">
                {MACHINE_PART_QUOTES.map((q, idx) => (
                  <button
                    key={q.theme}
                    type="button"
                    aria-label={`View caption: ${q.headline}`}
                    onClick={() => setQuoteIdx(idx)}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      idx === quoteIdx ? 'w-6 bg-[#00C8E8]' : 'w-1.5 bg-slate-600 hover:bg-slate-400'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Selected Floating 3D Part Inspector Overlay */}
      {selectedPart && (
        <div className="relative z-20 h-[calc(100vh-195px)] flex flex-col justify-between p-6 sm:p-10 pointer-events-none">
          <div className="pointer-events-auto">
            <button
              onClick={() => setSelectedPartId(null)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded bg-[#0B1220]/85 border border-slate-700 text-xs font-mono text-[#E2E8F0] hover:border-[#00C8E8] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#00C8E8]" />
              Return to Cinematic Scene
            </button>
          </div>
          <div className="pointer-events-auto max-w-md bg-[#0B1220]/95 border border-[#00A3FF]/45 rounded-xl p-5 space-y-2 shadow-2xl">
            <div className="flex items-center justify-between text-[10px] font-mono">
              <span className="text-[#00C8E8] uppercase tracking-widest">{selectedPart.category}</span>
              <span className="text-[#F59E0B]">DRAG TO ROTATE · SCROLL ZOOM</span>
            </div>
            <h2 className="text-xl font-bold text-white">{selectedPart.name}</h2>
            <p className="text-xs text-[#CBD5E1] leading-relaxed">{selectedPart.description}</p>
            <div className="text-[11px] font-mono text-[#94A3B8] pt-2 border-t border-slate-800 flex items-center justify-between">
              <span>{selectedPart.specLine}</span>
              <button
                onClick={() => {
                  inspectOrbitRef.current = { yaw: 0.35, pitch: 0.18, zoom: 1.0, drag: false, lx: 0, ly: 0 };
                }}
                className="text-[#00C8E8] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" /> Reset
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Floating Spare-Parts Selector Strip */}
      <footer className="absolute bottom-0 inset-x-0 z-20 px-4 sm:px-8 pb-5 pt-3 bg-gradient-to-t from-[#04070D] via-[#04070D]/85 to-transparent">
        <div className="text-center text-[10px] font-mono tracking-[0.22em] text-[#64748B] uppercase mb-2">
          Click Any 3D Spare Part to Inspect in Motion
        </div>
        <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 max-w-6xl mx-auto">
          {INTRO_PARTS.map((p) => {
            const active = selectedPartId === p.id;
            return (
              <button
                key={p.id}
                onClick={() => setSelectedPartId(active ? null : p.id)}
                className={`px-2.5 sm:px-3 py-1.5 rounded-md text-[11px] font-mono border transition cursor-pointer ${
                  active
                    ? 'bg-[#00A3FF]/25 border-[#00C8E8] text-white shadow-[0_0_14px_rgba(0,200,232,0.45)]'
                    : 'bg-[#0B1220]/75 border-slate-800 text-[#94A3B8] hover:border-[#00A3FF]/60 hover:text-[#E2E8F0]'
                }`}
              >
                {p.name}
              </button>
            );
          })}
        </div>
      </footer>
    </div>
  );
};
