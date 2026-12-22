import {
  FactoryRecord,
  Machine3DModelRecord,
  MachineComponentRecord,
  MachineRecord,
  SensorConfig,
  SensorGatewayRecord,
} from '../types.ts';

export const EXTENDED_SECTOR_MACHINE_TYPES = [
  { id: 'industrial_sewing_machine', label: 'Industrial Sewing Machine', industry: 'Garment & Apparel Manufacturing' },
  { id: 'heat_press', label: 'Industrial Heat Press', industry: 'Apparel Transfer & Curing' },
  { id: 'textile_machine', label: 'Textile Processing Machine', industry: 'Textile Manufacturing' },
  { id: 'automotive_engine', label: 'Automotive Engine', industry: 'Automotive Workshop' },
  { id: 'vehicle_bus', label: 'Commercial Bus', industry: 'Bus Depot & Transit' },
  { id: 'heavy_truck', label: 'Heavy Truck', industry: 'Heavy Commercial Fleet' },
  { id: 'aviation_equipment', label: 'Aviation Equipment', industry: 'Aircraft & MRO' },
  { id: 'agricultural_machine', label: 'Agricultural Machinery', industry: 'Agriculture' },
  { id: 'construction_equipment', label: 'Construction Equipment', industry: 'Construction Site' },
  { id: 'welding_machine', label: 'Welding Machine', industry: 'Fabrication & Assembly' },
  { id: 'printing_machine', label: 'Industrial Printing Machine', industry: 'Textile & Packaging Print' },
] as const;

export const LAYER_DEFINITIONS = [
  { layer: 1, name: 'Complete Machine Exterior', description: 'Assembled outer silhouette and structural envelope' },
  { layer: 2, name: 'Outer Body & Protective Casing', description: 'Removable guards, bed plates, shrouds, and covers' },
  { layer: 3, name: 'Mechanical Assemblies', description: 'Needle bars, platens, frames, feed dogs, and clamps' },
  { layer: 4, name: 'Electrical & Electronic Assemblies', description: 'PID controllers, control boxes, relays, and PCBs' },
  { layer: 5, name: 'Motors & Drive Systems', description: 'Servo motors, AC drives, rotors, and stators' },
  { layer: 6, name: 'Transmission & Gear Systems', description: 'Belts, handwheels, gearboxes, pulleys, and clutches' },
  { layer: 7, name: 'Hydraulic, Pneumatic & Lubrication', description: 'Oil pans, lubrication pumps, manifolds, and valves' },
  { layer: 8, name: 'Internal Shafts, Bearings & Moving Parts', description: 'Bearings, hook assemblies, crankshafts, and pivots' },
  { layer: 9, name: 'Sensors & Wiring Connections', description: 'Thermocouples, accelerometers, oil probes, and looms' },
  { layer: 10, name: 'Individual Component Inspection', description: 'Isolated primary sub-assembly level inspection' },
  { layer: 11, name: 'Subcomponent Inspection', description: 'Fasteners, seals, springs, and tension disks (schematic where CAD unavailable)' },
  { layer: 12, name: 'Fault-Affected Internal Regions', description: 'Active anomaly zones highlighted by sensor evidence' },
] as const;

export function buildGarmentAndApparelFactory(): FactoryRecord {
  return {
    factory_id: 'FAC-04',
    name: 'Apparel & Garment Manufacturing Unit',
    location: 'Garment Line A — Industrial Sewing & Heat Press Wing',
    sector: 'Textile & Apparel Manufacturing',
    timezone: 'UTC',
    created_at: new Date().toISOString(),
  };
}

function makeSewingComponents(
  machineId: string,
  modelId: string,
  manufacturer: string,
  model: string,
  sensorPrefix: string
): MachineComponentRecord[] {
  const geoProv = 'procedural_schematic' as const;
  const mfgRef = `${manufacturer} ${model} (Exact CAD not supplied — schematic representation)`;

  return [
    {
      component_id: `CMP-${machineId}-BED`,
      machine_id: machineId,
      model_id: modelId,
      component_name: 'Cast Bed Plate & Work Surface',
      component_type: 'enclosure',
      parent_component_id: null,
      mesh_identifier: 'sew_bed_plate',
      layer_number: 1,
      spatial_coordinates: { x: 0, y: 0.25, z: 0 },
      explode_vector: { x: 0, y: -0.55, z: 0 },
      health_status: 'healthy',
      associated_sensor_ids: [],
      connected_component_ids: [`CMP-${machineId}-OIL-PAN`, `CMP-${machineId}-ARM`, `CMP-${machineId}-HOOK`],
      metadata: {
        material_spec: 'Unverified — schematic cast aluminum/iron bed',
        service_interval_hours: 20000,
        criticality: 'low',
        function_description: 'Supports fabric flow, throat plate mounting, and houses lower hook shaft clearance.',
        operating_conditions: 'Ambient workshop floor; verify manufacturer manual for mounting torque.',
        maintenance_instructions: 'Clear lint and debris around throat plate and feed dog slot daily.',
        replacement_info: 'Replace only if bed flatness or mounting bores are damaged.',
        manufacturer_reference: mfgRef,
        geometry_provenance: geoProv,
      },
    },
    {
      component_id: `CMP-${machineId}-ARM`,
      machine_id: machineId,
      model_id: modelId,
      component_name: 'Upper Arm Housing & Outer Casing',
      component_type: 'enclosure',
      parent_component_id: `CMP-${machineId}-BED`,
      mesh_identifier: 'sew_arm_housing',
      layer_number: 2,
      spatial_coordinates: { x: 0, y: 0.95, z: 0 },
      explode_vector: { x: 0, y: 1.05, z: -0.4 },
      health_status: 'healthy',
      associated_sensor_ids: [`${sensorPrefix}-TEMP`],
      connected_component_ids: [`CMP-${machineId}-BED`, `CMP-${machineId}-NEEDLE`, `CMP-${machineId}-HANDWHEEL`, `CMP-${machineId}-SHAFT`],
      metadata: {
        material_spec: 'Unverified — schematic enameled casting',
        service_interval_hours: 25000,
        criticality: 'medium',
        function_description: 'Protective casing housing upper main shaft, lubrication channels, and take-up linkages.',
        operating_conditions: 'Clean, dry garment unit; monitor outer casing temperature during continuous shifts.',
        maintenance_instructions: 'Inspect sight-glass oil indicator and check for casing oil seepage.',
        replacement_info: 'Refer to OEM exploded parts manual before disassembly.',
        manufacturer_reference: mfgRef,
        geometry_provenance: geoProv,
      },
    },
    {
      component_id: `CMP-${machineId}-NEEDLE`,
      machine_id: machineId,
      model_id: modelId,
      component_name: 'Needle Bar & Presser Foot Mechanism',
      component_type: 'mechanical',
      parent_component_id: `CMP-${machineId}-ARM`,
      mesh_identifier: 'sew_needle_bar',
      layer_number: 3,
      spatial_coordinates: { x: -0.82, y: 0.72, z: 0 },
      explode_vector: { x: -1.0, y: 0.45, z: 0.25 },
      health_status: 'healthy',
      associated_sensor_ids: [`${sensorPrefix}-VIB`, `${sensorPrefix}-POS`],
      connected_component_ids: [`CMP-${machineId}-ARM`, `CMP-${machineId}-TENSION`, `CMP-${machineId}-HOOK`, `CMP-${machineId}-FEED`],
      metadata: {
        material_spec: 'Unverified — schematic hardened steel bar',
        service_interval_hours: 2500,
        criticality: 'high',
        function_description: 'Reciprocating needle carrier and presser assembly forming lockstitch/chainstitch cycles.',
        operating_conditions: 'High-frequency vertical stroke; verify exact needle system from OEM manual.',
        maintenance_instructions: 'Check needle straightness, needle-to-hook timing, and presser foot pressure.',
        replacement_info: 'Use OEM-specified needle size and bar bushing clearances.',
        manufacturer_reference: mfgRef,
        geometry_provenance: geoProv,
      },
    },
    {
      component_id: `CMP-${machineId}-TENSION`,
      machine_id: machineId,
      model_id: modelId,
      component_name: 'Thread Tension Assembly & Take-Up Lever',
      component_type: 'mechanical',
      parent_component_id: `CMP-${machineId}-ARM`,
      mesh_identifier: 'sew_thread_tension',
      layer_number: 11,
      spatial_coordinates: { x: -0.88, y: 0.96, z: 0.24 },
      explode_vector: { x: -1.15, y: 0.65, z: 0.75 },
      health_status: 'healthy',
      associated_sensor_ids: [`${sensorPrefix}-LOAD`],
      connected_component_ids: [`CMP-${machineId}-NEEDLE`, `CMP-${machineId}-ARM`],
      metadata: {
        material_spec: 'Unverified — schematic chrome tension disks & spring',
        service_interval_hours: 4000,
        criticality: 'medium',
        function_description: 'Regulates upper thread tension and pulls thread slack tightly into each stitch.',
        operating_conditions: 'Continuous sliding thread friction; sensitive to lint accumulation.',
        maintenance_instructions: 'Clean lint between tension discs and inspect check-spring return motion.',
        replacement_info: 'Replace scored discs or fatigued tension springs with verified OEM parts.',
        manufacturer_reference: mfgRef,
        geometry_provenance: geoProv,
      },
    },
    {
      component_id: `CMP-${machineId}-PANEL`,
      machine_id: machineId,
      model_id: modelId,
      component_name: 'Electronic Control Box & Operator Panel',
      component_type: 'electrical',
      parent_component_id: `CMP-${machineId}-ARM`,
      mesh_identifier: 'sew_control_panel',
      layer_number: 4,
      spatial_coordinates: { x: 0.52, y: 1.02, z: 0.34 },
      explode_vector: { x: 0.7, y: 0.85, z: 0.95 },
      health_status: 'healthy',
      associated_sensor_ids: [`${sensorPrefix}-CURR`, `${sensorPrefix}-VOLT`],
      connected_component_ids: [`CMP-${machineId}-MOTOR`, `CMP-${machineId}-WIRING`],
      metadata: {
        material_spec: 'Unverified — schematic industrial enclosure & PCB',
        service_interval_hours: 20000,
        criticality: 'high',
        function_description: 'Speed control, stitch pattern interface, safety interlocks, and error diagnostics.',
        operating_conditions: 'Check machine nameplate for exact supply voltage & phase.',
        maintenance_instructions: 'Verify supply grounding, dust filters, and emergency stop interlock response.',
        replacement_info: 'Power down and discharge capacitors before servicing electronics.',
        manufacturer_reference: mfgRef,
        geometry_provenance: geoProv,
      },
    },
    {
      component_id: `CMP-${machineId}-MOTOR`,
      machine_id: machineId,
      model_id: modelId,
      component_name: 'Servo / Drive Motor Assembly',
      component_type: 'Motors',
      parent_component_id: `CMP-${machineId}-BED`,
      mesh_identifier: 'sew_drive_motor',
      layer_number: 5,
      spatial_coordinates: { x: 0.82, y: 0.42, z: -0.25 },
      explode_vector: { x: 1.25, y: 0.2, z: -0.75 },
      health_status: 'healthy',
      associated_sensor_ids: [`${sensorPrefix}-TEMP`, `${sensorPrefix}-CURR`, `${sensorPrefix}-RPM`],
      connected_component_ids: [`CMP-${machineId}-PANEL`, `CMP-${machineId}-HANDWHEEL`, `CMP-${machineId}-WIRING`],
      metadata: {
        material_spec: 'Unverified — schematic direct-drive / under-table motor',
        service_interval_hours: 15000,
        criticality: 'high',
        function_description: 'Converts electrical power into regulated rotary torque driving the main shaft.',
        operating_conditions: 'Monitor stator temperature, phase current, and stalling/no-start faults.',
        maintenance_instructions: 'Keep cooling vents free of textile lint; inspect encoder connector.',
        replacement_info: 'Verify exact wattage, shaft taper, and mounting pattern before ordering.',
        manufacturer_reference: mfgRef,
        geometry_provenance: geoProv,
      },
    },
    {
      component_id: `CMP-${machineId}-HANDWHEEL`,
      machine_id: machineId,
      model_id: modelId,
      component_name: 'Handwheel, Pulley & Belt Transmission',
      component_type: 'Belts',
      parent_component_id: `CMP-${machineId}-SHAFT`,
      mesh_identifier: 'sew_handwheel',
      layer_number: 6,
      spatial_coordinates: { x: 0.96, y: 0.88, z: 0 },
      explode_vector: { x: 1.45, y: 0.25, z: 0 },
      health_status: 'healthy',
      associated_sensor_ids: [`${sensorPrefix}-RPM`],
      connected_component_ids: [`CMP-${machineId}-MOTOR`, `CMP-${machineId}-SHAFT`],
      metadata: {
        material_spec: 'Unverified — schematic polymer/aluminum pulley & V-belt',
        service_interval_hours: 8000,
        criticality: 'medium',
        function_description: 'Transfers motor rotation to the upper main shaft and allows manual cycle positioning.',
        operating_conditions: 'Inspect guard integrity and belt tension periodically.',
        maintenance_instructions: 'Check belt glazing, tension deflection, and handwheel thread wrap.',
        replacement_info: 'Always isolate power (LOTO) before removing belt guards.',
        manufacturer_reference: mfgRef,
        geometry_provenance: geoProv,
      },
    },
    {
      component_id: `CMP-${machineId}-OIL-PAN`,
      machine_id: machineId,
      model_id: modelId,
      component_name: 'Oil Reservoir & Lubrication System',
      component_type: 'hydraulic',
      parent_component_id: `CMP-${machineId}-BED`,
      mesh_identifier: 'sew_oil_pan',
      layer_number: 7,
      spatial_coordinates: { x: 0, y: 0.1, z: 0 },
      explode_vector: { x: 0, y: -0.95, z: 0 },
      health_status: 'healthy',
      associated_sensor_ids: [`${sensorPrefix}-OIL`, `${sensorPrefix}-OILP`],
      connected_component_ids: [`CMP-${machineId}-BED`, `CMP-${machineId}-SHAFT`, `CMP-${machineId}-HOOK`],
      metadata: {
        material_spec: 'Unverified — schematic oil sump, wick & pump circuit',
        service_interval_hours: 2000,
        criticality: 'high',
        function_description: 'Supplies filtered sewing machine oil to bearings, needle bar, and rotary hook race.',
        operating_conditions: 'Requires verified minimum oil level & pressure; low oil halts safe operation.',
        maintenance_instructions: 'Inspect oil sight window, check oil pan gaskets for leaks, refill OEM-grade oil.',
        replacement_info: 'Replace oil filter/screen and clean magnetic sump plug during oil change.',
        manufacturer_reference: mfgRef,
        geometry_provenance: geoProv,
      },
    },
    {
      component_id: `CMP-${machineId}-SHAFT`,
      machine_id: machineId,
      model_id: modelId,
      component_name: 'Upper Main Shaft & Sleeve Bearings',
      component_type: 'Bearings',
      parent_component_id: `CMP-${machineId}-ARM`,
      mesh_identifier: 'sew_main_shaft',
      layer_number: 8,
      spatial_coordinates: { x: 0.05, y: 0.88, z: 0 },
      explode_vector: { x: 0.35, y: 0.35, z: -0.8 },
      health_status: 'healthy',
      associated_sensor_ids: [`${sensorPrefix}-VIB`, `${sensorPrefix}-RPM`, `${sensorPrefix}-AUD`],
      connected_component_ids: [`CMP-${machineId}-HANDWHEEL`, `CMP-${machineId}-NEEDLE`, `CMP-${machineId}-OIL-PAN`],
      metadata: {
        material_spec: 'Unverified — schematic precision-ground alloy shaft',
        service_interval_hours: 12000,
        criticality: 'high',
        function_description: 'Synchronizes needle bar, take-up lever, and lower hook drive shaft timing.',
        operating_conditions: 'Relies on continuous lubrication film to prevent bearing galling.',
        maintenance_instructions: 'Check axial play, acoustic whine, and bearing housing vibration.',
        replacement_info: 'Confirm OEM bearing clearance and timing mark alignment.',
        manufacturer_reference: mfgRef,
        geometry_provenance: geoProv,
      },
    },
    {
      component_id: `CMP-${machineId}-HOOK`,
      machine_id: machineId,
      model_id: modelId,
      component_name: 'Rotary Hook / Bobbin Assembly',
      component_type: 'Rotors',
      parent_component_id: `CMP-${machineId}-BED`,
      mesh_identifier: 'sew_hook_assembly',
      layer_number: 8,
      spatial_coordinates: { x: -0.82, y: 0.22, z: 0 },
      explode_vector: { x: -1.15, y: -0.35, z: 0.6 },
      health_status: 'healthy',
      associated_sensor_ids: [`${sensorPrefix}-AUD`, `${sensorPrefix}-OILP`],
      connected_component_ids: [`CMP-${machineId}-NEEDLE`, `CMP-${machineId}-OIL-PAN`, `CMP-${machineId}-FEED`],
      metadata: {
        material_spec: 'Unverified — schematic hardened tool steel hook race',
        service_interval_hours: 5000,
        criticality: 'high',
        function_description: 'Catches needle thread loop to interlock stitches accurately.',
        operating_conditions: 'High rotary speed; sensitive to dry lubrication or needle strike burrs.',
        maintenance_instructions: 'Clear lint from bobbin case, inspect hook tip for burrs, verify oil drip.',
        replacement_info: 'Re-time needle-to-hook clearance after replacement using OEM gauge.',
        manufacturer_reference: mfgRef,
        geometry_provenance: geoProv,
      },
    },
    {
      component_id: `CMP-${machineId}-FEED`,
      machine_id: machineId,
      model_id: modelId,
      component_name: 'Feed Dog & Lower Transport Mechanism',
      component_type: 'mechanical',
      parent_component_id: `CMP-${machineId}-BED`,
      mesh_identifier: 'sew_feed_dog',
      layer_number: 10,
      spatial_coordinates: { x: -0.68, y: 0.34, z: 0.08 },
      explode_vector: { x: -0.65, y: -0.2, z: 0.85 },
      health_status: 'healthy',
      associated_sensor_ids: [`${sensorPrefix}-POS`],
      connected_component_ids: [`CMP-${machineId}-HOOK`, `CMP-${machineId}-NEEDLE`],
      metadata: {
        material_spec: 'Unverified — schematic serrated steel feed dog',
        service_interval_hours: 6000,
        criticality: 'medium',
        function_description: 'Advances garment layers uniformly between stitch strokes.',
        operating_conditions: 'Check tooth height relative to throat plate.',
        maintenance_instructions: 'Brush out compacted textile lint weekly.',
        replacement_info: 'Match tooth pitch to fabric weight per OEM manual.',
        manufacturer_reference: mfgRef,
        geometry_provenance: geoProv,
      },
    },
    {
      component_id: `CMP-${machineId}-WIRING`,
      machine_id: machineId,
      model_id: modelId,
      component_name: 'Sensor Probes & Wiring Harness',
      component_type: 'electrical',
      parent_component_id: `CMP-${machineId}-PANEL`,
      mesh_identifier: 'sew_wiring_harness',
      layer_number: 9,
      spatial_coordinates: { x: 0.28, y: 0.56, z: 0.24 },
      explode_vector: { x: 0.45, y: 0.15, z: 1.05 },
      health_status: 'healthy',
      associated_sensor_ids: [`${sensorPrefix}-TEMP`, `${sensorPrefix}-VIB`, `${sensorPrefix}-OIL`],
      connected_component_ids: [`CMP-${machineId}-PANEL`, `CMP-${machineId}-MOTOR`, `CMP-${machineId}-OIL-PAN`],
      metadata: {
        material_spec: 'Unverified — schematic shielded sensor harness',
        service_interval_hours: 20000,
        criticality: 'medium',
        function_description: 'Routes thermocouple, vibration, oil-level, and safety interlock signals.',
        operating_conditions: 'Inspect insulation jackets near moving belts and hot housings.',
        maintenance_instructions: 'Verify connector strain relief and zero chafing.',
        replacement_info: 'Label leads prior to replacement.',
        manufacturer_reference: mfgRef,
        geometry_provenance: geoProv,
      },
    },
  ];
}

function makeSewingSensors(machineId: string): SensorConfig[] {
  const p = `SEN-${machineId}`;
  return [
    {
      sensor_id: `${p}-OIL`, machine_id: machineId, component_id: `CMP-${machineId}-OIL-PAN`,
      name: 'Sump Oil Level', type: 'oil_level', unit: '%',
      min_normal: 55, max_normal: 95, warning_threshold: 40, critical_threshold: 25, sampling_hz: 1,
      protocol: 'SIMULATED', source_mode: 'simulated', last_value: 78, sensor_health: 'healthy',
    },
    {
      sensor_id: `${p}-OILP`, machine_id: machineId, component_id: `CMP-${machineId}-HOOK`,
      name: 'Lubrication Oil Pressure', type: 'oil_pressure', unit: 'bar',
      min_normal: 0.8, max_normal: 2.2, warning_threshold: 0.55, critical_threshold: 0.3, sampling_hz: 2,
      protocol: 'SIMULATED', source_mode: 'simulated', last_value: 1.35, sensor_health: 'healthy',
    },
    {
      sensor_id: `${p}-VIB`, machine_id: machineId, component_id: `CMP-${machineId}-SHAFT`,
      name: 'Main Shaft Vibration RMS', type: 'vibration', unit: 'mm/s',
      min_normal: 0.4, max_normal: 2.8, warning_threshold: 4.5, critical_threshold: 6.5, sampling_hz: 1000,
      protocol: 'SIMULATED', source_mode: 'simulated', last_value: 1.4, sensor_health: 'healthy',
    },
    {
      sensor_id: `${p}-TEMP`, machine_id: machineId, component_id: `CMP-${machineId}-MOTOR`,
      name: 'Motor & Arm Temperature', type: 'temperature', unit: '°C',
      min_normal: 28, max_normal: 56, warning_threshold: 68, critical_threshold: 82, sampling_hz: 1,
      protocol: 'SIMULATED', source_mode: 'simulated', last_value: 44.2, sensor_health: 'healthy',
    },
    {
      sensor_id: `${p}-CURR`, machine_id: machineId, component_id: `CMP-${machineId}-PANEL`,
      name: 'Servo Drive Current', type: 'current', unit: 'A',
      min_normal: 0.8, max_normal: 4.2, warning_threshold: 5.5, critical_threshold: 7.0, sampling_hz: 20,
      protocol: 'SIMULATED', source_mode: 'simulated', last_value: 2.1, sensor_health: 'healthy',
    },
    {
      sensor_id: `${p}-VOLT`, machine_id: machineId, component_id: `CMP-${machineId}-PANEL`,
      name: 'Line Supply Voltage', type: 'voltage', unit: 'V',
      min_normal: 210, max_normal: 235, warning_threshold: 200, critical_threshold: 190, sampling_hz: 1,
      protocol: 'SIMULATED', source_mode: 'simulated', last_value: 222, sensor_health: 'healthy',
    },
    {
      sensor_id: `${p}-RPM`, machine_id: machineId, component_id: `CMP-${machineId}-HANDWHEEL`,
      name: 'Main Shaft Speed', type: 'rpm', unit: 'RPM',
      min_normal: 1200, max_normal: 4500, warning_threshold: 900, critical_threshold: 300, sampling_hz: 10,
      protocol: 'SIMULATED', source_mode: 'simulated', last_value: 2800, sensor_health: 'healthy',
    },
    {
      sensor_id: `${p}-AUD`, machine_id: machineId, component_id: `CMP-${machineId}-HOOK`,
      name: 'Rotary Hook Acoustic Mic', type: 'acoustic', unit: 'dBA',
      min_normal: 52, max_normal: 72, warning_threshold: 80, critical_threshold: 88, sampling_hz: 16000,
      protocol: 'SIMULATED', source_mode: 'simulated', last_value: 63, sensor_health: 'healthy',
    },
    {
      sensor_id: `${p}-POS`, machine_id: machineId, component_id: `CMP-${machineId}-NEEDLE`,
      name: 'Needle Bar Position Encoder', type: 'position', unit: 'deg',
      min_normal: 0, max_normal: 360, warning_threshold: 365, critical_threshold: 370, sampling_hz: 100,
      protocol: 'SIMULATED', source_mode: 'simulated', last_value: 180, sensor_health: 'healthy',
    },
    {
      sensor_id: `${p}-LOAD`, machine_id: machineId, component_id: `CMP-${machineId}-TENSION`,
      name: 'Thread Tension Load Cell', type: 'load', unit: 'cN',
      min_normal: 45, max_normal: 120, warning_threshold: 145, critical_threshold: 180, sampling_hz: 50,
      protocol: 'SIMULATED', source_mode: 'simulated', last_value: 78, sensor_health: 'healthy',
    },
  ];
}

export function buildSevenPromptMachines(): {
  factories: FactoryRecord[];
  machines: MachineRecord[];
  sensors: SensorConfig[];
  models3d: Machine3DModelRecord[];
  components: MachineComponentRecord[];
  gateways: SensorGatewayRecord[];
} {
  const now = new Date().toISOString();
  const fac = buildGarmentAndApparelFactory();
  const photoNote =
    'Referenced in Master Prompt; no image attachment received in this turn. Upload machine plate photo in Machine Profile to attach visually.';

  const sewingSpecs: Array<{
    id: string;
    name: string;
    manufacturer: string;
    model: string;
    country: string;
    health: number;
    state: MachineRecord['operational_state'];
    risk: MachineRecord['risk_level'];
    oilPct: number;
    oilBar: number;
    temp: number;
    vib: number;
    rpm: number;
    curr: number;
    scenario: string;
  }> = [
    {
      id: 'M019',
      name: 'Kansai Special KS 260998 Sewing Machine',
      manufacturer: 'Kansai Special',
      model: 'KS 260998',
      country: 'Japan',
      health: 92.4,
      state: 'running',
      risk: 'low',
      oilPct: 82,
      oilBar: 1.45,
      temp: 44.5,
      vib: 1.45,
      rpm: 2950,
      curr: 2.2,
      scenario: 'normal_operation',
    },
    {
      id: 'M020',
      name: 'Brother S-7200B-433 Industrial Sewing Machine',
      manufacturer: 'Brother Industries Ltd.',
      model: 'S-7200B-433',
      country: 'China (as marked on the machine plate)',
      health: 71.2,
      state: 'warning',
      risk: 'moderate',
      oilPct: 34, // Demonstrates low oil warning visibly in AR/VR/Dashboard (clearly SIMULATED)
      oilBar: 0.48,
      temp: 54.8,
      vib: 3.1,
      rpm: 2150,
      curr: 2.9,
      scenario: 'low_lubrication_warning',
    },
    {
      id: 'M021',
      name: 'Brother T-8450B-003 Industrial Sewing Machine',
      manufacturer: 'Brother Industries Ltd.',
      model: 'T-8450B-003',
      country: 'China (as marked on the machine plate)',
      health: 90.8,
      state: 'running',
      risk: 'low',
      oilPct: 79,
      oilBar: 1.38,
      temp: 46.2,
      vib: 1.65,
      rpm: 2600,
      curr: 2.5,
      scenario: 'normal_operation',
    },
    {
      id: 'M022',
      name: 'Brother RH-981A-01 Industrial Sewing Machine',
      manufacturer: 'Brother Industries Ltd.',
      model: 'RH-981A-01',
      country: 'Japan',
      health: 93.6,
      state: 'running',
      risk: 'low',
      oilPct: 85,
      oilBar: 1.52,
      temp: 42.1,
      vib: 1.28,
      rpm: 2400,
      curr: 2.0,
      scenario: 'normal_operation',
    },
    {
      id: 'M023',
      name: 'Brother KE-430D-02 Industrial Sewing Machine',
      manufacturer: 'Brother Industries Ltd.',
      model: 'KE-430D-02',
      country: 'Japan',
      health: 91.5,
      state: 'running',
      risk: 'low',
      oilPct: 76,
      oilBar: 1.31,
      temp: 45.0,
      vib: 1.52,
      rpm: 2700,
      curr: 2.3,
      scenario: 'normal_operation',
    },
    {
      id: 'M024',
      name: 'Brother KE-436C Industrial Sewing Machine',
      manufacturer: 'Brother Industries Ltd.',
      model: 'KE-436C',
      country: 'Japan',
      health: 89.4,
      state: 'running',
      risk: 'low',
      oilPct: 74,
      oilBar: 1.29,
      temp: 47.4,
      vib: 1.72,
      rpm: 2550,
      curr: 2.4,
      scenario: 'normal_operation',
    },
  ];

  const machines: MachineRecord[] = [];
  const sensors: SensorConfig[] = [];
  const models3d: Machine3DModelRecord[] = [];
  const components: MachineComponentRecord[] = [];

  for (const spec of sewingSpecs) {
    const mSensors = makeSewingSensors(spec.id);
    // Sync initial sensor last_value with spec baseline
    for (const s of mSensors) {
      if (s.type === 'oil_level') s.last_value = spec.oilPct;
      if (s.type === 'oil_pressure') s.last_value = spec.oilBar;
      if (s.type === 'temperature') s.last_value = spec.temp;
      if (s.type === 'vibration') s.last_value = spec.vib;
      if (s.type === 'rpm') s.last_value = spec.rpm;
      if (s.type === 'current') s.last_value = spec.curr;
      s.last_updated = now;
    }

    const modelId = `3D-${spec.id}`;
    const mComps = makeSewingComponents(spec.id, modelId, spec.manufacturer, spec.model, `SEN-${spec.id}`);
    if (spec.oilPct <= 40) {
      const oilComp = mComps.find((c) => c.component_id === `CMP-${spec.id}-OIL-PAN`);
      if (oilComp) oilComp.health_status = 'warning';
    }

    machines.push({
      machine_id: spec.id,
      factory_id: fac.factory_id,
      name: spec.name,
      machine_type: 'industrial_sewing_machine',
      industry: 'Garment & Apparel Manufacturing',
      manufacturer: spec.manufacturer,
      model: spec.model,
      country_of_origin: spec.country,
      oil_level_pct: spec.oilPct,
      oil_pressure_bar: spec.oilBar,
      humidity_pct: 48,
      voltage_v: 222,
      specification_provenance: 'mixed_verified_and_estimated',
      plate_verified_fields: ['manufacturer', 'model', 'country_of_origin', 'machine_category'],
      unavailable_specs_note:
        'Internal BOM, exact torque ratings, oil sump capacity, and OEM STEP/IGES CAD geometry are unavailable. Displayed 3D geometry and sensor thresholds are schematic/simulated until manufacturer manuals or live IoT probes are uploaded.',
      reference_photo_note: photoNote,
      installation_date: '2024-02-10',
      operating_hours: 1840,
      health_score: spec.health,
      operational_state: spec.state,
      risk_level: spec.risk,
      temperature: spec.temp,
      vibration: spec.vib,
      rpm: spec.rpm,
      current: spec.curr,
      pressure: spec.oilBar,
      energy_kw: Number(((spec.curr * 222) / 1000).toFixed(2)),
      simulation_scenario: spec.scenario,
      simulation_flag: true,
      data_origin: 'simulated',
      provenance: 'SIMULATED',
      associated_datasets: ['DS-MIMII', 'DS-TOYADMOS', 'DS-CWRU', 'DS-DOC-MANUALSLIB', 'DS-DOC-ISO'],
      known_failure_modes: [
        'Low lubrication / dry oil sump',
        'Needle bar / hook timing drift',
        'Thread tension imbalance',
        'Main shaft bearing wear',
        'Servo motor overheating / no-start fault',
      ],
      model_3d_id: modelId,
      last_updated: now,
      sensors: mSensors,
    });

    sensors.push(...mSensors);
    components.push(...mComps);
    models3d.push({
      model_id: modelId,
      machine_id: spec.id,
      model_name: `${spec.manufacturer} ${spec.model} Schematic 12-Layer Twin`,
      model_format: 'procedural_threejs_mesh',
      asset_url: `/api/digital-twin/models/${spec.id}`,
      component_registry: mComps.map((c) => c.component_id),
      model_version: '3.0.0-schematic',
      asset_source: 'INDUSTRIAL-GUARD X Procedural Schematic Assembly (OEM CAD unavailable)',
      licence: 'Project-Created Procedural Asset (Apache-2.0)',
      model_status: 'active',
      created_at: now,
    });
  }

  // Machine Dataset G — Impress J66 Industrial Heat Press (Exact plate fields verified from prompt!)
  const hpId = 'M025';
  const hpModelId = '3D-M025';
  const hpSensors: SensorConfig[] = [
    {
      sensor_id: 'SEN-M025-TEMP', machine_id: hpId, component_id: 'CMP-M025-HEATER',
      name: 'Heated Platen Thermocouple', type: 'temperature', unit: '°C',
      min_normal: 130, max_normal: 195, warning_threshold: 205, critical_threshold: 220, sampling_hz: 1,
      protocol: 'SIMULATED', source_mode: 'simulated', last_value: 162.4, last_updated: now, sensor_health: 'healthy',
    },
    {
      sensor_id: 'SEN-M025-VOLT', machine_id: hpId, component_id: 'CMP-M025-CONTROLLER',
      name: 'Single-Phase Supply Voltage (220 VAC nominal)', type: 'voltage', unit: 'VAC',
      min_normal: 205, max_normal: 235, warning_threshold: 198, critical_threshold: 185, sampling_hz: 1,
      protocol: 'SIMULATED', source_mode: 'simulated', last_value: 220.2, last_updated: now, sensor_health: 'healthy',
    },
    {
      sensor_id: 'SEN-M025-CURR', machine_id: hpId, component_id: 'CMP-M025-HEATER',
      name: 'Heater Circuit Current (~3.18 A @ 700W/220V)', type: 'current', unit: 'A',
      min_normal: 0.2, max_normal: 3.4, warning_threshold: 3.9, critical_threshold: 4.5, sampling_hz: 5,
      protocol: 'SIMULATED', source_mode: 'simulated', last_value: 3.12, last_updated: now, sensor_health: 'healthy',
    },
    {
      sensor_id: 'SEN-M025-PRES', machine_id: hpId, component_id: 'CMP-M025-PLATEN-TOP',
      name: 'Clamping Pressure Sensor', type: 'pressure', unit: 'bar',
      min_normal: 2.0, max_normal: 6.0, warning_threshold: 7.0, critical_threshold: 8.5, sampling_hz: 5,
      protocol: 'SIMULATED', source_mode: 'simulated', last_value: 3.8, last_updated: now, sensor_health: 'healthy',
    },
    {
      sensor_id: 'SEN-M025-PROX', machine_id: hpId, component_id: 'CMP-M025-ARM',
      name: 'Platen Close Proximity Switch', type: 'proximity', unit: 'bool',
      min_normal: 0, max_normal: 1, warning_threshold: 2, critical_threshold: 2, sampling_hz: 10,
      protocol: 'SIMULATED', source_mode: 'simulated', last_value: 1, last_updated: now, sensor_health: 'healthy',
    },
    {
      sensor_id: 'SEN-M025-HUM', machine_id: hpId, component_id: 'CMP-M025-BASE',
      name: 'Press Ambient Humidity', type: 'humidity', unit: '%RH',
      min_normal: 30, max_normal: 65, warning_threshold: 75, critical_threshold: 85, sampling_hz: 0.5,
      protocol: 'SIMULATED', source_mode: 'simulated', last_value: 46, last_updated: now, sensor_health: 'healthy',
    },
    {
      sensor_id: 'SEN-M025-VIB', machine_id: hpId, component_id: 'CMP-M025-PIVOT',
      name: 'Hinge Arm Vibration', type: 'vibration', unit: 'mm/s',
      min_normal: 0.1, max_normal: 1.5, warning_threshold: 2.8, critical_threshold: 4.5, sampling_hz: 100,
      protocol: 'SIMULATED', source_mode: 'simulated', last_value: 0.42, last_updated: now, sensor_health: 'healthy',
    },
  ];

  const hpGeo = 'procedural_schematic' as const;
  const hpRef = 'Impress Apparel Machines Pvt. Ltd. J66 (S/N 18203, 700 W, 220 VAC 1-Phase — schematic 3D)';
  const hpComps: MachineComponentRecord[] = [
    {
      component_id: 'CMP-M025-BASE', machine_id: hpId, model_id: hpModelId,
      component_name: 'Steel Base Frame & Lower Support', component_type: 'enclosure',
      parent_component_id: null, mesh_identifier: 'hp_base_frame', layer_number: 1,
      spatial_coordinates: { x: 0, y: 0.14, z: 0 }, explode_vector: { x: 0, y: -0.65, z: 0 },
      health_status: 'healthy', associated_sensor_ids: ['SEN-M025-HUM'],
      connected_component_ids: ['CMP-M025-PLATEN-BOT', 'CMP-M025-PIVOT', 'CMP-M025-CONTROLLER'],
      metadata: {
        material_spec: 'Unverified — schematic welded steel chassis',
        service_interval_hours: 30000, criticality: 'low',
        function_description: 'Structural base supporting clamping load and lower silicone bed.',
        operating_conditions: '220 VAC single-phase workshop bench mounting.',
        maintenance_instructions: 'Check rubber leveling feet and ground continuity lug.',
        manufacturer_reference: hpRef, geometry_provenance: hpGeo,
      },
    },
    {
      component_id: 'CMP-M025-PLATEN-BOT', machine_id: hpId, model_id: hpModelId,
      component_name: 'Lower Silicone Pad & Support Platen', component_type: 'mechanical',
      parent_component_id: 'CMP-M025-BASE', mesh_identifier: 'hp_bottom_platen', layer_number: 2,
      spatial_coordinates: { x: 0, y: 0.32, z: 0 }, explode_vector: { x: 0, y: -0.25, z: 0.65 },
      health_status: 'healthy', associated_sensor_ids: [],
      connected_component_ids: ['CMP-M025-BASE', 'CMP-M025-PLATEN-TOP'],
      metadata: {
        material_spec: 'Unverified — schematic heat-resistant silicone pad',
        service_interval_hours: 3000, criticality: 'medium',
        function_description: 'Distributes pressing force evenly across garment substrate.',
        maintenance_instructions: 'Inspect for scorching, tears, or uneven compression.',
        manufacturer_reference: hpRef, geometry_provenance: hpGeo,
      },
    },
    {
      component_id: 'CMP-M025-PLATEN-TOP', machine_id: hpId, model_id: hpModelId,
      component_name: 'Upper Heated Platen Housing', component_type: 'enclosure',
      parent_component_id: 'CMP-M025-ARM', mesh_identifier: 'hp_top_platen', layer_number: 2,
      spatial_coordinates: { x: 0, y: 0.85, z: 0.06 }, explode_vector: { x: 0, y: 0.85, z: 0.35 },
      health_status: 'healthy', associated_sensor_ids: ['SEN-M025-PRES'],
      connected_component_ids: ['CMP-M025-HEATER', 'CMP-M025-ARM', 'CMP-M025-PLATEN-BOT'],
      metadata: {
        material_spec: 'Unverified — schematic cast aluminum platen',
        service_interval_hours: 15000, criticality: 'high',
        function_description: 'Transfers thermal energy uniformly to apparel surface.',
        operating_conditions: 'Hot surface hazard — cool down before maintenance.',
        maintenance_instructions: 'Clean adhesive residue with approved platen cleaner when cool.',
        manufacturer_reference: hpRef, geometry_provenance: hpGeo,
      },
    },
    {
      component_id: 'CMP-M025-HEATER', machine_id: hpId, model_id: hpModelId,
      component_name: '700 W Internal Heating Element Coil', component_type: 'electrical',
      parent_component_id: 'CMP-M025-PLATEN-TOP', mesh_identifier: 'hp_heater_coil', layer_number: 11,
      spatial_coordinates: { x: 0, y: 0.82, z: 0.06 }, explode_vector: { x: -0.95, y: 0.55, z: 0.7 },
      health_status: 'healthy', associated_sensor_ids: ['SEN-M025-TEMP', 'SEN-M025-CURR'],
      connected_component_ids: ['CMP-M025-PLATEN-TOP', 'CMP-M025-CONTROLLER', 'CMP-M025-WIRING'],
      metadata: {
        material_spec: 'Plate-verified 700 W @ 220 VAC 1-Phase (coil alloy unverified)',
        service_interval_hours: 10000, criticality: 'high',
        function_description: 'Resistive element heating the upper platen (~3.18 A nominal at 220 VAC).',
        operating_conditions: '220 VAC Single Phase · 700 W heater rating (verified from machine plate).',
        maintenance_instructions: 'Perform cold resistance & insulation Megger test under LOTO isolation.',
        replacement_info: 'Confirm exact resistance Ω and thermal cutoff rating with Impress Apparel.',
        manufacturer_reference: hpRef, geometry_provenance: hpGeo,
      },
    },
    {
      component_id: 'CMP-M025-ARM', machine_id: hpId, model_id: hpModelId,
      component_name: 'Clamshell / Swing Arm & Pressure Knob', component_type: 'mechanical',
      parent_component_id: 'CMP-M025-PIVOT', mesh_identifier: 'hp_press_arm', layer_number: 3,
      spatial_coordinates: { x: 0, y: 1.05, z: -0.25 }, explode_vector: { x: 0, y: 1.25, z: -0.55 },
      health_status: 'healthy', associated_sensor_ids: ['SEN-M025-PROX'],
      connected_component_ids: ['CMP-M025-PIVOT', 'CMP-M025-PLATEN-TOP'],
      metadata: {
        material_spec: 'Unverified — schematic structural steel lever arm',
        service_interval_hours: 18000, criticality: 'high',
        function_description: 'Applies mechanical pressing force and houses over-center pressure adjuster.',
        maintenance_instructions: 'Lubricate threaded spindle and inspect linkage pins for play.',
        manufacturer_reference: hpRef, geometry_provenance: hpGeo,
      },
    },
    {
      component_id: 'CMP-M025-PIVOT', machine_id: hpId, model_id: hpModelId,
      component_name: 'Main Hinge Pivot Shaft & Bushings', component_type: 'Bearings',
      parent_component_id: 'CMP-M025-BASE', mesh_identifier: 'hp_pivot_bearing', layer_number: 8,
      spatial_coordinates: { x: 0, y: 0.62, z: -0.55 }, explode_vector: { x: 0, y: 0.2, z: -1.15 },
      health_status: 'healthy', associated_sensor_ids: ['SEN-M025-VIB'],
      connected_component_ids: ['CMP-M025-BASE', 'CMP-M025-ARM'],
      metadata: {
        material_spec: 'Unverified — schematic hardened pin & bronze bushings',
        service_interval_hours: 12000, criticality: 'medium',
        function_description: 'Bearing hinge carrying full cycle clamping load.',
        maintenance_instructions: 'Check radial play and apply high-temp grease if specified.',
        manufacturer_reference: hpRef, geometry_provenance: hpGeo,
      },
    },
    {
      component_id: 'CMP-M025-CONTROLLER', machine_id: hpId, model_id: hpModelId,
      component_name: 'PID Temp Controller & 220 VAC Relay Box', component_type: 'electrical',
      parent_component_id: 'CMP-M025-BASE', mesh_identifier: 'hp_pid_controller', layer_number: 4,
      spatial_coordinates: { x: 0.68, y: 0.56, z: 0.28 }, explode_vector: { x: 1.15, y: 0.35, z: 0.6 },
      health_status: 'healthy', associated_sensor_ids: ['SEN-M025-VOLT', 'SEN-M025-TEMP'],
      connected_component_ids: ['CMP-M025-BASE', 'CMP-M025-HEATER', 'CMP-M025-WIRING'],
      metadata: {
        material_spec: 'Plate-verified 220 VAC Single Phase supply',
        service_interval_hours: 20000, criticality: 'high',
        function_description: 'Regulates platen temperature setpoint, timer cycle, and SSR/contactor output.',
        maintenance_instructions: 'Verify SSR heatsink paste, terminal tightness, and fuse rating.',
        manufacturer_reference: hpRef, geometry_provenance: hpGeo,
      },
    },
    {
      component_id: 'CMP-M025-WIRING', machine_id: hpId, model_id: hpModelId,
      component_name: 'High-Temp Silicone Wiring Loom & Thermal Fuse', component_type: 'electrical',
      parent_component_id: 'CMP-M025-CONTROLLER', mesh_identifier: 'hp_wiring_loom', layer_number: 9,
      spatial_coordinates: { x: 0.38, y: 0.72, z: -0.2 }, explode_vector: { x: 0.9, y: 0.3, z: -0.65 },
      health_status: 'healthy', associated_sensor_ids: ['SEN-M025-TEMP', 'SEN-M025-CURR'],
      connected_component_ids: ['CMP-M025-CONTROLLER', 'CMP-M025-HEATER'],
      metadata: {
        material_spec: 'Unverified — schematic fiberglass/silicone insulated leads',
        service_interval_hours: 15000, criticality: 'high',
        function_description: 'Carries 700 W AC power and thermocouple feedback between controller and platen.',
        maintenance_instructions: 'Inspect flex loop at hinge for conductor fatigue or brittle insulation.',
        manufacturer_reference: hpRef, geometry_provenance: hpGeo,
      },
    },
  ];

  machines.push({
    machine_id: hpId,
    factory_id: fac.factory_id,
    name: 'Impress J66 Industrial Heat Press',
    machine_type: 'heat_press',
    industry: 'Apparel Transfer & Curing',
    manufacturer: 'Impress Apparel Machines Pvt. Ltd.',
    model: 'J66',
    serial_number: '18203',
    heater_rating_w: 700,
    supply_voltage_v: 220,
    supply_phase: 'Single phase',
    voltage_v: 220.2,
    humidity_pct: 46,
    specification_provenance: 'mixed_verified_and_estimated',
    plate_verified_fields: ['manufacturer', 'model', 'serial_number', 'heater_rating_w', 'supply_voltage_v', 'supply_phase'],
    unavailable_specs_note:
      'Plate confirms 700 W, 220 VAC, single phase, S/N 18203. Exact platen dimensions, PID model, thermal fuse spec, and OEM CAD files are unavailable; 3D geometry and live telemetry are schematic/simulated.',
    reference_photo_note: photoNote,
    installation_date: '2024-05-18',
    operating_hours: 960,
    health_score: 95.1,
    operational_state: 'running',
    risk_level: 'low',
    temperature: 162.4,
    vibration: 0.42,
    rpm: 0,
    current: 3.12,
    pressure: 3.8,
    energy_kw: 0.7,
    simulation_scenario: 'normal_operation',
    simulation_flag: true,
    data_origin: 'simulated',
    provenance: 'SIMULATED',
    associated_datasets: ['DS-FLIR-ADAS', 'DS-KAIST-THERMAL', 'DS-DOC-MANUALSLIB', 'DS-DOC-NIST', 'DS-DOC-ISO'],
    known_failure_modes: [
      'Heater element open-circuit / resistance drift',
      'Thermocouple offset or PID runaway overheating',
      'SSR / relay welded contact',
      'Hinge pivot wear causing uneven clamping pressure',
      '220 VAC power supply interruption / no-start fault',
    ],
    model_3d_id: hpModelId,
    last_updated: now,
    sensors: hpSensors,
  });

  sensors.push(...hpSensors);
  components.push(...hpComps);
  models3d.push({
    model_id: hpModelId,
    machine_id: hpId,
    model_name: 'Impress J66 (S/N 18203) Schematic Heat Press Twin',
    model_format: 'procedural_threejs_mesh',
    asset_url: `/api/digital-twin/models/${hpId}`,
    component_registry: hpComps.map((c) => c.component_id),
    model_version: '3.0.0-schematic',
    asset_source: 'INDUSTRIAL-GUARD X Procedural Schematic Assembly (OEM CAD unavailable)',
    licence: 'Project-Created Procedural Asset (Apache-2.0)',
    model_status: 'active',
    created_at: now,
  });

  const gateways: SensorGatewayRecord[] = [
    {
      gateway_id: 'GW-SIM-01',
      name: 'Internal Deterministic Simulation Engine',
      protocol: 'SIMULATED',
      endpoint: 'internal://simulationEngine',
      status: 'simulated_active',
      mapped_machine_ids: machines.map((m) => m.machine_id).concat(['M001', 'M002', 'M003']),
      last_heartbeat: now,
      notes: 'Active fallback generator clearly labeled SIMULATED. Never represents physical hardware.',
    },
    {
      gateway_id: 'GW-HTTP-01',
      name: 'REST HTTP Telemetry Ingestion Gateway',
      protocol: 'HTTP_API',
      endpoint: '/api/sensors/ingest',
      status: 'connected_live',
      mapped_machine_ids: [],
      last_heartbeat: now,
      notes: 'Ready to accept authenticated JSON sensor payloads from edge gateways or PLC bridges.',
    },
    {
      gateway_id: 'GW-WS-01',
      name: 'Bidirectional WebSocket Telemetry Bus',
      protocol: 'WEBSOCKET',
      endpoint: '/ws/telemetry',
      status: 'connected_live',
      mapped_machine_ids: ['M001', 'M002', 'M003', ...machines.map((m) => m.machine_id)],
      last_heartbeat: now,
      notes: 'Broadcasts live multi-user presence, alerts, component state updates, and telemetry ticks.',
    },
    {
      gateway_id: 'GW-MQTT-01',
      name: 'MQTT Broker Connector (Edge PLC)',
      protocol: 'MQTT',
      endpoint: 'mqtt://broker.plant.local:1883/industrial-guard/#',
      status: 'configured_awaiting_broker',
      mapped_machine_ids: ['M019', 'M020', 'M021', 'M022', 'M023', 'M024', 'M025'],
      notes: 'Configure external MQTT bridge to forward topics to POST /api/sensors/ingest.',
    },
    {
      gateway_id: 'GW-OPCUA-01',
      name: 'OPC UA Server Bridge',
      protocol: 'OPC_UA',
      endpoint: 'opc.tcp://plc-gateway.local:4840',
      status: 'configured_awaiting_broker',
      mapped_machine_ids: ['M001', 'M002', 'M003', 'M009', 'M010'],
      notes: 'Awaiting physical OPC UA server connection in plant network.',
    },
    {
      gateway_id: 'GW-MODBUS-01',
      name: 'Modbus TCP Register Poller',
      protocol: 'MODBUS_TCP',
      endpoint: 'tcp://192.168.10.50:502',
      status: 'configured_awaiting_broker',
      mapped_machine_ids: ['M025', 'M013', 'M014'],
      notes: 'Awaiting physical Modbus TCP device bridge on LAN.',
    },
  ];

  return { factories: [fac], machines, sensors, models3d, components, gateways };
}
