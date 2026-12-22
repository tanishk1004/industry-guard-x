import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { Eye, EyeOff, Layers, Maximize2, RotateCcw, Box as BoxIcon, ShieldAlert } from 'lucide-react';
import { MachineComponentRecord, MachineRecord, SpatialFaultVisualizationRecord } from '../../types/app';
import { buildProceduralMachine, BuiltMachineScene } from './machineBuilders';

export type TwinViewMode = 'normal' | 'xray' | 'transparent' | 'exploded' | 'heatmap' | 'wireframe' | 'before_after';

interface Machine3DViewerProps {
  machine: MachineRecord;
  components: MachineComponentRecord[];
  selectedComponentId: string | null;
  onSelectComponent: (componentId: string | null) => void;
  visualizations: SpatialFaultVisualizationRecord[];
  viewMode: TwinViewMode;
  onChangeViewMode?: (mode: TwinViewMode) => void;
  explodeFactor: number;
  onChangeExplodeFactor?: (v: number) => void;
  isolatedComponentId?: string | null;
  hiddenComponentIds?: Set<string>;
  activeLayers?: Set<number>;
  showLabels?: boolean;
  highlightedOverrideIds?: string[];
  highlightedOverrideStatus?: 'observed' | 'predicted' | 'simulated_projection';
  heightClass?: string;
}

const _vec3 = new THREE.Vector3();

function detectSoftwareWebGL(): { supported: boolean; isSoftwareGl: boolean; reason?: string } {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return { supported: false, isSoftwareGl: true, reason: 'WebGL context unavailable in this browser.' };
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return { supported: true, isSoftwareGl };
  } catch {
    return { supported: false, isSoftwareGl: true, reason: 'WebGL initialization blocked.' };
  }
}

export const Machine3DViewer: React.FC<Machine3DViewerProps> = ({
  machine,
  components,
  selectedComponentId,
  onSelectComponent,
  visualizations,
  viewMode,
  onChangeViewMode,
  explodeFactor,
  onChangeExplodeFactor,
  isolatedComponentId = null,
  hiddenComponentIds,
  activeLayers,
  showLabels = true,
  highlightedOverrideIds,
  highlightedOverrideStatus,
  heightClass = 'h-[480px] lg:h-[560px]',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [hoveredName, setHoveredName] = useState<string | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [cutawayEnabled, setCutawayEnabled] = useState(false);
  const [screenLabels, setScreenLabels] = useState<Array<{ id: string; name: string; x: number; y: number; status: string }>>([]);

  // Mutable refs so React UI updates never tear down the WebGLRenderer
  const stateRef = useRef({
    machine,
    components,
    selectedComponentId,
    visualizations,
    viewMode,
    explodeFactor,
    isolatedComponentId,
    hiddenComponentIds: hiddenComponentIds || new Set<string>(),
    activeLayers,
    showLabels,
    cutawayEnabled,
    highlightedOverrideIds: highlightedOverrideIds || [],
    highlightedOverrideStatus,
  });
  stateRef.current = {
    machine,
    components,
    selectedComponentId,
    visualizations,
    viewMode,
    explodeFactor,
    isolatedComponentId,
    hiddenComponentIds: hiddenComponentIds || new Set<string>(),
    activeLayers,
    showLabels,
    cutawayEnabled,
    highlightedOverrideIds: highlightedOverrideIds || [],
    highlightedOverrideStatus,
  };

  const onSelectRef = useRef(onSelectComponent);
  onSelectRef.current = onSelectComponent;

  const cameraPresetRef = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);
  const builtRef = useRef<BuiltMachineScene | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const currentExplodeRef = useRef(0);

  // Build / rebuild procedural machine group or load uploaded CAD mesh when machine changes
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (builtRef.current) {
      scene.remove(builtRef.current.root);
      builtRef.current.dispose();
    }
    const built = buildProceduralMachine(machine.machine_id, components, machine.machine_type);
    builtRef.current = built;
    scene.add(built.root);
    currentExplodeRef.current = 0;

    if (!machine.cad_asset_url) return;
    let cancelled = false;
    const url = machine.cad_asset_url;

    const attachExternalRoot = (loadedRoot: THREE.Object3D) => {
      if (cancelled || !sceneRef.current) return;
      const box = new THREE.Box3().setFromObject(loadedRoot);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const maxDim = Math.max(size.x, size.y, size.z, 0.001);
      const scale = 2.4 / maxDim;
      loadedRoot.scale.setScalar(scale);
      loadedRoot.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);

      if (builtRef.current) {
        sceneRef.current.remove(builtRef.current.root);
        builtRef.current.dispose();
      }
      const grp = new THREE.Group();
      grp.add(loadedRoot);
      const customBuilt: BuiltMachineScene = {
        root: grp,
        partGroups: new Map([['uploaded_cad_root', grp]]),
        rotatingParts: [],
        basePositions: new Map([['uploaded_cad_root', grp.position.clone()]]),
        explodeVectors: new Map([['uploaded_cad_root', new THREE.Vector3(0, 0, 0)]]),
        outerShellIds: new Set<string>(),
        dispose: () => {
          grp.traverse((obj) => {
            const m = obj as THREE.Mesh;
            if (m.isMesh) {
              m.geometry.dispose();
              if (Array.isArray(m.material)) m.material.forEach((mm) => mm.dispose());
              else m.material.dispose();
            }
          });
        },
      };
      builtRef.current = customBuilt;
      sceneRef.current.add(grp);
    };

    if (url.toLowerCase().endsWith('.stl')) {
      new STLLoader().load(
        url,
        (geo) => {
          const mat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, metalness: 0.7, roughness: 0.32 });
          attachExternalRoot(new THREE.Mesh(geo, mat));
        },
        undefined,
        () => {}
      );
    } else if (url.toLowerCase().endsWith('.obj')) {
      new OBJLoader().load(url, attachExternalRoot, undefined, () => {});
    } else {
      new GLTFLoader().load(
        url,
        (gltf) => attachExternalRoot(gltf.scene),
        undefined,
        () => {}
      );
    }

    return () => {
      cancelled = true;
    };
  }, [machine.machine_id, machine.machine_type, machine.cad_asset_url, components]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const probe = detectSoftwareWebGL();
    if (!probe.supported) {
      setWebglError(probe.reason || 'WebGL is unavailable on this device.');
      return;
    }

    const isSoftwareGl = probe.isSoftwareGl;
    const width = container.clientWidth || 720;
    const height = container.clientHeight || 500;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1220);
    scene.fog = new THREE.FogExp2(0x0b1220, 0.045);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 100);
    camera.position.set(3.2, 2.35, 3.6);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.localClippingEnabled = true;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('WebGL context was interrupted. Reloading fallback preview.');
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    // 3-point studio lighting + grounded industrial floor grid
    const hemi = new THREE.HemisphereLight(0xcbeafe, 0x0f172a, 0.65);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.9);
    keyLight.position.set(5, 7, 4);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 20;
    keyLight.shadow.camera.left = -4;
    keyLight.shadow.camera.right = 4;
    keyLight.shadow.camera.top = 4;
    keyLight.shadow.camera.bottom = -4;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x00c8e8, 0.85);
    rimLight.position.set(-4, 3, -5);
    scene.add(rimLight);

    // Industrial platform + subtle radial contact grounding
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(4.5, 48),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.88, metalness: 0.15 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.01;
    floor.receiveShadow = true;
    scene.add(floor);

    const grid = new THREE.GridHelper(8, 16, 0x1e3a5f, 0x162235);
    grid.position.y = 0.005;
    if (!Array.isArray(grid.material)) {
      grid.material.polygonOffset = true;
      grid.material.polygonOffsetFactor = -1;
      grid.material.polygonOffsetUnits = -1;
    }
    scene.add(grid);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.95, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 1.6;
    controls.maxDistance = 10;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.addEventListener('start', () => {
      cameraPresetRef.current = null;
    });

    // Initial procedural model
    const initialBuilt = buildProceduralMachine(
      stateRef.current.machine.machine_id,
      stateRef.current.components,
      stateRef.current.machine.machine_type
    );
    builtRef.current = initialBuilt;
    scene.add(initialBuilt.root);

    const clippingPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0.15);

    // Raycasting for component click & hover
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };
    let lastHoverCheck = 0;

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 6 || !builtRef.current) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(builtRef.current.root.children, true).filter((h) => h.object.visible);
      if (hits.length > 0) {
        const compId = hits[0].object.userData.component_id as string | undefined;
        if (compId) onSelectRef.current(compId);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverCheck < 50 || !builtRef.current) return;
      lastHoverCheck = now;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(builtRef.current.root.children, true).filter((h) => h.object.visible);
      if (hits.length > 0) {
        const compId = hits[0].object.userData.component_id as string | undefined;
        const comp = stateRef.current.components.find((c) => c.component_id === compId);
        setHoveredName(comp ? comp.component_name : null);
        renderer.domElement.style.cursor = 'pointer';
      } else {
        setHoveredName(null);
        renderer.domElement.style.cursor = 'grab';
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 720;
      const h = container.clientHeight || 500;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // Animation loop with software WebGL afterDraw pacing
    let frameId = 0;
    let alive = true;
    const startTimeMs = performance.now();
    let lastTimeMs = startTimeMs;
    let labelTick = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || !gl.fenceSync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (!alive) return;
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (!alive) return;
      const nowMs = performance.now();
      const delta = Math.min(0.1, (nowMs - lastTimeMs) / 1000);
      lastTimeMs = nowMs;
      const elapsed = (nowMs - startTimeMs) / 1000;
      const st = stateRef.current;
      const built = builtRef.current;

      // Camera preset damping
      if (cameraPresetRef.current) {
        camera.position.lerp(cameraPresetRef.current.pos, 1 - Math.exp(-6 * delta));
        controls.target.lerp(cameraPresetRef.current.target, 1 - Math.exp(-6 * delta));
        if (camera.position.distanceTo(cameraPresetRef.current.pos) < 0.03) {
          cameraPresetRef.current = null;
        }
      }
      controls.update();

      if (built) {
        // Rotate shafts/impellers proportional to RPM
        const rpmSpeed = st.machine.operational_state === 'offline' ? 0 : Math.min(8, (st.machine.rpm / 1500) * 3.5);
        for (const obj of built.rotatingParts) {
          if (st.machine.machine_type === 'conveyor_system') {
            obj.rotation.z -= delta * rpmSpeed * 2.5;
          } else if (obj.userData.mesh_identifier === 'sew_hook_assembly') {
            obj.rotation.y += delta * rpmSpeed * 2.0;
          } else {
            obj.rotation.x += delta * rpmSpeed;
          }
        }

        // Smooth exploded view interpolation
        const targetExplode = st.viewMode === 'exploded' ? Math.max(0.65, st.explodeFactor) : st.explodeFactor;
        currentExplodeRef.current = THREE.MathUtils.damp(currentExplodeRef.current, targetExplode, 7, delta);

        const vizByComp = new Map(st.visualizations.map((v) => [v.component_id, v]));
        const overrideSet = new Set(st.highlightedOverrideIds);

        built.partGroups.forEach((grp, meshId) => {
          const base = built.basePositions.get(meshId);
          const exp = built.explodeVectors.get(meshId);
          if (base && exp) {
            grp.position.copy(base).addScaledVector(exp, currentExplodeRef.current);
          }

          const comp = st.components.find((c) => c.mesh_identifier === meshId);
          const compId = comp?.component_id || meshId;

          // Isolation / Hide-show + 12-Layer filtering
          const inferredLayer = (() => {
            if (comp?.layer_number) return comp.layer_number;
            const ct = (comp?.component_type || '').toLowerCase();
            if (built.outerShellIds.has(meshId)) return 2;
            if (ct.includes('motor')) return 5;
            if (ct.includes('gear') || ct.includes('belt') || ct.includes('coup')) return 6;
            if (ct.includes('hydraul') || ct.includes('pneum') || ct.includes('oil') || ct.includes('valve')) return 7;
            if (ct.includes('bearing') || ct.includes('shaft') || ct.includes('rotor')) return 8;
            if (ct.includes('elec') || ct.includes('control')) return 4;
            if (ct.includes('enclos') || ct.includes('struct')) return 1;
            return 3;
          })();
          const layerFaultActive =
            st.activeLayers &&
            st.activeLayers.has(12) &&
            (comp?.health_status === 'critical' || comp?.health_status === 'warning' || vizByComp.get(compId)?.visualization_status === 'active');
          const layerVisible = !st.activeLayers || st.activeLayers.has(inferredLayer) || Boolean(layerFaultActive);

          const hidden =
            st.hiddenComponentIds.has(compId) ||
            (st.isolatedComponentId !== null && st.isolatedComponentId !== compId) ||
            !layerVisible;
          grp.visible = !hidden;

          const isSelected = st.selectedComponentId === compId;
          const isOuter = built.outerShellIds.has(meshId);
          const viz = vizByComp.get(compId);
          const isOverride = overrideSet.has(compId);

          grp.traverse((child) => {
            const mesh = child as THREE.Mesh;
            if (!mesh.isMesh) return;
            const mat = mesh.material as THREE.MeshStandardMaterial;

            mat.wireframe = st.viewMode === 'wireframe';
            mat.clippingPlanes = st.cutawayEnabled && isOuter ? [clippingPlane] : [];

            // X-ray or Transparent Casing opacity on outer housings
            if ((st.viewMode === 'xray' || st.viewMode === 'transparent') && isOuter) {
              mat.transparent = true;
              mat.opacity = st.viewMode === 'transparent' ? 0.28 : 0.16;
              mat.depthWrite = false;
            } else {
              mat.transparent = false;
              mat.opacity = 1.0;
              mat.depthWrite = true;
            }

            // Color & Emissive Highlighting (strictly evidence/registry grounded)
            let emissiveHex = 0x000000;
            let emissiveInt = 0;

            if (isOverride) {
              emissiveHex = st.highlightedOverrideStatus === 'observed' ? 0xef4444 : st.highlightedOverrideStatus === 'predicted' ? 0xa855f7 : 0xf59e0b;
              emissiveInt = 0.55 + Math.sin(elapsed * 4) * 0.18;
            } else if (st.viewMode === 'before_after') {
              if (comp?.health_status === 'healthy' && st.machine.operational_state === 'running') {
                emissiveHex = 0x22c55e;
                emissiveInt = 0.32;
              } else if (viz) {
                emissiveHex = viz.severity === 'critical' ? 0xef4444 : 0xf59e0b;
                emissiveInt = 0.5;
              }
            } else if (st.viewMode === 'heatmap' || st.viewMode === 'xray' || isSelected) {
              if (viz && viz.visualization_status === 'active') {
                if (viz.observed_or_predicted === 'predicted') emissiveHex = 0xa855f7;
                else if (viz.severity === 'critical') emissiveHex = 0xef4444;
                else if (viz.severity === 'warning') emissiveHex = 0xf59e0b;
                emissiveInt = 0.58 + Math.sin(elapsed * 3.5) * 0.15;
              } else if (comp?.health_status === 'critical') {
                emissiveHex = 0xef4444;
                emissiveInt = 0.55;
              } else if (comp?.health_status === 'warning') {
                emissiveHex = 0xf59e0b;
                emissiveInt = 0.45;
              } else if (comp?.health_status === 'predicted_risk') {
                emissiveHex = 0xa855f7;
                emissiveInt = 0.45;
              } else if (isSelected) {
                emissiveHex = 0x00c8e8;
                emissiveInt = 0.42;
              } else if (st.viewMode === 'heatmap' && comp?.health_status === 'healthy') {
                emissiveHex = 0x22c55e;
                emissiveInt = 0.16;
              }
            }

            mat.emissive.setHex(emissiveHex);
            mat.emissiveIntensity = emissiveInt;
          });
        });

        // Update 2D projected labels at ~12 Hz for key components
        labelTick += delta;
        if (st.showLabels && labelTick > 0.08) {
          labelTick = 0;
          const w = renderer.domElement.clientWidth || width;
          const h = renderer.domElement.clientHeight || height;
          const nextLabels: Array<{ id: string; name: string; x: number; y: number; status: string }> = [];
          const priorityComps = st.components.slice(0, 6);
          for (const c of priorityComps) {
            const grp = built.partGroups.get(c.mesh_identifier);
            if (!grp || !grp.visible) continue;
            _vec3.set(c.spatial_coordinates.x, c.spatial_coordinates.y, c.spatial_coordinates.z);
            const exp = built.explodeVectors.get(c.mesh_identifier);
            if (exp) _vec3.addScaledVector(exp, currentExplodeRef.current);
            _vec3.project(camera);
            if (_vec3.z > 1) continue;
            const sx = ((_vec3.x + 1) / 2) * w;
            const sy = ((-_vec3.y + 1) / 2) * h;
            if (sx > 20 && sx < w - 20 && sy > 20 && sy < h - 60) {
              nextLabels.push({
                id: c.component_id,
                name: c.component_name.split('(')[0].trim(),
                x: Math.round(sx),
                y: Math.round(sy),
                status: c.health_status,
              });
            }
          }
          setScreenLabels(nextLabels);
        } else if (!st.showLabels && screenLabels.length > 0) {
          setScreenLabels([]);
        }
      }

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    tick();

    return () => {
      alive = false;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      controls.dispose();
      envTex.dispose();
      if (builtRef.current) builtRef.current.dispose();
      renderer.dispose();
    };
  }, []);

  const resetCamera = () => {
    cameraPresetRef.current = {
      pos: new THREE.Vector3(3.2, 2.35, 3.6),
      target: new THREE.Vector3(0, 0.95, 0),
    };
  };

  const focusTop = () => {
    cameraPresetRef.current = {
      pos: new THREE.Vector3(0.01, 4.4, 0.2),
      target: new THREE.Vector3(0, 0.95, 0),
    };
  };

  if (webglError) {
    return (
      <div className={`${heightClass} bg-[#0B1220] border border-slate-800 rounded-lg flex flex-col items-center justify-center p-6 text-center`}>
        <ShieldAlert className="w-8 h-8 text-[#F59E0B] mb-2" />
        <p className="text-sm font-semibold text-[#F8FAFC]">3D WebGL Fallback Active</p>
        <p className="text-xs text-[#94A3B8] max-w-md mt-1">{webglError}</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mt-4 w-full max-w-lg">
          {components.map((c) => (
            <button
              key={c.component_id}
              onClick={() => onSelectComponent(c.component_id)}
              className={`p-2 rounded border text-left text-xs ${
                selectedComponentId === c.component_id
                  ? 'border-[#00C8E8] bg-[#172437] text-[#F8FAFC]'
                  : 'border-slate-800 bg-[#111C2D] text-[#94A3B8]'
              }`}
            >
              <div className="font-medium truncate">{c.component_name}</div>
              <div className="font-mono text-[10px] mt-0.5 uppercase">{c.health_status}</div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className={`relative w-full ${heightClass} bg-[#0B1220] border border-slate-800/80 rounded-lg overflow-hidden select-none`}>
      {/* Dedicated WebGL Mount */}
      <div ref={mountRef} className="w-full h-full" />

      {/* Top-Left Provenance & Asset Label (Solid background, no backdrop-blur over WebGL) */}
      <div className="absolute top-3 left-3 z-10 pointer-events-none flex flex-col gap-1">
        <div className="bg-[#111C2D]/95 border border-slate-800 rounded px-2.5 py-1.5 text-xs text-[#F8FAFC]">
          <span className="font-semibold">{machine.machine_id}</span>
          <span className="text-[#94A3B8] mx-1.5">·</span>
          <span className="text-[#94A3B8]">Simplified Procedural Twin Asset</span>
          {hoveredName && (
            <>
              <span className="text-[#94A3B8] mx-1.5">·</span>
              <span className="text-[#00C8E8]">{hoveredName}</span>
            </>
          )}
        </div>
      </div>

      {/* Projected Component Markers */}
      {showLabels &&
        screenLabels.map((lbl) => (
          <button
            key={lbl.id}
            onClick={() => onSelectComponent(lbl.id)}
            style={{ left: lbl.x, top: lbl.y, transform: 'translate(-50%, -100%)' }}
            className={`absolute z-10 px-1.5 py-0.5 rounded text-[10px] font-medium border transition-colors whitespace-nowrap ${
              selectedComponentId === lbl.id
                ? 'bg-[#00C8E8] text-[#0B1220] border-[#00C8E8]'
                : lbl.status === 'critical'
                  ? 'bg-[#EF4444]/90 text-white border-[#EF4444]'
                  : lbl.status === 'warning'
                    ? 'bg-[#F59E0B]/90 text-[#0B1220] border-[#F59E0B]'
                    : lbl.status === 'predicted_risk'
                      ? 'bg-[#A855F7]/90 text-white border-[#A855F7]'
                      : 'bg-[#111C2D]/90 text-[#F8FAFC] border-slate-700 hover:border-[#00C8E8]'
            }`}
          >
            {lbl.name}
          </button>
        ))}

      {/* Collapsible Bottom Control Dock (Zero Viewport Occlusion) */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center max-w-[95%]">
        <button
          onClick={() => setDockCollapsed((v) => !v)}
          className="mb-1 px-2.5 py-0.5 rounded bg-[#111C2D] border border-slate-800 text-[11px] text-[#94A3B8] hover:text-[#F8FAFC] whitespace-nowrap"
        >
          {dockCollapsed ? 'Show 3D Controls' : 'Hide Controls'}
        </button>

        {!dockCollapsed && (
          <div className="bg-[#111C2D]/95 border border-slate-800 rounded-lg px-3 py-2 flex flex-wrap items-center gap-2 shadow-lg">
            {onChangeViewMode && (
              <div className="flex items-center gap-1 bg-[#0B1220] p-0.5 rounded border border-slate-800">
                {(
                  [
                    ['normal', 'Normal'],
                    ['transparent', 'Transparent'],
                    ['xray', 'X-Ray'],
                    ['exploded', 'Exploded'],
                    ['heatmap', 'AI Heatmap'],
                    ['wireframe', 'Wireframe'],
                    ['before_after', 'Pre/Post'],
                  ] as Array<[TwinViewMode, string]>
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    onClick={() => onChangeViewMode(mode)}
                    className={`px-2 py-1 text-[11px] font-medium rounded whitespace-nowrap shrink-0 transition-colors ${
                      viewMode === mode ? 'bg-[#00C8E8] text-[#0B1220]' : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}

            {onChangeExplodeFactor && (
              <label className="flex items-center gap-1.5 text-[11px] text-[#94A3B8] whitespace-nowrap">
                <Layers className="w-3.5 h-3.5 text-[#00C8E8]" />
                <span>Explode</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={explodeFactor}
                  onChange={(e) => onChangeExplodeFactor(Number(e.target.value))}
                  className="w-20 accent-[#00C8E8]"
                />
              </label>
            )}

            <button
              onClick={() => setCutawayEnabled((v) => !v)}
              className={`px-2 py-1 text-[11px] rounded border whitespace-nowrap shrink-0 inline-flex items-center gap-1 ${
                cutawayEnabled ? 'bg-[#3478F6]/20 border-[#3478F6] text-[#F8FAFC]' : 'border-slate-800 text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              {cutawayEnabled ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
              Section Cut
            </button>

            <button
              onClick={focusTop}
              className="px-2 py-1 text-[11px] rounded border border-slate-800 text-[#94A3B8] hover:text-[#F8FAFC] whitespace-nowrap shrink-0 inline-flex items-center gap-1"
              title="Top View"
            >
              <Maximize2 className="w-3 h-3" />
              Top
            </button>

            <button
              onClick={resetCamera}
              className="px-2 py-1 text-[11px] rounded border border-slate-800 text-[#94A3B8] hover:text-[#F8FAFC] whitespace-nowrap shrink-0 inline-flex items-center gap-1"
              title="Reset Camera"
            >
              <RotateCcw className="w-3 h-3" />
              Reset
            </button>
          </div>
        )}
      </div>

      {/* Subtle corner hint */}
      <div className="hidden sm:flex absolute top-3 right-3 z-10 pointer-events-none items-center gap-1.5 bg-[#111C2D]/90 border border-slate-800 rounded px-2 py-1 text-[11px] text-[#94A3B8]">
        <BoxIcon className="w-3 h-3 text-[#00C8E8]" />
        <span>Drag orbit · Scroll zoom · Click mesh</span>
      </div>
    </div>
  );
};
