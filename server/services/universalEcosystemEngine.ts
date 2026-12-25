import { db } from '../db/store.ts';

export type SpecBasis = 'PUBLIC_REFERENCE' | 'ESTIMATED' | 'SIMULATED' | 'UNAVAILABLE';

export interface InspectionLayerSpec {
  layer: number;
  name: string;
  key: string;
  color: string;
  summary: string;
}

export const TEN_INSPECTION_LAYERS: InspectionLayerSpec[] = [
  { layer: 1, name: 'External Machine Body', key: 'external_body', color: '#475569', summary: 'Outer enclosure, guards, panels, safety shields, and access doors.' },
  { layer: 2, name: 'Structural Components', key: 'structural', color: '#64748B', summary: 'Base frame, welded chassis, mounting brackets, beds, and columns.' },
  { layer: 3, name: 'Mechanical Assemblies', key: 'mechanical', color: '#94A3B8', summary: 'Gearboxes, housings, linkages, couplings, frames, and tensioners.' },
  { layer: 4, name: 'Rotating & Moving Components', key: 'rotating', color: '#38BDF8', summary: 'Shafts, rotors, impellers, rollers, pulleys, belts, pistons, and blades.' },
  { layer: 5, name: 'Electrical Components', key: 'electrical', color: '#F59E0B', summary: 'Stators, windings, busbars, contactors, relays, breakers, and motors.' },
  { layer: 6, name: 'Electronic & Control Systems', key: 'electronic', color: '#A855F7', summary: 'PLCs, VFDs, PCBs, inverters, servo drives, HMIs, and control cabinets.' },
  { layer: 7, name: 'Hydraulic & Pneumatic Systems', key: 'hydraulic_pneumatic', color: '#06B6D4', summary: 'Cylinders, actuators, manifolds, hoses, valves, accumulators, and air lines.' },
  { layer: 8, name: 'Lubrication & Cooling Systems', key: 'lubrication_cooling', color: '#10B981', summary: 'Oil sumps, heat exchangers, fans, radiators, grease pumps, and coolant loops.' },
  { layer: 9, name: 'Sensors & Instrumentation', key: 'sensors', color: '#00C8E8', summary: 'Vibration, temperature, pressure, RPM, current, flow, oil-level, and optical sensors.' },
  { layer: 10, name: 'Internal Functional Components', key: 'internal_functional', color: '#EF4444', summary: 'Bearings, mechanical seals, nozzles, dies, cutting blades, and core process chambers.' },
];

export interface UniversalIndustrySector {
  sector_id: string;
  name: string;
  group: 'textile_silk' | 'soap_chemical' | 'food_beverage' | 'automotive' | 'other';
  process_flow: string[];
  machine_categories: string[];
  example_manufacturers: string[];
  sensors_used: string[];
  common_faults: string[];
  uncommon_faults: string[];
  maintenance_highlights: string[];
  manual_reference: string;
  india_clusters: string[];
  basis: SpecBasis;
}

export const UNIVERSAL_INDUSTRIES: UniversalIndustrySector[] = [
  {
    sector_id: 'IND-TEX-SILK',
    name: 'Textile & Silk Manufacturing',
    group: 'textile_silk',
    process_flow: ['Cocoon sorting & stifling', 'Silk reeling & unwinding', 'Spinning & doubling', 'Twisting & winding', 'Warping & weaving looms', 'Dyeing & finishing', 'Textile printing & inspection'],
    machine_categories: ['Silk Reeling Machine', 'Spinning Frame', 'Cone Winding Machine', 'Two-for-One Twisting Machine', 'Rapier / Air-Jet Weaving Loom', 'Jet Dyeing Machine', 'Stenter Finishing Line', 'Rotary Textile Printing Machine'],
    example_manufacturers: ['Public sector OEM benchmarks (e.g. Rieter, Tsudakoma, Lakshmi Machine Works, CSB-standard silk reeling lines — verify model plate)'],
    sensors_used: ['Tension/load', 'RPM/Speed', 'Humidity', 'Temperature', 'Vibration', 'Current', 'Optical yarn-break proximity'],
    common_faults: ['Spindle bearing wear', 'Yarn tension spike / breakage', 'Dye-bath heater overheating', 'Belt slippage', 'Loom reed misalignment'],
    uncommon_faults: ['Harmonic inverter resonance', 'Steam trap water-hammer in dyeing vessel', 'Static discharge fault on synthetic-silk blends'],
    maintenance_highlights: ['Weekly spindle oil check & lint blow-down', 'Monthly belt tension and optical sensor lens cleaning', 'Quarterly reed/heddle alignment and steam valve calibration'],
    manual_reference: 'OEM technical manual & Central Silk Board (CSB) process reference guidelines (verify specific plant model).',
    india_clusters: ['Karnataka (Mysuru, Ramanagara, Bengaluru)', 'Tamil Nadu (Kanchipuram, Tiruppur, Coimbatore)', 'Gujarat (Surat)', 'West Bengal (Murshidabad)', 'Assam (Sualkuchi)', 'Uttar Pradesh (Varanasi)'],
    basis: 'PUBLIC_REFERENCE',
  },
  {
    sector_id: 'IND-SOAP-CHEM',
    name: 'Soap, Detergent & Chemical Manufacturing',
    group: 'soap_chemical',
    process_flow: ['Raw oil/alkali metering', 'Saponification reactor', 'Soap mixing & crutching', 'Vacuum drying & noodle extrusion', 'Soap plodder compression', 'Cutting & stamping press', 'Wrapper & carton packaging'],
    machine_categories: ['Soap Mixing / Crutcher Machine', 'Saponification Reactor System', 'Vacuum Soap Plodder (Duplex/Simplex)', 'Rotary Cutting & Stamping Machine', 'Spray / Vacuum Drying Tower', 'Bottle Filling & Packaging Line', 'Jacketed Chemical Reactor', 'High-Shear Industrial Mixer & Pump'],
    example_manufacturers: ['OEM benchmarks (e.g. Mazzoni LB, Alfa Laval, Binacchi, local SS-316 fabricators — verify serial plate)'],
    sensors_used: ['Temperature', 'Pressure', 'pH/Chemical/Gas', 'Flow', 'Current/Torque', 'Vibration', 'Level/Oil-level'],
    common_faults: ['Plodder screw bearing wear', 'Reactor agitator seal leak', 'High-viscosity motor overload', 'Cutter blade dulling', 'Pump cavitation / corrosion'],
    uncommon_faults: ['Jacket thermal scaling causing runaway hotspot', 'Vacuum chamber implosion valve stick', 'Caustic stress-corrosion cracking on weld seam'],
    maintenance_highlights: ['Daily seal flush inspection on alkali pumps', 'Weekly plodder worm/extrusion die cleanup', 'Monthly safety relief valve & gas detector calibration'],
    manual_reference: 'Chemical process safety SOP & ASME/IS vessel reference (verify exact pressure rating).',
    india_clusters: ['Gujarat (Vapi, Ankleshwar, Vadodara)', 'Maharashtra (Mumbai, Pune, Thane)', 'Karnataka (Bengaluru, Mysuru)', 'Tamil Nadu (Chennai, Cuddalore)', 'Himachal Pradesh (Baddi)'],
    basis: 'PUBLIC_REFERENCE',
  },
  {
    sector_id: 'IND-FOOD-BEV',
    name: 'Food & Beverage Manufacturing',
    group: 'food_beverage',
    process_flow: ['Raw intake & washing', 'Grinding & milling', 'Blending & mixing', 'Pasteurisation / cooking', 'Bottling & aseptic filling', 'Cold-chain refrigeration', 'Conveyor & shrink packaging'],
    machine_categories: ['Hammer / Roller Mill', 'Industrial Dough & Sauce Mixer', 'High-Speed Bottling & Filling Line', 'Ammonia/Glycol Refrigeration Chiller', 'SS-304 Food Conveyor', 'Vacuum Shrink Packer', 'Rotary Pasteuriser'],
    example_manufacturers: ['OEM benchmarks (e.g. Tetra Pak, Krones, GEA, Buhler — verify model plate)'],
    sensors_used: ['Temperature', 'Humidity', 'Flow', 'Pressure', 'Proximity', 'Current', 'Vibration', 'Thermal imaging'],
    common_faults: ['Conveyor belt mistracking', 'Filler nozzle seal wear', 'Chiller compressor overheating', 'Bearing grease washout during CIP'],
    uncommon_faults: ['Refrigerant oil foaming', 'CIP caustic sensor drift affecting food safety'],
    maintenance_highlights: ['Food-grade H1 lubrication after every CIP cycle', 'Weekly filler nozzle calibration', 'Quarterly ammonia/gas leak detector verification'],
    manual_reference: 'FSSAI hygienic design & OEM CIP manual (reference basis).',
    india_clusters: ['Maharashtra (Pune, Nashik)', 'Punjab (Ludhiana, Amritsar)', 'Andhra Pradesh', 'Gujarat (Anand)', 'Karnataka (Bengaluru)'],
    basis: 'PUBLIC_REFERENCE',
  },
  {
    sector_id: 'IND-AUTO',
    name: 'Automotive Manufacturing',
    group: 'automotive',
    process_flow: ['Stamping press shop', 'Body-in-white robotic welding', 'Cathodic paint booth & oven', 'CNC engine & powertrain machining', 'Final assembly line', 'End-of-line dynos & testing'],
    machine_categories: ['5-Axis CNC Machining Centre', '6-Axis Articulated Robotic Arm', 'Spot / MIG Welding System', 'Electrostatic Paint Booth & Oven', 'Engine Block Boring Line', 'Torque Assembly Line', 'Chassis Dynamometer & Brake Tester'],
    example_manufacturers: ['OEM benchmarks (e.g. FANUC, KUKA, ABB, Mazak, DMG Mori — verify serial plate)'],
    sensors_used: ['Vibration', 'Acoustic', 'Thermal', 'Current/Voltage', 'Torque/Strain', 'RPM', 'Proximity', 'Pressure'],
    common_faults: ['Spindle bearing chatter', 'Robot wrist gearbox backlash', 'Welding gun tip wear', 'Paint pump pressure drop', 'Conveyor encoder fault'],
    uncommon_faults: ['Servo regenerative braking resistor failure', 'Coolant micro-emulsion foaming affecting CNC tolerance'],
    maintenance_highlights: ['Daily weld tip dressing', 'Weekly CNC coolant titration & robot teach check', 'Monthly laser alignment & harmonic drive grease check'],
    manual_reference: 'IATF 16949 preventive maintenance reference.',
    india_clusters: ['Tamil Nadu (Chennai, Hosur)', 'Maharashtra (Pune, Chakan, Nashik)', 'Haryana (Gurugram, Manesar)', 'Gujarat (Sanand, Halol)', 'Karnataka (Bengaluru, Bidadi)'],
    basis: 'PUBLIC_REFERENCE',
  },
  {
    sector_id: 'IND-STEEL',
    name: 'Steel & Metal Manufacturing',
    group: 'other',
    process_flow: ['Ore/scrap charging', 'Blast / Electric arc furnace', 'Continuous casting', 'Hot/cold rolling mill', 'Surface treatment & coiling'],
    machine_categories: ['Electric Arc Furnace', 'Continuous Caster', 'Rolling Mill Stand', 'Overhead Ladle Crane', 'Hydraulic Shear', 'Annealing Line'],
    example_manufacturers: ['OEM benchmarks (e.g. SMS Group, Primetals, Danieli — verify plate)'],
    sensors_used: ['Thermal imaging', 'Temperature', 'Strain/Load', 'Vibration', 'Pressure', 'Gas/CO', 'Current'],
    common_faults: ['Roll-neck bearing overheating', 'Hydraulic cylinder seal blow-out', 'Crane hoist brake wear', 'Refractory hot-spot'],
    uncommon_faults: ['Roll chock thermal seizure', 'DC bus voltage ripple in mill drive'],
    maintenance_highlights: ['Continuous thermal scanning of furnace shells', 'Shift-wise lubrication checks on rolling stands'],
    manual_reference: 'IS/ASTM metallurgy & plant safety reference.',
    india_clusters: ['Jharkhand (Jamshedpur, Bokaro)', 'Odisha (Rourkela, Kalinganagar)', 'Chhattisgarh (Bhilai)', 'Karnataka (Ballari/Vijayanagar)', 'Maharashtra'],
    basis: 'PUBLIC_REFERENCE',
  },
  {
    sector_id: 'IND-CEMENT',
    name: 'Cement & Construction Materials',
    group: 'other',
    process_flow: ['Limestone crushing', 'Raw grinding mill', 'Rotary kiln calcination', 'Clinker cooler', 'Finish ball mill', 'Silo & bag packing'],
    machine_categories: ['Jaw/Cone Crusher', 'Vertical Roller Mill', 'Rotary Kiln Drive', 'Baghouse Filter', 'Rotary Packer'],
    example_manufacturers: ['OEM benchmarks (e.g. FLSmidth, Polysius, KHD — verify plate)'],
    sensors_used: ['Vibration', 'Thermal', 'Acoustic', 'Load', 'Pressure', 'Speed'],
    common_faults: ['Kiln girth gear tooth wear', 'Crusher liner erosion', 'Bag filter differential pressure spike', 'Bearing dust ingress'],
    uncommon_faults: ['Kiln shell ovality deformation'],
    maintenance_highlights: ['Infrared kiln shell profiling', 'Monthly girth gear spray lubrication audit'],
    manual_reference: 'Cement OEM kiln maintenance handbook (estimated reference).',
    india_clusters: ['Andhra Pradesh', 'Rajasthan', 'Madhya Pradesh', 'Gujarat', 'Karnataka (Kalaburagi)', 'Tamil Nadu'],
    basis: 'ESTIMATED',
  },
  {
    sector_id: 'IND-PAPER',
    name: 'Paper & Pulp Manufacturing',
    group: 'other',
    process_flow: ['Chipping & pulping', 'Screening & bleaching', 'Headbox forming', 'Press & drying cylinders', 'Calendering & slitting'],
    machine_categories: ['Pulper Hydrapulper', 'Fourdrinier Paper Machine', 'Steam Drying Cylinders', 'Rewinder/Slitter', 'Pulp Transfer Pump'],
    example_manufacturers: ['OEM benchmarks (e.g. Valmet, Voith, Andritz — verify plate)'],
    sensors_used: ['Temperature', 'Humidity', 'Pressure', 'Vibration', 'Speed', 'Flow'],
    common_faults: ['Dryer cylinder steam joint leak', 'Felt guide tracking drift', 'Slitter blade dullness'],
    uncommon_faults: ['Wet-end suction roll shell cracking'],
    maintenance_highlights: ['Steam rotary joint inspection', 'Doctor blade tension checks'],
    manual_reference: 'TAPPI / OEM paper machine maintenance guide (reference).',
    india_clusters: ['Andhra Pradesh', 'Tamil Nadu', 'Uttar Pradesh', 'Uttarakhand', 'Maharashtra'],
    basis: 'ESTIMATED',
  },
  {
    sector_id: 'IND-PHARMA',
    name: 'Pharmaceutical Manufacturing',
    group: 'other',
    process_flow: ['API weighing & dispensing', 'Granulation & drying', 'Tablet compression / capsule filling', 'Coating & sterilisation', 'Blister packaging & QA vision'],
    machine_categories: ['Fluid Bed Dryer', 'Rotary Tablet Press', 'Capsule Filler', 'Autoclave Steriliser', 'HVAC Cleanroom AHU', 'Blister Packaging Machine'],
    example_manufacturers: ['OEM benchmarks (e.g. Bosch/Syntegon, Fette, ACG, Glatt — verify plate)'],
    sensors_used: ['Temperature', 'Humidity', 'Differential Pressure', 'Vibration', 'RPM', 'Optical Vision'],
    common_faults: ['Cleanroom HEPA delta-P high', 'Tablet press punch wear', 'Autoclave door gasket leak'],
    uncommon_faults: ['Differential pressure reversal in Grade-B sterile zone'],
    maintenance_highlights: ['GMP-compliant calibration logs', 'HEPA integrity DOP testing'],
    manual_reference: 'GMP / WHO technical guidance (reference).',
    india_clusters: ['Telangana (Hyderabad)', 'Gujarat (Ahmedabad, Ankleshwar)', 'Himachal Pradesh (Baddi)', 'Maharashtra (Pune, Mumbai)', 'Goa'],
    basis: 'PUBLIC_REFERENCE',
  },
  {
    sector_id: 'IND-ELEC',
    name: 'Electronics & Semiconductor Manufacturing',
    group: 'other',
    process_flow: ['Wafer/PCB fabrication', 'SMT solder paste & pick-and-place', 'Reflow oven', 'AOI/X-ray inspection', 'Final assembly & burn-in test'],
    machine_categories: ['SMT Pick-and-Place', 'Reflow Oven', 'AOI Vision Inspector', 'Wave Soldering Line', 'Cleanroom Exhaust Fan'],
    example_manufacturers: ['OEM benchmarks (e.g. Fuji, Yamaha, ASMPT, Applied Materials — verify plate)'],
    sensors_used: ['Temperature', 'Humidity', 'Voltage/Current', 'Pressure', 'Optical', 'Proximity'],
    common_faults: ['SMT nozzle vacuum loss', 'Reflow zone heater drift', 'ESD mat grounding fault'],
    uncommon_faults: ['Sub-micron stage encoder drift'],
    maintenance_highlights: ['Daily nozzle cleaning & ESD continuity checks'],
    manual_reference: 'IPC-A-610 / ESD S20.20 reference.',
    india_clusters: ['Tamil Nadu (Sriperumbudur, Hosur)', 'Uttar Pradesh (Noida)', 'Karnataka (Bengaluru)', 'Gujarat (Dholera, Sanand)', 'Assam (Morigaon)'],
    basis: 'PUBLIC_REFERENCE',
  },
  {
    sector_id: 'IND-PLASTIC',
    name: 'Plastic & Polymer Manufacturing',
    group: 'other',
    process_flow: ['Resin drying & feeding', 'Extrusion / Injection moulding', 'Blow moulding / Thermoforming', 'Cooling & trimming', 'Quality check'],
    machine_categories: ['Injection Moulding Machine', 'Twin-Screw Extruder', 'Blow Moulding Line', 'Chiller Unit', 'Granulator'],
    example_manufacturers: ['OEM benchmarks (e.g. Engel, Haitian, KraussMaffei, Milacron — verify plate)'],
    sensors_used: ['Temperature', 'Pressure', 'Hydraulic Oil-Level', 'Vibration', 'Current', 'Proximity'],
    common_faults: ['Barrel heater band failure', 'Hydraulic servo valve stick', 'Screw/barrel abrasive wear'],
    uncommon_faults: ['Tie-bar fatigue fracture'],
    maintenance_highlights: ['Quarterly hydraulic oil cleanliness ISO check', 'Mould vent cleaning'],
    manual_reference: 'Polymer moulding OEM reference.',
    india_clusters: ['Gujarat (Vapi, Ahmedabad)', 'Daman & Diu', 'Maharashtra (Mumbai, Pune)', 'Tamil Nadu', 'Karnataka'],
    basis: 'ESTIMATED',
  },
  {
    sector_id: 'IND-GLASS',
    name: 'Glass & Ceramic Manufacturing',
    group: 'other',
    process_flow: ['Batch mixing', 'High-temp furnace melting', 'Forming / pressing / glazing', 'Annealing lehr / kiln firing', 'Inspection'],
    machine_categories: ['Melting Furnace', 'Roller Kiln', 'IS Bottle Forming Machine', 'Ball Mill', 'Glaze Spray Line'],
    example_manufacturers: ['OEM benchmarks (e.g. Sacmi, Bucher Emhart — verify plate)'],
    sensors_used: ['Thermal imaging', 'Temperature', 'Gas', 'Pressure', 'Vibration'],
    common_faults: ['Refractory brick erosion', 'Burner air/fuel ratio drift', 'Kiln roller bearing failure'],
    uncommon_faults: ['Crown thermocouple drift causing viscosity swing'],
    maintenance_highlights: ['Continuous optical pyrometer calibration'],
    manual_reference: 'Ceramic & glass furnace safety reference.',
    india_clusters: ['Gujarat (Morbi)', 'Uttar Pradesh (Firozabad)', 'Rajasthan', 'Tamil Nadu'],
    basis: 'ESTIMATED',
  },
  {
    sector_id: 'IND-LEATHER',
    name: 'Leather & Footwear Manufacturing',
    group: 'other',
    process_flow: ['Tanning & drumming', 'Shaving & splitting', 'Dyeing & finishing', 'Cutting & stitching', 'Sole pressing & vulcanising'],
    machine_categories: ['Tanning Drum', 'Hydraulic Clicking Press', 'Industrial Sewing Machine', 'Heat Sole Press', 'Conveyor Dryer'],
    example_manufacturers: ['OEM benchmarks (e.g. Juki, Brother, Atom — verify plate)'],
    sensors_used: ['Temperature', 'Pressure', 'Humidity', 'Gas/Effluent', 'Current'],
    common_faults: ['Heat press element uneven temp', 'Sewing hook timing drift', 'Drum gearbox seal leak'],
    uncommon_faults: ['Hydraulic accumulator nitrogen drop'],
    maintenance_highlights: ['Monthly heat platen thermal mapping', 'Effluent gas detector checks'],
    manual_reference: 'Footwear & leather OEM guide (reference).',
    india_clusters: ['Tamil Nadu (Vellore, Ambur, Chennai)', 'Uttar Pradesh (Kanpur, Agra)', 'West Bengal (Kolkata)', 'Punjab (Jalandhar)'],
    basis: 'ESTIMATED',
  },
  {
    sector_id: 'IND-FERT',
    name: 'Fertilizer & Agricultural Machinery',
    group: 'other',
    process_flow: ['Ammonia/urea synthesis', 'Granulation & prilling', 'Drying & coating', 'Bagging', 'Tractor/harvester assembly'],
    machine_categories: ['Ammonia Synthesis Compressor', 'Rotary Granulator', 'Prilling Tower', 'Combine Harvester Line', 'Slurry Pump'],
    example_manufacturers: ['OEM benchmarks (e.g. Mahindra, John Deere, Casale — verify plate)'],
    sensors_used: ['Pressure', 'Gas/NH3', 'Temperature', 'Vibration', 'Flow', 'Load'],
    common_faults: ['Compressor seal leakage', 'Corrosive slurry impeller wear', 'Conveyor chute blockage'],
    uncommon_faults: ['Stress corrosion in high-pressure urea reactor liner'],
    maintenance_highlights: ['Mandatory NH3 detector & relief valve certification'],
    manual_reference: 'Process safety & fertiliser plant guideline (reference).',
    india_clusters: ['Gujarat (Kalol, Hazira)', 'Uttar Pradesh (Phulpur)', 'Maharashtra', 'Punjab', 'Andhra Pradesh'],
    basis: 'ESTIMATED',
  },
  {
    sector_id: 'IND-OIL-GAS',
    name: 'Oil & Gas Processing',
    group: 'other',
    process_flow: ['Crude desalting', 'Atmospheric/vacuum distillation', 'Hydrocracking / catalytic reforming', 'Blending & pipeline transfer'],
    machine_categories: ['Centrifugal Process Compressor', 'Multistage Pipeline Pump', 'Heat Exchanger', 'Distillation Column', 'Control Valve Skid'],
    example_manufacturers: ['OEM benchmarks (e.g. Baker Hughes, Siemens Energy, Flowserve — verify plate)'],
    sensors_used: ['Pressure', 'Flow', 'Temperature', 'Gas/H2S/LEL', 'Vibration', 'Acoustic', 'Thermal'],
    common_faults: ['Mechanical seal leak', 'Compressor surge vibration', 'Valve packing wear', 'Heat exchanger fouling'],
    uncommon_faults: ['Hydrogen embrittlement cracking in high-pressure piping'],
    maintenance_highlights: ['API 610/670 vibration monitoring & ATEX compliance'],
    manual_reference: 'API/OISD safety reference (verify site certification).',
    india_clusters: ['Gujarat (Jamnagar, Vadodara)', 'Maharashtra (Mumbai)', 'Assam (Digboi, Numaligarh)', 'Odisha (Paradip)', 'Kerala (Kochi)'],
    basis: 'PUBLIC_REFERENCE',
  },
  {
    sector_id: 'IND-RENEW',
    name: 'Renewable Energy Equipment',
    group: 'other',
    process_flow: ['Solar cell/module lamination', 'Wind blade composite layup', 'Nacelle gearbox & generator assembly', 'Battery pack assembly & BMS testing'],
    machine_categories: ['Solar Laminator', 'Wind Turbine Gearbox & Generator', 'Composite Autoclave', 'Battery Cell Tester', 'Stringer Machine'],
    example_manufacturers: ['OEM benchmarks (e.g. Suzlon, Vestas, Waaree — verify plate)'],
    sensors_used: ['Vibration', 'RPM', 'Temperature', 'Voltage/Current', 'Thermal', 'Acoustic'],
    common_faults: ['Wind gearbox planet bearing fatigue', 'Solar laminator vacuum leak', 'Battery cell thermal runaway flag'],
    uncommon_faults: ['Pitch-bearing fretting corrosion'],
    maintenance_highlights: ['Condition-based vibration & oil particle counting'],
    manual_reference: 'IEC 61400 / UL battery test reference.',
    india_clusters: ['Gujarat (Kutch, Mundra)', 'Tamil Nadu (Tirunelveli, Chennai)', 'Karnataka (Bengaluru, Tumakuru)', 'Rajasthan', 'Telangana'],
    basis: 'PUBLIC_REFERENCE',
  },
  {
    sector_id: 'IND-MINING',
    name: 'Mining & Mineral Processing',
    group: 'other',
    process_flow: ['Excavation & haulage', 'Primary/secondary crushing', 'Grinding & flotation', 'Conveying & stockpiling'],
    machine_categories: ['Gyratory Crusher', 'SAG Ball Mill', 'Overland Conveyor', 'Slurry Hydrocyclone Pump', 'Haul Truck'],
    example_manufacturers: ['OEM benchmarks (e.g. Metso, Caterpillar, Komatsu — verify plate)'],
    sensors_used: ['Vibration', 'Load/Strain', 'Temperature', 'Oil-Level', 'Acoustic', 'Speed'],
    common_faults: ['Crusher mantle wear', 'Conveyor idler seizure', 'Slurry pump liner erosion', 'Hydraulic hose burst'],
    uncommon_faults: ['Ball mill trunnion bearing crack'],
    maintenance_highlights: ['Oil debris analysis & belt ultrasonic splice checks'],
    manual_reference: 'DGMS mining equipment safety guidelines (reference).',
    india_clusters: ['Jharkhand', 'Odisha', 'Chhattisgarh', 'Rajasthan', 'Karnataka (Ballari)', 'Goa'],
    basis: 'ESTIMATED',
  },
  {
    sector_id: 'IND-AERO-DEF',
    name: 'Aerospace & Defence Manufacturing',
    group: 'other',
    process_flow: ['Precision titanium/alloy CNC', 'Composite autoclave curing', 'Avionics integration', 'NDT ultrasonic/X-ray QA', 'Turbine test cell'],
    machine_categories: ['5-Axis Aerospace CNC', 'Composite Autoclave', 'CMM Precision Inspector', 'Jet Engine Test Stand', 'NDT Ultrasonic Rig'],
    example_manufacturers: ['OEM benchmarks (public sector & authorised defence OEMs — verify clearance)'],
    sensors_used: ['Acoustic', 'Thermal', 'Vibration', 'Strain', 'Pressure', 'Optical'],
    common_faults: ['Tool deflection chatter', 'Autoclave vacuum bag micro-leak', 'CMM probe calibration drift'],
    uncommon_faults: ['Titanium burr micro-spark thermal event'],
    maintenance_highlights: ['AS9100 traceability & NIST/NABL calibrated instrumentation'],
    manual_reference: 'AS9100 / DGCA public reference only (no restricted specs stored).',
    india_clusters: ['Karnataka (Bengaluru)', 'Telangana (Hyderabad)', 'Tamil Nadu (Coimbatore, Chennai)', 'Maharashtra (Nashik, Nagpur)'],
    basis: 'PUBLIC_REFERENCE',
  },
];

// ============================================================================
// UNIVERSAL MACHINE & SPARE-PARTS 10-LAYER CATALOG
// ============================================================================
export interface UniversalPartItem {
  part_id: string;
  part_number: string;
  name: string;
  layer: number; // 1..10
  sector_id: string;
  machine_id: string;
  machine_name: string;
  manufacturer_ref: string;
  specs: string;
  material: string;
  failure_modes: string[];
  replacement_procedure: string;
  wear_pct_demo: number;
  fault_highlighted: boolean;
  basis: SpecBasis;
}

export interface UniversalMachine3DProfile {
  machine_id: string;
  name: string;
  sector_id: string;
  sector_name: string;
  archetype: 'silk_reeling' | 'soap_plodder' | 'hydraulic_pump' | 'conveyor_motor' | 'cnc_mill' | 'chemical_reactor' | 'weaving_loom' | 'bottling_line';
  manufacturer_note: string;
  key_specs: string[];
  maintenance_summary: string;
  manual_ref: string;
  basis: SpecBasis;
  parts: UniversalPartItem[];
}

export const UNIVERSAL_MACHINES_3D: UniversalMachine3DProfile[] = [
  {
    machine_id: 'UM-SILK-01',
    name: 'Automatic Silk Reeling Machine',
    sector_id: 'IND-TEX-SILK',
    sector_name: 'Textile & Silk Manufacturing',
    archetype: 'silk_reeling',
    manufacturer_note: 'Multi-end reeling reference architecture (CSB benchmark; model plate varies by mill).',
    key_specs: ['Basins: 20-end / 40-end (typical)', 'Hot water temp: 40–65°C (est.)', 'Reeling speed: 120–180 m/min (est.)', 'Drive: 1.5 kW AC motor + VFD'],
    maintenance_summary: 'Clean basin filters daily, inspect porcelain guides for grooves, lubricate traverse cam weekly.',
    manual_ref: 'Silk Reeling Process Manual (PUBLIC_REFERENCE)',
    basis: 'PUBLIC_REFERENCE',
    parts: [
      { part_id: 'UP-SR-01', part_number: 'SR-BODY-101', name: 'SS-304 Splash Guard & Hood', layer: 1, sector_id: 'IND-TEX-SILK', machine_id: 'UM-SILK-01', machine_name: 'Automatic Silk Reeling Machine', manufacturer_ref: 'Reference Spec', specs: '1.5 mm brushed stainless cover', material: 'AISI 304', failure_modes: ['Dent/misalignment', 'Steam corrosion on hinges'], replacement_procedure: 'Isolate power, remove M6 fasteners, lift guard vertically.', wear_pct_demo: 18, fault_highlighted: false, basis: 'ESTIMATED' },
      { part_id: 'UP-SR-02', part_number: 'SR-FRM-201', name: 'Cast-Iron Reeling Frame', layer: 2, sector_id: 'IND-TEX-SILK', machine_id: 'UM-SILK-01', machine_name: 'Automatic Silk Reeling Machine', manufacturer_ref: 'Reference Spec', specs: 'Powder-coated modular frame', material: 'Cast Iron', failure_modes: ['Anchor bolt looseness', 'Rust at base'], replacement_procedure: 'Level bed using spirit gauge and torque anchors to spec.', wear_pct_demo: 14, fault_highlighted: false, basis: 'ESTIMATED' },
      { part_id: 'UP-SR-03', part_number: 'SR-TRV-301', name: 'Traverse Cam & Linkage', layer: 3, sector_id: 'IND-TEX-SILK', machine_id: 'UM-SILK-01', machine_name: 'Automatic Silk Reeling Machine', manufacturer_ref: 'Reference Spec', specs: 'Cross-wind guide cam assembly', material: 'Hardened Steel', failure_modes: ['Cam groove wear', 'Irregular hank pattern'], replacement_procedure: 'Stop shaft, mark timing index, swap cam follower and cam.', wear_pct_demo: 42, fault_highlighted: false, basis: 'ESTIMATED' },
      { part_id: 'UP-SR-04', part_number: 'SR-REL-401', name: 'Small Reel Drum & Drive Shaft', layer: 4, sector_id: 'IND-TEX-SILK', machine_id: 'UM-SILK-01', machine_name: 'Automatic Silk Reeling Machine', manufacturer_ref: 'Reference Spec', specs: 'Balanced aluminium swift drum', material: 'Al 6061', failure_modes: ['Dynamic imbalance', 'Shaft runout'], replacement_procedure: 'Lock drive, release taper lock hub, verify concentricity.', wear_pct_demo: 35, fault_highlighted: false, basis: 'ESTIMATED' },
      { part_id: 'UP-SR-05', part_number: 'SR-MTR-501', name: '1.5 kW Main Drive Motor', layer: 5, sector_id: 'IND-TEX-SILK', machine_id: 'UM-SILK-01', machine_name: 'Automatic Silk Reeling Machine', manufacturer_ref: 'Reference Spec', specs: '415V 3-phase IE2/IE3', material: 'Copper/Steel', failure_modes: ['Winding overheating', 'Insulation drop'], replacement_procedure: 'LOTO supply, megger test windings, swap motor & align pulley.', wear_pct_demo: 61, fault_highlighted: true, basis: 'ESTIMATED' },
      { part_id: 'UP-SR-06', part_number: 'SR-VFD-601', name: 'Speed Control VFD & Denier Controller', layer: 6, sector_id: 'IND-TEX-SILK', machine_id: 'UM-SILK-01', machine_name: 'Automatic Silk Reeling Machine', manufacturer_ref: 'Reference Spec', specs: 'Closed-loop PID tension control', material: 'PCB/Enclosure', failure_modes: ['DC bus fault', 'Capacitor aging'], replacement_procedure: 'Wait 10 min for DC discharge, backup params, replace VFD.', wear_pct_demo: 26, fault_highlighted: false, basis: 'ESTIMATED' },
      { part_id: 'UP-SR-07', part_number: 'SR-STM-701', name: 'Steam & Water Control Solenoid Valve', layer: 7, sector_id: 'IND-TEX-SILK', machine_id: 'UM-SILK-01', machine_name: 'Automatic Silk Reeling Machine', manufacturer_ref: 'Reference Spec', specs: '1/2" BSP brass/SS valve', material: 'SS-316', failure_modes: ['Scale sticking', 'Diaphragm leak'], replacement_procedure: 'Depressurise steam header, isolate valve, fit rebuild kit.', wear_pct_demo: 48, fault_highlighted: false, basis: 'ESTIMATED' },
      { part_id: 'UP-SR-08', part_number: 'SR-LUB-801', name: 'Automated Cam Oil Feeder', layer: 8, sector_id: 'IND-TEX-SILK', machine_id: 'UM-SILK-01', machine_name: 'Automatic Silk Reeling Machine', manufacturer_ref: 'Reference Spec', specs: 'ISO VG 68 drip manifold', material: 'Polymer/Brass', failure_modes: ['Line blockage', 'Low oil level'], replacement_procedure: 'Flush lines, refill ISO VG 68 oil, purge air bubbles.', wear_pct_demo: 29, fault_highlighted: false, basis: 'ESTIMATED' },
      { part_id: 'UP-SR-09', part_number: 'SR-SNS-901', name: 'Basin RTD Temp & Yarn Break Sensor', layer: 9, sector_id: 'IND-TEX-SILK', machine_id: 'UM-SILK-01', machine_name: 'Automatic Silk Reeling Machine', manufacturer_ref: 'Reference Spec', specs: 'PT100 + IR optical denier sensor', material: 'SS-316/Glass', failure_modes: ['Calibration drift', 'Sericin buildup on lens'], replacement_procedure: 'Clean optical window with warm DI water, verify PT100 ohm curve.', wear_pct_demo: 54, fault_highlighted: false, basis: 'ESTIMATED' },
      { part_id: 'UP-SR-10', part_number: 'SR-BRG-1001', name: '6205-2RS Sealed Ball Bearing & Jettebout', layer: 10, sector_id: 'IND-TEX-SILK', machine_id: 'UM-SILK-01', machine_name: 'Automatic Silk Reeling Machine', manufacturer_ref: 'Reference Spec', specs: '25×52×15 mm moisture-sealed', material: 'AISI 52100', failure_modes: ['Moisture pitting', 'Excessive vibration/noise'], replacement_procedure: 'Pull old bearing with puller, heat-fit new 6205-2RS, test run.', wear_pct_demo: 74, fault_highlighted: true, basis: 'PUBLIC_REFERENCE' },
    ],
  },
  {
    machine_id: 'UM-SOAP-01',
    name: 'Duplex Vacuum Soap Plodder',
    sector_id: 'IND-SOAP-CHEM',
    sector_name: 'Soap, Detergent & Chemical Manufacturing',
    archetype: 'soap_plodder',
    manufacturer_note: 'Twin-stage vacuum extrusion plodder reference design (verify specific barrel diameter & OEM).',
    key_specs: ['Screw diameter: 150–300 mm (est.)', 'Output: 500–2500 kg/hr (est.)', 'Vacuum: 650–700 mmHg (est.)', 'Cooling jacket: Chilled water'],
    maintenance_summary: 'Inspect vacuum chamber seals, check gearbox oil level, sharpen nose-cone die face weekly.',
    manual_ref: 'Soap Extrusion & Plodder SOP (ESTIMATED)',
    basis: 'ESTIMATED',
    parts: [
      { part_id: 'UP-SP-01', part_number: 'SP-HPR-101', name: 'SS-316 Feed Hopper & Guard', layer: 1, sector_id: 'IND-SOAP-CHEM', machine_id: 'UM-SOAP-01', machine_name: 'Duplex Vacuum Soap Plodder', manufacturer_ref: 'Reference Spec', specs: 'Interlocked safety hopper', material: 'AISI 316L', failure_modes: ['Interlock switch failure', 'Soap buildup'], replacement_procedure: 'LOTO, wash out residue, replace interlock switch or guard.', wear_pct_demo: 21, fault_highlighted: false, basis: 'ESTIMATED' },
      { part_id: 'UP-SP-02', part_number: 'SP-BAS-201', name: 'Heavy Steel Plodder Base Skid', layer: 2, sector_id: 'IND-SOAP-CHEM', machine_id: 'UM-SOAP-01', machine_name: 'Duplex Vacuum Soap Plodder', manufacturer_ref: 'Reference Spec', specs: 'Anti-vibration anchored skid', material: 'Mild Steel', failure_modes: ['Base grout crack', 'Bolt loosening'], replacement_procedure: 'Re-torque foundation studs and inspect isolators.', wear_pct_demo: 16, fault_highlighted: false, basis: 'ESTIMATED' },
      { part_id: 'UP-SP-03', part_number: 'SP-GBX-301', name: 'Helical Reduction Gearbox', layer: 3, sector_id: 'IND-SOAP-CHEM', machine_id: 'UM-SOAP-01', machine_name: 'Duplex Vacuum Soap Plodder', manufacturer_ref: 'Reference Spec', specs: 'High-torque stage reduction', material: 'Alloy Steel', failure_modes: ['Gear tooth pitting', 'Backlash growth'], replacement_procedure: 'Drain oil, check wear debris, replace worn gearset & re-shim.', wear_pct_demo: 52, fault_highlighted: false, basis: 'ESTIMATED' },
      { part_id: 'UP-SP-04', part_number: 'SP-WRM-401', name: 'Extrusion Worm Screw', layer: 4, sector_id: 'IND-SOAP-CHEM', machine_id: 'UM-SOAP-01', machine_name: 'Duplex Vacuum Soap Plodder', manufacturer_ref: 'Reference Spec', specs: 'Mirror-polished SS/Al worm', material: 'AISI 316L', failure_modes: ['Flight edge abrasion', 'Axial thrust overload'], replacement_procedure: 'Open cone clamp, extract worm via chain hoist, inspect clearance.', wear_pct_demo: 64, fault_highlighted: true, basis: 'ESTIMATED' },
      { part_id: 'UP-SP-05', part_number: 'SP-MTR-501', name: '22 kW Extrusion Motor & Cone Heater', layer: 5, sector_id: 'IND-SOAP-CHEM', machine_id: 'UM-SOAP-01', machine_name: 'Duplex Vacuum Soap Plodder', manufacturer_ref: 'Reference Spec', specs: 'Band heater 45–60°C nose cone', material: 'Copper/Mica', failure_modes: ['Band heater open circuit', 'Over-current trip'], replacement_procedure: 'Verify zero voltage, check ohm resistance of mica band, swap.', wear_pct_demo: 39, fault_highlighted: false, basis: 'ESTIMATED' },
      { part_id: 'UP-SP-06', part_number: 'SP-PLC-601', name: 'PLC & Vacuum Control Panel', layer: 6, sector_id: 'IND-SOAP-CHEM', machine_id: 'UM-SOAP-01', machine_name: 'Duplex Vacuum Soap Plodder', manufacturer_ref: 'Reference Spec', specs: 'IP55 control panel + HMI', material: 'Enclosure/PCB', failure_modes: ['Contactor weld', 'Analog input noise'], replacement_procedure: 'Isolate panel, swap contactor module, validate HMI interlocks.', wear_pct_demo: 24, fault_highlighted: false, basis: 'ESTIMATED' },
      { part_id: 'UP-SP-07', part_number: 'SP-VAC-701', name: 'Vacuum Pump & Chamber Manifold', layer: 7, sector_id: 'IND-SOAP-CHEM', machine_id: 'UM-SOAP-01', machine_name: 'Duplex Vacuum Soap Plodder', manufacturer_ref: 'Reference Spec', specs: 'Liquid-ring vacuum unit', material: 'Cast Iron/SS', failure_modes: ['Vacuum drop / air leak', 'Door gasket tear'], replacement_procedure: 'Pressure/vacuum decay test, replace silicone door gasket.', wear_pct_demo: 46, fault_highlighted: false, basis: 'ESTIMATED' },
      { part_id: 'UP-SP-08', part_number: 'SP-CLG-801', name: 'Barrel Water Cooling Jacket', layer: 8, sector_id: 'IND-SOAP-CHEM', machine_id: 'UM-SOAP-01', machine_name: 'Duplex Vacuum Soap Plodder', manufacturer_ref: 'Reference Spec', specs: 'Chilled water loop 12–18°C', material: 'AISI 304', failure_modes: ['Calcium scaling', 'Flow restriction'], replacement_procedure: 'Descale loop with citric solution, flush & pressure test.', wear_pct_demo: 44, fault_highlighted: false, basis: 'ESTIMATED' },
      { part_id: 'UP-SP-09', part_number: 'SP-SNS-901', name: 'Nose-Cone Thermocouple & Vacuum Gauge', layer: 9, sector_id: 'IND-SOAP-CHEM', machine_id: 'UM-SOAP-01', machine_name: 'Duplex Vacuum Soap Plodder', manufacturer_ref: 'Reference Spec', specs: 'K-type TC + 4–20mA vacuum transmitter', material: 'SS-316', failure_modes: ['Sensor drift', 'Soap plugging port'], replacement_procedure: 'Clear port, calibrate TC in ice/hot bath reference.', wear_pct_demo: 31, fault_highlighted: false, basis: 'ESTIMATED' },
      { part_id: 'UP-SP-10', part_number: 'SP-DIE-1001', name: 'Extrusion Die Plate & Thrust Bearing', layer: 10, sector_id: 'IND-SOAP-CHEM', machine_id: 'UM-SOAP-01', machine_name: 'Duplex Vacuum Soap Plodder', manufacturer_ref: 'Reference Spec', specs: 'Bar cross-section die + 29416 thrust brg', material: 'AISI 52100/SS', failure_modes: ['Die cracking', 'Thrust bearing overheating'], replacement_procedure: 'Disassemble cone, inspect thrust raceways, lap & re-install.', wear_pct_demo: 71, fault_highlighted: true, basis: 'ESTIMATED' },
    ],
  },
  {
    machine_id: 'UM-HYD-01',
    name: 'Industrial Hydraulic Pump Unit',
    sector_id: 'IND-AUTO',
    sector_name: 'Automotive Manufacturing',
    archetype: 'hydraulic_pump',
    manufacturer_note: 'Axial-piston power pack reference architecture.',
    key_specs: ['Max pressure: 210–350 bar (est.)', 'Flow: 80–160 L/min (est.)', 'Oil ISO VG 46'],
    maintenance_summary: 'Maintain ISO 4406 oil cleanliness, check accumulator pre-charge, inspect hose crimps.',
    manual_ref: 'Hydraulic Power Unit Reference Guide',
    basis: 'PUBLIC_REFERENCE',
    parts: [
      { part_id: 'UP-HY-01', part_number: 'HY-CSG-101', name: 'Reservoir Hood & Acoustic Shroud', layer: 1, sector_id: 'IND-AUTO', machine_id: 'UM-HYD-01', machine_name: 'Industrial Hydraulic Pump Unit', manufacturer_ref: 'Reference Spec', specs: 'Noise-damped enclosure', material: 'Steel', failure_modes: ['Foam delamination'], replacement_procedure: 'Unlatch panels and replace seals.', wear_pct_demo: 12, fault_highlighted: false, basis: 'ESTIMATED' },
      { part_id: 'UP-HY-04', part_number: 'HY-PMP-401', name: 'Axial Piston Swashplate Assembly', layer: 4, sector_id: 'IND-AUTO', machine_id: 'UM-HYD-01', machine_name: 'Industrial Hydraulic Pump Unit', manufacturer_ref: 'Reference Spec', specs: 'Variable displacement rotor group', material: 'Hardened Alloy', failure_modes: ['Slipper shoe wear', 'Cavitation pitting'], replacement_procedure: 'Drain reservoir, pull pump cartridge, replace rotating group.', wear_pct_demo: 69, fault_highlighted: true, basis: 'ESTIMATED' },
      { part_id: 'UP-HY-07', part_number: 'HY-VAL-701', name: 'Proportional Relief Valve Manifold', layer: 7, sector_id: 'IND-AUTO', machine_id: 'UM-HYD-01', machine_name: 'Industrial Hydraulic Pump Unit', manufacturer_ref: 'Reference Spec', specs: 'CETOP-5 proportional manifold', material: 'Ductile Iron', failure_modes: ['Spool sticking', 'Internal leakage'], replacement_procedure: 'Bleed pressure to 0 bar, swap cartridge & re-tune PWM.', wear_pct_demo: 49, fault_highlighted: false, basis: 'ESTIMATED' },
      { part_id: 'UP-HY-08', part_number: 'HY-CLR-801', name: 'Oil Cooler & Return Filter (10 μm)', layer: 8, sector_id: 'IND-AUTO', machine_id: 'UM-HYD-01', machine_name: 'Industrial Hydraulic Pump Unit', manufacturer_ref: 'Reference Spec', specs: 'Fin-fan air-oil cooler', material: 'Aluminium', failure_modes: ['Clogged filter bypass', 'Fin fouling'], replacement_procedure: 'Replace 10 μm element and blow fins with dry air.', wear_pct_demo: 55, fault_highlighted: false, basis: 'ESTIMATED' },
      { part_id: 'UP-HY-09', part_number: 'HY-SNS-901', name: 'Oil Level, Pressure & Particle Sensor', layer: 9, sector_id: 'IND-AUTO', machine_id: 'UM-HYD-01', machine_name: 'Industrial Hydraulic Pump Unit', manufacturer_ref: 'Reference Spec', specs: '0–400 bar transmitter + optical level', material: 'SS-316', failure_modes: ['Zero drift', 'Blocked port'], replacement_procedure: 'Verify zero at tank vent, replace transducer.', wear_pct_demo: 28, fault_highlighted: false, basis: 'ESTIMATED' },
      { part_id: 'UP-HY-10', part_number: 'HY-SEL-1001', name: 'Viton Shaft Seal & Barrel Bearings', layer: 10, sector_id: 'IND-AUTO', machine_id: 'UM-HYD-01', machine_name: 'Industrial Hydraulic Pump Unit', manufacturer_ref: 'Reference Spec', specs: 'FKM Viton high-temp shaft seal', material: 'FKM / AISI 52100', failure_modes: ['External weeping', 'Thermal hardening'], replacement_procedure: 'Depressurise, pull coupling, replace seal sleeve & bearing.', wear_pct_demo: 77, fault_highlighted: true, basis: 'ESTIMATED' },
    ],
  },
  {
    machine_id: 'UM-CNV-01',
    name: 'Factory Conveyor Motor & Drive',
    sector_id: 'IND-FOOD-BEV',
    sector_name: 'Food & Beverage Manufacturing',
    archetype: 'conveyor_motor',
    manufacturer_note: 'Belt conveyor gear-motor reference unit.',
    key_specs: ['Motor: 5.5 kW IE3', 'Belt speed: 0.5–2.2 m/s (est.)', 'Gear ratio: 1:25 (est.)'],
    maintenance_summary: 'Check belt splice tension, align snub rollers, monitor gear-motor bearing temp.',
    manual_ref: 'Conveyor Drive Preventive Maintenance SOP',
    basis: 'ESTIMATED',
    parts: [
      { part_id: 'UP-CV-04', part_number: 'CV-BLT-401', name: 'Head Drive Pulley & Food-Grade Belt', layer: 4, sector_id: 'IND-FOOD-BEV', machine_id: 'UM-CNV-01', machine_name: 'Factory Conveyor Motor & Drive', manufacturer_ref: 'Reference Spec', specs: 'PU modular belt + lagged drum', material: 'PU / Steel', failure_modes: ['Belt fraying', 'Pulley lagging wear'], replacement_procedure: 'Slack take-up screw, lace new belt, tension & track.', wear_pct_demo: 58, fault_highlighted: false, basis: 'ESTIMATED' },
      { part_id: 'UP-CV-05', part_number: 'CV-MTR-501', name: '5.5 kW Geared Drive Motor', layer: 5, sector_id: 'IND-FOOD-BEV', machine_id: 'UM-CNV-01', machine_name: 'Factory Conveyor Motor & Drive', manufacturer_ref: 'Reference Spec', specs: '415V IP65 washdown motor', material: 'Copper/Al', failure_modes: ['Motor overheating', 'Phase imbalance'], replacement_procedure: 'LOTO, verify amps, replace motor & torque mounting bolts.', wear_pct_demo: 63, fault_highlighted: true, basis: 'ESTIMATED' },
      { part_id: 'UP-CV-10', part_number: 'CV-BRG-1001', name: 'Pillow-Block Bearing (UCP 208)', layer: 10, sector_id: 'IND-FOOD-BEV', machine_id: 'UM-CNV-01', machine_name: 'Factory Conveyor Motor & Drive', manufacturer_ref: 'Reference Spec', specs: '40 mm self-aligning insert bearing', material: 'AISI 52100', failure_modes: ['Grease washout', 'Outer-race spalling'], replacement_procedure: 'Support shaft, unbolt housing, install & grease UCP 208.', wear_pct_demo: 79, fault_highlighted: true, basis: 'PUBLIC_REFERENCE' },
    ],
  },
  {
    machine_id: 'UM-CNC-01',
    name: '5-Axis Precision CNC Mill',
    sector_id: 'IND-AUTO',
    sector_name: 'Automotive Manufacturing',
    archetype: 'cnc_mill',
    manufacturer_note: 'General-purpose machining centre reference model.',
    key_specs: ['Spindle: 12,000 RPM (est.)', 'Coolant: High-pressure 20 bar', 'Axes: X/Y/Z/A/B'],
    maintenance_summary: 'Verify ball-screw backlash, spindle runout, and coolant concentration weekly.',
    manual_ref: 'CNC Machining Centre Handbook (ESTIMATED)',
    basis: 'ESTIMATED',
    parts: [
      { part_id: 'UP-CN-04', part_number: 'CN-SPN-401', name: 'Ceramic Hybrid Spindle Cartridge', layer: 4, sector_id: 'IND-AUTO', machine_id: 'UM-CNC-01', machine_name: '5-Axis Precision CNC Mill', manufacturer_ref: 'Reference Spec', specs: 'BT40 grease-lubricated spindle', material: 'SiC / Steel', failure_modes: ['Chatter vibration', 'Thermal expansion'], replacement_procedure: 'Remove drawbar, extract cartridge, rebalance.', wear_pct_demo: 45, fault_highlighted: false, basis: 'ESTIMATED' },
      { part_id: 'UP-CN-06', part_number: 'CN-DRV-601', name: 'Multi-Axis Servo Drive Rack', layer: 6, sector_id: 'IND-AUTO', machine_id: 'UM-CNC-01', machine_name: '5-Axis Precision CNC Mill', manufacturer_ref: 'Reference Spec', specs: 'Closed-loop CNC servo bus', material: 'PCB/Al', failure_modes: ['Encoder feedback alarm', 'Over-voltage'], replacement_procedure: 'Backup CNC offsets, isolate power, swap drive pack.', wear_pct_demo: 22, fault_highlighted: false, basis: 'ESTIMATED' },
      { part_id: 'UP-CN-09', part_number: 'CN-SNS-901', name: 'Tri-Axial Spindle Vibration Probe', layer: 9, sector_id: 'IND-AUTO', machine_id: 'UM-CNC-01', machine_name: '5-Axis Precision CNC Mill', manufacturer_ref: 'Reference Spec', specs: 'IEPE 100 mV/g accelerometer', material: 'SS-316', failure_modes: ['Cable shield break', 'Bias drift'], replacement_procedure: 'Check cable continuity, torque stud mount to spec.', wear_pct_demo: 19, fault_highlighted: false, basis: 'ESTIMATED' },
    ],
  },
];

// ============================================================================
// INDIA UNIVERSAL 3D FACTORY DIRECTORY (ALL 28 STATES + 8 UNION TERRITORIES)
// ============================================================================
export interface IndiaStateFactoryEntry {
  code: string;
  name: string;
  type: 'State' | 'Union Territory';
  mapX: number; // 0..600 SVG coords
  mapY: number; // 0..680 SVG coords
  hubs: string[];
  categories: string[];
  sample_factory_name: string;
  connectivity: 'SIMULATED_DIGITAL_TWIN';
  basis: SpecBasis;
}

export const INDIA_STATES_UT: IndiaStateFactoryEntry[] = [
  { code: 'JK', name: 'Jammu & Kashmir', type: 'Union Territory', mapX: 195, mapY: 85, hubs: ['Srinagar', 'Jammu'], categories: ['Textile & Silk', 'Food Processing', 'Pharmaceutical'], sample_factory_name: 'Srinagar Silk Reeling Demo Unit', connectivity: 'SIMULATED_DIGITAL_TWIN', basis: 'PUBLIC_REFERENCE' },
  { code: 'LA', name: 'Ladakh', type: 'Union Territory', mapX: 235, mapY: 72, hubs: ['Leh'], categories: ['Renewable Energy', 'Food Processing'], sample_factory_name: 'Leh Solar Assembly Demo Node', connectivity: 'SIMULATED_DIGITAL_TWIN', basis: 'ESTIMATED' },
  { code: 'HP', name: 'Himachal Pradesh', type: 'State', mapX: 225, mapY: 135, hubs: ['Baddi', 'Solan'], categories: ['Pharmaceutical', 'Soap & Detergent', 'Food Processing'], sample_factory_name: 'Baddi Pharma & FMCG Demo Plant', connectivity: 'SIMULATED_DIGITAL_TWIN', basis: 'PUBLIC_REFERENCE' },
  { code: 'PB', name: 'Punjab', type: 'State', mapX: 175, mapY: 158, hubs: ['Ludhiana', 'Amritsar'], categories: ['Textile & Silk', 'Engineering & Heavy', 'Food Processing', 'Sugar'], sample_factory_name: 'Ludhiana Engineering & Knitwear Demo', connectivity: 'SIMULATED_DIGITAL_TWIN', basis: 'PUBLIC_REFERENCE' },
  { code: 'CH', name: 'Chandigarh', type: 'Union Territory', mapX: 205, mapY: 162, hubs: ['Chandigarh'], categories: ['Engineering & Heavy', 'Electronics'], sample_factory_name: 'Chandigarh Precision Tooling Demo', connectivity: 'SIMULATED_DIGITAL_TWIN', basis: 'ESTIMATED' },
  { code: 'UK', name: 'Uttarakhand', type: 'State', mapX: 258, mapY: 162, hubs: ['Haridwar', 'Rudrapur'], categories: ['Automobile', 'Pharmaceutical', 'Paper'], sample_factory_name: 'Pantnagar Auto Assembly Demo', connectivity: 'SIMULATED_DIGITAL_TWIN', basis: 'PUBLIC_REFERENCE' },
  { code: 'HR', name: 'Haryana', type: 'State', mapX: 198, mapY: 198, hubs: ['Gurugram', 'Manesar', 'Faridabad'], categories: ['Automobile', 'Engineering & Heavy', 'Electronics'], sample_factory_name: 'Manesar Auto & Robotics Demo Plant', connectivity: 'SIMULATED_DIGITAL_TWIN', basis: 'PUBLIC_REFERENCE' },
  { code: 'DL', name: 'Delhi', type: 'Union Territory', mapX: 220, mapY: 206, hubs: ['Okhla', 'Bawana'], categories: ['Electronics', 'Plastic', 'Food Processing'], sample_factory_name: 'Okhla Electronics Assembly Demo', connectivity: 'SIMULATED_DIGITAL_TWIN', basis: 'PUBLIC_REFERENCE' },
  { code: 'RJ', name: 'Rajasthan', type: 'State', mapX: 152, mapY: 262, hubs: ['Jaipur', 'Bhiwadi', 'Chittorgarh'], categories: ['Cement', 'Textile & Silk', 'Renewable Energy', 'Chemical'], sample_factory_name: 'Bhiwadi Auto & Cement Demo Plant', connectivity: 'SIMULATED_DIGITAL_TWIN', basis: 'PUBLIC_REFERENCE' },
  { code: 'UP', name: 'Uttar Pradesh', type: 'State', mapX: 295, mapY: 245, hubs: ['Noida', 'Kanpur', 'Varanasi', 'Lucknow'], categories: ['Electronics', 'Textile & Silk', 'Sugar', 'Food Processing', 'Fertilizer'], sample_factory_name: 'Noida Electronics & Varanasi Silk Demo', connectivity: 'SIMULATED_DIGITAL_TWIN', basis: 'PUBLIC_REFERENCE' },
  { code: 'BR', name: 'Bihar', type: 'State', mapX: 392, mapY: 268, hubs: ['Patna', 'Barauni'], categories: ['Food Processing', 'Oil Refinery', 'Fertilizer'], sample_factory_name: 'Barauni Energy & Food Demo Plant', connectivity: 'SIMULATED_DIGITAL_TWIN', basis: 'PUBLIC_REFERENCE' },
  { code: 'SK', name: 'Sikkim', type: 'State', mapX: 446, mapY: 215, hubs: ['Rangpo'], categories: ['Pharmaceutical', 'Food Processing'], sample_factory_name: 'Rangpo Pharma Formulation Demo', connectivity: 'SIMULATED_DIGITAL_TWIN', basis: 'ESTIMATED' },
  { code: 'AR', name: 'Arunachal Pradesh', type: 'State', mapX: 540, mapY: 195, hubs: ['Itanagar'], categories: ['Food Processing', 'Renewable Energy'], sample_factory_name: 'Itanagar Agro-Processing Demo', connectivity: 'SIMULATED_DIGITAL_TWIN', basis: 'ESTIMATED' },
  { code: 'AS', name: 'Assam', type: 'State', mapX: 506, mapY: 245, hubs: ['Guwahati', 'Digboi', 'Sualkuchi'], categories: ['Oil Refinery', 'Textile & Silk', 'Electronics'], sample_factory_name: 'Sualkuchi Silk & Digboi Refinery Demo', connectivity: 'SIMULATED_DIGITAL_TWIN', basis: 'PUBLIC_REFERENCE' },
  { code: 'NL', name: 'Nagaland', type: 'State', mapX: 546, mapY: 256, hubs: ['Dimapur'], categories: ['Food Processing', 'Paper'], sample_factory_name: 'Dimapur Agro Unit Demo', connectivity: 'SIMULATED_DIGITAL_TWIN', basis: 'ESTIMATED' },
  { code: 'MN', name: 'Manipur', type: 'State', mapX: 538, mapY: 288, hubs: ['Imphal'], categories: ['Textile & Silk', 'Food Processing'], sample_factory_name: 'Imphal Handloom Textile Demo', connectivity: 'SIMULATED_DIGITAL_TWIN', basis: 'ESTIMATED' },
  { code: 'MZ', name: 'Mizoram', type: 'State', mapX: 518, mapY: 318, hubs: ['Aizawl'], categories: ['Food Processing', 'Renewable Energy'], sample_factory_name: 'Aizawl Bamboo & Food Demo', connectivity: 'SIMULATED_DIGITAL_TWIN', basis: 'ESTIMATED' },
  { code: 'TR', name: 'Tripura', type: 'State', mapX: 488, mapY: 306, hubs: ['Agartala'], categories: ['Plastic', 'Food Processing'], sample_factory_name: 'Agartala Polymer Demo', connectivity: 'SIMULATED_DIGITAL_TWIN', basis: 'ESTIMATED' },
  { code: 'ML', name: 'Meghalaya', type: 'State', mapX: 478, mapY: 266, hubs: ['Shillong', 'Byrnihat'], categories: ['Cement', 'Food Processing'], sample_factory_name: 'Byrnihat Cement Demo Unit', connectivity: 'SIMULATED_DIGITAL_TWIN', basis: 'ESTIMATED' },
  { code: 'WB', name: 'West Bengal', type: 'State', mapX: 432, mapY: 312, hubs: ['Kolkata', 'Durgapur', 'Haldia'], categories: ['Steel', 'Chemical', 'Textile & Silk', 'Oil Refinery'], sample_factory_name: 'Durgapur Steel & Haldia Chem Demo', connectivity: 'SIMULATED_DIGITAL_TWIN', basis: 'PUBLIC_REFERENCE' },
  { code: 'JH', name: 'Jharkhand', type: 'State', mapX: 378, mapY: 312, hubs: ['Jamshedpur', 'Bokaro', 'Ranchi'], categories: ['Steel', 'Automobile', 'Engineering & Heavy'], sample_factory_name: 'Jamshedpur Steel Plant Demo Twin', connectivity: 'SIMULATED_DIGITAL_TWIN', basis: 'PUBLIC_REFERENCE' },
  { code: 'OD', name: 'Odisha', type: 'State', mapX: 368, mapY: 368, hubs: ['Rourkela', 'Paradip', 'Kalinganagar'], categories: ['Steel', 'Oil Refinery', 'Fertilizer'], sample_factory_name: 'Kalinganagar Steel Demo Twin', connectivity: 'SIMULATED_DIGITAL_TWIN', basis: 'PUBLIC_REFERENCE' },
  { code: 'CG', name: 'Chhattisgarh', type: 'State', mapX: 312, mapY: 362, hubs: ['Bhilai', 'Korba', 'Raipur'], categories: ['Steel', 'Cement', 'Engineering & Heavy'], sample_factory_name: 'Bhilai Heavy Steel Demo Twin', connectivity: 'SIMULATED_DIGITAL_TWIN', basis: 'PUBLIC_REFERENCE' },
  { code: 'MP', name: 'Madhya Pradesh', type: 'State', mapX: 242, mapY: 325, hubs: ['Pithampur', 'Indore', 'Bhopal'], categories: ['Automobile', 'Pharmaceutical', 'Cement', 'Food Processing'], sample_factory_name: 'Pithampur Auto & Pharma Demo', connectivity: 'SIMULATED_DIGITAL_TWIN', basis: 'PUBLIC_REFERENCE' },
  { code: 'GJ', name: 'Gujarat', type: 'State', mapX: 112, mapY: 332, hubs: ['Surat', 'Vadodara', 'Vapi', 'Jamnagar', 'Sanand'], categories: ['Textile & Silk', 'Soap & Detergent', 'Chemical', 'Oil Refinery', 'Automobile', 'Pharmaceutical', 'Renewable Energy'], sample_factory_name: 'Surat Textile & Vapi Chemical Demo', connectivity: 'SIMULATED_DIGITAL_TWIN', basis: 'PUBLIC_REFERENCE' },
  { code: 'DN', name: 'Dadra & Nagar Haveli and Daman & Diu', type: 'Union Territory', mapX: 122, mapY: 378, hubs: ['Silvassa', 'Daman'], categories: ['Plastic', 'Chemical', 'Soap & Detergent'], sample_factory_name: 'Silvassa Polymer & Soap Demo', connectivity: 'SIMULATED_DIGITAL_TWIN', basis: 'PUBLIC_REFERENCE' },
  { code: 'MH', name: 'Maharashtra', type: 'State', mapX: 185, mapY: 412, hubs: ['Pune', 'Mumbai', 'Nashik', 'Nagpur', 'Aurangabad'], categories: ['Automobile', 'Soap & Detergent', 'Chemical', 'Pharmaceutical', 'Sugar', 'Steel', 'Engineering & Heavy'], sample_factory_name: 'Pune Auto & Mumbai Soap Demo Plant', connectivity: 'SIMULATED_DIGITAL_TWIN', basis: 'PUBLIC_REFERENCE' },
  { code: 'GA', name: 'Goa', type: 'State', mapX: 152, mapY: 472, hubs: ['Verna', 'Margao'], categories: ['Pharmaceutical', 'Food Processing', 'Fertilizer'], sample_factory_name: 'Verna Pharma Cluster Demo', connectivity: 'SIMULATED_DIGITAL_TWIN', basis: 'PUBLIC_REFERENCE' },
  { code: 'TS', name: 'Telangana', type: 'State', mapX: 255, mapY: 446, hubs: ['Hyderabad', 'Warangal'], categories: ['Pharmaceutical', 'Electronics', 'Cement', 'Textile & Silk'], sample_factory_name: 'Hyderabad Genome & Pharma Demo', connectivity: 'SIMULATED_DIGITAL_TWIN', basis: 'PUBLIC_REFERENCE' },
  { code: 'AP', name: 'Andhra Pradesh', type: 'State', mapX: 286, mapY: 492, hubs: ['Visakhapatnam', 'Sri City', 'Vijayawada'], categories: ['Steel', 'Cement', 'Food Processing', 'Electronics', 'Paper'], sample_factory_name: 'Visakhapatnam Steel & Sri City Demo', connectivity: 'SIMULATED_DIGITAL_TWIN', basis: 'PUBLIC_REFERENCE' },
  { code: 'KA', name: 'Karnataka', type: 'State', mapX: 196, mapY: 505, hubs: ['Bengaluru', 'Mysuru', 'Ramanagara', 'Ballari', 'Kalaburagi'], categories: ['Textile & Silk', 'Automobile', 'Steel', 'Electronics', 'Soap & Detergent', 'Cement', 'Engineering & Heavy'], sample_factory_name: 'Mysuru Silk & Bengaluru Smart Factory Demo', connectivity: 'SIMULATED_DIGITAL_TWIN', basis: 'PUBLIC_REFERENCE' },
  { code: 'KL', name: 'Kerala', type: 'State', mapX: 196, mapY: 590, hubs: ['Kochi', 'Palakkad', 'Thiruvananthapuram'], categories: ['Oil Refinery', 'Food Processing', 'Chemical', 'Electronics'], sample_factory_name: 'Kochi Refinery & Spice Processing Demo', connectivity: 'SIMULATED_DIGITAL_TWIN', basis: 'PUBLIC_REFERENCE' },
  { code: 'PY', name: 'Puducherry', type: 'Union Territory', mapX: 274, mapY: 562, hubs: ['Puducherry'], categories: ['Pharmaceutical', 'Plastic', 'Soap & Detergent'], sample_factory_name: 'Puducherry Polymer & Care Demo', connectivity: 'SIMULATED_DIGITAL_TWIN', basis: 'ESTIMATED' },
  { code: 'TN', name: 'Tamil Nadu', type: 'State', mapX: 242, mapY: 576, hubs: ['Chennai', 'Coimbatore', 'Tiruppur', 'Kanchipuram', 'Hosur'], categories: ['Automobile', 'Textile & Silk', 'Electronics', 'Renewable Energy', 'Leather', 'Cement', 'Engineering & Heavy'], sample_factory_name: 'Kanchipuram Silk & Chennai Auto Demo', connectivity: 'SIMULATED_DIGITAL_TWIN', basis: 'PUBLIC_REFERENCE' },
  { code: 'LD', name: 'Lakshadweep', type: 'Union Territory', mapX: 112, mapY: 595, hubs: ['Kavaratti'], categories: ['Food Processing', 'Renewable Energy'], sample_factory_name: 'Kavaratti Desalination & Solar Demo', connectivity: 'SIMULATED_DIGITAL_TWIN', basis: 'ESTIMATED' },
  { code: 'AN', name: 'Andaman & Nicobar Islands', type: 'Union Territory', mapX: 505, mapY: 598, hubs: ['Sri Vijaya Puram'], categories: ['Food Processing', 'Renewable Energy'], sample_factory_name: 'Port Blair Marine Food Demo', connectivity: 'SIMULATED_DIGITAL_TWIN', basis: 'ESTIMATED' },
];

export const FACTORY_CATEGORIES_INDIA = [
  'Textile & Silk',
  'Soap & Detergent',
  'Steel',
  'Automobile',
  'Food Processing',
  'Pharmaceutical',
  'Cement',
  'Chemical',
  'Electronics',
  'Paper',
  'Plastic',
  'Sugar',
  'Fertilizer',
  'Oil Refinery',
  'Renewable Energy',
  'Engineering & Heavy',
];

// ============================================================================
// UNIVERSAL TRANSPORTATION & VEHICLE DIGITAL TWIN (5 MODES)
// ============================================================================
export interface TransportSystemLayer {
  system: string;
  label: string;
  components: string[];
  inspection_note: string;
}

export interface UniversalVehicleSpec {
  vehicle_id: string;
  name: string;
  mode: 'road' | 'railway' | 'aviation' | 'water' | 'industrial_public';
  category: string;
  geometry: 'car' | 'bus' | 'truck' | 'bike' | 'ev' | 'auto' | 'tractor' | 'locomotive' | 'metro' | 'aircraft' | 'helicopter' | 'ship' | 'forklift' | 'crane' | 'elevator';
  key_specs: string[];
  systems: TransportSystemLayer[];
  spare_parts: string[];
  common_faults: string[];
  basis: SpecBasis;
}

const STANDARD_VEHICLE_SYSTEMS = (extra: string[] = []): TransportSystemLayer[] => [
  { system: 'engine_motor', label: 'Engine / Motor', components: ['Block / Stator', 'Pistons / Rotor', 'Bearings', 'Fuel / Inverter'], inspection_note: 'Inspect oil pressure, thermal profile, and harmonic vibration.' },
  { system: 'transmission', label: 'Transmission & Drivetrain', components: ['Gearbox', 'Clutch / Torque Converter', 'Prop Shaft / Differential'], inspection_note: 'Check fluid colour, backlash, and seal weeping.' },
  { system: 'brakes', label: 'Brake System', components: ['Calipers / Air Chambers', 'Rotors / Drums', 'ABS Modulator', 'Brake Lines'], inspection_note: 'Verify pad thickness, disc runout, and line pressure.' },
  { system: 'suspension', label: 'Suspension & Bogies', components: ['Springs / Air Bellows', 'Dampers', 'Control Arms / Bushings'], inspection_note: 'Inspect leaks, cracked bushings, and ride height.' },
  { system: 'steering', label: 'Steering / Guidance', components: ['Rack / Gearbox', 'Tie-Rods', 'EPS Motor / Hydraulic Pump'], inspection_note: 'Check free-play and hydraulic hose crimps.' },
  { system: 'electrical', label: 'Electrical & Electronics', components: ['ECU / TCU', 'Wiring Harness', 'Alternator', 'Lighting & Relays'], inspection_note: 'Scan DTC codes and measure charging voltage.' },
  { system: 'battery_charging', label: 'Battery & Charging', components: ['Battery Pack / AGM', 'BMS', 'On-board Charger / HV Bus'], inspection_note: 'Measure cell voltage delta and terminal torque.' },
  { system: 'cooling_lube', label: 'Cooling & Lubrication', components: ['Radiator', 'Water Pump', 'Thermostat', 'Oil Cooler & Filter'], inspection_note: 'Verify coolant level, fan relay, and oil viscosity.' },
  { system: 'safety', label: 'Safety Systems', components: ['Airbags / Emergency Stop', 'Seatbelts / Interlocks', 'Radar / LiDAR / Horn', ...extra], inspection_note: 'Verify self-test pass and fault lamps.' },
];

export const UNIVERSAL_VEHICLES: UniversalVehicleSpec[] = [
  { vehicle_id: 'TR-CAR', name: 'Passenger Car (ICE)', mode: 'road', category: 'Road', geometry: 'car', key_specs: ['Engine: 1.2–2.0L (typical)', 'Brakes: Disc/Drum ABS', '12V Electrical'], systems: STANDARD_VEHICLE_SYSTEMS(), spare_parts: ['Brake Caliper & Pads', 'Engine Timing Belt', 'Oil Filter', 'Alternator', 'Wheel Bearing Hub'], common_faults: ['Brake pad wear', 'Coolant leak', 'Battery drop', 'Wheel bearing hum'], basis: 'PUBLIC_REFERENCE' },
  { vehicle_id: 'TR-EV', name: 'Electric Vehicle (EV)', mode: 'road', category: 'Road', geometry: 'ev', key_specs: ['Battery: 40–80 kWh Li-ion (est.)', '400V–800V DC bus', 'Regen Braking'], systems: STANDARD_VEHICLE_SYSTEMS(['HV Isolation Interlock']), spare_parts: ['HV Coolant Pump', 'BMS Sensor Board', 'Regen Brake Actuator', 'Drive Inverter'], common_faults: ['Cell voltage imbalance', 'Thermal coolant fault', 'Charger port fault'], basis: 'ESTIMATED' },
  { vehicle_id: 'TR-BUS', name: 'Transit Bus', mode: 'road', category: 'Road', geometry: 'bus', key_specs: ['Pneumatic Air Brakes', 'Diesel/EV Drivetrain', '24V Dual-Battery'], systems: STANDARD_VEHICLE_SYSTEMS(['Emergency Exit Doors']), spare_parts: ['Air Brake Compressor', 'S-Cam Brake Chamber', 'Air Suspension Bellow', 'Radiator Core'], common_faults: ['Air brake pressure leak', 'Turbocharger bearing wear', 'Alternator belt snap'], basis: 'PUBLIC_REFERENCE' },
  { vehicle_id: 'TR-TRK', name: 'Heavy Commercial Truck', mode: 'road', category: 'Road', geometry: 'truck', key_specs: ['Multi-axle Drive', 'Pneumatic Retarder', 'High-torque Turbo Diesel'], systems: STANDARD_VEHICLE_SYSTEMS(['Trailer ABS Coupler']), spare_parts: ['Leaf Spring Pack', 'Differential Crown Gear', 'Clutch Plate', 'Injector Nozzle'], common_faults: ['Overheated brake drum', 'Clutch slip', 'Injector fouling'], basis: 'PUBLIC_REFERENCE' },
  { vehicle_id: 'TR-BIKE', name: 'Motorcycle', mode: 'road', category: 'Road', geometry: 'bike', key_specs: ['Chain/Belt Final Drive', 'Air/Liquid Cooled', 'Disc/ABS'], systems: STANDARD_VEHICLE_SYSTEMS(), spare_parts: ['Drive Chain & Sprocket', 'Fork Oil Seal', 'Spark Plug', 'Brake Pads'], common_faults: ['Chain slack', 'Fork seal weep', 'Battery discharge'], basis: 'PUBLIC_REFERENCE' },
  { vehicle_id: 'TR-AUTO', name: 'Auto-Rickshaw (3-Wheeler)', mode: 'road', category: 'Road', geometry: 'auto', key_specs: ['CNG/Petrol/EV', 'Compact Rear Drivetrain', 'Drum/Hydraulic Brakes'], systems: STANDARD_VEHICLE_SYSTEMS(), spare_parts: ['Clutch Cable', 'CV Axle Boot', 'Regulator Valve', 'Wheel Cylinder'], common_faults: ['Clutch cable snap', 'Brake shoe wear', 'Gas regulator leak'], basis: 'ESTIMATED' },
  { vehicle_id: 'TR-TRACTOR', name: 'Agricultural Tractor', mode: 'road', category: 'Road', geometry: 'tractor', key_specs: ['PTO Gearbox', 'Hydraulic 3-Point Hitch', 'High-torque Diesel'], systems: STANDARD_VEHICLE_SYSTEMS(['ROPS Roll Bar']), spare_parts: ['PTO Shaft Bearing', 'Hydraulic Lift Pump', 'Dual-Stage Clutch', 'Fuel Water Separator'], common_faults: ['Hydraulic hitch drift', 'Radiator chaff blockage', 'Clutch wear'], basis: 'PUBLIC_REFERENCE' },
  { vehicle_id: 'TR-CONST', name: 'Construction Excavator / Loader', mode: 'road', category: 'Road', geometry: 'crane', key_specs: ['High-pressure Hydraulics', 'Tracked Undercarriage', 'Boom/Stick Actuators'], systems: STANDARD_VEHICLE_SYSTEMS(['Boom Load Limiter']), spare_parts: ['Hydraulic Cylinder Seal Kit', 'Track Roller', 'Swing Motor Bearing'], common_faults: ['Hydraulic hose burst', 'Track pin wear', 'Cooler dust clog'], basis: 'ESTIMATED' },
  { vehicle_id: 'TR-LOCO', name: 'Railway Locomotive', mode: 'railway', category: 'Railway', geometry: 'locomotive', key_specs: ['Traction Motors (AC/DC)', 'Air/Dynamic Braking', 'Bogie Wheelsets'], systems: STANDARD_VEHICLE_SYSTEMS(['ATP/AWS Signalling Relay']), spare_parts: ['Locomotive Traction Gearbox', 'Axle Roller Bearing', 'Pantograph Carbon Strip', 'Brake Shoe'], common_faults: ['Hot axle box bearing', 'Gearbox lubrication loss', 'Pantograph arc wear'], basis: 'PUBLIC_REFERENCE' },
  { vehicle_id: 'TR-METRO', name: 'Metro Train / Passenger Coach', mode: 'railway', category: 'Railway', geometry: 'metro', key_specs: ['25kV OHE / 750V Third Rail', 'Regen Brakes', 'Sliding Plug Doors'], systems: STANDARD_VEHICLE_SYSTEMS(['Door Interlock Loop']), spare_parts: ['Bogie Secondary Air Spring', 'Door Actuator Motor', 'Signalling Transponder'], common_faults: ['Door sensor obstruction fault', 'Air spring leak', 'HVAC trip'], basis: 'PUBLIC_REFERENCE' },
  { vehicle_id: 'TR-FREIGHT', name: 'Railway Freight Wagon & Bogie', mode: 'railway', category: 'Railway', geometry: 'locomotive', key_specs: ['Casnub/Y25 Bogie', 'Auto Air Brake Distributor', 'Coupler'], systems: STANDARD_VEHICLE_SYSTEMS(['Hand Brake Wheel']), spare_parts: ['Wheelset Axle Bearing', 'Distributor Valve', 'Coil Suspension Spring'], common_faults: ['Flat wheel spot', 'Brake pipe air leak', 'Bearing overheating'], basis: 'ESTIMATED' },
  { vehicle_id: 'TR-AIR-PAX', name: 'Passenger Aircraft (Jet)', mode: 'aviation', category: 'Aviation', geometry: 'aircraft', key_specs: ['High-Bypass Turbofan', 'Retractable Landing Gear', 'Redundant Hydraulics'], systems: STANDARD_VEHICLE_SYSTEMS(['Avionics Fly-by-Wire', 'Fire Suppression Bottles']), spare_parts: ['Turbine Blade Stage', 'Landing Gear Oleo Seal', 'Hydraulic Servo Actuator', 'BLEED Air Valve'], common_faults: ['Hydraulic pressure drop', 'Engine EGT rise', 'Landing gear proximity sensor fault'], basis: 'PUBLIC_REFERENCE' },
  { vehicle_id: 'TR-AIR-CARGO', name: 'Cargo Aircraft', mode: 'aviation', category: 'Aviation', geometry: 'aircraft', key_specs: ['Heavy Payload Deck', 'Nose/Side Cargo Door', 'Multi-Engine'], systems: STANDARD_VEHICLE_SYSTEMS(['Cargo Roller Locks']), spare_parts: ['Cargo Door Hydraulic Actuator', 'Brake Carbon Stack', 'APU Starter'], common_faults: ['Cargo door latch fault', 'Wheel brake wear'], basis: 'ESTIMATED' },
  { vehicle_id: 'TR-HELI', name: 'Helicopter', mode: 'aviation', category: 'Aviation', geometry: 'helicopter', key_specs: ['Main & Tail Rotor Gearbox', 'Swashplate Control', 'Turboshaft Engine'], systems: STANDARD_VEHICLE_SYSTEMS(['HUMS Vibration Array']), spare_parts: ['Main Rotor Pitch Link', 'Tail Gearbox Bearing', 'Swashplate Boot'], common_faults: ['Main rotor track imbalance', 'Chip detector alert'], basis: 'ESTIMATED' },
  { vehicle_id: 'TR-SHIP', name: 'Cargo Vessel / Ship', mode: 'water', category: 'Water', geometry: 'ship', key_specs: ['Low-Speed Marine Diesel', 'Shaft & NiBrAl Propeller', 'Bilge/Ballast Pumps'], systems: STANDARD_VEHICLE_SYSTEMS(['Bilge Water Alarm', 'Lifeboat Release']), spare_parts: ['NiBrAl Propeller Blade', 'Stern Tube Seal', 'Turbocharger Bearing', 'Sea-Water Cooling Pump'], common_faults: ['Stern tube seal leak', 'Sea-water heat exchanger fouling', 'Cavitation erosion'], basis: 'PUBLIC_REFERENCE' },
  { vehicle_id: 'TR-BOAT', name: 'Fishing Boat / Marine Craft', mode: 'water', category: 'Water', geometry: 'ship', key_specs: ['Outboard/Inboard Diesel', 'Hydraulic Steering', 'Bilge Pump'], systems: STANDARD_VEHICLE_SYSTEMS(['GPS/VHF Radio']), spare_parts: ['Impeller Water Pump', 'Zinc Sacrificial Anode', 'Fuel Water Separator'], common_faults: ['Impeller dry burn', 'Salt corrosion on anodes'], basis: 'ESTIMATED' },
  { vehicle_id: 'TR-FORK', name: 'Industrial Forklift', mode: 'industrial_public', category: 'Industrial & Public', geometry: 'forklift', key_specs: ['Hydraulic Mast Lift', 'Counterweight Chassis', 'Electric / LPG'], systems: STANDARD_VEHICLE_SYSTEMS(['Overhead Guard & Beacons']), spare_parts: ['Mast Lift Chain', 'Hydraulic Tilt Seal', 'Solid Rubber Tyre', 'Traction Contactor'], common_faults: ['Hydraulic mast drift', 'Battery discharge', 'Brake shoe wear'], basis: 'PUBLIC_REFERENCE' },
  { vehicle_id: 'TR-CRANE', name: 'Overhead / Mobile Crane', mode: 'industrial_public', category: 'Industrial & Public', geometry: 'crane', key_specs: ['Wire Rope Hoist', 'Limit Switches', 'Load Moment Indicator'], systems: STANDARD_VEHICLE_SYSTEMS(['Anti-Two-Block Switch']), spare_parts: ['Hoist Drum Brake Lining', 'Wire Rope Sheave', 'Load Cell Pin'], common_faults: ['Wire rope birdcaging', 'Brake coil overheating', 'Limit switch stick'], basis: 'PUBLIC_REFERENCE' },
  { vehicle_id: 'TR-ELEV', name: 'Elevator & Escalator System', mode: 'industrial_public', category: 'Industrial & Public', geometry: 'elevator', key_specs: ['Traction Sheave Motor', 'Governor & Safety Gear', 'Door Operator'], systems: STANDARD_VEHICLE_SYSTEMS(['ARD Rescue Drive', 'Overspeed Governor']), spare_parts: ['Traction Steel Rope', 'Door Optical Curtain', 'Brake Microswitch', 'Step Chain Roller'], common_faults: ['Door interlock trip', 'Sheave groove wear', 'Step chain stretch'], basis: 'PUBLIC_REFERENCE' },
  { vehicle_id: 'TR-AGV', name: 'Airport Ground Support Vehicle', mode: 'industrial_public', category: 'Industrial & Public', geometry: 'truck', key_specs: ['Low-Profile Tow Tractor', 'Hydrostatic Drive', 'Beacon Safety'], systems: STANDARD_VEHICLE_SYSTEMS(['Aircraft Proximity Bumper']), spare_parts: ['Tow Hitch Pin', 'Hydrostatic Pump Seal', 'Beacon Assembly'], common_faults: ['Proximity bumper fault', 'Brake fluid leak'], basis: 'ESTIMATED' },
];

// ============================================================================
// UNIVERSAL SENSOR INTELLIGENCE (14 TYPES) & FAULT SIMULATION (16 FAULTS)
// ============================================================================
export const SENSOR_TYPES_14 = [
  { id: 'vibration', name: 'Vibration Sensor (Accelerometer)', unit: 'mm/s', normal_range: '0.5–2.8', detects: 'Bearing damage, misalignment, imbalance, looseness' },
  { id: 'temperature', name: 'Temperature Sensor (RTD / PT100 / TC)', unit: '°C', normal_range: '35–75', detects: 'Motor overheating, lubrication breakdown, friction' },
  { id: 'pressure', name: 'Pressure Sensor (Transducer)', unit: 'bar', normal_range: '1.5–180 (asset dependent)', detects: 'Hydraulic leak, blockage, pump cavitation' },
  { id: 'flow', name: 'Flow Sensor (Electromagnetic/Turbine)', unit: 'L/min', normal_range: 'Asset specific', detects: 'Cooling drop, filter clog, pipe burst' },
  { id: 'humidity', name: 'Humidity Sensor (RH%)', unit: '% RH', normal_range: '35–65', detects: 'Insulation moisture risk, textile yarn static/dampness' },
  { id: 'proximity', name: 'Proximity Sensor (Inductive/Optical)', unit: 'mm / state', normal_range: 'Stable pulse', detects: 'Belt slip, yarn break, misalignment, guard open' },
  { id: 'acoustic', name: 'Acoustic / Ultrasonic Sensor', unit: 'dB', normal_range: '45–75', detects: 'Early bearing spalling, air/gas leaks, arcing' },
  { id: 'current_voltage', name: 'Current & Voltage Sensor (CT/PT)', unit: 'A / V', normal_range: '±5% nominal', detects: 'Short circuit, overload, phase loss, voltage swing' },
  { id: 'speed', name: 'Speed Sensor (Encoder)', unit: 'm/s', normal_range: 'Target line speed', detects: 'Conveyor slip, jam, drive coupling fail' },
  { id: 'rpm', name: 'RPM Tachometer', unit: 'RPM', normal_range: '±3% setpoint', detects: 'Belt slip, inverter trip, rotor stall' },
  { id: 'oil_level', name: 'Oil-Level Sensor', unit: '%', normal_range: '65–95', detects: 'Oil shortage, leakage, dry-run hazard' },
  { id: 'gas_chemical', name: 'Gas & Chemical Sensor (LEL/NH3/CO)', unit: 'ppm', normal_range: '0–10 (safe baseline)', detects: 'Hazardous leak, chemical spill, combustion risk' },
  { id: 'strain_load', name: 'Strain & Load Cell', unit: 'kN / kg', normal_range: '<85% rated', detects: 'Structural overload, crane stress, web tension spike' },
  { id: 'thermal_imaging', name: 'Thermal Imaging Camera (IR)', unit: '°C map', normal_range: 'ΔT < 15°C', detects: 'Hotspots on busbars, bearings, furnace shells' },
];

export const FAULT_CATALOG_16 = [
  { id: 'bearing_damage', label: 'Bearing Damage', severity: 'critical', component: 'Ball / Roller Bearing', sensors: ['vibration', 'acoustic', 'temperature'], cause: 'Fatigue spalling, contamination, or lubrication starvation.', action: 'LOTO, pull & replace bearing, verify alignment and grease.' },
  { id: 'excessive_vibration', label: 'Excessive Vibration', severity: 'high', component: 'Rotating Shaft & Coupling', sensors: ['vibration', 'rpm'], cause: 'Unbalance, bent shaft, or loose foundation bolts.', action: 'Perform laser alignment, re-torque bolts, dynamic balance.' },
  { id: 'motor_overheating', label: 'Motor Overheating', severity: 'critical', component: 'Motor Stator / Winding', sensors: ['temperature', 'current_voltage', 'thermal_imaging'], cause: 'Overload, blocked cooling fan, or phase imbalance.', action: 'Reduce load, clear cooling cowl, check winding resistance.' },
  { id: 'oil_shortage', label: 'Oil Shortage / Low Oil', severity: 'critical', component: 'Lubrication Sump', sensors: ['oil_level', 'temperature', 'pressure'], cause: 'Undetected gasket leak or missed top-up interval.', action: 'Halt asset safely, repair leak, refill OEM-grade oil.' },
  { id: 'lubrication_failure', label: 'Lubrication Failure', severity: 'high', component: 'Oil Pump / Drip Manifold', sensors: ['flow', 'pressure', 'temperature'], cause: 'Blocked orifice, sheared oil pump key, or degraded viscosity.', action: 'Flush manifold, sample oil, replace filter element.' },
  { id: 'hydraulic_leakage', label: 'Hydraulic Leakage', severity: 'high', component: 'Hydraulic Hose / Seal', sensors: ['pressure', 'oil_level', 'flow'], cause: 'Abraded hose cover, blown O-ring, or loose fitting.', action: 'Depressurise to 0 bar, replace hose/seal, wipe containment.' },
  { id: 'electrical_short', label: 'Electrical Short Circuit', severity: 'critical', component: 'Power Harness / Contactor', sensors: ['current_voltage', 'thermal_imaging'], cause: 'Insulation breakdown, moisture ingress, or welded contacts.', action: 'De-energise breaker under LOTO, megger test, replace cable.' },
  { id: 'voltage_fluctuation', label: 'Voltage Fluctuations', severity: 'medium', component: 'VFD / Supply Bus', sensors: ['current_voltage'], cause: 'Utility grid sag, loose terminal lug, or harmonic distortion.', action: 'Torque busbar lugs, install voltage stabilizer/reactor.' },
  { id: 'belt_damage', label: 'Belt Damage / Slip', severity: 'medium', component: 'Drive Belt / Pulley', sensors: ['rpm', 'speed', 'acoustic', 'proximity'], cause: 'Glazed belt surface, cracking, or misalignment.', action: 'Inspect sheave grooves, install matched belt set, tension.' },
  { id: 'gearbox_failure', label: 'Gearbox Failure', severity: 'critical', component: 'Helical / Planetary Gears', sensors: ['vibration', 'acoustic', 'temperature', 'oil_level'], cause: 'Tooth pitting, debris contamination, or shock overload.', action: 'Perform borescope inspection, drain & filter oil, rebuild stage.' },
  { id: 'pump_failure', label: 'Pump Failure / Cavitation', severity: 'high', component: 'Pump Impeller / Seal', sensors: ['pressure', 'flow', 'vibration', 'acoustic'], cause: 'Low NPSH suction restriction or eroded impeller.', action: 'Clear suction strainer, verify NPSH head, replace impeller.' },
  { id: 'cooling_failure', label: 'Cooling System Failure', severity: 'high', component: 'Heat Exchanger / Radiator', sensors: ['temperature', 'flow', 'thermal_imaging'], cause: 'Scaled tubes, failed fan relay, or coolant leak.', action: 'Descale heat exchanger, verify coolant pump & fan.' },
  { id: 'conveyor_malfunction', label: 'Conveyor Malfunction', severity: 'medium', component: 'Roller / Modular Belt', sensors: ['speed', 'proximity', 'current_voltage'], cause: 'Jammed transfer chute, seized idler, or worn lacing.', action: 'Clear jam under LOTO, swap seized roller, re-track belt.' },
  { id: 'structural_cracks', label: 'Structural Cracks', severity: 'critical', component: 'Frame / Weldment', sensors: ['strain_load', 'acoustic'], cause: 'Cyclic fatigue stress or shock impact.', action: 'Stop load immediately, perform NDT dye-penetrant inspection.' },
  { id: 'abnormal_pressure', label: 'Abnormal Pressure', severity: 'high', component: 'Relief Valve / Vessel', sensors: ['pressure', 'gas_chemical'], cause: 'Stuck relief valve or downstream valve blockage.', action: 'Check valve actuation, verify safe pressure relief calibration.' },
  { id: 'sensor_malfunction', label: 'Sensor Malfunction', severity: 'medium', component: 'Sensor / Cable Harness', sensors: ['proximity', 'temperature', 'vibration'], cause: 'Broken shield wire, moisture in gland, or calibration drift.', action: 'Cross-check with handheld meter, replace & recalibrate probe.' },
];

export interface UniversalFaultSimRun {
  sim_id: string;
  provenance: 'SIMULATED';
  industry_id: string;
  asset_name: string;
  component_name: string;
  fault_id: string;
  fault_label: string;
  severity: string;
  failure_probability_pct: number;
  workflow_stages: Array<{ stage: string; status: 'completed' | 'awaiting_human_approval'; detail: string }>;
  series: Array<{ minute: number; vibration: number; temperature: number; pressure: number; current: number; oil_level: number }>;
  root_cause_report: string;
  recommended_maintenance: string[];
  human_approval_required: true;
  post_repair_verified: boolean;
  created_by: string;
  created_at: string;
}

const simRunsCache: UniversalFaultSimRun[] = [];

export function getSensorFaultSnapshot() {
  return {
    sensors: SENSOR_TYPES_14,
    faults: FAULT_CATALOG_16,
    recent_runs: simRunsCache.slice(0, 12),
    live_hardware_note: 'Connect real MQTT / OPC UA / Modbus TCP gateways inside SCADA/PLC or Live Sensor Monitoring to switch from SIMULATED fallback streams to physical machine readings.',
  };
}

export function runUniversalFaultSimulation(params: {
  industryId: string;
  assetName: string;
  componentName: string;
  faultId: string;
  severityOverride?: string;
  executedBy: string;
}): UniversalFaultSimRun {
  const fault = FAULT_CATALOG_16.find((f) => f.id === params.faultId) || FAULT_CATALOG_16[0];
  const sev = params.severityOverride || fault.severity;
  const mult = sev === 'critical' ? 1.45 : sev === 'high' ? 1.2 : 0.9;
  const series = Array.from({ length: 10 }, (_, i) => {
    const m = i * 5;
    const ramp = i / 9;
    return {
      minute: m,
      vibration: Number((1.6 + (fault.id.includes('bearing') || fault.id.includes('vibrat') || fault.id.includes('gear') ? ramp * 7.8 * mult : ramp * 1.9)).toFixed(2)),
      temperature: Number((48 + (fault.id.includes('heat') || fault.id.includes('cool') || fault.id.includes('oil') || fault.id.includes('bearing') ? ramp * 42 * mult : ramp * 11)).toFixed(1)),
      pressure: Number((fault.id.includes('leak') || fault.id.includes('oil') || fault.id.includes('pump') ? Math.max(12, 95 - ramp * 62 * mult) : fault.id.includes('pressure') ? 95 + ramp * 55 * mult : 95 + ramp * 4).toFixed(1)),
      current: Number((18 + (fault.id.includes('electr') || fault.id.includes('motor') || fault.id.includes('voltage') ? ramp * 16 * mult : ramp * 3.5)).toFixed(1)),
      oil_level: Number((fault.id.includes('oil') || fault.id.includes('leak') ? Math.max(14, 88 - ramp * 64 * mult) : 88 - ramp * 2).toFixed(1)),
    };
  });

  const prob = Math.min(96, Math.round((sev === 'critical' ? 78 : sev === 'high' ? 62 : 42) + Math.random() * 14));

  const run: UniversalFaultSimRun = {
    sim_id: `UFS-${Date.now().toString(36).toUpperCase().slice(-5)}`,
    provenance: 'SIMULATED',
    industry_id: params.industryId || 'IND-TEX-SILK',
    asset_name: params.assetName || 'Automatic Silk Reeling Machine',
    component_name: params.componentName || fault.component,
    fault_id: fault.id,
    fault_label: fault.label,
    severity: sev,
    failure_probability_pct: prob,
    workflow_stages: [
      { stage: 'DETECT', status: 'completed', detail: `Simulated anomaly flagged across ${fault.sensors.join(', ')} channels.` },
      { stage: 'INVESTIGATE', status: 'completed', detail: '10-step progression curve correlated against fault catalog signatures.' },
      { stage: 'IDENTIFY', status: 'completed', detail: `Suspected faulty component: ${params.componentName || fault.component}.` },
      { stage: 'EXPLAIN', status: 'completed', detail: fault.cause },
      { stage: 'NOTIFY', status: 'completed', detail: 'Simulation alert recorded for assigned engineering queue (no live SMS/alarm sent).' },
      { stage: 'ASSIGN', status: 'awaiting_human_approval', detail: 'Qualified human engineer/LOTO approval required before any physical maintenance.' },
      { stage: 'REPAIR', status: 'awaiting_human_approval', detail: fault.action },
      { stage: 'VERIFY', status: 'awaiting_human_approval', detail: 'Click "Run Post-Repair Verification Simulation" to confirm restored baseline.' },
    ],
    series,
    root_cause_report: `[SIMULATED] ${fault.label} on ${params.assetName} (${params.componentName || fault.component}): ${fault.cause} Estimated failure probability: ${prob}%.`,
    recommended_maintenance: [
      'Apply full Lockout/Tagout (LOTO) and verify zero-energy state.',
      fault.action,
      'Log spare-part serial number and post-repair sensor readings before restart.',
    ],
    human_approval_required: true,
    post_repair_verified: false,
    created_by: params.executedBy,
    created_at: new Date().toISOString(),
  };
  simRunsCache.unshift(run);
  return run;
}

export function verifySimulatedRepair(simId: string): UniversalFaultSimRun | null {
  const run = simRunsCache.find((r) => r.sim_id === simId);
  if (!run) return null;
  run.post_repair_verified = true;
  run.failure_probability_pct = 7;
  run.workflow_stages = run.workflow_stages.map((s) => ({
    ...s,
    status: 'completed',
    detail: s.stage === 'VERIFY' ? '[SIMULATED] Post-repair baseline verified: vibration 1.4 mm/s, temp 49°C, oil 90%.' : s.detail,
  }));
  run.series = run.series.map((pt, i) =>
    i >= 7 ? { ...pt, vibration: 1.4, temperature: 49, pressure: 96, current: 18.2, oil_level: 90 } : pt
  );
  return run;
}

// ============================================================================
// UNIVERSAL CROSS-ECOSYSTEM SEARCH ENGINE
// ============================================================================
export interface UniversalSearchResult {
  type: 'industry' | 'machine_3d' | 'spare_part' | 'india_factory' | 'vehicle' | 'sensor' | 'fault' | 'live_machine';
  id: string;
  title: string;
  subtitle: string;
  workspace: string;
  basis: string;
}

export function runUniversalSearch(rawQuery: string) {
  const q = rawQuery.trim().toLowerCase();
  const tokens = q.split(/\s+/).filter(Boolean);
  const match = (text: string) => {
    const t = text.toLowerCase();
    return tokens.length === 0 || tokens.every((tok) => t.includes(tok)) || t.includes(q);
  };

  const results: UniversalSearchResult[] = [];

  UNIVERSAL_INDUSTRIES.forEach((ind) => {
    const hay = `${ind.name} ${ind.process_flow.join(' ')} ${ind.machine_categories.join(' ')} ${ind.india_clusters.join(' ')} ${ind.common_faults.join(' ')}`;
    if (match(hay)) {
      results.push({ type: 'industry', id: ind.sector_id, title: ind.name, subtitle: `${ind.machine_categories.slice(0, 3).join(', ')} · Clusters: ${ind.india_clusters.slice(0, 2).join(', ')}`, workspace: 'universal_industries', basis: ind.basis });
    }
  });

  UNIVERSAL_MACHINES_3D.forEach((m) => {
    const hay = `${m.name} ${m.sector_name} ${m.key_specs.join(' ')} ${m.maintenance_summary}`;
    if (match(hay)) {
      results.push({ type: 'machine_3d', id: m.machine_id, title: m.name, subtitle: `10-Layer 3D Model · ${m.sector_name}`, workspace: 'universal_parts_3d', basis: m.basis });
    }
    m.parts.forEach((p) => {
      const ph = `${p.part_number} ${p.name} ${p.material} ${p.machine_name} ${p.specs} ${p.failure_modes.join(' ')}`;
      if (match(ph)) {
        results.push({ type: 'spare_part', id: p.part_id, title: `${p.part_number} · ${p.name}`, subtitle: `Layer ${p.layer} · ${p.machine_name} (${p.material})`, workspace: 'universal_parts_3d', basis: p.basis });
      }
    });
  });

  INDIA_STATES_UT.forEach((st) => {
    const hay = `${st.name} ${st.hubs.join(' ')} ${st.categories.join(' ')} ${st.sample_factory_name}`;
    if (match(hay)) {
      results.push({ type: 'india_factory', id: st.code, title: `${st.name} (${st.type})`, subtitle: `${st.sample_factory_name} · ${st.categories.slice(0, 3).join(', ')}`, workspace: 'india_factory_3d', basis: st.basis });
    }
  });

  UNIVERSAL_VEHICLES.forEach((v) => {
    const hay = `${v.name} ${v.category} ${v.spare_parts.join(' ')} ${v.common_faults.join(' ')} ${v.systems.map((s) => `${s.label} ${s.components.join(' ')}`).join(' ')}`;
    if (match(hay)) {
      results.push({ type: 'vehicle', id: v.vehicle_id, title: v.name, subtitle: `${v.category} 3D Digital Twin · ${v.spare_parts.slice(0, 3).join(', ')}`, workspace: 'universal_transport_3d', basis: v.basis });
    }
  });

  SENSOR_TYPES_14.forEach((s) => {
    if (match(`${s.name} ${s.detects} ${s.unit}`)) {
      results.push({ type: 'sensor', id: s.id, title: s.name, subtitle: `Detects: ${s.detects}`, workspace: 'sensor_fault_sim', basis: 'PUBLIC_REFERENCE' });
    }
  });

  FAULT_CATALOG_16.forEach((f) => {
    if (match(`${f.label} ${f.component} ${f.cause} ${f.action} ${f.sensors.join(' ')}`)) {
      results.push({ type: 'fault', id: f.id, title: `${f.label} (${f.severity.toUpperCase()})`, subtitle: `${f.component} — ${f.cause}`, workspace: 'sensor_fault_sim', basis: 'SIMULATED' });
    }
  });

  (db.state.machines || []).slice(0, 20).forEach((m) => {
    if (match(`${m.machine_id} ${m.name} ${m.manufacturer} ${m.model} ${m.machine_type}`)) {
      results.push({ type: 'live_machine', id: m.machine_id, title: `${m.machine_id} · ${m.name}`, subtitle: `${m.manufacturer} ${m.model} (${m.operational_state})`, workspace: 'digital_twin', basis: m.simulation_flag ? 'SIMULATED' : 'CONNECTED' });
    }
  });

  return {
    query: rawQuery,
    total_matches: results.length,
    results: results.slice(0, 60),
  };
}
