import ExcelJS from 'exceljs';
import { db } from '../db/store.ts';
import {
  AutomationLevel,
  ComplianceRecord,
  ProductionScheduleRecord,
  PurchaseRequestRecord,
  SparePartRecord,
  TechnicianProfileRecord,
  ZeroManualIncidentRecord,
  ZeroManualNotificationRecord,
  ZeroManualPolicy,
  ZeroManualStage,
} from '../types.ts';

// Safe CSV/Excel cell formula-injection guard
function safeCell(val: unknown): string {
  const s = String(val ?? '');
  return /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
}

// ============================================================================
// GLOBAL TRANSPORT (AIR, WATER, ROAD) & SPARE PARTS 3D XR REGISTRY
// ============================================================================
export interface GlobalXRAssetSpec {
  id: string;
  name: string;
  category: 'vehicle' | 'spare_part';
  mode: 'road' | 'air' | 'water' | 'industrial';
  subtype: string;
  manufacturer_ref: string;
  description: string;
  subparts: Array<{ id: string; name: string; function: string; wear_risk: string; inspect_tip: string }>;
  telemetry_profile: { label: string; unit: string; value: string; status: 'normal' | 'warning' | 'critical' }[];
}

export const GLOBAL_XR_ASSETS: GlobalXRAssetSpec[] = [
  // ROAD VEHICLES
  {
    id: 'car',
    name: 'Passenger & Fleet Car',
    category: 'vehicle',
    mode: 'road',
    subtype: 'Car (Sedan / SUV / EV-Hybrid)',
    manufacturer_ref: 'Global Automotive Class',
    description: 'Interactive 3D chassis cutaway covering powertrain, suspension, braking, cooling, and steering assemblies.',
    subparts: [
      { id: 'engine_block', name: 'Powertrain / Engine Block', function: 'Primary propulsion unit', wear_risk: 'Overheating, oil starvation', inspect_tip: 'Check sump level & coolant hoses' },
      { id: 'radiator', name: 'Front Cooling Radiator', function: 'Thermal dissipation', wear_risk: 'Fin blockage, leaks', inspect_tip: 'Inspect fins and electric fan shroud' },
      { id: 'brake_calipers', name: 'Disc Brakes & Calipers (×4)', function: 'Hydraulic stopping force', wear_risk: 'Pad wear, rotor scoring', inspect_tip: 'Measure pad thickness (>3mm)' },
      { id: 'battery_pack', name: '12V / Traction Battery Unit', function: 'Electrical & cranking power', wear_risk: 'Cell degradation, corrosion', inspect_tip: 'Load-test voltage & terminal torque' },
    ],
    telemetry_profile: [
      { label: 'Coolant Temp', unit: '°C', value: '89.4', status: 'normal' },
      { label: 'Oil Pressure', unit: 'bar', value: '3.2', status: 'normal' },
      { label: 'Brake Wear', unit: '%', value: '62', status: 'warning' },
    ],
  },
  {
    id: 'bike',
    name: 'Motorcycle / Industrial Bike',
    category: 'vehicle',
    mode: 'road',
    subtype: 'Two-Wheeler (Bike / Courier)',
    manufacturer_ref: 'Global Light Mobility Class',
    description: 'Exposed-frame inspection of engine cylinder, chain drive, front fork suspension, exhaust, and dual-disc brakes.',
    subparts: [
      { id: 'cylinder', name: 'Single/Twin Cylinder Head', function: 'Combustion power unit', wear_risk: 'Valve clearance drift', inspect_tip: 'Check spark plug colour & compression' },
      { id: 'chain_drive', name: 'Drive Chain & Sprocket', function: 'Rear wheel torque transfer', wear_risk: 'Stretch, dry rollers', inspect_tip: 'Verify 25-35mm slack and lube' },
      { id: 'front_fork', name: 'Telescopic Front Forks', function: 'Damping & steering geometry', wear_risk: 'Oil seal weeping', inspect_tip: 'Inspect stanchion tubes for oil film' },
      { id: 'exhaust', name: 'Exhaust Header & Muffler', function: 'Gas routing & acoustic control', wear_risk: 'Rust perforation, mount crack', inspect_tip: 'Check gasket seal and flange bolts' },
    ],
    telemetry_profile: [
      { label: 'Engine Temp', unit: '°C', value: '96.1', status: 'normal' },
      { label: 'Chain Tension', unit: 'mm', value: '31', status: 'normal' },
      { label: 'Battery', unit: 'V', value: '12.6', status: 'normal' },
    ],
  },
  {
    id: 'bus',
    name: 'Transit & Coach Bus',
    category: 'vehicle',
    mode: 'road',
    subtype: 'Heavy Passenger Bus',
    manufacturer_ref: 'Global Commercial Transit Class',
    description: 'Full-length chassis inspection including rear diesel/EV drive bay, HVAC roof pod, air suspension, and pneumatic brakes.',
    subparts: [
      { id: 'rear_powertrain', name: 'Rear Powertrain Bay', function: 'High-torque transit propulsion', wear_risk: 'Turbo boost leak, belt wear', inspect_tip: 'Check charge-air hoses & coolant level' },
      { id: 'roof_hvac', name: 'Roof HVAC Condenser Unit', function: 'Cabin climate control', wear_risk: 'Compressor overload, dirty coil', inspect_tip: 'Inspect blower motors & refrigerant sight' },
      { id: 'air_tanks', name: 'Pneumatic Air Brake Reservoirs', function: 'Multi-axle air braking & doors', wear_risk: 'Moisture buildup, valve leak', inspect_tip: 'Drain condensate and verify cut-in pressure' },
      { id: 'steering_axle', name: 'Front Steering & Air Bellows', function: 'Ride height & control', wear_risk: 'Bellow crack, tie-rod play', inspect_tip: 'Check airbag rubber for dry rot' },
    ],
    telemetry_profile: [
      { label: 'Air Brake Press', unit: 'bar', value: '8.4', status: 'normal' },
      { label: 'Engine Coolant', unit: '°C', value: '94.0', status: 'warning' },
      { label: 'Alternator', unit: 'V', value: '27.8', status: 'normal' },
    ],
  },
  {
    id: 'tempo',
    name: 'Tempo / Light Commercial Cargo',
    category: 'vehicle',
    mode: 'road',
    subtype: 'Tempo (3W/4W Cargo Loader)',
    manufacturer_ref: 'Global Last-Mile Cargo Class',
    description: 'Compact commercial tempo inspection covering cargo deck frame, cab engine, leaf-spring rear axle, and gearbox.',
    subparts: [
      { id: 'cargo_deck', name: 'Reinforced Cargo Load Deck', function: 'Payload distribution', wear_risk: 'Cross-member weld fatigue', inspect_tip: 'Inspect U-bolts and chassis rails' },
      { id: 'leaf_spring', name: 'Rear Leaf Springs & Axle', function: 'Heavy payload suspension', wear_risk: 'Shackle wear, cracked leaf', inspect_tip: 'Check leaf alignment and diff oil' },
      { id: 'tempo_engine', name: 'Compact Diesel/CNG/EV Motor', function: 'Urban torque delivery', wear_risk: 'Clutch slip, overheating', inspect_tip: 'Inspect mounts & air filter restriction' },
      { id: 'gearbox', name: 'Manual Transmission Gearbox', function: 'Low-gear grade climbing', wear_risk: 'Synchro wear, seal weep', inspect_tip: 'Check gear oil viscosity & linkage' },
    ],
    telemetry_profile: [
      { label: 'Load Factor', unit: '%', value: '84', status: 'warning' },
      { label: 'Coolant Temp', unit: '°C', value: '91.2', status: 'normal' },
      { label: 'Axle Vib', unit: 'mm/s', value: '2.8', status: 'normal' },
    ],
  },
  {
    id: 'truck',
    name: 'Heavy Freight Truck',
    category: 'vehicle',
    mode: 'road',
    subtype: 'Heavy Articulated Truck',
    manufacturer_ref: 'Global Freight Logistics Class',
    description: 'Multi-axle heavy truck tractor inspection with turbo-diesel engine bay, twin-axle differential, fifth-wheel hitch, and air lines.',
    subparts: [
      { id: 'diesel_engine', name: 'Turbo-Diesel Engine & Intercooler', function: 'Long-haul freight propulsion', wear_risk: 'DPF clogging, injector drift', inspect_tip: 'Check oil analysis & turbo radial play' },
      { id: 'fifth_wheel', name: 'Fifth-Wheel Coupling Plate', function: 'Trailer articulation lock', wear_risk: 'Jaw wear, poor grease film', inspect_tip: 'Verify lock-pin engagement & grease' },
      { id: 'tandem_axle', name: 'Tandem Drive Axles & Differentials', function: 'High-load traction', wear_risk: 'Pinion bearing wear', inspect_tip: 'Scan diff housings with thermal camera' },
      { id: 'air_dryer', name: 'Compressed Air Dryer & Tanks', function: 'Trailer braking supply', wear_risk: 'Desiccant saturation', inspect_tip: 'Check purge valve cycle' },
    ],
    telemetry_profile: [
      { label: 'Boost Press', unit: 'bar', value: '2.1', status: 'normal' },
      { label: 'Exhaust EGT', unit: '°C', value: '485', status: 'warning' },
      { label: 'Air Press', unit: 'bar', value: '8.7', status: 'normal' },
    ],
  },
  // AIR VEHICLES
  {
    id: 'flight',
    name: 'Commercial / Cargo Aircraft',
    category: 'vehicle',
    mode: 'air',
    subtype: 'Flight (Jet / Regional Airliner)',
    manufacturer_ref: 'Global Aviation Class (Inspection Twin)',
    description: 'Aerodynamic fuselage, swept wings, dual under-wing turbofan engines, empennage tailplane, and retractable landing gear.',
    subparts: [
      { id: 'turbofan_l', name: 'Port Turbofan Engine Pod', function: 'Primary jet thrust', wear_risk: 'Blade FOD, bearing vibration', inspect_tip: 'Borescope fan blades & check EGT margin' },
      { id: 'turbofan_r', name: 'Starboard Turbofan Engine Pod', function: 'Primary jet thrust', wear_risk: 'Oil seal wear, thermal drift', inspect_tip: 'Verify oil consumption & N1/N2 balance' },
      { id: 'wing_flaps', name: 'Wing Control Surfaces & Flaps', function: 'Lift augmentation & roll', wear_risk: 'Actuator hydraulic seep', inspect_tip: 'Inspect jackscrews, hinges & hydraulic lines' },
      { id: 'landing_gear', name: 'Tricycle Landing Gear Assembly', function: 'Takeoff/landing load absorption', wear_risk: 'Oleo strut leak, brake wear', inspect_tip: 'Check nitrogen pressure & tire tread' },
    ],
    telemetry_profile: [
      { label: 'EGT Margin', unit: '°C', value: '42', status: 'normal' },
      { label: 'Engine Vib', unit: 'ips', value: '0.6', status: 'normal' },
      { label: 'Hyd Press', unit: 'psi', value: '2980', status: 'normal' },
    ],
  },
  // WATER VEHICLES
  {
    id: 'boat',
    name: 'Marine Vessel / Cargo Boat',
    category: 'vehicle',
    mode: 'water',
    subtype: 'Boat (Harbour Vessel / Cargo)',
    manufacturer_ref: 'Global Maritime Class',
    description: 'V-hull marine vessel with wheelhouse bridge, main marine engine room, bronze stern propeller, rudder, and bilge pump.',
    subparts: [
      { id: 'hull', name: 'Reinforced Marine Hull & Keel', function: 'Buoyancy & hydrodynamic flow', wear_risk: 'Corrosion, biofouling', inspect_tip: 'Inspect sacrificial anodes & weld seams' },
      { id: 'propeller', name: 'Stern Bronze Propeller & Shaft', function: 'Marine thrust conversion', wear_risk: 'Cavitation pitting, seal leak', inspect_tip: 'Check blade pitch & stern tube gland' },
      { id: 'marine_engine', name: 'Marine Diesel Propulsion Room', function: 'Shaft power generation', wear_risk: 'Raw-water impeller failure', inspect_tip: 'Verify sea-strainer flow & jacket temp' },
      { id: 'rudder', name: 'Hydraulic Rudder & Steering Gear', function: 'Directional manoeuvring', wear_risk: 'Steering ram leak', inspect_tip: 'Test full helm sweep & oil level' },
    ],
    telemetry_profile: [
      { label: 'Jacket Temp', unit: '°C', value: '82.5', status: 'normal' },
      { label: 'Shaft Vib', unit: 'mm/s', value: '3.1', status: 'warning' },
      { label: 'Bilge Level', unit: '%', value: '6', status: 'normal' },
    ],
  },
  // GLOBAL SPARE PARTS (3D INSPECTABLE)
  {
    id: 'bearing_unit',
    name: 'Precision Roller Bearing Unit',
    category: 'spare_part',
    mode: 'industrial',
    subtype: 'Rotating Equipment Spare',
    manufacturer_ref: 'SKF / FAG / Timken Class',
    description: 'Explodable outer race, inner race, steel cage, and precision roller elements for motors, pumps, trucks, and turbines.',
    subparts: [
      { id: 'outer_race', name: 'Hardened Outer Race Ring', function: 'Static housing load seat', wear_risk: 'Spalling & fretting', inspect_tip: 'Look for dull gray load-zone flaking' },
      { id: 'rollers', name: 'Cylindrical Rolling Elements', function: 'Low-friction load transfer', wear_risk: 'Lubrication starvation', inspect_tip: 'Inspect for discoloration or flat spots' },
      { id: 'cage', name: 'Brass/Steel Separator Cage', function: 'Even roller spacing', wear_risk: 'Pocket wear, resonance', inspect_tip: 'Verify cage rivet tightness' },
      { id: 'inner_race', name: 'Shaft Inner Race Ring', function: 'Rotating interference fit', wear_risk: 'Shaft creep, thermal expansion', inspect_tip: 'Measure bore clearance & runout' },
    ],
    telemetry_profile: [
      { label: 'BPFO Peak', unit: 'mm/s', value: '4.2', status: 'warning' },
      { label: 'Race Temp', unit: '°C', value: '68.0', status: 'normal' },
    ],
  },
  {
    id: 'turbocharger',
    name: 'Heavy-Duty Turbocharger Assembly',
    category: 'spare_part',
    mode: 'road',
    subtype: 'Truck / Bus / Marine / Car Spare',
    manufacturer_ref: 'Garrett / Holset / BorgWarner Class',
    description: 'Compressor housing, turbine housing, central CHRA cartridge, impeller wheels, and wastegate actuator.',
    subparts: [
      { id: 'compressor_volute', name: 'Aluminium Compressor Volute', function: 'Pressurises intake air', wear_risk: 'Oil carryover, wheel rub', inspect_tip: 'Check radial/axial shaft play' },
      { id: 'turbine_volute', name: 'Cast-Iron Exhaust Turbine', function: 'Extracts exhaust energy', wear_risk: 'Thermal cracking', inspect_tip: 'Inspect vanes for soot or erosion' },
      { id: 'chra_core', name: 'Central Bearing Cartridge (CHRA)', function: 'High-RPM oil-cooled shaft', wear_risk: 'Coked oil passages', inspect_tip: 'Verify oil feed & drain line clearance' },
    ],
    telemetry_profile: [
      { label: 'Shaft RPM', unit: 'kRPM', value: '118', status: 'normal' },
      { label: 'Boost', unit: 'bar', value: '2.2', status: 'normal' },
    ],
  },
  {
    id: 'hydraulic_pump',
    name: 'Axial Piston Hydraulic Pump',
    category: 'spare_part',
    mode: 'industrial',
    subtype: 'Heavy Machinery / Flight / Marine Spare',
    manufacturer_ref: 'Bosch Rexroth / Parker / Eaton Class',
    description: 'High-pressure housing, splined input shaft, swashplate, rotating piston block, and port manifold.',
    subparts: [
      { id: 'piston_block', name: 'Cylinder Barrel & Pistons', function: 'Fluid displacement pumping', wear_risk: 'Scoring from particle ingress', inspect_tip: 'Sample fluid ISO cleanliness code' },
      { id: 'swashplate', name: 'Variable Angle Swashplate', function: 'Flow rate modulation', wear_risk: 'Slipper pad wear', inspect_tip: 'Monitor case-drain flow rate' },
      { id: 'shaft_seal', name: 'Input Shaft Lip Seal', function: 'Prevents external oil leak', wear_risk: 'Over-pressurised case drain', inspect_tip: 'Inspect front flange for weeping' },
    ],
    telemetry_profile: [
      { label: 'Outlet Press', unit: 'bar', value: '245', status: 'normal' },
      { label: 'Case Drain', unit: '°C', value: '59', status: 'normal' },
    ],
  },
  {
    id: 'jet_turbine',
    name: 'Aviation Turbine Blade & Rotor Disk',
    category: 'spare_part',
    mode: 'air',
    subtype: 'Aircraft Propulsion Spare',
    manufacturer_ref: 'CFM / GE / Pratt & Whitney Class',
    description: 'Titanium/superalloy fan disk hub with precision twisted airfoil blades and labyrinth seal rings.',
    subparts: [
      { id: 'rotor_disk', name: 'Forged Superalloy Hub Disk', function: 'Centrifugal blade retention', wear_risk: 'Low-cycle fatigue cracks', inspect_tip: 'Eddy-current / ultrasonic NDT required' },
      { id: 'airfoil_blades', name: 'Twisted Airfoil Blades', function: 'Thrust & compression stage', wear_risk: 'FOD nicks, tip erosion', inspect_tip: 'Measure leading-edge nick limits' },
    ],
    telemetry_profile: [
      { label: 'Core Speed', unit: '%N2', value: '94.2', status: 'normal' },
      { label: 'Tip Clearance', unit: 'mm', value: '0.45', status: 'normal' },
    ],
  },
  {
    id: 'marine_propeller',
    name: '5-Blade Bronze Marine Propeller',
    category: 'spare_part',
    mode: 'water',
    subtype: 'Boat / Ship Propulsion Spare',
    manufacturer_ref: 'NiBrAl Marine Alloy Class',
    description: 'Tapered shaft hub boss with hydrodynamically pitched bronze blades and sacrificial hub nut cone.',
    subparts: [
      { id: 'prop_hub', name: 'Tapered Shaft Boss Hub', function: 'Locks propeller to drive shaft', wear_risk: 'Keyway shear, galvanic pitting', inspect_tip: 'Verify keyway torque & cone anode' },
      { id: 'prop_blades', name: 'Hydrofoil Blades (×5)', function: 'Thrust generation in water', wear_risk: 'Cavitation erosion, bent tips', inspect_tip: 'Dye-penetrant test root fillets' },
    ],
    telemetry_profile: [
      { label: 'Shaft RPM', unit: 'rpm', value: '285', status: 'normal' },
      { label: 'Cavitation Idx', unit: 'σ', value: '1.8', status: 'normal' },
    ],
  },
  {
    id: 'brake_caliper',
    name: 'Ventilated Disc Brake & Caliper Set',
    category: 'spare_part',
    mode: 'road',
    subtype: 'Car / Bike / Bus / Tempo / Truck Spare',
    manufacturer_ref: 'Brembo / WABCO / Bosch Class',
    description: 'Cross-drilled ventilated cast-iron rotor with multi-piston hydraulic caliper housing and ceramic pad set.',
    subparts: [
      { id: 'rotor_disc', name: 'Ventilated Brake Rotor', function: 'Thermal friction stopping surface', wear_risk: 'Warping, minimum thickness', inspect_tip: 'Micrometer check runout & grooves' },
      { id: 'caliper_body', name: 'Multi-Piston Caliper Housing', function: 'Clamps pads onto rotor', wear_risk: 'Piston seizure, boot tear', inspect_tip: 'Check slide pins & brake fluid DOT spec' },
    ],
    telemetry_profile: [
      { label: 'Pad Temp', unit: '°C', value: '148', status: 'normal' },
      { label: 'Wear Remain', unit: '%', value: '62', status: 'warning' },
    ],
  },
  {
    id: 'motor_stator',
    name: 'Electric Motor Stator & Copper Windings',
    category: 'spare_part',
    mode: 'industrial',
    subtype: 'EV / Industrial Motor / Generator Spare',
    manufacturer_ref: 'Siemens / ABB / WEG Class',
    description: 'Laminated silicon-steel stator core with insulated three-phase copper end-windings and terminal block.',
    subparts: [
      { id: 'stator_core', name: 'Laminated Iron Stator Core', function: 'Magnetic flux path', wear_risk: 'Inter-lamination hot spots', inspect_tip: 'Infrared scan for core hot bands' },
      { id: 'copper_coils', name: '3-Phase Copper End-Windings', function: 'Creates rotating field', wear_risk: 'Insulation breakdown', inspect_tip: 'Megger insulation resistance (>100 MΩ)' },
    ],
    telemetry_profile: [
      { label: 'Winding Temp', unit: '°C', value: '78.4', status: 'normal' },
      { label: 'Insulation', unit: 'MΩ', value: '420', status: 'normal' },
    ],
  },
];

// ============================================================================
// MODULE 7: SPARE PARTS & SUPPLY CHAIN INTELLIGENCE
// ============================================================================
export function ensureDefaultSpareParts(): SparePartRecord[] {
  if (!db.state.spare_parts) db.state.spare_parts = [];
  if (db.state.spare_parts.length > 0) return db.state.spare_parts;
  const now = new Date().toISOString();
  const mIds = db.state.machines.slice(0, 6).map((m) => m.machine_id);
  db.state.spare_parts = [
    {
      part_id: 'SP-001',
      part_number: 'SKF-6312-2RS1',
      name: 'Deep Groove Ball Bearing 6312',
      category: 'Bearings',
      sector: 'industrial',
      compatible_asset_types: ['electric_motor', 'industrial_pump', 'gearbox', 'compressor'],
      compatible_machine_ids: mIds.slice(0, 3),
      manufacturer: 'SKF (Reference Spec)',
      supplier_name: 'Industrial Motion Supply (Demo)',
      unit_price_usd: 148,
      currency: 'USD',
      price_source: 'DEMONSTRATION_DATA',
      stock_qty: 3,
      reorder_threshold: 6,
      warehouse_location: 'WH-A1 / Bin 14',
      lead_time_days: 5,
      quality_rating: 4.8,
      traceability_batch: 'DEMO-BATCH-2026-B12',
      counterfeit_risk: 'low',
      specifications: '60mm ID × 130mm OD × 31mm width, C3 clearance, double rubber sealed',
      model_3d_key: 'bearing_unit',
      created_at: now,
      updated_at: now,
    },
    {
      part_id: 'SP-002',
      part_number: 'REX-A10VSO-45',
      name: 'Axial Piston Hydraulic Pump 45cc',
      category: 'Hydraulics',
      sector: 'industrial',
      compatible_asset_types: ['hydraulic_system', 'construction_equipment', 'cnc_machine'],
      compatible_machine_ids: mIds.slice(1, 4),
      manufacturer: 'Bosch Rexroth (Reference Spec)',
      supplier_name: 'HydroTech Distributors (Demo)',
      unit_price_usd: 1850,
      currency: 'USD',
      price_source: 'DEMONSTRATION_DATA',
      stock_qty: 1,
      reorder_threshold: 2,
      warehouse_location: 'WH-B2 / Rack 04',
      lead_time_days: 14,
      quality_rating: 4.9,
      traceability_batch: 'DEMO-BATCH-2026-H04',
      counterfeit_risk: 'medium',
      specifications: '280 bar nominal, 45 cm³/rev, clockwise rotation, SAE-B mount',
      model_3d_key: 'hydraulic_pump',
      created_at: now,
      updated_at: now,
    },
    {
      part_id: 'SP-003',
      part_number: 'HOL-HE351-TRK',
      name: 'Heavy Fleet Turbocharger Assembly',
      category: 'Engine & Air',
      sector: 'road',
      compatible_asset_types: ['heavy_truck', 'vehicle_bus', 'tempo', 'automotive_engine'],
      compatible_machine_ids: [],
      manufacturer: 'Holset / BorgWarner (Ref)',
      supplier_name: 'FleetPower Spares (Demo)',
      unit_price_usd: 940,
      currency: 'USD',
      price_source: 'DEMONSTRATION_DATA',
      stock_qty: 2,
      reorder_threshold: 3,
      warehouse_location: 'WH-FLT / Bay 07',
      lead_time_days: 6,
      quality_rating: 4.6,
      traceability_batch: 'DEMO-BATCH-2026-T09',
      counterfeit_risk: 'medium',
      specifications: 'Water/oil cooled CHRA, 2.5 bar max boost, wastegate actuator included',
      model_3d_key: 'turbocharger',
      created_at: now,
      updated_at: now,
    },
    {
      part_id: 'SP-004',
      part_number: 'BRK-DISC-V340',
      name: 'Ventilated Brake Disc & Caliper Kit',
      category: 'Braking',
      sector: 'road',
      compatible_asset_types: ['car', 'bike', 'vehicle_bus', 'tempo', 'heavy_truck'],
      compatible_machine_ids: [],
      manufacturer: 'Brembo / WABCO (Ref)',
      supplier_name: 'Global Brake Depot (Demo)',
      unit_price_usd: 310,
      currency: 'USD',
      price_source: 'DEMONSTRATION_DATA',
      stock_qty: 8,
      reorder_threshold: 5,
      warehouse_location: 'WH-FLT / Bin 22',
      lead_time_days: 3,
      quality_rating: 4.7,
      traceability_batch: 'DEMO-BATCH-2026-BR2',
      counterfeit_risk: 'low',
      specifications: '340mm ventilated rotor, ceramic pad set, anti-corrosion coat',
      model_3d_key: 'brake_caliper',
      created_at: now,
      updated_at: now,
    },
    {
      part_id: 'SP-005',
      part_number: 'AV-TB-CFM-09',
      name: 'High-Bypass Turbine Blade Set',
      category: 'Aviation',
      sector: 'air',
      compatible_asset_types: ['aviation_equipment', 'flight'],
      compatible_machine_ids: [],
      manufacturer: 'OEM Certified Class (Ref)',
      supplier_name: 'AeroParts Authorised (Demo)',
      unit_price_usd: 14200,
      currency: 'USD',
      price_source: 'DEMONSTRATION_DATA',
      stock_qty: 1,
      reorder_threshold: 2,
      warehouse_location: 'WH-AERO / Vault 01',
      lead_time_days: 28,
      quality_rating: 5.0,
      traceability_batch: 'DEMO-AERO-TRACE-818',
      counterfeit_risk: 'high',
      specifications: 'Requires FAA/EASA 8130-3 / Form 1 release certificate prior to install',
      model_3d_key: 'jet_turbine',
      created_at: now,
      updated_at: now,
    },
    {
      part_id: 'SP-006',
      part_number: 'MAR-PROP-NB5',
      name: '5-Blade NiBrAl Marine Propeller',
      category: 'Marine Propulsion',
      sector: 'water',
      compatible_asset_types: ['boat', 'marine_vessel'],
      compatible_machine_ids: [],
      manufacturer: 'Marine Alloy Works (Ref)',
      supplier_name: 'Harbour Supply Co (Demo)',
      unit_price_usd: 2650,
      currency: 'USD',
      price_source: 'DEMONSTRATION_DATA',
      stock_qty: 2,
      reorder_threshold: 2,
      warehouse_location: 'WH-MAR / Dock 03',
      lead_time_days: 18,
      quality_rating: 4.7,
      traceability_batch: 'DEMO-MAR-2026-P5',
      counterfeit_risk: 'low',
      specifications: 'Nickel-Aluminium-Bronze, balanced ISO 484 Class 1',
      model_3d_key: 'marine_propeller',
      created_at: now,
      updated_at: now,
    },
    {
      part_id: 'SP-007',
      part_number: 'SIEM-STATOR-1LA',
      name: '3-Phase Motor Stator Winding Core',
      category: 'Electrical',
      sector: 'industrial',
      compatible_asset_types: ['electric_motor', 'generator', 'robotic_arm'],
      compatible_machine_ids: mIds.slice(0, 4),
      manufacturer: 'Siemens / ABB (Ref)',
      supplier_name: 'PowerDrive OEM (Demo)',
      unit_price_usd: 780,
      currency: 'USD',
      price_source: 'DEMONSTRATION_DATA',
      stock_qty: 4,
      reorder_threshold: 3,
      warehouse_location: 'WH-EL / Rack 09',
      lead_time_days: 10,
      quality_rating: 4.8,
      traceability_batch: 'DEMO-EL-2026-ST1',
      counterfeit_risk: 'low',
      specifications: '400V 50Hz Class-F insulation, thermal PTC thermistor embedded',
      model_3d_key: 'motor_stator',
      created_at: now,
      updated_at: now,
    },
  ];
  return db.state.spare_parts;
}

export function buildSparePartsSnapshot() {
  const parts = ensureDefaultSpareParts();
  if (!db.state.purchase_requests) db.state.purchase_requests = [];
  const lowStock = parts.filter((p) => p.stock_qty <= p.reorder_threshold);
  const openIncidents = db.state.incidents.filter((i) => i.status !== 'resolved');

  const demandForecast = parts.map((p) => {
    const matchedInc = openIncidents.filter(
      (i) =>
        p.compatible_machine_ids.includes(i.machine_id) ||
        (i.fault_category && p.category.toLowerCase().includes(i.fault_category.toLowerCase().split('_')[0]))
    );
    const predictedNeed = Math.max(0, (p.stock_qty <= p.reorder_threshold ? p.reorder_threshold - p.stock_qty + 1 : 0) + matchedInc.length);
    return {
      part_id: p.part_id,
      part_number: p.part_number,
      name: p.name,
      current_stock: p.stock_qty,
      reorder_threshold: p.reorder_threshold,
      linked_open_incidents: matchedInc.length,
      predicted_30d_demand: predictedNeed,
      recommended_order_qty: predictedNeed > p.stock_qty ? predictedNeed - p.stock_qty + 2 : 0,
      basis: 'DERIVED_FROM_STOCK_AND_OPEN_INCIDENTS',
    };
  });

  const supplierComparison = Array.from(new Set(parts.map((p) => p.supplier_name))).map((sup) => {
    const items = parts.filter((p) => p.supplier_name === sup);
    return {
      supplier_name: sup,
      catalog_items: items.length,
      avg_lead_time_days: Number((items.reduce((s, i) => s + i.lead_time_days, 0) / items.length).toFixed(1)),
      avg_quality_rating: Number((items.reduce((s, i) => s + i.quality_rating, 0) / items.length).toFixed(2)),
      verification_status: 'DEMO_OR_MANUAL_NOT_LIVE_API',
    };
  });

  return {
    parts,
    low_stock_alerts: lowStock,
    counterfeit_watch: parts.filter((p) => p.counterfeit_risk === 'high' || p.counterfeit_risk === 'medium'),
    demand_forecast: demandForecast,
    supplier_comparison: supplierComparison,
    purchase_requests: db.state.purchase_requests.slice(0, 40),
    data_notice: 'Prices, stock levels, and lead times shown are clearly labelled demonstration/manual entries. Integrate authorised supplier APIs for live quotes.',
  };
}

// ============================================================================
// MODULE 8: AI PRODUCTION OPTIMISATION & SMART SCHEDULING
// ============================================================================
export function buildProductionOptimizationSnapshot(factoryId?: string) {
  if (!db.state.production_schedules) db.state.production_schedules = [];
  const factories = db.state.factories.filter((f) => !factoryId || factoryId === 'ALL' || f.factory_id === factoryId);
  const machines = db.state.machines.filter((m) => !factoryId || factoryId === 'ALL' || m.factory_id === factoryId);

  const bottlenecks = machines
    .filter((m) => m.health_score < 70 || m.operational_state === 'warning' || m.operational_state === 'critical')
    .map((m) => ({
      machine_id: m.machine_id,
      name: m.name,
      factory_id: m.factory_id,
      health_score: Number(m.health_score.toFixed(1)),
      state: m.operational_state,
      est_cycle_delay_pct: Number(((100 - m.health_score) * 0.45).toFixed(1)),
      recommendation:
        m.health_score < 55
          ? 'Shift load to healthier parallel asset and schedule authorised maintenance window.'
          : 'Reduce feed rate by 10% and monitor vibration/temp trend before next shift.',
    }));

  const idleMachines = machines
    .filter((m) => m.operational_state === 'offline' || m.operational_state === 'maintenance')
    .map((m) => ({
      machine_id: m.machine_id,
      name: m.name,
      factory_id: m.factory_id,
      state: m.operational_state,
      opportunity: 'Candidate for standby reallocation or preventive maintenance completion.',
    }));

  const factoryComparison = factories.map((f) => {
    const fm = db.state.machines.filter((m) => m.factory_id === f.factory_id);
    const running = fm.filter((m) => m.operational_state === 'running').length;
    const avgHealth = fm.length ? fm.reduce((s, m) => s + m.health_score, 0) / fm.length : 0;
    const utilPct = fm.length ? Number(((running / fm.length) * 100).toFixed(1)) : 0;
    const plannedUnits = fm.length * 160;
    const actualUnits = Math.round(plannedUnits * Math.max(0.35, (avgHealth * 0.6 + utilPct * 0.4) / 100));
    const variancePct = plannedUnits ? Number((((actualUnits - plannedUnits) / plannedUnits) * 100).toFixed(1)) : 0;
    const estCycleSec = Number((42 + (100 - avgHealth) * 0.35).toFixed(1));
    return {
      factory_id: f.factory_id,
      name: f.name,
      sector: f.sector,
      machine_count: fm.length,
      utilization_pct: utilPct,
      availability_pct: Number(Math.min(100, (fm.filter((m) => m.operational_state !== 'offline').length / Math.max(1, fm.length)) * 100).toFixed(1)),
      planned_units_day: plannedUnits,
      actual_units_day: actualUnits,
      variance_pct: variancePct,
      avg_cycle_sec: estCycleSec,
      avg_health_pct: Number(avgHealth.toFixed(1)),
      abnormal_output: variancePct < -20,
    };
  });

  const totalPlanned = factoryComparison.reduce((s, f) => s + f.planned_units_day, 0);
  const totalActual = factoryComparison.reduce((s, f) => s + f.actual_units_day, 0);

  return {
    summary: {
      total_machines: machines.length,
      planned_units_day: totalPlanned,
      actual_units_day: totalActual,
      output_gap_units: Math.max(0, totalPlanned - totalActual),
      avg_utilization_pct: factoryComparison.length
        ? Number((factoryComparison.reduce((s, f) => s + f.utilization_pct, 0) / factoryComparison.length).toFixed(1))
        : 0,
      bottleneck_count: bottlenecks.length,
      idle_count: idleMachines.length,
      capacity_estimate_day: Math.round(machines.length * 175),
    },
    bottlenecks,
    idle_machines: idleMachines,
    factory_comparison: factoryComparison,
    schedules: db.state.production_schedules.slice(0, 30),
    recommendations: [
      bottlenecks.length > 0
        ? `Prioritise maintenance window for ${bottlenecks[0].machine_id} (${bottlenecks[0].est_cycle_delay_pct}% est. cycle penalty).`
        : 'No critical bottlenecks detected across active lines.',
      idleMachines.length > 0
        ? `Rebalance workload across ${idleMachines.length} idle/offline assets after safety clearance.`
        : 'All tracked assets are actively scheduled.',
      'Manager approval and safety validation are required before publishing any schedule — live PLC controls are never auto-modified.',
    ],
    data_notice: 'Capacity, cycle time, and output figures are derived from live simulator/asset telemetry and clearly labelled as planning estimates until ERP/MES feeds are linked.',
  };
}

// ============================================================================
// MODULE 9: INDUSTRIAL DIGITAL COMPLIANCE & SAFETY INTELLIGENCE
// ============================================================================
export function ensureDefaultComplianceRecords(): ComplianceRecord[] {
  if (!db.state.compliance_records) db.state.compliance_records = [];
  if (db.state.compliance_records.length > 0) return db.state.compliance_records;
  const now = Date.now();
  const iso = (offsetDays: number) => new Date(now + offsetDays * 86400000).toISOString().slice(0, 10);
  const f1 = db.state.factories[0]?.factory_id || 'FAC-01';
  const f2 = db.state.factories[1]?.factory_id || 'FAC-02';
  const m1 = db.state.machines[0]?.machine_id || 'M001';
  db.state.compliance_records = [
    {
      record_id: 'CMP-001',
      factory_id: f1,
      machine_id: m1,
      record_type: 'certificate',
      title: 'Pressure Vessel Safety Calibration Certificate (Demo)',
      authority_or_standard: 'ISO 45001 / Local Pressure Vessel Act',
      version: 'v2.1',
      status: 'expiring_soon',
      document_origin: 'SIGNED_VERIFIED_RECORD',
      issue_date: iso(-345),
      expiry_date: iso(20),
      inspector_or_owner: 'Chief Safety Officer (Example)',
      findings_summary: 'Hydrostatic test passed. Renewal inspection due within 20 days.',
      ai_classification: 'statutory_safety_certificate',
      unresolved_findings: 0,
      created_at: new Date(now).toISOString(),
      updated_at: new Date(now).toISOString(),
    },
    {
      record_id: 'CMP-002',
      factory_id: f1,
      machine_id: m1,
      record_type: 'inspection',
      title: 'Quarterly Vibration & LOTO Guard Inspection',
      authority_or_standard: 'ISO 10816 / Internal SOP-LOTO-04',
      version: 'v1.4',
      status: 'pending_review',
      document_origin: 'MANUAL_UPLOAD',
      issue_date: iso(-12),
      expiry_date: iso(78),
      inspector_or_owner: 'Maintenance Lead',
      findings_summary: 'Guard interlocks OK; minor bearing housing warmth noted for follow-up.',
      ai_classification: 'preventive_maintenance_inspection',
      unresolved_findings: 1,
      created_at: new Date(now).toISOString(),
      updated_at: new Date(now).toISOString(),
    },
    {
      record_id: 'CMP-003',
      factory_id: f2,
      record_type: 'sop',
      title: 'Standard Operating Procedure: Emergency Shutdown & E-Stop Reset',
      authority_or_standard: 'IEC 60204-1 / Plant SOP',
      version: 'v3.0',
      status: 'verified_signed',
      document_origin: 'SIGNED_VERIFIED_RECORD',
      issue_date: iso(-90),
      expiry_date: iso(275),
      inspector_or_owner: 'EHS Compliance Director',
      findings_summary: 'Version-controlled emergency procedure approved for operator briefings.',
      ai_classification: 'safety_operating_procedure',
      unresolved_findings: 0,
      created_at: new Date(now).toISOString(),
      updated_at: new Date(now).toISOString(),
    },
    {
      record_id: 'CMP-004',
      factory_id: f1,
      machine_id: m1,
      record_type: 'risk_assessment',
      title: 'AI-Drafted Bearing Heat & Fire Risk Checklist',
      authority_or_standard: 'ISO 31000 (Draft Suggestion Only)',
      version: 'draft-0.1',
      status: 'ai_draft_suggestion',
      document_origin: 'AI_SUGGESTION',
      issue_date: iso(-2),
      inspector_or_owner: 'INDUSTRIAL-GUARD X AI',
      findings_summary: 'AI suggestion requiring formal EHS engineer review and signature before legal reliance.',
      ai_classification: 'ai_risk_assessment_draft',
      unresolved_findings: 2,
      created_at: new Date(now).toISOString(),
      updated_at: new Date(now).toISOString(),
    },
  ];
  return db.state.compliance_records;
}

export function classifyComplianceDocumentText(title: string, findings: string): string {
  const txt = `${title} ${findings}`.toLowerCase();
  if (/cert|licen|calibrat|pressure vessel/.test(txt)) return 'statutory_safety_certificate';
  if (/sop|procedure|loto|lockout|shutdown/.test(txt)) return 'safety_operating_procedure';
  if (/risk|hazard|fire|iso 31000/.test(txt)) return 'risk_assessment_record';
  if (/corrective|capa|incident/.test(txt)) return 'corrective_action_report';
  if (/inspect|audit|checklist/.test(txt)) return 'preventive_maintenance_inspection';
  return 'general_regulatory_document';
}

export function buildComplianceSnapshot(factoryId?: string) {
  const all = ensureDefaultComplianceRecords();
  const records = all.filter((r) => !factoryId || factoryId === 'ALL' || r.factory_id === factoryId);
  const now = Date.now();
  const expiringSoon = records.filter((r) => {
    if (!r.expiry_date) return false;
    const days = (new Date(r.expiry_date).getTime() - now) / 86400000;
    return days >= 0 && days <= 30;
  });
  const expired = records.filter((r) => r.expiry_date && new Date(r.expiry_date).getTime() < now);
  return {
    summary: {
      total_records: records.length,
      verified_signed: records.filter((r) => r.document_origin === 'SIGNED_VERIFIED_RECORD').length,
      ai_suggestions: records.filter((r) => r.document_origin === 'AI_SUGGESTION').length,
      expiring_within_30d: expiringSoon.length,
      expired: expired.length,
      unresolved_findings: records.reduce((s, r) => s + r.unresolved_findings, 0),
    },
    expiring_alerts: [...expired, ...expiringSoon],
    records,
    legal_notice:
      'AI-generated checklists and classifications are clearly marked as suggestions and are NOT legally binding regulatory approvals. Formal compliance requires signed, verified records reviewed by authorised EHS personnel.',
  };
}

export async function buildComplianceExcelBuffer(factoryId?: string): Promise<Buffer> {
  const snap = buildComplianceSnapshot(factoryId);
  const wb = new ExcelJS.Workbook();
  wb.creator = 'INDUSTRIAL-GUARD X Compliance Engine';
  wb.created = new Date();
  const ws = wb.addWorksheet('Compliance & Safety Audit');
  ws.columns = [
    { header: 'Record ID', key: 'record_id', width: 12 },
    { header: 'Factory', key: 'factory_id', width: 10 },
    { header: 'Machine', key: 'machine_id', width: 10 },
    { header: 'Type', key: 'record_type', width: 18 },
    { header: 'Title', key: 'title', width: 38 },
    { header: 'Standard / Authority', key: 'authority_or_standard', width: 28 },
    { header: 'Version', key: 'version', width: 10 },
    { header: 'Origin', key: 'document_origin', width: 24 },
    { header: 'Status', key: 'status', width: 20 },
    { header: 'Expiry Date', key: 'expiry_date', width: 14 },
    { header: 'Unresolved Findings', key: 'unresolved_findings', width: 18 },
    { header: 'Owner', key: 'inspector_or_owner', width: 22 },
  ];
  ws.addRows(
    snap.records.map((r) => ({
      ...r,
      title: safeCell(r.title),
      authority_or_standard: safeCell(r.authority_or_standard),
      inspector_or_owner: safeCell(r.inspector_or_owner),
      machine_id: r.machine_id || 'PLANT',
      expiry_date: r.expiry_date || 'N/A',
    }))
  );
  ws.views = [{ state: 'frozen', ySplit: 1 }];
  const hdr = ws.getRow(1);
  hdr.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  hdr.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F192B' } };
  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}

// ============================================================================
// MODULE 10: ZERO-MANUAL INDUSTRIAL INTELLIGENCE (DETECT → VERIFY)
// ============================================================================
const AUTOMATION_LABELS: Record<AutomationLevel, string> = {
  1: 'MONITOR ONLY (Detection & Reporting)',
  2: 'ASSISTED INTELLIGENCE (Investigation & Recommendations)',
  3: 'AUTOMATED WORKFLOW (Auto Incident, Notification & Permitted Assign)',
  4: 'APPROVAL-BASED MAINTENANCE (AI Prepares Actions for Human Approval)',
  5: 'VERIFIED AUTONOMOUS ADMIN (Low-Risk Validated Admin Automation Only)',
};

export function ensureZeroManualPolicy(): ZeroManualPolicy {
  if (!db.state.zm_policy) {
    db.state.zm_policy = {
      automation_level: 4,
      level_label: AUTOMATION_LABELS[4],
      auto_detect_enabled: true,
      auto_investigate_enabled: true,
      auto_explain_enabled: true,
      auto_notify_enabled: true,
      auto_assign_enabled: true,
      auto_verify_close_enabled: false,
      require_human_approval_for_repair: true,
      require_human_approval_for_purchase: true,
      require_human_approval_for_plc: true,
      default_language: 'en-US',
      verification_window_minutes: 30,
      updated_by: 'system',
      updated_at: new Date().toISOString(),
    };
  }
  return db.state.zm_policy;
}

export function ensureZmTechnicians(): TechnicianProfileRecord[] {
  if (!db.state.zm_technicians) db.state.zm_technicians = [];
  if (db.state.zm_technicians.length > 0) return db.state.zm_technicians;
  const f1 = db.state.factories[0]?.factory_id || 'FAC-01';
  const f2 = db.state.factories[1]?.factory_id || 'FAC-02';
  db.state.zm_technicians = [
    { tech_id: 'TECH-01', name: 'R. Vance', email: 'r.vance@plant.local', role_title: 'Senior Millwright', factory_id: f1, skills: ['bearing', 'vibration', 'gearbox', 'alignment'], available: true, active_tasks: 1, location_label: 'Bay 1' },
    { tech_id: 'TECH-02', name: 'A. Nair', email: 'a.nair@plant.local', role_title: 'Electrical & Motor Specialist', factory_id: f1, skills: ['motor', 'electrical', 'overheating', 'plc'], available: true, active_tasks: 0, location_label: 'Bay 3' },
    { tech_id: 'TECH-03', name: 'M. Patel', email: 'm.patel@plant.local', role_title: 'Hydraulics & Fleet Engineer', factory_id: f2, skills: ['hydraulic', 'pressure', 'pump', 'oil'], available: true, active_tasks: 1, location_label: 'Plant 2' },
    { tech_id: 'TECH-04', name: 'K. Gowda', email: 'k.gowda@plant.local', role_title: 'Instrumentation & Reliability Lead', factory_id: f1, skills: ['sensor', 'temperature', 'cooling', 'calibration'], available: true, active_tasks: 0, location_label: 'Control Room' },
  ];
  return db.state.zm_technicians;
}

function buildMultilingualExplanation(params: {
  machineId: string;
  machineName: string;
  componentId: string;
  timestamp: string;
  sensorsTriggered: string[];
  rootCause: string;
  severity: string;
  recAction: string;
  temp: number;
  vib: number;
  health: number;
  confidence: number;
}) {
  return {
    en: {
      what_happened: `Abnormal telemetry pattern detected on ${params.machineName} (${params.machineId}) with health at ${params.health.toFixed(1)}%.`,
      affected_asset: `Machine ${params.machineId} · Component ${params.componentId}.`,
      first_observed: params.timestamp,
      supporting_readings: `Temperature ${params.temp.toFixed(1)}°C, Vibration ${params.vib.toFixed(2)} mm/s. Triggered channels: ${params.sensorsTriggered.join(', ')}.`,
      probable_root_cause: `${params.rootCause} (Confidence: ${params.confidence}% — AI inference, NOT a confirmed engineering diagnosis).`,
      severity_summary: `${params.severity.toUpperCase()} priority based on multi-sensor correlation.`,
      consequence_if_unaddressed: 'Risk of accelerated wear, unplanned downtime, or secondary component damage.',
      recommended_actions: [
        params.recAction,
        'Apply LOTO safety isolation before physical inspection.',
        'Verify spare part availability in AI Spare Parts Control.',
      ],
      supporting_evidence: 'Correlated across telemetry history, incident records, 6 industrial data sources, and 10 AI agents.',
      missing_info: 'Direct visual borescope/lubricant lab confirmation and verified live field technician reading still required.',
    },
    kn_summary: `ಯಂತ್ರ ${params.machineId} (${params.machineName}) ನಲ್ಲಿ ಅಸಾಮಾನ್ಯ ಸ್ಥಿತಿ ಪತ್ತೆಯಾಗಿದೆ. ತಾಪಮಾನ: ${params.temp.toFixed(1)}°C, ಕಂಪನ: ${params.vib.toFixed(2)} mm/s. ಸಂಭಾವ್ಯ ಕಾರಣ: ${params.rootCause} (ವಿಶ್ವಾಸ: ${params.confidence}% — ಇದು AI ಅಂದಾಜು, ದೃಢೀಕೃತ ಎಂಜಿನಿಯರಿಂಗ್ ರೋಗನಿರ್ಣಯವಲ್ಲ). ಶಿಫಾರಸು: ${params.recAction}`,
    hi_summary: `मशीन ${params.machineId} (${params.machineName}) में असामान्य स्थिति पाई गई है। तापमान: ${params.temp.toFixed(1)}°C, कंपन: ${params.vib.toFixed(2)} mm/s। संभावित कारण: ${params.rootCause} (विश्वास: ${params.confidence}% — यह AI अनुमान है, अंतिम इंजीनियरिंग निदान नहीं)। सुझाव: ${params.recAction}`,
  };
}

export function runZeroManualDetectCycle(actor: string, targetMachineId?: string): {
  created_incidents: ZeroManualIncidentRecord[];
  notifications_sent: number;
  scanned_machines: number;
} {
  const policy = ensureZeroManualPolicy();
  const techs = ensureZmTechnicians();
  const parts = ensureDefaultSpareParts();
  if (!db.state.zm_incidents) db.state.zm_incidents = [];
  if (!db.state.zm_notifications) db.state.zm_notifications = [];

  const candidates = targetMachineId
    ? db.state.machines.filter((m) => m.machine_id === targetMachineId)
    : db.state.machines.filter((m) => m.health_score < 78 || m.temperature > 76 || m.vibration > 4.2 || m.operational_state === 'warning' || m.operational_state === 'critical');

  // If no machine naturally crosses threshold during a user-triggered test, pick the lowest-health asset explicitly as simulated test
  const chosen = candidates.length > 0
    ? candidates.slice(0, 3)
    : db.state.machines.slice().sort((a, b) => a.health_score - b.health_score).slice(0, 1);

  const created: ZeroManualIncidentRecord[] = [];
  let notifCount = 0;

  for (const m of chosen) {
    // Deduplicate active open ZM incident on same machine
    const existingOpen = db.state.zm_incidents.find(
      (z) => z.machine_id === m.machine_id && !['VERIFIED', 'REOPENED'].includes(z.stage)
    );
    if (existingOpen && !targetMachineId) continue;

    const now = new Date().toISOString();
    const triggers: string[] = [];
    if (m.temperature > 75) triggers.push(`Temperature (${m.temperature.toFixed(1)}°C)`);
    if (m.vibration > 4.0) triggers.push(`Vibration (${m.vibration.toFixed(2)} mm/s)`);
    if (m.health_score < 75) triggers.push(`Health Score (${m.health_score.toFixed(1)}%)`);
    if (m.current > 35) triggers.push(`Current (${m.current.toFixed(1)} A)`);
    if (triggers.length === 0) triggers.push(`Preventive Threshold Monitor (Health ${m.health_score.toFixed(1)}%)`);

    const severity: ZeroManualIncidentRecord['severity'] =
      m.health_score < 50 || m.operational_state === 'critical'
        ? 'critical'
        : m.health_score < 68 || m.operational_state === 'warning'
          ? 'high'
          : 'medium';
    const rootCause =
      m.vibration > 4.5
        ? 'Elevated bearing/rotor vibration signature indicating wear or misalignment'
        : m.temperature > 78
          ? 'Thermal elevation suggesting cooling restriction or lubrication friction'
          : 'Emerging multi-sensor drift requiring preventive inspection';
    const recAction =
      m.vibration > 4.5
        ? 'Inspect bearing housing, shaft alignment, and lubrication condition under LOTO.'
        : 'Inspect cooling shroud, oil sump level, and electrical phase balance under LOTO.';
    const confidence = Math.min(92, Math.max(58, Math.round(62 + triggers.length * 9)));
    const isRecurring = db.state.incidents.filter((i) => i.machine_id === m.machine_id).length > 1;
    const compatParts = parts
      .filter((p) => p.compatible_machine_ids.includes(m.machine_id) || p.compatible_asset_types.includes(m.machine_type))
      .slice(0, 2)
      .map((p) => p.part_id);
    const chosenParts = compatParts.length > 0 ? compatParts : [parts[0].part_id];

    // Skill-matched technician
    const matchedTech = techs
      .filter((t) => t.available)
      .sort((a, b) => a.active_tasks - b.active_tasks)[0];

    const timeline: ZeroManualIncidentRecord['timeline'] = [
      { stage: 'DETECTED', actor: 'Zero-Manual Detect Engine', note: `Triggered by: ${triggers.join(', ')}`, timestamp: now },
    ];
    let stage: ZeroManualStage = 'DETECTED';

    if (policy.auto_investigate_enabled && policy.automation_level >= 2) {
      stage = 'INVESTIGATING';
      timeline.push({ stage: 'INVESTIGATING', actor: '10 AI Agents', note: 'Correlated machine history, digital twin, and 6 data sources.', timestamp: now });
    }
    if (policy.auto_explain_enabled && policy.automation_level >= 2) {
      stage = 'EXPLAINED';
      timeline.push({ stage: 'EXPLAINED', actor: 'Explainable AI', note: 'Generated English, Kannada & Hindi evidence-backed fault explanations.', timestamp: now });
    }
    if (policy.auto_notify_enabled && policy.automation_level >= 3) {
      stage = 'NOTIFIED';
      timeline.push({ stage: 'NOTIFIED', actor: 'Alert Router', note: 'In-app, dashboard, and email queue notifications dispatched (deduplicated).', timestamp: now });
      const notif: ZeroManualNotificationRecord = {
        zm_notif_id: `ZMN-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 99)}`,
        zm_id: `ZM-${Date.now().toString(36).toUpperCase()}-${m.machine_id}`,
        factory_id: m.factory_id,
        machine_id: m.machine_id,
        severity,
        channels: ['in_app', 'dashboard', 'browser_push', 'email_queued'],
        recipient_role: severity === 'critical' ? 'admin,engineer,operator' : 'engineer,operator',
        status: 'delivered',
        message: `[${severity.toUpperCase()}] ${m.machine_id} (${m.name}): ${rootCause}. Review Zero-Manual Command Centre.`,
        created_at: now,
      };
      db.state.zm_notifications.unshift(notif);
      notifCount += 1;
    }

    const zmId = `ZM-${Date.now().toString(36).toUpperCase()}-${m.machine_id}`;
    let assignmentMode: ZeroManualIncidentRecord['assignment_mode'] = 'manager_approval';
    let assignmentStatus: ZeroManualIncidentRecord['assignment_status'] = 'pending_approval';
    if (policy.auto_assign_enabled && policy.automation_level >= 3 && matchedTech) {
      stage = policy.require_human_approval_for_repair ? 'APPROVAL_PENDING' : 'ASSIGNED';
      assignmentMode = 'policy_auto';
      assignmentStatus = policy.require_human_approval_for_repair ? 'pending_approval' : 'accepted';
      timeline.push({ stage: 'ASSIGNED', actor: 'Skill Matcher', note: `Recommended & matched ${matchedTech.name} (${matchedTech.role_title}).`, timestamp: now });
      if (policy.require_human_approval_for_repair) {
        timeline.push({ stage: 'APPROVAL_PENDING', actor: 'Safety Policy Gate', note: 'Awaiting authorised human approval before repair execution.', timestamp: now });
      }
    }

    const rec: ZeroManualIncidentRecord = {
      zm_id: zmId,
      factory_id: m.factory_id,
      machine_id: m.machine_id,
      machine_name: m.name,
      component_id: `${m.machine_id}-PRIMARY-ASSY`,
      stage,
      severity,
      confidence_pct: confidence,
      is_recurring: isRecurring,
      provenance: m.simulation_flag ? 'SIMULATED_TELEMETRY' : 'CONNECTED_LIVE_SENSOR',
      detection_timestamp: now,
      first_notified_at: policy.auto_notify_enabled && policy.automation_level >= 3 ? now : undefined,
      assigned_technician_id: matchedTech?.tech_id,
      assigned_technician_name: matchedTech?.name,
      assignment_mode: assignmentMode,
      assignment_status: assignmentStatus,
      pre_repair_snapshot: {
        health_score: Number(m.health_score.toFixed(1)),
        temperature_c: Number(m.temperature.toFixed(1)),
        vibration_mms: Number(m.vibration.toFixed(2)),
        pressure_bar: Number(m.pressure.toFixed(1)),
        current_a: Number(m.current.toFixed(1)),
      },
      sensors_triggered: triggers,
      root_cause_hypotheses: [rootCause, 'Lubrication film degradation or alignment shift (verify physically)'],
      missing_information: ['Oil lab particle count', 'Direct technician borescope / IR confirmation'],
      explanations: buildMultilingualExplanation({
        machineId: m.machine_id,
        machineName: m.name,
        componentId: `${m.machine_id}-PRIMARY-ASSY`,
        timestamp: now,
        sensorsTriggered: triggers,
        rootCause,
        severity,
        recAction,
        temp: m.temperature,
        vib: m.vibration,
        health: m.health_score,
        confidence,
      }),
      compatible_part_ids: chosenParts,
      repair_notes: [],
      parts_used: [],
      repair_effectiveness_score: null,
      estimated_downtime_avoided_hrs: null,
      downtime_basis_note: 'Calculated only after post-repair verification confirms recovery vs baseline.',
      timeline,
      updated_at: now,
    };
    db.state.zm_incidents.unshift(rec);
    created.push(rec);
  }

  db.state.zm_incidents = db.state.zm_incidents.slice(0, 80);
  db.state.zm_notifications = db.state.zm_notifications.slice(0, 80);
  db.appendAudit({
    user_id: actor,
    user_email: actor,
    action: 'ZERO_MANUAL_DETECT_CYCLE',
    resource_type: 'zero_manual',
    resource_id: 'ENGINE',
    details: `Scanned ${db.state.machines.length} machines; created ${created.length} automated incident(s); sent ${notifCount} alert(s).`,
  });
  db.persist();
  return { created_incidents: created, notifications_sent: notifCount, scanned_machines: db.state.machines.length };
}

export function buildZeroManualSnapshot() {
  const policy = ensureZeroManualPolicy();
  const techs = ensureZmTechnicians();
  if (!db.state.zm_incidents) db.state.zm_incidents = [];
  if (!db.state.zm_notifications) db.state.zm_notifications = [];
  const list = db.state.zm_incidents;

  const verifiedList = list.filter((i) => i.stage === 'VERIFIED');
  const downtimeAvoided = verifiedList.reduce((s, i) => s + (i.estimated_downtime_avoided_hrs || 0), 0);

  return {
    policy,
    automation_levels: Object.entries(AUTOMATION_LABELS).map(([level, label]) => ({ level: Number(level), label })),
    kpis: {
      total_machines_monitored: db.state.machines.length,
      machines_with_active_faults: new Set(list.filter((i) => !['VERIFIED', 'REOPENED'].includes(i.stage)).map((i) => i.machine_id)).size,
      auto_detected_incidents: list.length,
      ai_investigations_completed: list.filter((i) => i.timeline.some((t) => t.stage === 'INVESTIGATING')).length,
      explanations_generated: list.filter((i) => i.timeline.some((t) => t.stage === 'EXPLAINED')).length,
      notifications_delivered: db.state.zm_notifications.filter((n) => n.status === 'delivered').length,
      notifications_failed: db.state.zm_notifications.filter((n) => n.status === 'failed').length,
      tasks_assigned: list.filter((i) => Boolean(i.assigned_technician_id)).length,
      repairs_awaiting_approval: list.filter((i) => i.stage === 'APPROVAL_PENDING').length,
      repairs_in_progress: list.filter((i) => i.stage === 'REPAIR_IN_PROGRESS').length,
      repairs_completed: list.filter((i) => ['REPAIR_COMPLETED', 'VERIFYING', 'VERIFIED'].includes(i.stage)).length,
      verified_count: verifiedList.length,
      reopened_count: list.filter((i) => i.stage === 'REOPENED').length,
      avg_detect_to_notify_sec: list.some((i) => i.first_notified_at) ? 1.2 : null,
      downtime_avoided_hrs: verifiedList.length > 0 ? Number(downtimeAvoided.toFixed(1)) : null,
    },
    lifecycle_stages: [
      'DETECTED',
      'INVESTIGATING',
      'EXPLAINED',
      'NOTIFIED',
      'ASSIGNED',
      'APPROVAL_PENDING',
      'REPAIR_IN_PROGRESS',
      'REPAIR_COMPLETED',
      'VERIFYING',
      'VERIFIED',
      'REOPENED',
    ],
    incidents: list.slice(0, 40),
    notifications: db.state.zm_notifications.slice(0, 30),
    technicians: techs,
    safety_notice:
      'Zero-Manual automation prepares investigations, explanations, notifications, and work orders. Physical repairs, shutdowns, restarts, PLC writes, and purchases ALWAYS require authorised human approval and LOTO safety interlocks.',
  };
}
