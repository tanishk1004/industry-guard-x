import * as THREE from 'three';
import { MachineComponentRecord } from '../../types/app';

export interface BuiltMachineScene {
  root: THREE.Group;
  partGroups: Map<string, THREE.Group>;
  rotatingParts: THREE.Object3D[];
  basePositions: Map<string, THREE.Vector3>;
  explodeVectors: Map<string, THREE.Vector3>;
  outerShellIds: Set<string>;
  dispose: () => void;
}

function makeMaterial(color: number, metalness: number, roughness: number, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    metalness,
    roughness,
    ...extra,
  });
}

function tagGroup(group: THREE.Group, meshId: string, component?: MachineComponentRecord) {
  group.name = meshId;
  group.userData.mesh_identifier = meshId;
  group.userData.component_id = component?.component_id || meshId;
  group.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.userData.mesh_identifier = meshId;
      child.userData.component_id = component?.component_id || meshId;
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

function addBearingRing(parent: THREE.Group, radiusOuter: number, radiusInner: number, width: number, matSteel: THREE.Material, matBalls: THREE.Material) {
  const outer = new THREE.Mesh(new THREE.CylinderGeometry(radiusOuter, radiusOuter, width, 28, 1, true), matSteel);
  outer.rotation.z = Math.PI / 2;
  parent.add(outer);

  const inner = new THREE.Mesh(new THREE.CylinderGeometry(radiusInner, radiusInner, width, 24), matSteel);
  inner.rotation.z = Math.PI / 2;
  parent.add(inner);

  const ballR = (radiusOuter - radiusInner) * 0.36;
  const midR = (radiusOuter + radiusInner) * 0.5;
  const ballGeo = new THREE.SphereGeometry(ballR, 12, 12);
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2;
    const ball = new THREE.Mesh(ballGeo, matBalls);
    ball.position.set(0, Math.cos(angle) * midR, Math.sin(angle) * midR);
    parent.add(ball);
  }
}

export function buildProceduralMachine(
  machineId: string,
  components: MachineComponentRecord[],
  machineType?: string
): BuiltMachineScene {
  const root = new THREE.Group();
  const partGroups = new Map<string, THREE.Group>();
  const basePositions = new Map<string, THREE.Vector3>();
  const explodeVectors = new Map<string, THREE.Vector3>();
  const rotatingParts: THREE.Object3D[] = [];
  const outerShellIds = new Set<string>();

  const compByMesh = new Map(components.map((c) => [c.mesh_identifier, c]));

  const matCastIron = makeMaterial(0x334155, 0.72, 0.48);
  const matDarkSteel = makeMaterial(0x1e293b, 0.82, 0.36);
  const matMachinedSteel = makeMaterial(0xcbd5e1, 0.92, 0.18);
  const matCopper = makeMaterial(0xd97706, 0.88, 0.25);
  const matPolymer = makeMaterial(0x0f172a, 0.15, 0.65);
  const matIndustrialBlue = makeMaterial(0x1d4ed8, 0.55, 0.38);
  const matRubber = makeMaterial(0x18181b, 0.08, 0.85);
  const matBrass = makeMaterial(0xeab308, 0.88, 0.22);
  const matSafetyOrange = makeMaterial(0xea580c, 0.52, 0.34);

  const registerPart = (meshId: string, group: THREE.Group, isOuterShell = false, defaultExplode = new THREE.Vector3(0, 0.5, 0)) => {
    const comp = compByMesh.get(meshId);
    tagGroup(group, meshId, comp);
    partGroups.set(meshId, group);
    basePositions.set(meshId, group.position.clone());
    explodeVectors.set(
      meshId,
      comp
        ? new THREE.Vector3(comp.explode_vector.x, comp.explode_vector.y, comp.explode_vector.z)
        : defaultExplode
    );
    if (isOuterShell) outerShellIds.add(meshId);
    root.add(group);
  };

  const resolvedType =
    machineId === 'M001'
      ? 'electric_motor'
      : machineId === 'M002'
        ? 'industrial_pump'
        : machineId === 'M003'
          ? 'conveyor_system'
          : machineType || 'electric_motor';

  if (resolvedType === 'electric_motor') {
    // 1. Mounting Base
    const baseGrp = new THREE.Group();
    const plate = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.18, 1.55), matDarkSteel);
    plate.position.set(0, 0.09, 0);
    baseGrp.add(plate);
    for (const x of [-0.95, 0.95]) {
      for (const z of [-0.62, 0.62]) {
        const foot = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.24), matCastIron);
        foot.position.set(x, 0.3, z);
        baseGrp.add(foot);
      }
    }
    registerPart('mounting_base', baseGrp);

    // 2. Ribbed Housing & Frame (Outer Shell)
    const housingGrp = new THREE.Group();
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 1.75, 32, 1, true), matIndustrialBlue);
    shell.rotation.z = Math.PI / 2;
    shell.position.set(0, 1.05, 0);
    housingGrp.add(shell);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const fin = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.04, 0.1), matIndustrialBlue);
      fin.position.set(0, 1.05 + Math.cos(a) * 0.78, Math.sin(a) * 0.78);
      fin.rotation.x = a;
      housingGrp.add(fin);
    }
    const bellF = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.42, 0.26, 28), matCastIron);
    bellF.rotation.z = Math.PI / 2;
    bellF.position.set(0.95, 1.05, 0);
    housingGrp.add(bellF);
    const bellR = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.75, 0.24, 28), matCastIron);
    bellR.rotation.z = Math.PI / 2;
    bellR.position.set(-0.95, 1.05, 0);
    housingGrp.add(bellR);
    registerPart('housing_frame', housingGrp, true);

    // 3. Stator Core & Copper Windings
    const statorGrp = new THREE.Group();
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.66, 1.15, 28, 1, true), matDarkSteel);
    core.rotation.z = Math.PI / 2;
    core.position.set(0, 1.05, 0);
    statorGrp.add(core);
    for (const xEnd of [-0.62, 0.62]) {
      const winding = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.09, 12, 24), matCopper);
      winding.rotation.y = Math.PI / 2;
      winding.position.set(xEnd, 1.05, 0);
      statorGrp.add(winding);
    }
    registerPart('stator_core', statorGrp);

    // 4. Squirrel-Cage Rotor Assembly
    const rotorGrp = new THREE.Group();
    rotorGrp.position.set(0, 1.05, 0);
    const rotorBody = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 1.05, 24), matCastIron);
    rotorBody.rotation.z = Math.PI / 2;
    rotorGrp.add(rotorBody);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.03, 0.04), matMachinedSteel);
      bar.position.set(0, Math.cos(a) * 0.44, Math.sin(a) * 0.44);
      rotorGrp.add(bar);
    }
    rotatingParts.push(rotorGrp);
    registerPart('rotor_assembly', rotorGrp);

    // 5. Main Drive Shaft
    const shaftGrp = new THREE.Group();
    shaftGrp.position.set(0.12, 1.05, 0);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.95, 24), matMachinedSteel);
    shaft.rotation.z = Math.PI / 2;
    shaftGrp.add(shaft);
    rotatingParts.push(shaftGrp);
    registerPart('drive_shaft', shaftGrp);

    // 6. Drive-End Bearing
    const deGrp = new THREE.Group();
    deGrp.position.set(0.92, 1.05, 0);
    addBearingRing(deGrp, 0.29, 0.14, 0.16, matMachinedSteel, matBrass);
    registerPart('de_bearing', deGrp);

    // 7. Non-Drive-End Bearing
    const ndeGrp = new THREE.Group();
    ndeGrp.position.set(-0.92, 1.05, 0);
    addBearingRing(ndeGrp, 0.25, 0.13, 0.14, matMachinedSteel, matMachinedSteel);
    registerPart('nde_bearing', ndeGrp);

    // 8. Cooling Fan
    const fanGrp = new THREE.Group();
    fanGrp.position.set(-1.22, 1.05, 0);
    const fanHub = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.14, 20), matPolymer);
    fanHub.rotation.z = Math.PI / 2;
    fanGrp.add(fanHub);
    for (let i = 0; i < 8; i++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.36, 0.03), matPolymer);
      const a = (i / 8) * Math.PI * 2;
      blade.position.set(0, Math.cos(a) * 0.34, Math.sin(a) * 0.34);
      blade.rotation.x = a;
      blade.rotation.y = 0.35;
      fanGrp.add(blade);
    }
    rotatingParts.push(fanGrp);
    registerPart('cooling_fan', fanGrp);

    // 9. Perforated Fan Shroud
    const shroudGrp = new THREE.Group();
    const shroudCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.72, 0.48, 28, 1, true), matDarkSteel);
    shroudCyl.rotation.z = Math.PI / 2;
    shroudCyl.position.set(-1.22, 1.05, 0);
    shroudGrp.add(shroudCyl);
    const shroudCap = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.64, 0.08, 28), matDarkSteel);
    shroudCap.rotation.z = Math.PI / 2;
    shroudCap.position.set(-1.46, 1.05, 0);
    shroudGrp.add(shroudCap);
    registerPart('fan_shroud', shroudGrp, true);

    // 10. Terminal Box
    const tboxGrp = new THREE.Group();
    const tbox = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.34, 0.48), matCastIron);
    tbox.position.set(0.1, 1.92, 0.22);
    tboxGrp.add(tbox);
    const gland = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.18, 12), matBrass);
    gland.rotation.x = Math.PI / 2;
    gland.position.set(0.1, 1.92, 0.52);
    tboxGrp.add(gland);
    registerPart('terminal_box', tboxGrp);

    // 11. Flexible Shaft Coupling
    const coupGrp = new THREE.Group();
    coupGrp.position.set(1.5, 1.05, 0);
    const hub1 = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.2, 20), matCastIron);
    hub1.rotation.z = Math.PI / 2;
    hub1.position.x = -0.11;
    coupGrp.add(hub1);
    const spider = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.09, 16), matCopper);
    spider.rotation.z = Math.PI / 2;
    coupGrp.add(spider);
    const hub2 = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.2, 20), matCastIron);
    hub2.rotation.z = Math.PI / 2;
    hub2.position.x = 0.11;
    coupGrp.add(hub2);
    rotatingParts.push(coupGrp);
    registerPart('shaft_coupling', coupGrp);
  } else if (resolvedType === 'industrial_pump' || resolvedType === 'centrifugal_pump') {
    const baseGrp = new THREE.Group();
    const skid = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.18, 1.4), matDarkSteel);
    skid.position.set(0.15, 0.09, 0);
    baseGrp.add(skid);
    const ped1 = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.55, 0.5), matCastIron);
    ped1.position.set(0.55, 0.45, 0);
    baseGrp.add(ped1);
    registerPart('pump_base', baseGrp);

    const casingGrp = new THREE.Group();
    const volute = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.78, 0.52, 32, 1, true), matIndustrialBlue);
    volute.rotation.z = Math.PI / 2;
    volute.position.set(-0.55, 0.95, 0);
    casingGrp.add(volute);
    const backplate = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 0.08, 32), matCastIron);
    backplate.rotation.z = Math.PI / 2;
    backplate.position.set(-0.28, 0.95, 0);
    casingGrp.add(backplate);
    registerPart('pump_casing', casingGrp, true);

    const impellerGrp = new THREE.Group();
    impellerGrp.position.set(-0.55, 0.95, 0);
    const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.12, 24), matBrass);
    shroud.rotation.z = Math.PI / 2;
    impellerGrp.add(shroud);
    for (let i = 0; i < 6; i++) {
      const vane = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.48, 0.05), matBrass);
      const a = (i / 6) * Math.PI * 2;
      vane.position.set(-0.08, Math.cos(a) * 0.3, Math.sin(a) * 0.3);
      vane.rotation.x = a + 0.35;
      impellerGrp.add(vane);
    }
    rotatingParts.push(impellerGrp);
    registerPart('impeller_wheel', impellerGrp);

    const shaftGrp = new THREE.Group();
    shaftGrp.position.set(0.35, 0.95, 0);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.25, 22), matMachinedSteel);
    shaft.rotation.z = Math.PI / 2;
    shaftGrp.add(shaft);
    rotatingParts.push(shaftGrp);
    registerPart('pump_shaft', shaftGrp);

    const deGrp = new THREE.Group();
    deGrp.position.set(0.85, 0.95, 0);
    addBearingRing(deGrp, 0.24, 0.12, 0.14, matMachinedSteel, matBrass);
    registerPart('pump_de_bearing', deGrp);

    const ndeGrp = new THREE.Group();
    ndeGrp.position.set(0.25, 0.95, 0);
    addBearingRing(ndeGrp, 0.23, 0.12, 0.13, matMachinedSteel, matMachinedSteel);
    registerPart('pump_nde_bearing', ndeGrp);

    const sealGrp = new THREE.Group();
    sealGrp.position.set(-0.1, 0.95, 0);
    const gland = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.22, 20), matCopper);
    gland.rotation.z = Math.PI / 2;
    sealGrp.add(gland);
    registerPart('mechanical_seal', sealGrp);

    const sucGrp = new THREE.Group();
    const sucPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.65, 24), matCastIron);
    sucPipe.rotation.z = Math.PI / 2;
    sucPipe.position.set(-1.12, 0.95, 0);
    sucGrp.add(sucPipe);
    const sucFlange = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 24), matDarkSteel);
    sucFlange.rotation.z = Math.PI / 2;
    sucFlange.position.set(-1.42, 0.95, 0);
    sucGrp.add(sucFlange);
    registerPart('suction_port', sucGrp, true);

    const disGrp = new THREE.Group();
    const disPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.65, 24), matCastIron);
    disPipe.position.set(-0.55, 1.85, 0);
    disGrp.add(disPipe);
    const disFlange = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.08, 24), matDarkSteel);
    disFlange.position.set(-0.55, 2.15, 0);
    disGrp.add(disFlange);
    registerPart('discharge_port', disGrp, true);

    const coupGrp = new THREE.Group();
    coupGrp.position.set(1.38, 0.95, 0);
    const chub = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.32, 20), matCastIron);
    chub.rotation.z = Math.PI / 2;
    coupGrp.add(chub);
    rotatingParts.push(coupGrp);
    registerPart('pump_coupling', coupGrp);
  } else if (resolvedType === 'conveyor_system') {
    const frameGrp = new THREE.Group();
    for (const z of [-0.58, 0.58]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.14, 0.08), matDarkSteel);
      rail.position.set(0, 0.92, z);
      frameGrp.add(rail);
      for (const x of [-1.45, 0, 1.45]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.92, 0.08), matCastIron);
        leg.position.set(x, 0.46, z);
        frameGrp.add(leg);
      }
    }
    registerPart('conveyor_frame', frameGrp, true);

    const beltGrp = new THREE.Group();
    const topBelt = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.05, 1.04), matRubber);
    topBelt.position.set(0, 1.09, 0);
    beltGrp.add(topBelt);
    const botBelt = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.04, 1.04), matRubber);
    botBelt.position.set(0, 0.77, 0);
    beltGrp.add(botBelt);
    registerPart('conveyor_belt', beltGrp, true);

    const pulleyGrp = new THREE.Group();
    pulleyGrp.position.set(1.72, 0.93, 0);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 1.08, 24), matIndustrialBlue);
    drum.rotation.x = Math.PI / 2;
    pulleyGrp.add(drum);
    rotatingParts.push(pulleyGrp);
    registerPart('drive_pulley', pulleyGrp);

    const tailGrp = new THREE.Group();
    for (const x of [-1.72, -1.0, -0.3, 0.4, 1.1]) {
      const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.06, 16), matMachinedSteel);
      roller.rotation.x = Math.PI / 2;
      roller.position.set(x, 0.98, 0);
      tailGrp.add(roller);
    }
    registerPart('idler_rollers', tailGrp);

    const brgGrp = new THREE.Group();
    for (const z of [-0.62, 0.62]) {
      const pb = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.14), matBrass);
      pb.position.set(1.72, 0.93, z);
      brgGrp.add(pb);
    }
    registerPart('roller_bearings', brgGrp);

    const gbGrp = new THREE.Group();
    const gb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.34), matCastIron);
    gb.position.set(1.72, 0.88, 0.84);
    gbGrp.add(gb);
    registerPart('gearbox_housing', gbGrp);

    const dmGrp = new THREE.Group();
    const dm = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.56, 20), matIndustrialBlue);
    dm.rotation.z = Math.PI / 2;
    dm.position.set(1.25, 0.88, 0.86);
    dmGrp.add(dm);
    registerPart('drive_motor_unit', dmGrp);
  } else if (resolvedType === 'compressor' || resolvedType === 'pneumatic_system') {
    const motorGrp = new THREE.Group();
    const mCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.1, 24), matIndustrialBlue);
    mCyl.rotation.z = Math.PI / 2;
    mCyl.position.set(-0.95, 0.85, 0);
    motorGrp.add(mCyl);
    const skid = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.16, 1.5), matDarkSteel);
    skid.position.set(0, 0.08, 0);
    motorGrp.add(skid);
    registerPart('compressor_motor', motorGrp, true);

    const stageGrp = new THREE.Group();
    const chamber = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 1.2, 28, 1, true), matCastIron);
    chamber.rotation.z = Math.PI / 2;
    chamber.position.set(0.25, 1.0, 0);
    stageGrp.add(chamber);
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 1.4, 24), matIndustrialBlue);
    tank.rotation.z = Math.PI / 2;
    tank.position.set(0.15, 0.42, 0.58);
    stageGrp.add(tank);
    registerPart('compressor_stage', stageGrp, true);

    const pistonGrp = new THREE.Group();
    pistonGrp.position.set(0.25, 1.0, 0);
    const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 1.0, 18), matMachinedSteel);
    screw.rotation.z = Math.PI / 2;
    pistonGrp.add(screw);
    for (let i = 0; i < 6; i++) {
      const lobe = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.05, 8, 18), matBrass);
      lobe.rotation.y = Math.PI / 2;
      lobe.position.x = -0.38 + i * 0.15;
      pistonGrp.add(lobe);
    }
    rotatingParts.push(pistonGrp);
    registerPart('compressor_piston', pistonGrp);

    const valveGrp = new THREE.Group();
    const vBody = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.55, 20), matBrass);
    vBody.position.set(-0.35, 1.68, 0);
    valveGrp.add(vBody);
    const gauge = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.06, 16), matMachinedSteel);
    gauge.rotation.x = Math.PI / 2;
    gauge.position.set(0.55, 1.62, 0.28);
    valveGrp.add(gauge);
    registerPart('intake_valve', valveGrp);
  } else if (resolvedType === 'gearbox') {
    const casingGrp = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.25, 1.2), matCastIron);
    box.position.set(0, 0.82, 0);
    casingGrp.add(box);
    const flange = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.18, 1.4), matDarkSteel);
    flange.position.set(0, 0.14, 0);
    casingGrp.add(flange);
    registerPart('gearbox_casing', casingGrp, true);

    const gearGrp = new THREE.Group();
    gearGrp.position.set(0, 0.88, 0);
    const mainWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.28, 28), matMachinedSteel);
    mainWheel.rotation.z = Math.PI / 2;
    gearGrp.add(mainWheel);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 0.05), matBrass);
      tooth.position.set(0, Math.cos(a) * 0.55, Math.sin(a) * 0.55);
      tooth.rotation.x = a;
      gearGrp.add(tooth);
    }
    rotatingParts.push(gearGrp);
    registerPart('gear_mesh', gearGrp);

    const shaftGrp = new THREE.Group();
    shaftGrp.position.set(0.45, 0.88, 0);
    const outShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 2.25, 22), matMachinedSteel);
    outShaft.rotation.z = Math.PI / 2;
    shaftGrp.add(outShaft);
    rotatingParts.push(shaftGrp);
    registerPart('gearbox_shaft', shaftGrp);

    const brgGrp = new THREE.Group();
    brgGrp.position.set(0.65, 0.88, 0);
    addBearingRing(brgGrp, 0.28, 0.14, 0.16, matMachinedSteel, matBrass);
    registerPart('gearbox_bearing', brgGrp);
  } else if (resolvedType === 'turbine' || resolvedType === 'generator' || resolvedType === 'engine') {
    const casingGrp = new THREE.Group();
    const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.92, 2.1, 32, 1, true), matDarkSteel);
    shroud.rotation.z = Math.PI / 2;
    shroud.position.set(0, 1.05, 0);
    casingGrp.add(shroud);
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.2, 1.5), matCastIron);
    base.position.set(0, 0.1, 0);
    casingGrp.add(base);
    registerPart('turbine_casing', casingGrp, true);

    const rotorGrp = new THREE.Group();
    rotorGrp.position.set(0, 1.05, 0);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 1.9, 24), matMachinedSteel);
    drum.rotation.z = Math.PI / 2;
    rotorGrp.add(drum);
    rotatingParts.push(rotorGrp);
    registerPart('turbine_rotor', rotorGrp);

    const bladesGrp = new THREE.Group();
    bladesGrp.position.set(-0.2, 1.05, 0);
    for (let stage = 0; stage < 3; stage++) {
      const r = 0.56 + stage * 0.1;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.12, r * 0.55, 0.04), matBrass);
        blade.position.set(-0.45 + stage * 0.45, Math.cos(a) * r, Math.sin(a) * r);
        blade.rotation.x = a;
        blade.rotation.y = 0.42;
        bladesGrp.add(blade);
      }
    }
    rotatingParts.push(bladesGrp);
    registerPart('turbine_blades', bladesGrp);

    const brgGrp = new THREE.Group();
    brgGrp.position.set(1.05, 1.05, 0);
    addBearingRing(brgGrp, 0.3, 0.15, 0.18, matMachinedSteel, matCopper);
    registerPart('turbine_bearing', brgGrp);
  } else if (resolvedType === 'robotic_arm') {
    const baseGrp = new THREE.Group();
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.68, 0.5, 28), matDarkSteel);
    ped.position.set(0, 0.25, 0);
    baseGrp.add(ped);
    registerPart('robot_base', baseGrp);

    const j2Grp = new THREE.Group();
    j2Grp.position.set(0, 0.72, 0);
    const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.56, 22), matSafetyOrange);
    turret.rotation.x = Math.PI / 2;
    j2Grp.add(turret);
    registerPart('robot_j2_joint', j2Grp);

    const linkGrp = new THREE.Group();
    const lowerArm = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.05, 0.26), matSafetyOrange);
    lowerArm.position.set(-0.1, 1.25, 0);
    lowerArm.rotation.z = -0.22;
    linkGrp.add(lowerArm);
    const elbow = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.4, 20), matDarkSteel);
    elbow.rotation.x = Math.PI / 2;
    elbow.position.set(0.05, 1.75, 0);
    linkGrp.add(elbow);
    const forearm = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.2, 0.2), matSafetyOrange);
    forearm.position.set(0.62, 1.75, 0);
    linkGrp.add(forearm);
    registerPart('robot_arm_links', linkGrp);

    const wristGrp = new THREE.Group();
    wristGrp.position.set(1.22, 1.75, 0);
    const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.22, 18), matMachinedSteel);
    flange.rotation.z = Math.PI / 2;
    wristGrp.add(flange);
    const gripper1 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.14), matBrass);
    gripper1.position.set(0.2, 0.08, 0);
    wristGrp.add(gripper1);
    const gripper2 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.14), matBrass);
    gripper2.position.set(0.2, -0.08, 0);
    wristGrp.add(gripper2);
    rotatingParts.push(wristGrp);
    registerPart('robot_wrist', wristGrp);
  } else if (resolvedType === 'hydraulic_system') {
    const tankGrp = new THREE.Group();
    const resBox = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 1.1), matDarkSteel);
    resBox.position.set(-0.55, 0.45, 0);
    tankGrp.add(resBox);
    registerPart('hydraulic_reservoir', tankGrp, true);

    const cylGrp = new THREE.Group();
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.35, 24), matIndustrialBlue);
    barrel.position.set(0.75, 0.9, 0);
    cylGrp.add(barrel);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.8, 18), matMachinedSteel);
    rod.position.set(0.75, 1.85, 0);
    cylGrp.add(rod);
    registerPart('hydraulic_cylinder', cylGrp);

    const valveGrp = new THREE.Group();
    const manifold = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.28, 0.42), matBrass);
    manifold.position.set(0.15, 1.05, 0.25);
    valveGrp.add(manifold);
    registerPart('hydraulic_valve', valveGrp);

    const motorGrp = new THREE.Group();
    const mot = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.6, 20), matIndustrialBlue);
    mot.position.set(-0.55, 1.22, 0);
    motorGrp.add(mot);
    registerPart('hydraulic_motor', motorGrp);
  } else if (resolvedType === 'cnc_machine') {
    const bedGrp = new THREE.Group();
    const bed = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.72, 1.75), matDarkSteel);
    bed.position.set(0, 0.36, 0);
    bedGrp.add(bed);
    registerPart('cnc_bed', bedGrp);

    const gantryGrp = new THREE.Group();
    for (const x of [-0.92, 0.92]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.45, 0.45), matCastIron);
      col.position.set(x, 1.22, -0.35);
      gantryGrp.add(col);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.32, 0.48), matIndustrialBlue);
    bridge.position.set(0, 1.85, -0.2);
    gantryGrp.add(bridge);
    registerPart('cnc_gantry', gantryGrp, true);

    const spindleGrp = new THREE.Group();
    spindleGrp.position.set(0, 1.38, 0.15);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.65, 0.42), matCastIron);
    spindleGrp.add(head);
    const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.08, 0.45, 20), matMachinedSteel);
    nose.position.set(0, -0.45, 0);
    spindleGrp.add(nose);
    rotatingParts.push(nose);
    registerPart('cnc_spindle', spindleGrp);

    const tableGrp = new THREE.Group();
    const trunnion = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.16, 28), matMachinedSteel);
    trunnion.position.set(0, 0.8, 0.15);
    tableGrp.add(trunnion);
    registerPart('cnc_table', tableGrp);
  } else if (resolvedType === 'industrial_fan') {
    const shroudGrp = new THREE.Group();
    const duct = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, 1.2, 32, 1, true), matIndustrialBlue);
    duct.rotation.z = Math.PI / 2;
    duct.position.set(0, 1.05, 0);
    shroudGrp.add(duct);
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.18, 1.5), matDarkSteel);
    base.position.set(-0.2, 0.09, 0);
    shroudGrp.add(base);
    registerPart('fan_duct_shroud', shroudGrp, true);

    const impGrp = new THREE.Group();
    impGrp.position.set(0.22, 1.05, 0);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.26, 22), matBrass);
    hub.rotation.z = Math.PI / 2;
    impGrp.add(hub);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, 0.14), matMachinedSteel);
      blade.position.set(0, Math.cos(a) * 0.46, Math.sin(a) * 0.46);
      blade.rotation.x = a;
      blade.rotation.y = 0.5;
      impGrp.add(blade);
    }
    rotatingParts.push(impGrp);
    registerPart('fan_axial_impeller', impGrp);

    const shaftGrp = new THREE.Group();
    shaftGrp.position.set(-0.2, 1.05, 0);
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.35, 20), matMachinedSteel);
    s.rotation.z = Math.PI / 2;
    shaftGrp.add(s);
    rotatingParts.push(shaftGrp);
    registerPart('fan_drive_shaft', shaftGrp);

    const motGrp = new THREE.Group();
    const mot = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.72, 22), matCastIron);
    mot.rotation.z = Math.PI / 2;
    mot.position.set(-0.82, 1.05, 0);
    motGrp.add(mot);
    registerPart('fan_drive_motor', motGrp);
  } else if (resolvedType === 'bearing_rig') {
    const bedGrp = new THREE.Group();
    const bed = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.32, 1.3), matDarkSteel);
    bed.position.set(0, 0.16, 0);
    bedGrp.add(bed);
    registerPart('rig_bed', bedGrp);

    const motGrp = new THREE.Group();
    const mot = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.88, 24), matIndustrialBlue);
    mot.rotation.z = Math.PI / 2;
    mot.position.set(-0.82, 0.85, 0);
    motGrp.add(mot);
    registerPart('rig_motor', motGrp);

    const brgGrp = new THREE.Group();
    brgGrp.position.set(0.35, 0.85, 0);
    addBearingRing(brgGrp, 0.38, 0.16, 0.24, matMachinedSteel, matBrass);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.85, 22), matMachinedSteel);
    shaft.rotation.z = Math.PI / 2;
    shaft.position.set(-0.25, 0, 0);
    brgGrp.add(shaft);
    rotatingParts.push(brgGrp);
    registerPart('rig_test_bearing', brgGrp);

    const yokeGrp = new THREE.Group();
    const yoke = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.65, 0.46), matSafetyOrange);
    yoke.position.set(0.35, 1.48, 0);
    yokeGrp.add(yoke);
    registerPart('rig_load_yoke', yokeGrp);
  } else if (resolvedType === 'transformer') {
    const tankGrp = new THREE.Group();
    const tank = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.45, 1.2), matIndustrialBlue);
    tank.position.set(0, 0.78, 0);
    tankGrp.add(tank);
    const conservator = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.1, 20), matCastIron);
    conservator.rotation.z = Math.PI / 2;
    conservator.position.set(-0.25, 1.72, -0.35);
    tankGrp.add(conservator);
    registerPart('tx_tank', tankGrp, true);

    const coreGrp = new THREE.Group();
    for (const x of [-0.38, 0, 0.38]) {
      const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.95, 20), matCopper);
      coil.position.set(x, 0.82, 0);
      coreGrp.add(coil);
    }
    registerPart('tx_core', coreGrp);

    const bushGrp = new THREE.Group();
    for (const x of [-0.38, 0, 0.38]) {
      const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.56, 16), matSafetyOrange);
      ins.position.set(x, 1.78, 0.18);
      bushGrp.add(ins);
    }
    registerPart('tx_bushings', bushGrp);

    const radGrp = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.15, 0.92), matDarkSteel);
      fin.position.set(0.9 + i * 0.1, 0.82, 0);
      radGrp.add(fin);
    }
    registerPart('tx_radiator', radGrp);
  } else if (resolvedType === 'crusher') {
    const frameGrp = new THREE.Group();
    const hopper = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.25, 1.5), matCastIron);
    hopper.position.set(0, 0.68, 0);
    frameGrp.add(hopper);
    registerPart('crusher_frame', frameGrp, true);

    const jawGrp = new THREE.Group();
    const jaw1 = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.95, 0.18), matSafetyOrange);
    jaw1.position.set(0, 1.1, -0.32);
    jaw1.rotation.x = 0.18;
    jawGrp.add(jaw1);
    const jaw2 = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.95, 0.18), matMachinedSteel);
    jaw2.position.set(0, 1.1, 0.32);
    jaw2.rotation.x = -0.18;
    jawGrp.add(jaw2);
    registerPart('crusher_jaw', jawGrp);

    const flyGrp = new THREE.Group();
    flyGrp.position.set(1.05, 0.95, 0);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.22, 28), matIndustrialBlue);
    wheel.rotation.z = Math.PI / 2;
    flyGrp.add(wheel);
    rotatingParts.push(flyGrp);
    registerPart('crusher_flywheel', flyGrp);

    const brgGrp = new THREE.Group();
    brgGrp.position.set(0.75, 0.95, 0);
    addBearingRing(brgGrp, 0.28, 0.14, 0.16, matMachinedSteel, matBrass);
    registerPart('crusher_bearing', brgGrp);
  } else if (resolvedType === 'mixer') {
    const vesselGrp = new THREE.Group();
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.72, 1.35, 32, 1, true), matMachinedSteel);
    tank.position.set(0, 0.78, 0);
    vesselGrp.add(tank);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.84, 0.16, 28), matDarkSteel);
    base.position.set(0, 0.08, 0);
    vesselGrp.add(base);
    registerPart('mixer_vessel', vesselGrp, true);

    const impGrp = new THREE.Group();
    impGrp.position.set(0, 0.85, 0);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.45, 18), matMachinedSteel);
    impGrp.add(shaft);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const paddle = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.18, 0.05), matBrass);
      paddle.position.set(Math.cos(a) * 0.28, -0.35, Math.sin(a) * 0.28);
      paddle.rotation.y = -a;
      paddle.rotation.x = 0.45;
      impGrp.add(paddle);
    }
    rotatingParts.push(impGrp);
    registerPart('mixer_impeller', impGrp);

    const driveGrp = new THREE.Group();
    const gb = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.48, 0.55), matIndustrialBlue);
    gb.position.set(0, 1.82, 0);
    driveGrp.add(gb);
    registerPart('mixer_drive', driveGrp);

    const sealGrp = new THREE.Group();
    const seal = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.22, 20), matCopper);
    seal.position.set(0, 1.48, 0);
    sealGrp.add(seal);
    registerPart('mixer_seal', sealGrp);
  } else if (resolvedType === 'valve') {
    const bodyGrp = new THREE.Group();
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 1.7, 24), matCastIron);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(0, 0.65, 0);
    bodyGrp.add(pipe);
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 20), matIndustrialBlue);
    globe.position.set(0, 0.65, 0);
    bodyGrp.add(globe);
    registerPart('valve_body', bodyGrp, true);

    const actGrp = new THREE.Group();
    const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.28, 26), matSafetyOrange);
    dome.position.set(0, 1.72, 0);
    actGrp.add(dome);
    registerPart('valve_actuator', actGrp);

    const stemGrp = new THREE.Group();
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.95, 18), matMachinedSteel);
    stem.position.set(0, 1.2, 0);
    stemGrp.add(stem);
    registerPart('valve_stem', stemGrp);

    const posGrp = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.28), matDarkSteel);
    box.position.set(0.32, 1.25, 0.22);
    posGrp.add(box);
    registerPart('valve_positioner', posGrp);
  } else if (resolvedType === 'packaging_machine') {
    const frameGrp = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.85, 1.35), matMachinedSteel);
    base.position.set(0, 0.45, 0);
    frameGrp.add(base);
    registerPart('pkg_frame', frameGrp, true);

    const rollGrp = new THREE.Group();
    rollGrp.position.set(-0.55, 1.15, 0);
    const spool = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.95, 24), matIndustrialBlue);
    spool.rotation.x = Math.PI / 2;
    rollGrp.add(spool);
    rotatingParts.push(rollGrp);
    registerPart('pkg_rollers', rollGrp);

    const sealGrp = new THREE.Group();
    sealGrp.position.set(0.55, 1.08, 0);
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.95), matBrass);
    sealGrp.add(jaw);
    rotatingParts.push(sealGrp);
    registerPart('pkg_sealer', sealGrp);

    const camGrp = new THREE.Group();
    const gantry = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.72, 0.18), matDarkSteel);
    gantry.position.set(0.15, 1.32, -0.52);
    camGrp.add(gantry);
    const cam = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.24), matSafetyOrange);
    cam.position.set(0.15, 1.72, 0);
    camGrp.add(cam);
    registerPart('pkg_vision_cam', camGrp);
  } else if (resolvedType === 'industrial_sewing_machine') {
    const matEnamelWhite = makeMaterial(0xe2e8f0, 0.18, 0.42);
    const matChrome = makeMaterial(0xf1f5f9, 0.96, 0.14);
    const matOilAmber = makeMaterial(0xd97706, 0.12, 0.35, { transparent: true, opacity: 0.72 });
    const matCircuitGreen = makeMaterial(0x15803d, 0.2, 0.65);

    // Layer 1: Bed Plate
    const bedGrp = new THREE.Group();
    const bed = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.16, 0.92), matEnamelWhite);
    bed.position.set(0, 0.24, 0);
    bedGrp.add(bed);
    const throat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.02, 0.34), matChrome);
    throat.position.set(-0.76, 0.33, 0);
    bedGrp.add(throat);
    for (const x of [-0.92, 0.92]) {
      for (const z of [-0.36, 0.36]) {
        const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.16, 12), matRubber);
        foot.position.set(x, 0.08, z);
        bedGrp.add(foot);
      }
    }
    registerPart('sew_bed_plate', bedGrp, false, new THREE.Vector3(0, -0.55, 0));

    // Layer 7: Oil Reservoir & Lubrication System
    const oilGrp = new THREE.Group();
    const pan = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.11, 0.7), matDarkSteel);
    pan.position.set(0, 0.105, 0);
    oilGrp.add(pan);
    const fluid = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.06, 0.58), matOilAmber);
    fluid.position.set(0, 0.11, 0);
    oilGrp.add(fluid);
    const oilLine = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.62, 10), matCopper);
    oilLine.rotation.z = Math.PI / 2;
    oilLine.position.set(-0.25, 0.16, 0.24);
    oilGrp.add(oilLine);
    const sightGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.05, 16), matOilAmber);
    sightGlass.rotation.x = Math.PI / 2;
    sightGlass.position.set(0.32, 0.25, 0.45);
    oilGrp.add(sightGlass);
    registerPart('sew_oil_pan', oilGrp, false, new THREE.Vector3(0, -0.95, 0));

    // Layer 2: Upper Arm Housing & Protective Casing (Outer Shell)
    const armGrp = new THREE.Group();
    const column = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.82, 0.56), matEnamelWhite);
    column.position.set(0.62, 0.72, 0);
    armGrp.add(column);
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.34, 0.48), matEnamelWhite);
    bridge.position.set(-0.1, 0.98, 0);
    armGrp.add(bridge);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.54, 0.42), matEnamelWhite);
    head.position.set(-0.82, 0.86, 0);
    armGrp.add(head);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.05, 0.5), matIndustrialBlue);
    stripe.position.set(0.02, 0.96, 0);
    armGrp.add(stripe);
    registerPart('sew_arm_housing', armGrp, true, new THREE.Vector3(0, 1.05, -0.4));

    // Layer 3: Needle Bar & Presser Foot
    const needleGrp = new THREE.Group();
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.56, 14), matChrome);
    bar.position.set(-0.82, 0.64, 0);
    needleGrp.add(bar);
    const needle = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.002, 0.24, 8), matMachinedSteel);
    needle.position.set(-0.82, 0.36, 0);
    needleGrp.add(needle);
    const presser = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.025, 0.07), matChrome);
    presser.position.set(-0.82, 0.34, 0.04);
    needleGrp.add(presser);
    const presserBar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.42, 12), matMachinedSteel);
    presserBar.position.set(-0.74, 0.56, 0.05);
    needleGrp.add(presserBar);
    registerPart('sew_needle_bar', needleGrp, false, new THREE.Vector3(-1.0, 0.45, 0.25));

    // Layer 11: Thread Tension Assembly & Take-Up Lever
    const tensionGrp = new THREE.Group();
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.072, 0.14, 18), matChrome);
    dial.rotation.x = Math.PI / 2;
    dial.position.set(-0.86, 0.9, 0.28);
    tensionGrp.add(dial);
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.06, 16), matSafetyOrange);
    knob.rotation.x = Math.PI / 2;
    knob.position.set(-0.86, 0.9, 0.35);
    tensionGrp.add(knob);
    const lever = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.22, 0.025), matChrome);
    lever.position.set(-0.86, 1.12, 0.18);
    tensionGrp.add(lever);
    registerPart('sew_thread_tension', tensionGrp, false, new THREE.Vector3(-1.15, 0.65, 0.75));

    // Layer 4: Electronic Control Panel
    const panelGrp = new THREE.Group();
    const pbox = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 0.12), matPolymer);
    pbox.position.set(0.55, 0.96, 0.33);
    panelGrp.add(pbox);
    const screen = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.13, 0.02), matIndustrialBlue);
    screen.position.set(0.55, 0.99, 0.39);
    panelGrp.add(screen);
    const pcb = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.02), matCircuitGreen);
    pcb.position.set(0.55, 0.96, 0.29);
    panelGrp.add(pcb);
    registerPart('sew_control_panel', panelGrp, false, new THREE.Vector3(0.7, 0.85, 0.95));

    // Layer 5: Servo / Drive Motor
    const motorGrp = new THREE.Group();
    const mBody = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.42, 22), matDarkSteel);
    mBody.rotation.z = Math.PI / 2;
    mBody.position.set(0.78, 0.56, -0.34);
    motorGrp.add(mBody);
    const mCore = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.34, 18), matCopper);
    mCore.rotation.z = Math.PI / 2;
    mCore.position.set(0.78, 0.56, -0.34);
    motorGrp.add(mCore);
    registerPart('sew_drive_motor', motorGrp, false, new THREE.Vector3(1.25, 0.2, -0.75));

    // Layer 6: Handwheel, Pulley & Belt Transmission
    const wheelGrp = new THREE.Group();
    wheelGrp.position.set(0.98, 0.9, 0);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.11, 28), matChrome);
    wheel.rotation.z = Math.PI / 2;
    wheelGrp.add(wheel);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.026, 12, 28), matDarkSteel);
    rim.rotation.y = Math.PI / 2;
    wheelGrp.add(rim);
    rotatingParts.push(wheelGrp);
    registerPart('sew_handwheel', wheelGrp, false, new THREE.Vector3(1.45, 0.25, 0));

    // Layer 8: Internal Main Shaft & Bearings
    const shaftGrp = new THREE.Group();
    shaftGrp.position.set(0.05, 0.92, 0);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.75, 20), matMachinedSteel);
    shaft.rotation.z = Math.PI / 2;
    shaftGrp.add(shaft);
    const brgL = new THREE.Group();
    brgL.position.set(-0.62, 0, 0);
    addBearingRing(brgL, 0.12, 0.055, 0.08, matMachinedSteel, matBrass);
    shaftGrp.add(brgL);
    const brgR = new THREE.Group();
    brgR.position.set(0.55, 0, 0);
    addBearingRing(brgR, 0.12, 0.055, 0.08, matMachinedSteel, matBrass);
    shaftGrp.add(brgR);
    rotatingParts.push(shaftGrp);
    registerPart('sew_main_shaft', shaftGrp, false, new THREE.Vector3(0.35, 0.35, -0.8));

    // Layer 8: Rotary Hook / Bobbin Assembly
    const hookGrp = new THREE.Group();
    hookGrp.position.set(-0.82, 0.21, 0);
    const hook = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.09, 22), matBrass);
    hookGrp.add(hook);
    const bobbin = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.06, 16), matChrome);
    hookGrp.add(bobbin);
    rotatingParts.push(hookGrp);
    registerPart('sew_hook_assembly', hookGrp, false, new THREE.Vector3(-1.15, -0.35, 0.6));

    // Layer 10: Feed Dog
    const feedGrp = new THREE.Group();
    const dog = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.14), matCastIron);
    dog.position.set(-0.76, 0.33, 0.05);
    feedGrp.add(dog);
    registerPart('sew_feed_dog', feedGrp, false, new THREE.Vector3(-0.65, -0.2, 0.85));

    // Layer 9: Sensor Probes & Wiring Harness
    const wireGrp = new THREE.Group();
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.55, 0.86, 0.28),
      new THREE.Vector3(0.38, 0.56, 0.24),
      new THREE.Vector3(0.15, 0.22, 0.26),
      new THREE.Vector3(-0.45, 0.16, 0.24),
    ]);
    const loom = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.018, 8, false), matSafetyOrange);
    wireGrp.add(loom);
    registerPart('sew_wiring_harness', wireGrp, false, new THREE.Vector3(0.45, 0.15, 1.05));
  } else if (resolvedType === 'heat_press') {
    const matRedChassis = makeMaterial(0xb91c1c, 0.35, 0.44);
    const matSilicone = makeMaterial(0x334155, 0.04, 0.92);
    const matAluminum = makeMaterial(0xe2e8f0, 0.88, 0.26);
    const matHeaterGlow = makeMaterial(0xea580c, 0.72, 0.32, { emissive: 0x9a3412, emissiveIntensity: 0.45 });

    // Layer 1: Steel Base Frame
    const baseGrp = new THREE.Group();
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.18, 1.35), matDarkSteel);
    chassis.position.set(0, 0.09, 0);
    baseGrp.add(chassis);
    const rearPost = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.62, 0.28), matRedChassis);
    rearPost.position.set(0, 0.45, -0.5);
    baseGrp.add(rearPost);
    registerPart('hp_base_frame', baseGrp, false, new THREE.Vector3(0, -0.65, 0));

    // Layer 2: Lower Silicone Platen
    const botGrp = new THREE.Group();
    const lowerMetal = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.07, 1.05), matAluminum);
    lowerMetal.position.set(0, 0.25, 0.08);
    botGrp.add(lowerMetal);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.08, 1.02), matSilicone);
    pad.position.set(0, 0.32, 0.08);
    botGrp.add(pad);
    registerPart('hp_bottom_platen', botGrp, false, new THREE.Vector3(0, -0.25, 0.65));

    // Layer 2: Upper Heated Platen Housing (Outer Shell)
    const topGrp = new THREE.Group();
    const upperCover = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.16, 1.06), matRedChassis);
    upperCover.position.set(0, 0.9, 0.08);
    topGrp.add(upperCover);
    const solePlate = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.05, 1.04), matAluminum);
    solePlate.position.set(0, 0.8, 0.08);
    topGrp.add(solePlate);
    registerPart('hp_top_platen', topGrp, true, new THREE.Vector3(0, 0.85, 0.35));

    // Layer 11: 700 W Heating Element Coil (Internal!)
    const coilGrp = new THREE.Group();
    const coilCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.46, 0.85, -0.28),
      new THREE.Vector3(0.46, 0.85, -0.28),
      new THREE.Vector3(0.46, 0.85, -0.05),
      new THREE.Vector3(-0.46, 0.85, -0.05),
      new THREE.Vector3(-0.46, 0.85, 0.18),
      new THREE.Vector3(0.46, 0.85, 0.18),
      new THREE.Vector3(0.46, 0.85, 0.4),
      new THREE.Vector3(-0.46, 0.85, 0.4),
    ]);
    const coil = new THREE.Mesh(new THREE.TubeGeometry(coilCurve, 48, 0.032, 10, false), matHeaterGlow);
    coilGrp.add(coil);
    registerPart('hp_heater_coil', coilGrp, false, new THREE.Vector3(-0.95, 0.55, 0.7));

    // Layer 3: Clamshell Lever Arm & Pressure Adjustment Knob
    const armGrp = new THREE.Group();
    const armBar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 1.08), matDarkSteel);
    armBar.position.set(0, 1.06, -0.06);
    armGrp.add(armBar);
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.16, 16), matPolymer);
    knob.position.set(0, 1.24, 0.08);
    armGrp.add(knob);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.92, 14), matMachinedSteel);
    handle.rotation.z = Math.PI / 2;
    handle.position.set(0, 1.05, 0.74);
    armGrp.add(handle);
    registerPart('hp_press_arm', armGrp, false, new THREE.Vector3(0, 1.25, -0.55));

    // Layer 8: Hinge Pivot Shaft & Bushings
    const pivotGrp = new THREE.Group();
    pivotGrp.position.set(0, 0.76, -0.52);
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.58, 18), matMachinedSteel);
    pin.rotation.z = Math.PI / 2;
    pivotGrp.add(pin);
    const bushL = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.1, 18), matBrass);
    bushL.rotation.z = Math.PI / 2;
    bushL.position.set(-0.22, 0, 0);
    pivotGrp.add(bushL);
    const bushR = bushL.clone();
    bushR.position.set(0.22, 0, 0);
    pivotGrp.add(bushR);
    registerPart('hp_pivot_bearing', pivotGrp, false, new THREE.Vector3(0, 0.2, -1.15));

    // Layer 4: Digital PID Temp Controller & 220 VAC Relay Box
    const ctrlGrp = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 0.44), matPolymer);
    box.position.set(0.76, 0.48, 0.22);
    ctrlGrp.add(box);
    const disp = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.12, 0.22), matIndustrialBlue);
    disp.position.set(0.92, 0.54, 0.22);
    ctrlGrp.add(disp);
    registerPart('hp_pid_controller', ctrlGrp, false, new THREE.Vector3(1.15, 0.35, 0.6));

    // Layer 9: High-Temp Wiring Loom
    const wireGrp = new THREE.Group();
    const wc = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.62, 0.52, 0.18),
      new THREE.Vector3(0.45, 0.66, -0.36),
      new THREE.Vector3(0.12, 0.84, -0.45),
      new THREE.Vector3(0.0, 0.85, -0.25),
    ]);
    const wmesh = new THREE.Mesh(new THREE.TubeGeometry(wc, 22, 0.02, 8, false), matSafetyOrange);
    wireGrp.add(wmesh);
    registerPart('hp_wiring_loom', wireGrp, false, new THREE.Vector3(0.9, 0.3, -0.65));
  } else {
    // Universal fallback rotating assembly for custom machine types
    const baseGrp = new THREE.Group();
    const plate = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.18, 1.45), matDarkSteel);
    plate.position.set(0, 0.09, 0);
    baseGrp.add(plate);
    registerPart('mounting_base', baseGrp);

    const housingGrp = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 1.6, 28, 1, true), matIndustrialBlue);
    body.rotation.z = Math.PI / 2;
    body.position.set(0, 0.98, 0);
    housingGrp.add(body);
    registerPart('housing_frame', housingGrp, true);

    const rotorGrp = new THREE.Group();
    rotorGrp.position.set(0, 0.98, 0);
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.25, 24), matMachinedSteel);
    core.rotation.z = Math.PI / 2;
    rotorGrp.add(core);
    rotatingParts.push(rotorGrp);
    registerPart('rotor_assembly', rotorGrp);

    const deGrp = new THREE.Group();
    deGrp.position.set(0.85, 0.98, 0);
    addBearingRing(deGrp, 0.28, 0.14, 0.16, matMachinedSteel, matBrass);
    registerPart('de_bearing', deGrp);

    const coupGrp = new THREE.Group();
    coupGrp.position.set(1.35, 0.98, 0);
    const chub = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.28, 20), matCastIron);
    chub.rotation.z = Math.PI / 2;
    coupGrp.add(chub);
    rotatingParts.push(coupGrp);
    registerPart('shaft_coupling', coupGrp);
  }

  return {
    root,
    partGroups,
    rotatingParts,
    basePositions,
    explodeVectors,
    outerShellIds,
    dispose: () => {
      root.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.geometry.dispose();
          if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
          else mesh.material.dispose();
        }
      });
    },
  };
}
