import {
  DatasetRecord,
  DatasetSourceRecord,
  Machine3DModelRecord,
  MachineComponentRecord,
  MachineRecord,
  SensorConfig,
} from '../types.ts';

export const UNIVERSAL_MACHINE_TYPES = [
  { id: 'electric_motor', label: 'Electric Motor', industry: 'Power & Drives' },
  { id: 'industrial_pump', label: 'Industrial Pump', industry: 'Fluid Handling' },
  { id: 'centrifugal_pump', label: 'Centrifugal Pump', industry: 'Chemical / Coolant' },
  { id: 'compressor', label: 'Compressor', industry: 'Compressed Air & Gas' },
  { id: 'industrial_fan', label: 'Industrial Fan', industry: 'HVAC & Exhaust' },
  { id: 'bearing_rig', label: 'Bearing Test Rig', industry: 'Rotating Tribology' },
  { id: 'gearbox', label: 'Gearbox', industry: 'Power Transmission' },
  { id: 'turbine', label: 'Turbine', industry: 'Energy Generation' },
  { id: 'generator', label: 'Generator', industry: 'Power Generation' },
  { id: 'transformer', label: 'Transformer', industry: 'Substation & Grid' },
  { id: 'conveyor_system', label: 'Conveyor System', industry: 'Material Handling' },
  { id: 'cnc_machine', label: 'CNC Machine', industry: 'Precision Machining' },
  { id: 'hydraulic_system', label: 'Hydraulic System', industry: 'High-Pressure Actuation' },
  { id: 'pneumatic_system', label: 'Pneumatic System', industry: 'Automation Actuation' },
  { id: 'robotic_arm', label: 'Industrial Robotic Arm', industry: 'Discrete Manufacturing' },
  { id: 'crusher', label: 'Crusher', industry: 'Mining & Aggregates' },
  { id: 'engine', label: 'Industrial Engine', industry: 'Propulsion & Prime Movers' },
  { id: 'mixer', label: 'Industrial Mixer', industry: 'Process Mixing' },
  { id: 'valve', label: 'Control Valve', industry: 'Process Flow Control' },
  { id: 'packaging_machine', label: 'Packaging Machine', industry: 'End-of-Line Automation' },
] as const;

export const UNIVERSAL_COMPONENT_CATEGORIES = [
  'Bearings',
  'Ball bearings',
  'Roller bearings',
  'Shafts',
  'Rotors',
  'Stators',
  'Impellers',
  'Mechanical seals',
  'Gear teeth',
  'Gearboxes',
  'Couplings',
  'Belts',
  'Rollers',
  'Valves',
  'Hydraulic cylinders',
  'Pistons',
  'Cooling fans',
  'Motors',
  'Pump casings',
  'Compressor stages',
];

export function build28DatasetSources(): DatasetSourceRecord[] {
  return [
    // VISION (5)
    {
      source_id: 'SRC-01', dataset_id: 'DS-MVTEC', source_name: 'MVTec AD',
      url: 'https://www.mvtec.com/company/research/datasets/mvtec-ad',
      secondary_url: 'https://www.mvtec.com/research-teaching/datasets/mvtec-ad-2',
      modality: 'vision', machine_types: ['bearing_rig', 'cnc_machine', 'packaging_machine'],
      supported_formats: ['PNG', 'JPG', 'TIFF', 'TAR', 'ZIP'],
      licence: 'CC BY-NC-SA 4.0 (Non-Commercial)', non_commercial_only: true, is_synthetic: false,
      download_availability: 'manual_download', import_status: 'awaiting_upload',
      mapped_agents: ['AGT-01', 'AGT-06', 'AGT-07'],
      notes: '5,354 high-res industrial anomaly detection images across 15 object/texture classes.',
    },
    {
      source_id: 'SRC-02', dataset_id: 'DS-VISA', source_name: 'VisA (Visual Anomaly)',
      url: 'https://amazon-visual-anomaly.github.io/visa/',
      modality: 'vision', machine_types: ['packaging_machine', 'cnc_machine', 'transformer'],
      supported_formats: ['JPG', 'PNG', 'CSV', 'ZIP'],
      licence: 'CC BY 4.0', non_commercial_only: false, is_synthetic: false,
      download_availability: 'direct_public_archive', import_status: 'awaiting_upload',
      mapped_agents: ['AGT-01', 'AGT-06'],
      notes: '10,821 images across 12 complex industrial PCB, capsule, pipe, and bracket subsets.',
    },
    {
      source_id: 'SRC-03', dataset_id: 'DS-NEU-DET', source_name: 'NEU-DET Surface Defect Database',
      url: 'https://github.com/abin24/NEU-DET-Surface-Defect-Database',
      modality: 'vision', machine_types: ['crusher', 'conveyor_system', 'cnc_machine'],
      supported_formats: ['JPG', 'BMP', 'XML', 'ZIP'],
      licence: 'Academic Research Open Access', non_commercial_only: true, is_synthetic: false,
      download_availability: 'direct_public_archive', import_status: 'awaiting_upload',
      mapped_agents: ['AGT-01', 'AGT-06', 'AGT-08'],
      notes: '1,800 hot-rolled steel strip surface defect images across 6 classes (crazing, inclusion, patches, pitted surface, rolled-in scale, scratches).',
    },
    {
      source_id: 'SRC-04', dataset_id: 'DS-KOLEKTOR1', source_name: 'KolektorSDD',
      url: 'https://www.vicos.si/resources/kolektorsdd/',
      modality: 'vision', machine_types: ['electric_motor', 'generator'],
      supported_formats: ['JPG', 'PNG', 'ZIP'],
      licence: 'Research Attribution Licence', non_commercial_only: true, is_synthetic: false,
      download_availability: 'direct_public_archive', import_status: 'awaiting_upload',
      mapped_agents: ['AGT-01', 'AGT-06'],
      notes: 'Electrical commutator surface crack & fracture defect images.',
    },
    {
      source_id: 'SRC-05', dataset_id: 'DS-KOLEKTOR2', source_name: 'KolektorSDD2',
      url: 'https://www.vicos.si/resources/kolektorsdd2/',
      modality: 'vision', machine_types: ['electric_motor', 'generator', 'cnc_machine'],
      supported_formats: ['PNG', 'ZIP'],
      licence: 'Research Attribution Licence', non_commercial_only: true, is_synthetic: false,
      download_availability: 'direct_public_archive', import_status: 'awaiting_upload',
      mapped_agents: ['AGT-01', 'AGT-06'],
      notes: '3,000+ supervised surface defect images with pixel-level segmentation masks.',
    },

    // AUDIO (2)
    {
      source_id: 'SRC-06', dataset_id: 'DS-MIMII', source_name: 'MIMII Sound Dataset (+ MIMII DUE)',
      url: 'https://zenodo.org/records/3384388',
      secondary_url: 'https://zenodo.org/records/4740355',
      modality: 'audio', machine_types: ['industrial_pump', 'industrial_fan', 'valve', 'conveyor_system'],
      supported_formats: ['WAV', 'CSV', 'ZIP'],
      licence: 'CC BY-NC-SA 4.0', non_commercial_only: true, is_synthetic: false,
      download_availability: 'direct_public_archive', import_status: 'awaiting_upload',
      mapped_agents: ['AGT-02', 'AGT-06', 'AGT-07'],
      notes: 'Malfunctioning industrial machine acoustic WAV clips across valves, pumps, fans, and slide rails.',
    },
    {
      source_id: 'SRC-07', dataset_id: 'DS-TOYADMOS', source_name: 'ToyADMOS',
      url: 'https://zenodo.org/records/3678171',
      modality: 'audio', machine_types: ['conveyor_system', 'robotic_arm', 'gearbox'],
      supported_formats: ['WAV', 'CSV', 'ZIP'],
      licence: 'CC BY-SA 4.0', non_commercial_only: false, is_synthetic: false,
      download_availability: 'direct_public_archive', import_status: 'awaiting_upload',
      mapped_agents: ['AGT-02', 'AGT-06'],
      notes: 'Miniature machine operating sound recordings (car, conveyor, train) for acoustic anomaly detection.',
    },

    // VIBRATION (4)
    {
      source_id: 'SRC-08', dataset_id: 'DS-CWRU', source_name: 'CWRU Bearing Dataset',
      url: 'https://engineering.case.edu/bearingdatacenter',
      modality: 'vibration', machine_types: ['electric_motor', 'bearing_rig', 'gearbox'],
      supported_formats: ['MAT', 'CSV', 'ZIP'],
      licence: 'Case Western Reserve Open Research Data', non_commercial_only: false, is_synthetic: false,
      download_availability: 'direct_public_archive', import_status: 'awaiting_upload',
      mapped_agents: ['AGT-04', 'AGT-06', 'AGT-07'],
      notes: '12 kHz & 48 kHz Drive/Fan-End accelerometer vibration recordings (Normal, Inner, Outer, Ball faults).',
    },
    {
      source_id: 'SRC-09', dataset_id: 'DS-PADERBORN', source_name: 'Paderborn Bearing Dataset',
      url: 'https://mb.uni-paderborn.de/en/kat/research/bearing-datacenter',
      modality: 'vibration', machine_types: ['electric_motor', 'bearing_rig'],
      supported_formats: ['MAT', 'CSV', 'ZIP', 'TAR'],
      licence: 'Paderborn KAT Research Licence', non_commercial_only: true, is_synthetic: false,
      download_availability: 'direct_public_archive', import_status: 'awaiting_upload',
      mapped_agents: ['AGT-04', 'AGT-05', 'AGT-06', 'AGT-07'],
      notes: 'Synchronised 64 kHz vibration and motor phase current under realistic accelerated fatigue runs.',
    },
    {
      source_id: 'SRC-10', dataset_id: 'DS-NASA-IMS', source_name: 'NASA IMS Bearing Dataset',
      url: 'https://ti.arc.nasa.gov/tech/dash/groups/pcoe/prognostic-data-repository/',
      modality: 'vibration', machine_types: ['bearing_rig', 'electric_motor', 'turbine'],
      supported_formats: ['TXT', 'CSV', 'ZIP'],
      licence: 'NASA Open Data Policy (Public Domain)', non_commercial_only: false, is_synthetic: false,
      download_availability: 'direct_public_archive', import_status: 'awaiting_upload',
      mapped_agents: ['AGT-04', 'AGT-06', 'AGT-08'],
      notes: 'Run-to-failure bearing vibration time-series at 20 kHz sampling rate across 3 test-to-failure sets.',
    },
    {
      source_id: 'SRC-11', dataset_id: 'DS-XJTU-SY', source_name: 'XJTU-SY Bearing Dataset',
      url: 'https://github.com/WangBiaoXJTU/xjtu-sy-bearing-datasets',
      modality: 'vibration', machine_types: ['bearing_rig', 'gearbox'],
      supported_formats: ['CSV', 'ZIP'],
      licence: 'Open Research Data (XJTU)', non_commercial_only: false, is_synthetic: false,
      download_availability: 'direct_public_archive', import_status: 'awaiting_upload',
      mapped_agents: ['AGT-04', 'AGT-06', 'AGT-08'],
      notes: '15 complete run-to-failure rolling element bearing vibration sets sampled at 25.6 kHz.',
    },

    // THERMAL (2)
    {
      source_id: 'SRC-12', dataset_id: 'DS-FLIR-ADAS', source_name: 'FLIR ADAS Thermal Dataset',
      url: 'https://www.flir.com/oem/adas/adas-dataset-form/',
      modality: 'thermal', machine_types: ['engine', 'electric_motor', 'transformer'],
      supported_formats: ['TIFF', 'JPG', 'CSV', 'JSON', 'ZIP'],
      licence: 'FLIR Non-Commercial Research Licence (Registration Required)', non_commercial_only: true, is_synthetic: false,
      download_availability: 'registration_required', import_status: 'awaiting_upload',
      mapped_agents: ['AGT-03', 'AGT-06'],
      notes: 'Requires FLIR registration form; upload calibrated thermal TIFF/CSV matrices manually.',
    },
    {
      source_id: 'SRC-13', dataset_id: 'DS-KAIST-THERMAL', source_name: 'KAIST Multispectral Dataset',
      url: 'https://soonminhwang.github.io/rgbt-ped-detection/',
      modality: 'thermal', machine_types: ['robotic_arm', 'conveyor_system', 'transformer'],
      supported_formats: ['PNG', 'JPG', 'CSV', 'ZIP'],
      licence: 'Academic Research Attribution', non_commercial_only: true, is_synthetic: false,
      download_availability: 'manual_download', import_status: 'awaiting_upload',
      mapped_agents: ['AGT-03', 'AGT-01', 'AGT-06'],
      notes: 'Aligned RGB + LWIR thermal pairs; numeric °C inferred ONLY when calibration matrix CSV is uploaded.',
    },

    // SENSOR (6)
    {
      source_id: 'SRC-14', dataset_id: 'DS-AI4I', source_name: 'AI4I 2020 Predictive Maintenance',
      url: 'https://archive.ics.uci.edu/dataset/601/ai4i+2020+predictive+maintenance+dataset',
      modality: 'sensor', machine_types: ['cnc_machine', 'electric_motor', 'gearbox'],
      supported_formats: ['CSV', 'ZIP'],
      licence: 'CC BY 4.0', non_commercial_only: false, is_synthetic: true,
      download_availability: 'direct_public_archive', import_status: 'awaiting_upload',
      mapped_agents: ['AGT-05', 'AGT-06', 'AGT-07', 'AGT-08'],
      notes: '10,000 synthetic UCI milling/drive records covering TWF, HDF, PWF, OSF, and RNF fault modes.',
    },
    {
      source_id: 'SRC-15', dataset_id: 'DS-METROPT3', source_name: 'MetroPT-3 Air Compressor Dataset',
      url: 'https://zenodo.org/records/6854240',
      modality: 'sensor', machine_types: ['compressor', 'pneumatic_system'],
      supported_formats: ['CSV', 'ZIP'],
      licence: 'CC BY 4.0', non_commercial_only: false, is_synthetic: false,
      download_availability: 'direct_public_archive', import_status: 'awaiting_upload',
      mapped_agents: ['AGT-05', 'AGT-06', 'AGT-07', 'AGT-08'],
      notes: 'Real-world 1 Hz multivariate Air Production Unit (APU) pressure, current, oil temp, and valve telemetry.',
    },
    {
      source_id: 'SRC-16', dataset_id: 'DS-NASA', source_name: 'NASA C-MAPSS / PCoE RUL Repository',
      url: 'https://data.nasa.gov/',
      secondary_url: 'https://www.nasa.gov/intelligent-systems-division/discovery-and-systems-health/pcoe/pcoe-data-set-repository/',
      modality: 'sensor', machine_types: ['turbine', 'engine', 'compressor'],
      supported_formats: ['TXT', 'CSV', 'ZIP'],
      licence: 'NASA Open Data Policy (Public Domain)', non_commercial_only: false, is_synthetic: false,
      download_availability: 'direct_public_archive', import_status: 'awaiting_upload',
      mapped_agents: ['AGT-05', 'AGT-07', 'AGT-08'],
      notes: 'Turbofan FD001–FD004 run-to-failure cycles enabling validated Remaining Useful Life (RUL) regression.',
    },
    {
      source_id: 'SRC-17', dataset_id: 'DS-UCI-HYDRAULIC', source_name: 'UCI Hydraulic Systems Condition Monitoring',
      url: 'https://archive.ics.uci.edu/dataset/447/condition+monitoring+of+hydraulic+systems',
      modality: 'sensor', machine_types: ['hydraulic_system', 'valve', 'industrial_pump'],
      supported_formats: ['TXT', 'CSV', 'ZIP'],
      licence: 'CC BY 4.0', non_commercial_only: false, is_synthetic: false,
      download_availability: 'direct_public_archive', import_status: 'awaiting_upload',
      mapped_agents: ['AGT-05', 'AGT-06', 'AGT-07'],
      notes: 'Hydraulic test rig pressure, flow, temperature, and valve/pump degradation states across 2,205 cycles.',
    },
    {
      source_id: 'SRC-18', dataset_id: 'DS-TENNESSEE-EASTMAN', source_name: 'Tennessee Eastman Process',
      url: 'https://depts.washington.edu/control/LARRY/TE/download.html',
      modality: 'sensor', machine_types: ['mixer', 'compressor', 'valve'],
      supported_formats: ['DAT', 'CSV', 'TXT', 'ZIP'],
      licence: 'Academic Chemical Control Benchmark', non_commercial_only: false, is_synthetic: true,
      download_availability: 'direct_public_archive', import_status: 'awaiting_upload',
      mapped_agents: ['AGT-05', 'AGT-06', 'AGT-08'],
      notes: '52-variable chemical process plant simulator with 21 programmed fault disturbances.',
    },
    {
      source_id: 'SRC-19', dataset_id: 'DS-SWAT', source_name: 'SWaT (Secure Water Treatment)',
      url: 'https://itrust.sutd.edu.sg/itrust-labs_datasets/',
      modality: 'sensor', machine_types: ['industrial_pump', 'valve', 'centrifugal_pump'],
      supported_formats: ['CSV', 'XLSX', 'ZIP'],
      licence: 'SUTD iTrust Research Agreement (Registration Required)', non_commercial_only: true, is_synthetic: false,
      download_availability: 'registration_required', import_status: 'awaiting_upload',
      mapped_agents: ['AGT-05', 'AGT-06', 'AGT-08'],
      notes: '6-stage water treatment testbed telemetry across 51 actuators/sensors; requires SUTD portal approval.',
    },

    // CAD AND 3D MODELS (4 -> IDs 20-23)
    {
      source_id: 'SRC-20', dataset_id: 'DS-CAD-GRABCAD', source_name: 'GrabCAD Industrial Library',
      url: 'https://grabcad.com/library',
      modality: 'cad', machine_types: ['electric_motor', 'centrifugal_pump', 'gearbox', 'robotic_arm'],
      supported_formats: ['STEP', 'IGES', 'STL', 'OBJ', 'GLB'],
      licence: 'Community CAD Terms (Per-Model)', non_commercial_only: false, is_synthetic: false,
      download_availability: 'registration_required', import_status: 'awaiting_upload',
      mapped_agents: ['AGT-01', 'AGT-09'],
      notes: 'External engineering CAD library. Export/upload STL, OBJ, GLB, or STEP files directly into the Digital Twin CAD uploader.',
    },
    {
      source_id: 'SRC-21', dataset_id: 'DS-CAD-TRACEPARTS', source_name: 'TraceParts Supplier CAD Portal',
      url: 'https://www.traceparts.com/en',
      modality: 'cad', machine_types: ['bearing_rig', 'valve', 'pneumatic_system', 'compressor'],
      supported_formats: ['STEP', 'IGES', 'STL', 'GLTF'],
      licence: 'Manufacturer Supplier CAD Terms', non_commercial_only: false, is_synthetic: false,
      download_availability: 'registration_required', import_status: 'awaiting_upload',
      mapped_agents: ['AGT-09'],
      notes: 'Certified OEM CAD parts for bearings, pneumatic actuators, couplings, and valves.',
    },
    {
      source_id: 'SRC-22', dataset_id: 'DS-CAD-3DCC', source_name: '3D ContentCentral',
      url: 'https://www.3dcontentcentral.com/',
      modality: 'cad', machine_types: ['gearbox', 'conveyor_system', 'hydraulic_system'],
      supported_formats: ['STEP', 'IGES', 'STL', 'OBJ'],
      licence: 'Dassault Supplier Library Terms', non_commercial_only: false, is_synthetic: false,
      download_availability: 'registration_required', import_status: 'awaiting_upload',
      mapped_agents: ['AGT-09'],
      notes: 'Supplier-certified mechanical assemblies for shafts, pulleys, and gear reducers.',
    },
    {
      source_id: 'SRC-23', dataset_id: 'DS-CAD-FREECAD', source_name: 'FreeCAD Open Engineering Models',
      url: 'https://www.freecad.org/',
      modality: 'cad', machine_types: ['electric_motor', 'cnc_machine', 'turbine'],
      supported_formats: ['STEP', 'IGES', 'OBJ', 'STL', 'GLB', 'GLTF'],
      licence: 'LGPL / Open Hardware', non_commercial_only: false, is_synthetic: false,
      download_availability: 'portal_reference', import_status: 'awaiting_upload',
      mapped_agents: ['AGT-09'],
      notes: 'Open-source parametric CAD toolkit recommended for STEP/IGES to GLB/OBJ/STL conversion.',
    },

    // INDUSTRIAL DOCUMENTATION (5 -> IDs 24-28 matching user numbering 24..28)
    {
      source_id: 'SRC-24', dataset_id: 'DS-DOC-NIST', source_name: 'NIST Engineering & PHM Publications',
      url: 'https://www.nist.gov/',
      modality: 'document', machine_types: ['cnc_machine', 'robotic_arm', 'electric_motor'],
      supported_formats: ['PDF', 'TXT'],
      licence: 'NIST Public Domain (US Government)', non_commercial_only: false, is_synthetic: false,
      download_availability: 'portal_reference', import_status: 'awaiting_upload',
      mapped_agents: ['AGT-07', 'AGT-09'],
      notes: 'Prognostics & Health Management standards and smart manufacturing failure taxonomies.',
    },
    {
      source_id: 'SRC-25', dataset_id: 'DS-DOC-ISO', source_name: 'ISO Mechanical Vibration & Reliability Standards',
      url: 'https://www.iso.org/standards.html',
      modality: 'document', machine_types: ['electric_motor', 'centrifugal_pump', 'turbine', 'compressor'],
      supported_formats: ['PDF', 'TXT'],
      licence: 'ISO Commercial / Reference Summary', non_commercial_only: false, is_synthetic: false,
      download_availability: 'portal_reference', import_status: 'awaiting_upload',
      mapped_agents: ['AGT-04', 'AGT-08', 'AGT-09'],
      notes: 'Reference guidance for ISO 10816 / 20816 vibration severity zones and ISO 13374 diagnostics.',
    },
    {
      source_id: 'SRC-26', dataset_id: 'DS-DOC-MANUALSLIB', source_name: 'ManualsLib Industrial OEM Manuals',
      url: 'https://www.manualslib.com/',
      modality: 'document', machine_types: ['cnc_machine', 'compressor', 'packaging_machine', 'generator'],
      supported_formats: ['PDF', 'TXT'],
      licence: 'Publisher Manual Terms', non_commercial_only: false, is_synthetic: false,
      download_availability: 'portal_reference', import_status: 'awaiting_upload',
      mapped_agents: ['AGT-07', 'AGT-09'],
      notes: 'Upload downloaded OEM service manuals for sanitized passage retrieval & LOTO torque checks.',
    },
    {
      source_id: 'SRC-27', dataset_id: 'DS-DOC-SIEMENS', source_name: 'Siemens Industrial Drive & Motor Manuals',
      url: 'https://www.siemens.com/',
      modality: 'document', machine_types: ['electric_motor', 'cnc_machine', 'transformer'],
      supported_formats: ['PDF', 'TXT'],
      licence: 'Siemens Technical Documentation', non_commercial_only: false, is_synthetic: false,
      download_availability: 'portal_reference', import_status: 'awaiting_upload',
      mapped_agents: ['AGT-05', 'AGT-07', 'AGT-09'],
      notes: 'SIMOTICS motor / SINAMICS drive alarm codes, thermal limits, and bearing regreasing intervals.',
    },
    {
      source_id: 'SRC-28', dataset_id: 'DS-DOC-SKF', source_name: 'SKF Bearing Engineering & Fault Atlas',
      url: 'https://www.skf.com/',
      modality: 'document', machine_types: ['bearing_rig', 'electric_motor', 'gearbox', 'centrifugal_pump'],
      supported_formats: ['PDF', 'TXT'],
      licence: 'SKF Technical Reference', non_commercial_only: false, is_synthetic: false,
      download_availability: 'portal_reference', import_status: 'awaiting_upload',
      mapped_agents: ['AGT-04', 'AGT-07', 'AGT-09'],
      notes: 'SKF bearing kinematic fault frequencies (BPFI, BPFO, BSF, FTF) and lubrication failure atlases.',
    },
  ];
}

export function buildExtendedCatalogDatasets(): DatasetRecord[] {
  const sources = build28DatasetSources();
  const baseSixIds = new Set(['DS-MIMII', 'DS-CWRU', 'DS-PADERBORN', 'DS-MVTEC', 'DS-AI4I', 'DS-NASA']);

  return sources
    .filter((s) => !baseSixIds.has(s.dataset_id))
    .map((s) => ({
      dataset_id: s.dataset_id,
      name: s.source_name,
      short_name: s.source_name.split('(')[0].trim().slice(0, 22),
      official_source: s.url,
      secondary_source: s.secondary_url,
      modality:
        s.modality === 'vision'
          ? 'vision'
          : s.modality === 'audio'
            ? 'audio'
            : s.modality === 'vibration'
              ? 'vibration'
              : s.modality === 'thermal'
                ? 'thermal'
                : s.modality === 'cad'
                  ? 'cad'
                  : s.modality === 'document'
                    ? 'document'
                    : s.dataset_id === 'DS-NASA-IMS' || s.dataset_id === 'DS-XJTU-SY'
                      ? 'time_series_rul'
                      : 'tabular_telemetry',
      modality_category: s.modality,
      verified_samples_label: s.notes,
      ingested_samples: 0,
      file_formats: s.supported_formats,
      dataset_status: 'registered',
      download_status: 'manual_upload_required',
      preprocessing_status: 'pending',
      training_status: 'pending',
      evaluation_status: 'pending',
      licence: s.licence,
      non_commercial_only: s.non_commercial_only,
      is_synthetic: s.is_synthetic,
      provenance: 'UNAVAILABLE',
      limitations_note: `${s.notes} (${s.download_availability.replace(/_/g, ' ')})`,
      version: '1.0',
      mapped_agents: s.mapped_agents,
      storage_bytes: 0,
      preprocessing_config: { modality: s.modality, machine_types: s.machine_types },
      training_config: { split: 'machine_experiment_holdout' },
    }));
}

export function buildExtendedUniversalMachines(): {
  machines: MachineRecord[];
  sensors: SensorConfig[];
  models3d: Machine3DModelRecord[];
  components: MachineComponentRecord[];
} {
  const now = new Date().toISOString();

  const extraSensors: SensorConfig[] = [
    { sensor_id: 'SEN-M004-PRES', machine_id: 'M004', component_id: 'CMP-M004-STAGE1', name: 'Discharge Air Pressure', type: 'pressure', unit: 'bar', min_normal: 7.5, max_normal: 9.2, warning_threshold: 9.8, critical_threshold: 10.8, sampling_hz: 10 },
    { sensor_id: 'SEN-M004-TEMP', machine_id: 'M004', component_id: 'CMP-M004-PISTON', name: 'Compression Chamber Temp', type: 'temperature', unit: '°C', min_normal: 55, max_normal: 82, warning_threshold: 92, critical_threshold: 105, sampling_hz: 2 },
    { sensor_id: 'SEN-M005-VIB', machine_id: 'M005', component_id: 'CMP-M005-GEAR-MESH', name: 'Helical Gear Mesh Accelerometer', type: 'vibration', unit: 'mm/s', min_normal: 0.9, max_normal: 2.9, warning_threshold: 4.5, critical_threshold: 7.2, sampling_hz: 2000 },
    { sensor_id: 'SEN-M006-RPM', machine_id: 'M006', component_id: 'CMP-M006-ROTOR', name: 'Turbine Rotor Speed Probe', type: 'rpm', unit: 'RPM', min_normal: 2980, max_normal: 3020, warning_threshold: 3120, critical_threshold: 3250, sampling_hz: 50 },
    { sensor_id: 'SEN-M007-CURR', machine_id: 'M007', component_id: 'CMP-M007-J2-ACTUATOR', name: 'J2 Servo Axis Current', type: 'current', unit: 'A', min_normal: 8, max_normal: 18, warning_threshold: 22, critical_threshold: 27, sampling_hz: 100 },
    { sensor_id: 'SEN-M008-PRES', machine_id: 'M008', component_id: 'CMP-M008-CYLINDER', name: 'Hydraulic Manifold Pressure', type: 'pressure', unit: 'bar', min_normal: 140, max_normal: 210, warning_threshold: 235, critical_threshold: 260, sampling_hz: 100 },
  ];

  const machines: MachineRecord[] = [
    {
      machine_id: 'M004', factory_id: 'FAC-02', name: 'MetroPT Rotary Screw Air Compressor',
      machine_type: 'compressor', industry: 'Compressed Air & Transit', manufacturer: 'Atlas Copco',
      model: 'GA-90-VSD+', installation_date: '2024-02-10', operating_hours: 6210,
      health_score: 91.8, operational_state: 'running', risk_level: 'low',
      temperature: 69.5, vibration: 1.92, rpm: 2420, current: 132.0, pressure: 8.4, energy_kw: 74.2,
      simulation_scenario: 'normal_operation', simulation_flag: true, data_origin: 'simulated', provenance: 'SIMULATED',
      associated_datasets: ['DS-METROPT3', 'DS-MIMII'],
      known_failure_modes: ['Air leak in discharge valve', 'Oil separator clogging', 'Compressor stage overheating'],
      model_3d_id: '3D-M004', last_updated: now, sensors: [extraSensors[0], extraSensors[1]],
    },
    {
      machine_id: 'M005', factory_id: 'FAC-02', name: 'Planetary Helical Gearbox Unit',
      machine_type: 'gearbox', industry: 'Heavy Transmission', manufacturer: 'SEW-EURODRIVE',
      model: 'X3K-210', installation_date: '2023-11-04', operating_hours: 9180,
      health_score: 93.4, operational_state: 'running', risk_level: 'low',
      temperature: 58.2, vibration: 1.68, rpm: 1180, current: 84.5, pressure: 0, energy_kw: 48.0,
      simulation_scenario: 'normal_operation', simulation_flag: true, data_origin: 'simulated', provenance: 'SIMULATED',
      associated_datasets: ['DS-CWRU', 'DS-PADERBORN', 'DS-XJTU-SY'],
      known_failure_modes: ['Gear tooth spalling', 'Input pinion bearing wear', 'Lubricant starvation'],
      model_3d_id: '3D-M005', last_updated: now, sensors: [extraSensors[2]],
    },
    {
      machine_id: 'M006', factory_id: 'FAC-02', name: 'Industrial Gas Turbine Rig',
      machine_type: 'turbine', industry: 'Energy Generation', manufacturer: 'Siemens Energy',
      model: 'SGT-100', installation_date: '2022-07-15', operating_hours: 19400,
      health_score: 90.5, operational_state: 'running', risk_level: 'low',
      temperature: 76.4, vibration: 2.08, rpm: 3000, current: 164.0, pressure: 11.2, energy_kw: 142.5,
      simulation_scenario: 'normal_operation', simulation_flag: true, data_origin: 'simulated', provenance: 'SIMULATED',
      associated_datasets: ['DS-NASA', 'DS-NASA-IMS'],
      known_failure_modes: ['Compressor blade fouling', 'High-pressure turbine thermal fatigue', 'Journal bearing instability'],
      model_3d_id: '3D-M006', last_updated: now, sensors: [extraSensors[3]],
    },
    {
      machine_id: 'M007', factory_id: 'FAC-02', name: '6-Axis Robotic Assembly Arm',
      machine_type: 'robotic_arm', industry: 'Discrete Manufacturing', manufacturer: 'KUKA Robotics',
      model: 'KR-210-R2700', installation_date: '2024-05-01', operating_hours: 4120,
      health_score: 95.6, operational_state: 'running', risk_level: 'low',
      temperature: 46.8, vibration: 1.12, rpm: 920, current: 14.2, pressure: 0, energy_kw: 12.6,
      simulation_scenario: 'normal_operation', simulation_flag: true, data_origin: 'simulated', provenance: 'SIMULATED',
      associated_datasets: ['DS-TOYADMOS', 'DS-MVTEC', 'DS-KAIST-THERMAL'],
      known_failure_modes: ['Joint harmonic reducer backlash', 'Servo motor overcurrent', 'Wrist encoder drift'],
      model_3d_id: '3D-M007', last_updated: now, sensors: [extraSensors[4]],
    },
    {
      machine_id: 'M008', factory_id: 'FAC-02', name: 'High-Pressure Hydraulic Press System',
      machine_type: 'hydraulic_system', industry: 'Metal Forming', manufacturer: 'Bosch Rexroth',
      model: 'HPU-250-PRO', installation_date: '2023-09-28', operating_hours: 8650,
      health_score: 92.1, operational_state: 'running', risk_level: 'low',
      temperature: 54.0, vibration: 1.55, rpm: 1450, current: 62.0, pressure: 185.0, energy_kw: 39.4,
      simulation_scenario: 'normal_operation', simulation_flag: true, data_origin: 'simulated', provenance: 'SIMULATED',
      associated_datasets: ['DS-UCI-HYDRAULIC', 'DS-SWAT'],
      known_failure_modes: ['Internal pump leakage', 'Proportional valve hysteresis', 'Accumulator nitrogen loss'],
      model_3d_id: '3D-M008', last_updated: now, sensors: [extraSensors[5]],
    },
  ];

  const models3d: Machine3DModelRecord[] = [
    {
      model_id: '3D-M004', machine_id: 'M004', model_name: 'Industrial Compressor Assembly Digital Twin',
      model_format: 'procedural_threejs_mesh', asset_url: 'procedural://m004-compressor',
      component_registry: ['CMP-M004-STAGE1', 'CMP-M004-PISTON', 'CMP-M004-VALVE', 'CMP-M004-MOTOR'],
      model_version: '1.0.0', asset_source: 'INDUSTRIAL-GUARD X Procedural Assembly', licence: 'Apache-2.0', model_status: 'active', created_at: now,
    },
    {
      model_id: '3D-M005', machine_id: 'M005', model_name: 'Helical Gearbox Assembly Digital Twin',
      model_format: 'procedural_threejs_mesh', asset_url: 'procedural://m005-gearbox',
      component_registry: ['CMP-M005-HOUSING', 'CMP-M005-GEAR-MESH', 'CMP-M005-SHAFT', 'CMP-M005-BEARING'],
      model_version: '1.0.0', asset_source: 'INDUSTRIAL-GUARD X Procedural Assembly', licence: 'Apache-2.0', model_status: 'active', created_at: now,
    },
    {
      model_id: '3D-M006', machine_id: 'M006', model_name: 'Industrial Turbine Digital Twin',
      model_format: 'procedural_threejs_mesh', asset_url: 'procedural://m006-turbine',
      component_registry: ['CMP-M006-CASING', 'CMP-M006-ROTOR', 'CMP-M006-BLADES', 'CMP-M006-BEARING'],
      model_version: '1.0.0', asset_source: 'INDUSTRIAL-GUARD X Procedural Assembly', licence: 'Apache-2.0', model_status: 'active', created_at: now,
    },
    {
      model_id: '3D-M007', machine_id: 'M007', model_name: '6-Axis Robotic Arm Digital Twin',
      model_format: 'procedural_threejs_mesh', asset_url: 'procedural://m007-robotic-arm',
      component_registry: ['CMP-M007-BASE', 'CMP-M007-J2-ACTUATOR', 'CMP-M007-ARM-LINK', 'CMP-M007-WRIST'],
      model_version: '1.0.0', asset_source: 'INDUSTRIAL-GUARD X Procedural Assembly', licence: 'Apache-2.0', model_status: 'active', created_at: now,
    },
    {
      model_id: '3D-M008', machine_id: 'M008', model_name: 'Hydraulic Press Power Unit Digital Twin',
      model_format: 'procedural_threejs_mesh', asset_url: 'procedural://m008-hydraulic',
      component_registry: ['CMP-M008-TANK', 'CMP-M008-CYLINDER', 'CMP-M008-VALVE', 'CMP-M008-MOTOR'],
      model_version: '1.0.0', asset_source: 'INDUSTRIAL-GUARD X Procedural Assembly', licence: 'Apache-2.0', model_status: 'active', created_at: now,
    },
  ];

  const components: MachineComponentRecord[] = [
    // Compressor M004
    {
      component_id: 'CMP-M004-STAGE1', machine_id: 'M004', model_id: '3D-M004',
      component_name: 'Compressor Stage Rotor Chamber', component_type: 'Compressor stages',
      parent_component_id: null, mesh_identifier: 'compressor_stage',
      spatial_coordinates: { x: 0, y: 1.0, z: 0 }, explode_vector: { x: 0, y: 0.75, z: 0 },
      health_status: 'healthy', associated_sensor_ids: ['SEN-M004-PRES'],
      metadata: { material_spec: 'Ductile Cast Iron / Precision Twin-Screw', service_interval_hours: 14000, criticality: 'high' },
    },
    {
      component_id: 'CMP-M004-PISTON', machine_id: 'M004', model_id: '3D-M004',
      component_name: 'Compression Piston & Rings', component_type: 'Pistons',
      parent_component_id: 'CMP-M004-STAGE1', mesh_identifier: 'compressor_piston',
      spatial_coordinates: { x: 0.4, y: 1.0, z: 0 }, explode_vector: { x: 0.85, y: 0.45, z: 0.4 },
      health_status: 'healthy', associated_sensor_ids: ['SEN-M004-TEMP'],
      metadata: { material_spec: 'Forged Aluminum Alloy / PTFE Rings', service_interval_hours: 8000, criticality: 'high' },
    },
    {
      component_id: 'CMP-M004-VALVE', machine_id: 'M004', model_id: '3D-M004',
      component_name: 'Intake Unloader Control Valve', component_type: 'Valves',
      parent_component_id: 'CMP-M004-STAGE1', mesh_identifier: 'intake_valve',
      spatial_coordinates: { x: -0.5, y: 1.45, z: 0 }, explode_vector: { x: -0.8, y: 1.2, z: 0 },
      health_status: 'healthy', associated_sensor_ids: ['SEN-M004-PRES'],
      metadata: { material_spec: 'Stainless Steel Reed & Solenoid', service_interval_hours: 10000, criticality: 'medium' },
    },
    {
      component_id: 'CMP-M004-MOTOR', machine_id: 'M004', model_id: '3D-M004',
      component_name: 'Compressor Main Drive Motor', component_type: 'Motors',
      parent_component_id: null, mesh_identifier: 'compressor_motor',
      spatial_coordinates: { x: -0.95, y: 0.85, z: 0 }, explode_vector: { x: -1.45, y: 0, z: 0 },
      health_status: 'healthy', associated_sensor_ids: [],
      metadata: { material_spec: '90kW IE4 Motor', service_interval_hours: 20000, criticality: 'high' },
    },
    // Gearbox M005
    {
      component_id: 'CMP-M005-HOUSING', machine_id: 'M005', model_id: '3D-M005',
      component_name: 'Ribbed Gearbox Housing', component_type: 'Gearboxes',
      parent_component_id: null, mesh_identifier: 'gearbox_casing',
      spatial_coordinates: { x: 0, y: 0.9, z: 0 }, explode_vector: { x: 0, y: 1.1, z: 0 },
      health_status: 'healthy', associated_sensor_ids: ['SEN-M005-VIB'],
      metadata: { material_spec: 'EN-GJS-400 Nodular Cast Iron', service_interval_hours: 30000, criticality: 'medium' },
    },
    {
      component_id: 'CMP-M005-GEAR-MESH', machine_id: 'M005', model_id: '3D-M005',
      component_name: 'Hardened Helical Gear Teeth Pair', component_type: 'Gear teeth',
      parent_component_id: 'CMP-M005-HOUSING', mesh_identifier: 'gear_mesh',
      spatial_coordinates: { x: 0, y: 0.9, z: 0 }, explode_vector: { x: 0, y: 0.35, z: 0.75 },
      health_status: 'healthy', associated_sensor_ids: ['SEN-M005-VIB'],
      metadata: { material_spec: '18CrNiMo7-6 Case-Hardened Alloy', service_interval_hours: 15000, criticality: 'high' },
    },
    {
      component_id: 'CMP-M005-SHAFT', machine_id: 'M005', model_id: '3D-M005',
      component_name: 'High-Torque Output Shaft', component_type: 'Shafts',
      parent_component_id: 'CMP-M005-GEAR-MESH', mesh_identifier: 'gearbox_shaft',
      spatial_coordinates: { x: 0.85, y: 0.9, z: 0 }, explode_vector: { x: 1.4, y: 0, z: 0 },
      health_status: 'healthy', associated_sensor_ids: [],
      metadata: { material_spec: '42CrMo4 Splined Steel', service_interval_hours: 25000, criticality: 'high' },
    },
    {
      component_id: 'CMP-M005-BEARING', machine_id: 'M005', model_id: '3D-M005',
      component_name: 'Tapered Roller Bearing Set', component_type: 'Roller bearings',
      parent_component_id: 'CMP-M005-SHAFT', mesh_identifier: 'gearbox_bearing',
      spatial_coordinates: { x: 0.45, y: 0.9, z: 0 }, explode_vector: { x: 0.75, y: 0.4, z: -0.6 },
      health_status: 'healthy', associated_sensor_ids: ['SEN-M005-VIB'],
      metadata: { material_spec: 'SKF 32216 Tapered Roller', service_interval_hours: 10000, criticality: 'high' },
    },
    // Turbine M006
    {
      component_id: 'CMP-M006-CASING', machine_id: 'M006', model_id: '3D-M006',
      component_name: 'Split Turbine Shroud Casing', component_type: 'Pump casings',
      parent_component_id: null, mesh_identifier: 'turbine_casing',
      spatial_coordinates: { x: 0, y: 1.05, z: 0 }, explode_vector: { x: 0, y: 1.25, z: 0 },
      health_status: 'healthy', associated_sensor_ids: [],
      metadata: { material_spec: 'Inconel-Clad Steel Shroud', service_interval_hours: 25000, criticality: 'high' },
    },
    {
      component_id: 'CMP-M006-ROTOR', machine_id: 'M006', model_id: '3D-M006',
      component_name: 'Multi-Stage Turbine Rotor Drum', component_type: 'Rotors',
      parent_component_id: 'CMP-M006-CASING', mesh_identifier: 'turbine_rotor',
      spatial_coordinates: { x: 0, y: 1.05, z: 0 }, explode_vector: { x: 0.65, y: 0, z: 0 },
      health_status: 'healthy', associated_sensor_ids: ['SEN-M006-RPM'],
      metadata: { material_spec: 'Forged NiCrMoV Rotor Steel', service_interval_hours: 30000, criticality: 'high' },
    },
    {
      component_id: 'CMP-M006-BLADES', machine_id: 'M006', model_id: '3D-M006',
      component_name: 'High-Pressure Compressor & Turbine Blades', component_type: 'Impellers',
      parent_component_id: 'CMP-M006-ROTOR', mesh_identifier: 'turbine_blades',
      spatial_coordinates: { x: -0.25, y: 1.05, z: 0 }, explode_vector: { x: -0.95, y: 0.3, z: 0 },
      health_status: 'healthy', associated_sensor_ids: ['SEN-M006-RPM'],
      metadata: { material_spec: 'Single-Crystal Nickel Superalloy', service_interval_hours: 16000, criticality: 'high' },
    },
    {
      component_id: 'CMP-M006-BEARING', machine_id: 'M006', model_id: '3D-M006',
      component_name: 'Tilting-Pad Thrust & Journal Bearing', component_type: 'Bearings',
      parent_component_id: 'CMP-M006-ROTOR', mesh_identifier: 'turbine_bearing',
      spatial_coordinates: { x: 1.05, y: 1.05, z: 0 }, explode_vector: { x: 1.5, y: 0.3, z: 0.5 },
      health_status: 'healthy', associated_sensor_ids: [],
      metadata: { material_spec: 'Babbitt-Lined Steel Pads', service_interval_hours: 18000, criticality: 'high' },
    },
    // Robotic Arm M007
    {
      component_id: 'CMP-M007-BASE', machine_id: 'M007', model_id: '3D-M007',
      component_name: 'J1 Rotating Pedestal Base', component_type: 'Bearings',
      parent_component_id: null, mesh_identifier: 'robot_base',
      spatial_coordinates: { x: 0, y: 0.35, z: 0 }, explode_vector: { x: 0, y: -0.4, z: 0 },
      health_status: 'healthy', associated_sensor_ids: [],
      metadata: { material_spec: 'Crossed-Roller Slewing Ring', service_interval_hours: 20000, criticality: 'medium' },
    },
    {
      component_id: 'CMP-M007-J2-ACTUATOR', machine_id: 'M007', model_id: '3D-M007',
      component_name: 'J2 Main Shoulder Servo & Reducer', component_type: 'Gearboxes',
      parent_component_id: 'CMP-M007-BASE', mesh_identifier: 'robot_j2_joint',
      spatial_coordinates: { x: 0, y: 0.85, z: 0 }, explode_vector: { x: -0.6, y: 0.35, z: 0.6 },
      health_status: 'healthy', associated_sensor_ids: ['SEN-M007-CURR'],
      metadata: { material_spec: 'RV Cycloidal Reducer + AC Servo', service_interval_hours: 12000, criticality: 'high' },
    },
    {
      component_id: 'CMP-M007-ARM-LINK', machine_id: 'M007', model_id: '3D-M007',
      component_name: 'Upper & Forearm Structural Links', component_type: 'Shafts',
      parent_component_id: 'CMP-M007-J2-ACTUATOR', mesh_identifier: 'robot_arm_links',
      spatial_coordinates: { x: 0.35, y: 1.55, z: 0 }, explode_vector: { x: 0.7, y: 0.8, z: 0 },
      health_status: 'healthy', associated_sensor_ids: [],
      metadata: { material_spec: 'Cast Aluminum Alloy Arm', service_interval_hours: 35000, criticality: 'medium' },
    },
    {
      component_id: 'CMP-M007-WRIST', machine_id: 'M007', model_id: '3D-M007',
      component_name: '3-Axis End-Effector Wrist', component_type: 'Couplings',
      parent_component_id: 'CMP-M007-ARM-LINK', mesh_identifier: 'robot_wrist',
      spatial_coordinates: { x: 1.15, y: 1.65, z: 0 }, explode_vector: { x: 1.6, y: 0.5, z: 0 },
      health_status: 'healthy', associated_sensor_ids: [],
      metadata: { material_spec: 'ISO 9409-1-A125 Tool Flange', service_interval_hours: 15000, criticality: 'high' },
    },
    // Hydraulic M008
    {
      component_id: 'CMP-M008-TANK', machine_id: 'M008', model_id: '3D-M008',
      component_name: 'Hydraulic Reservoir & Manifold Block', component_type: 'Pump casings',
      parent_component_id: null, mesh_identifier: 'hydraulic_reservoir',
      spatial_coordinates: { x: -0.45, y: 0.5, z: 0 }, explode_vector: { x: -0.9, y: -0.3, z: 0 },
      health_status: 'healthy', associated_sensor_ids: [],
      metadata: { material_spec: 'Welded Carbon Steel / 250L', service_interval_hours: 25000, criticality: 'medium' },
    },
    {
      component_id: 'CMP-M008-CYLINDER', machine_id: 'M008', model_id: '3D-M008',
      component_name: 'Double-Acting Hydraulic Cylinder', component_type: 'Hydraulic cylinders',
      parent_component_id: null, mesh_identifier: 'hydraulic_cylinder',
      spatial_coordinates: { x: 0.75, y: 1.1, z: 0 }, explode_vector: { x: 1.2, y: 0.7, z: 0 },
      health_status: 'healthy', associated_sensor_ids: ['SEN-M008-PRES'],
      metadata: { material_spec: 'Chrome-Plated Rod / Viton Seals', service_interval_hours: 10000, criticality: 'high' },
    },
    {
      component_id: 'CMP-M008-VALVE', machine_id: 'M008', model_id: '3D-M008',
      component_name: 'Proportional Directional Spool Valve', component_type: 'Valves',
      parent_component_id: 'CMP-M008-TANK', mesh_identifier: 'hydraulic_valve',
      spatial_coordinates: { x: 0.1, y: 1.12, z: 0.35 }, explode_vector: { x: 0.1, y: 1.1, z: 0.8 },
      health_status: 'healthy', associated_sensor_ids: ['SEN-M008-PRES'],
      metadata: { material_spec: 'Precision Spool / Solenoid Valve', service_interval_hours: 9000, criticality: 'high' },
    },
    {
      component_id: 'CMP-M008-MOTOR', machine_id: 'M008', model_id: '3D-M008',
      component_name: 'Axial Piston Pump Drive Motor', component_type: 'Motors',
      parent_component_id: 'CMP-M008-TANK', mesh_identifier: 'hydraulic_motor',
      spatial_coordinates: { x: -0.45, y: 1.2, z: 0 }, explode_vector: { x: -0.6, y: 1.2, z: 0 },
      health_status: 'healthy', associated_sensor_ids: [],
      metadata: { material_spec: '45kW Hydraulic Drive Motor', service_interval_hours: 20000, criticality: 'high' },
    },
  ];

  return { machines, sensors: extraSensors, models3d, components };
}
