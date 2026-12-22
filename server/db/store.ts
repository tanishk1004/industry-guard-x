import fs from 'fs';
import path from 'path';
import {
  DatabaseSchema,
  MachineRecord,
  MachineComponentRecord,
  Machine3DModelRecord,
  DatasetRecord,
  ModelRegistryRecord,
  VRTrainingScenario,
  SensorConfig,
  SensorReadingRecord,
  AuditLogRecord,
} from '../types.ts';
import {
  build28DatasetSources,
  buildExtendedCatalogDatasets,
  buildExtendedUniversalMachines,
} from './universalRegistry.ts';
import { buildSevenPromptMachines } from './garmentMachines.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'industrial_guard_x.json');
export const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');

export const VR_TRAINING_SCENARIOS: VRTrainingScenario[] = [
  {
    scenario_id: 'TRN-BRG-01',
    title: 'Bearing Inspection & Acoustic-Vibration Correlation',
    machine_id: 'M001',
    target_component_id: 'CMP-M001-DE-BEARING',
    learning_objective: 'Identify early drive-end bearing degradation using 3D X-ray inspection and multi-sensor evidence.',
    starting_condition: 'M001 running at 1,472 RPM with elevated 6.8 mm/s RMS vibration and 78.4 °C bearing housing temperature (Simulated Scenario).',
    suspected_problem: 'Suspected inner-race bearing fatigue on drive-end SKF 6314 assembly.',
    safety_reminders: [
      'Educational simulation only. Never inspect rotating machinery without full Lockout/Tagout (LOTO) isolation.',
      'Verify zero energy state and thermal cooldown before physical bearing housing contact.',
      'Only qualified maintenance personnel may execute physical electrical or mechanical work orders.',
    ],
    steps: [
      { step_id: 's1', instruction: 'Select Machine M001 (Electric Motor) in the 3D Explorer.', required_action: 'select_machine', expected_value: 'M001' },
      { step_id: 's2', instruction: 'Locate and select the Drive-End Bearing component (CMP-M001-DE-BEARING).', required_action: 'select_component', expected_value: 'CMP-M001-DE-BEARING' },
      { step_id: 's3', instruction: 'Enable Exploded View to inspect internal bearing seating between rotor shaft and housing.', required_action: 'toggle_exploded' },
      { step_id: 's4', instruction: 'Review vibration FFT and acoustic evidence in the Component Inspection panel.', required_action: 'review_evidence' },
      { step_id: 's5', instruction: 'Select the safest, evidence-backed maintenance decision.', required_action: 'choose_decision' },
      { step_id: 's6', instruction: 'Acknowledge LOTO and site safety controls.', required_action: 'ack_safety' },
    ],
    decision_options: [
      { id: 'opt_ignore', label: 'Continue running at 100% load without inspection', is_correct: false, feedback: 'Incorrect. Elevated BPFI harmonics and temperature delta indicate progressive wear requiring planned intervention.' },
      { id: 'opt_schedule_loto', label: 'Schedule LOTO inspection, acoustic/vibration re-check, and bearing lubrication/replacement', is_correct: true, feedback: 'Correct. Controlled inspection under LOTO balances uptime with preventing catastrophic seizure.' },
      { id: 'opt_live_grease', label: 'Open guard and apply grease while shaft rotates at 1,472 RPM', is_correct: false, feedback: 'Unsafe. Never open guards or service rotating couplings/bearings without LOTO isolation.' },
    ],
  },
  {
    scenario_id: 'TRN-TEMP-02',
    title: 'Motor Overheating Investigation',
    machine_id: 'M001',
    target_component_id: 'CMP-M001-STATOR',
    learning_objective: 'Diagnose stator winding thermal rise caused by restricted cooling airflow.',
    starting_condition: 'Stator core temperature rising steadily above 88 °C while fan current remains nominal (Simulated Scenario).',
    suspected_problem: 'Blocked cooling fan shroud or stator insulation thermal stress.',
    safety_reminders: [
      'Do not touch hot stator housing; wear thermal-rated PPE after LOTO isolation.',
      'Verify Megger insulation resistance only after electrical isolation and zero-voltage verification.',
    ],
    steps: [
      { step_id: 's1', instruction: 'Select Machine M001 (Electric Motor).', required_action: 'select_machine', expected_value: 'M001' },
      { step_id: 's2', instruction: 'Select the Stator Core Assembly (CMP-M001-STATOR).', required_action: 'select_component', expected_value: 'CMP-M001-STATOR' },
      { step_id: 's3', instruction: 'Toggle Exploded View to inspect cooling airflow path from Fan Shroud over Stator fins.', required_action: 'toggle_exploded' },
      { step_id: 's4', instruction: 'Review thermal and current telemetry.', required_action: 'review_evidence' },
      { step_id: 's5', instruction: 'Select the appropriate engineering decision.', required_action: 'choose_decision' },
      { step_id: 's6', instruction: 'Acknowledge LOTO and thermal safety controls.', required_action: 'ack_safety' },
    ],
    decision_options: [
      { id: 'opt_clean_loto', label: 'Schedule controlled LOTO shutdown, clear cooling shroud, and inspect stator insulation', is_correct: true, feedback: 'Correct. Restoring airflow and checking winding resistance prevents thermal insulation breakdown.' },
      { id: 'opt_overvolt', label: 'Increase supply voltage to boost fan speed', is_correct: false, feedback: 'Incorrect. Overvoltage increases core losses and accelerates winding failure.' },
    ],
  },
  {
    scenario_id: 'TRN-ALIGN-03',
    title: 'Shaft Misalignment Investigation',
    machine_id: 'M001',
    target_component_id: 'CMP-M001-COUPLING',
    learning_objective: 'Distinguish shaft coupling misalignment (2X RPM axial vibration) from bearing raceway faults.',
    starting_condition: 'Elevated 2X rotational frequency vibration across coupling interface (Simulated Scenario).',
    suspected_problem: 'Angular/parallel coupling misalignment between M001 drive shaft and driven load.',
    safety_reminders: [
      'Always lock out motor starter and install coupling guard before returning equipment to service.',
    ],
    steps: [
      { step_id: 's1', instruction: 'Select Machine M001.', required_action: 'select_machine', expected_value: 'M001' },
      { step_id: 's2', instruction: 'Select the Shaft Coupling (CMP-M001-COUPLING).', required_action: 'select_component', expected_value: 'CMP-M001-COUPLING' },
      { step_id: 's3', instruction: 'Inspect exploded shaft-to-coupling alignment.', required_action: 'toggle_exploded' },
      { step_id: 's4', instruction: 'Review harmonic spectrum.', required_action: 'review_evidence' },
      { step_id: 's5', instruction: 'Choose corrective maintenance plan.', required_action: 'choose_decision' },
      { step_id: 's6', instruction: 'Acknowledge LOTO safety checklist.', required_action: 'ack_safety' },
    ],
    decision_options: [
      { id: 'opt_laser', label: 'Isolate under LOTO and perform laser shaft alignment + elastomer element check', is_correct: true, feedback: 'Correct. Laser alignment eliminates 2X axial load and protects both DE bearing and seal.' },
      { id: 'opt_weld', label: 'Weld coupling hubs together permanently', is_correct: false, feedback: 'Incorrect. Rigidly welding removes compliance and fractures the drive shaft.' },
    ],
  },
  {
    scenario_id: 'TRN-PUMP-04',
    title: 'Centrifugal Pump Cavitation & Seal Inspection',
    machine_id: 'M002',
    target_component_id: 'CMP-M002-SEAL',
    learning_objective: 'Inspect mechanical seal wear and impeller cavitation signatures on M002 Centrifugal Pump.',
    starting_condition: 'Suction pressure drop with high-frequency acoustic crackling and seal seepage warning (Simulated Scenario).',
    suspected_problem: 'Mechanical seal face wear secondary to low suction NPSH cavitation.',
    safety_reminders: [
      'Close suction/discharge isolation valves and depressurize pump casing before seal inspection.',
    ],
    steps: [
      { step_id: 's1', instruction: 'Select Machine M002 (Centrifugal Process Pump).', required_action: 'select_machine', expected_value: 'M002' },
      { step_id: 's2', instruction: 'Select Mechanical Seal Assembly (CMP-M002-SEAL).', required_action: 'select_component', expected_value: 'CMP-M002-SEAL' },
      { step_id: 's3', instruction: 'Toggle Exploded View to view impeller, casing, and seal arrangement.', required_action: 'toggle_exploded' },
      { step_id: 's4', instruction: 'Review pressure & acoustic evidence.', required_action: 'review_evidence' },
      { step_id: 's5', instruction: 'Select corrective action.', required_action: 'choose_decision' },
      { step_id: 's6', instruction: 'Acknowledge hydraulic isolation & LOTO.', required_action: 'ack_safety' },
    ],
    decision_options: [
      { id: 'opt_pump_fix', label: 'Isolate valves + LOTO, inspect suction strainer for blockage, and verify mechanical seal flush', is_correct: true, feedback: 'Correct. Addressing suction NPSH stops cavitation and protects the mechanical seal faces.' },
      { id: 'opt_throttle_suction', label: 'Partially close suction valve to increase velocity', is_correct: false, feedback: 'Incorrect. Throttling suction reduces NPSHa and worsens cavitation.' },
    ],
  },
  {
    scenario_id: 'TRN-CONV-05',
    title: 'Conveyor Gearbox & Roller Bearing Inspection',
    machine_id: 'M003',
    target_component_id: 'CMP-M003-GEARBOX',
    learning_objective: 'Evaluate gearbox thermal rise and belt tracking load on M003 Conveyor System.',
    starting_condition: 'Drive motor current +18% above baseline with gearbox oil sump temperature warning (Simulated Scenario).',
    suspected_problem: 'Gearbox lubrication degradation or seized idler roller creating drag.',
    safety_reminders: [
      'Pull emergency stop cord, apply LOTO on drive motor starter, and verify zero belt tension movement.',
    ],
    steps: [
      { step_id: 's1', instruction: 'Select Machine M003 (Conveyor System).', required_action: 'select_machine', expected_value: 'M003' },
      { step_id: 's2', instruction: 'Select Helical Gearbox Housing (CMP-M003-GEARBOX).', required_action: 'select_component', expected_value: 'CMP-M003-GEARBOX' },
      { step_id: 's3', instruction: 'Use Exploded View to inspect drive pulley, gearbox, and roller bearings.', required_action: 'toggle_exploded' },
      { step_id: 's4', instruction: 'Review current and thermal trends.', required_action: 'review_evidence' },
      { step_id: 's5', instruction: 'Select safest intervention.', required_action: 'choose_decision' },
      { step_id: 's6', instruction: 'Acknowledge conveyor LOTO safety controls.', required_action: 'ack_safety' },
    ],
    decision_options: [
      { id: 'opt_conv_fix', label: 'Apply LOTO, sample gearbox lubricant, and spin-test idler roller bearings', is_correct: true, feedback: 'Correct. Checking both oil condition and idler drag isolates mechanical vs lubrication faults.' },
      { id: 'opt_conv_bypass', label: 'Bypass overload relay to keep line running', is_correct: false, feedback: 'Dangerous. Bypassing thermal overload protection risks motor burnout and fire.' },
    ],
  },
  {
    scenario_id: 'TRN-ESCALATE-06',
    title: 'Safe Shutdown & Engineering Escalation Simulation',
    machine_id: 'M001',
    target_component_id: 'CMP-M001-ROTOR',
    learning_objective: 'Execute structured escalation when multimodal agents show conflicting high-severity evidence.',
    starting_condition: 'Combined high vibration, elevated stator temp, and acoustic anomaly with high model uncertainty (Simulated Scenario).',
    suspected_problem: 'Potential rotor bar / bearing compound fault requiring senior reliability engineer review.',
    safety_reminders: [
      'Follow plant emergency stop hierarchy; never override human-approval gates.',
    ],
    steps: [
      { step_id: 's1', instruction: 'Select Machine M001.', required_action: 'select_machine', expected_value: 'M001' },
      { step_id: 's2', instruction: 'Select Rotor Assembly (CMP-M001-ROTOR).', required_action: 'select_component', expected_value: 'CMP-M001-ROTOR' },
      { step_id: 's3', instruction: 'Inspect exploded motor internals.', required_action: 'toggle_exploded' },
      { step_id: 's4', instruction: 'Review contradictory/multi-modal evidence.', required_action: 'review_evidence' },
      { step_id: 's5', instruction: 'Choose appropriate escalation protocol.', required_action: 'choose_decision' },
      { step_id: 's6', instruction: 'Acknowledge LOTO & escalation governance.', required_action: 'ack_safety' },
    ],
    decision_options: [
      { id: 'opt_escalate', label: 'Initiate controlled ramp-down, apply LOTO, and escalate incident to Lead Reliability Engineer', is_correct: true, feedback: 'Correct. Controlled shutdown with human sign-off prevents secondary rotor-stator rub damage.' },
      { id: 'opt_auto_restart', label: 'Clear alarm and issue remote auto-restart command', is_correct: false, feedback: 'Incorrect. Unverified remote restart violates safety protocol and risks severe equipment failure.' },
    ],
  },
];

function buildInitialDatasets(): DatasetRecord[] {
  return [
    {
      dataset_id: 'DS-MIMII',
      name: 'MIMII Industrial Sound Dataset (+ MIMII DUE)',
      short_name: 'MIMII Sound',
      official_source: 'https://zenodo.org/records/3384388',
      secondary_source: 'https://zenodo.org/records/4740355',
      modality: 'audio',
      verified_samples_label: '18,000+ WAV clips (valves, pumps, fans, slide rails; normal & abnormal)',
      ingested_samples: 0,
      file_formats: ['WAV', 'CSV (MFCC/Log-Mel features)'],
      dataset_status: 'registered',
      download_status: 'manual_upload_required',
      preprocessing_status: 'pending',
      training_status: 'pending',
      evaluation_status: 'pending',
      licence: 'CC BY-NC-SA 4.0 (Research / Non-Commercial)',
      non_commercial_only: true,
      is_synthetic: false,
      limitations_note: 'Large multi-GB archive on Zenodo. Upload WAV clips or extracted spectral CSV batches for live preprocessing and model evaluation. Supports MIMII DUE domain-shift check.',
      version: '1.0 / DUE-2021',
      preprocessing_config: { target_sample_rate_hz: 16000, n_mels: 64, n_mfcc: 20, frame_ms: 32 },
      training_config: { model: 'Spectral-Autoencoder + RandomForest', domain_shift_eval: true },
    },
    {
      dataset_id: 'DS-CWRU',
      name: 'CWRU Bearing Vibration Dataset',
      short_name: 'CWRU Bearing',
      official_source: 'https://engineering.case.edu/bearingdatacenter',
      modality: 'vibration',
      verified_samples_label: '12 kHz & 48 kHz Drive/Fan-End accelerometer recordings (Healthy, Inner, Outer, Ball)',
      ingested_samples: 0,
      file_formats: ['MAT', 'CSV'],
      dataset_status: 'registered',
      download_status: 'manual_upload_required',
      preprocessing_status: 'pending',
      training_status: 'pending',
      evaluation_status: 'pending',
      licence: 'Case Western Reserve University Open Research Data',
      non_commercial_only: false,
      is_synthetic: false,
      limitations_note: 'Original .mat files require MATLAB-to-CSV export or direct CSV vibration column upload. Fault labels cover Healthy, Inner Race, Outer Race, and Rolling Element.',
      version: '12k/48k-DE-FE',
      preprocessing_config: { window_size: 1024, overlap: 0.5, fft_hann_window: true },
      training_config: { model: 'RandomForest-FFT-Classifier', classes: ['Healthy', 'Inner_Race', 'Outer_Race', 'Ball'] },
    },
    {
      dataset_id: 'DS-PADERBORN',
      name: 'Paderborn University Bearing Dataset',
      short_name: 'Paderborn Multimodal',
      official_source: 'https://mb.uni-paderborn.de/en/kat/research/bearing-datacenter',
      modality: 'multimodal_signal',
      verified_samples_label: 'Synchronised vibration, motor phase current, speed, torque, radial load & temp',
      ingested_samples: 0,
      file_formats: ['MAT', 'CSV'],
      dataset_status: 'registered',
      download_status: 'manual_upload_required',
      preprocessing_status: 'pending',
      training_status: 'pending',
      evaluation_status: 'pending',
      licence: 'Paderborn University KAT Research Licence',
      non_commercial_only: true,
      is_synthetic: false,
      limitations_note: 'Supports cross-signal ablation comparing Vibration-only vs Vibration + Motor Current fusion.',
      version: 'KAT-2016',
      preprocessing_config: { sync_rate_hz: 64000, signals: ['vibration', 'current_a', 'current_b', 'torque', 'temp'] },
      training_config: { model: 'CrossSignal-Fusion-Classifier', ablation: 'vibration_vs_vibration_plus_current' },
    },
    {
      dataset_id: 'DS-MVTEC',
      name: 'MVTec AD & MVTec AD 2 Industrial Inspection',
      short_name: 'MVTec AD',
      official_source: 'https://www.mvtec.com/research-teaching/datasets/mvtec-ad',
      secondary_source: 'https://www.mvtec.com/research-teaching/datasets/mvtec-ad-2',
      modality: 'vision',
      verified_samples_label: '5,354 high-res images across 15 categories (metal nut, screw, cable, grid, transistor, etc.)',
      ingested_samples: 0,
      file_formats: ['PNG', 'JPG', 'TIFF'],
      dataset_status: 'registered',
      download_status: 'manual_upload_required',
      preprocessing_status: 'pending',
      training_status: 'pending',
      evaluation_status: 'pending',
      licence: 'CC BY-NC-SA 4.0 — NON-COMMERCIAL RESEARCH ONLY',
      non_commercial_only: true,
      is_synthetic: false,
      limitations_note: 'Strictly non-commercial under CC BY-NC-SA 4.0. Do not deploy MVTec-trained weights commercially without separate MVTec licensing.',
      version: 'AD-1.0 / AD-2.0',
      preprocessing_config: { image_size: 256, normalize: 'imagenet', anomaly_map: true },
      training_config: { model: 'PatchCore-Embedding / Gemini-Vision-Verifier' },
    },
    {
      dataset_id: 'DS-AI4I',
      name: 'AI4I 2020 Predictive Maintenance Dataset',
      short_name: 'AI4I 2020',
      official_source: 'https://archive.ics.uci.edu/dataset/601/ai4i+2020+predictive+maintenance+dataset',
      modality: 'tabular_telemetry',
      verified_samples_label: '10,000 synthetic records × 14 attributes (Air/Process Temp, RPM, Torque, Tool Wear, 5 failure modes)',
      ingested_samples: 0,
      file_formats: ['CSV'],
      dataset_status: 'registered',
      download_status: 'manual_upload_required',
      preprocessing_status: 'pending',
      training_status: 'pending',
      evaluation_status: 'pending',
      licence: 'CC BY 4.0 (UCI Machine Learning Repository)',
      non_commercial_only: false,
      is_synthetic: true,
      limitations_note: 'SYNTHETIC BENCHMARK DATASET: Useful for structured predictive-maintenance modelling and SHAP-style feature attribution, NOT proof of real-time multimodal plant performance.',
      version: 'UCI-601',
      preprocessing_config: { features: ['air_temp_k', 'process_temp_k', 'rpm', 'torque_nm', 'tool_wear_min', 'temp_diff_k', 'power_w'], target: 'machine_failure' },
      training_config: { models: ['RandomForest', 'LogisticRegression', 'IsolationForest'], train_test_split: 0.8 },
    },
    {
      dataset_id: 'DS-NASA',
      name: 'NASA Prognostics Data Repository (IMS / PRONOSTIA / C-MAPSS / Milling)',
      short_name: 'NASA PCoE',
      official_source: 'https://www.nasa.gov/intelligent-systems-division/discovery-and-systems-health/pcoe/pcoe-data-set-repository/',
      modality: 'time_series_rul',
      verified_samples_label: 'Run-to-failure sequences (IMS Bearings, FEMTO/PRONOSTIA, C-MAPSS Turbofan, Milling)',
      ingested_samples: 0,
      file_formats: ['CSV', 'TXT'],
      dataset_status: 'registered',
      download_status: 'manual_upload_required',
      preprocessing_status: 'pending',
      training_status: 'pending',
      evaluation_status: 'pending',
      licence: 'NASA Open Data Policy (Public Domain)',
      non_commercial_only: false,
      is_synthetic: false,
      limitations_note: 'RUL estimation is enabled ONLY when a validated run-to-failure target column is present for a matching machine family. Unrelated machine types are never merged.',
      version: 'PCoE-RUL-v1',
      preprocessing_config: { sequence_window: 30, separate_by_machine_family: true },
      training_config: { model: 'Sequence-Degradation-Regressor', require_validated_rul_target: true },
    },
  ];
}

function buildInitialModels(): ModelRegistryRecord[] {
  return [
    {
      model_id: 'MDL-AI4I-RF',
      dataset_id: 'DS-AI4I',
      model_name: 'AI4I Random Forest Failure Classifier',
      algorithm: 'Random Forest',
      modality: 'tabular_telemetry',
      version: '1.0.0-untrained',
      status: 'untrained',
      trained_on_samples: 0,
      feature_names: ['air_temp_k', 'process_temp_k', 'rpm', 'torque_nm', 'tool_wear_min', 'temp_diff_k'],
      is_synthetic_data: true,
      created_at: new Date().toISOString(),
    },
    {
      model_id: 'MDL-AI4I-LR',
      dataset_id: 'DS-AI4I',
      model_name: 'AI4I Logistic Regression Baseline',
      algorithm: 'Logistic Regression',
      modality: 'tabular_telemetry',
      version: '1.0.0-untrained',
      status: 'untrained',
      trained_on_samples: 0,
      feature_names: ['air_temp_k', 'process_temp_k', 'rpm', 'torque_nm', 'tool_wear_min'],
      is_synthetic_data: true,
      created_at: new Date().toISOString(),
    },
    {
      model_id: 'MDL-CWRU-RF',
      dataset_id: 'DS-CWRU',
      model_name: 'CWRU Spectral Bearing Fault Classifier',
      algorithm: 'Random Forest (FFT Features)',
      modality: 'vibration',
      version: '1.0.0-untrained',
      status: 'untrained',
      trained_on_samples: 0,
      feature_names: ['rms', 'kurtosis', 'crest_factor', 'peak_freq_hz', 'bpfi_energy', 'bpfo_energy'],
      is_synthetic_data: false,
      created_at: new Date().toISOString(),
    },
    {
      model_id: 'MDL-MIMII-ISO',
      dataset_id: 'DS-MIMII',
      model_name: 'MIMII Acoustic Isolation Anomaly Scorer',
      algorithm: 'Isolation Forest (Log-Mel/MFCC)',
      modality: 'audio',
      version: '1.0.0-untrained',
      status: 'untrained',
      trained_on_samples: 0,
      feature_names: ['spectral_centroid', 'zcr', 'spectral_flatness', 'low_band_energy', 'high_band_energy'],
      is_synthetic_data: false,
      created_at: new Date().toISOString(),
    },
  ];
}

function buildInitial3DModelsAndComponents(): {
  models: Machine3DModelRecord[];
  components: MachineComponentRecord[];
} {
  const now = new Date().toISOString();
  const models: Machine3DModelRecord[] = [
    {
      model_id: '3D-M001',
      machine_id: 'M001',
      model_name: '150kW Induction Electric Motor Digital Twin',
      model_format: 'procedural_threejs_mesh',
      asset_url: 'procedural://m001-electric-motor',
      component_registry: [
        'CMP-M001-HOUSING', 'CMP-M001-STATOR', 'CMP-M001-ROTOR', 'CMP-M001-SHAFT',
        'CMP-M001-DE-BEARING', 'CMP-M001-NDE-BEARING', 'CMP-M001-FAN', 'CMP-M001-FAN-COVER',
        'CMP-M001-TERMINAL-BOX', 'CMP-M001-BASE', 'CMP-M001-COUPLING',
      ],
      model_version: '2.1.0',
      asset_source: 'INDUSTRIAL-GUARD X Procedural Engineering Twin (Simplified CAD Asset)',
      licence: 'Project-Created Procedural Asset (Apache-2.0)',
      model_status: 'active',
      created_at: now,
    },
    {
      model_id: '3D-M002',
      machine_id: 'M002',
      model_name: 'Centrifugal Process Pump Digital Twin',
      model_format: 'procedural_threejs_mesh',
      asset_url: 'procedural://m002-centrifugal-pump',
      component_registry: [
        'CMP-M002-CASING', 'CMP-M002-IMPELLER', 'CMP-M002-SHAFT', 'CMP-M002-DE-BEARING',
        'CMP-M002-NDE-BEARING', 'CMP-M002-SEAL', 'CMP-M002-SUCTION', 'CMP-M002-DISCHARGE',
        'CMP-M002-COUPLING', 'CMP-M002-BASE',
      ],
      model_version: '2.1.0',
      asset_source: 'INDUSTRIAL-GUARD X Procedural Engineering Twin (Simplified CAD Asset)',
      licence: 'Project-Created Procedural Asset (Apache-2.0)',
      model_status: 'active',
      created_at: now,
    },
    {
      model_id: '3D-M003',
      machine_id: 'M003',
      model_name: 'Heavy-Duty Belt Conveyor System Digital Twin',
      model_format: 'procedural_threejs_mesh',
      asset_url: 'procedural://m003-conveyor-system',
      component_registry: [
        'CMP-M003-BELT', 'CMP-M003-DRIVE-MOTOR', 'CMP-M003-DRIVE-PULLEY',
        'CMP-M003-IDLERS', 'CMP-M003-BEARINGS', 'CMP-M003-GEARBOX', 'CMP-M003-FRAME',
      ],
      model_version: '2.1.0',
      asset_source: 'INDUSTRIAL-GUARD X Procedural Engineering Twin (Simplified CAD Asset)',
      licence: 'Project-Created Procedural Asset (Apache-2.0)',
      model_status: 'active',
      created_at: now,
    },
  ];

  const components: MachineComponentRecord[] = [
    // M001 Electric Motor (11 selectable components)
    {
      component_id: 'CMP-M001-HOUSING', machine_id: 'M001', model_id: '3D-M001',
      component_name: 'Ribbed Cast-Iron Housing & Frame', component_type: 'enclosure',
      parent_component_id: null, mesh_identifier: 'housing_frame',
      spatial_coordinates: { x: 0, y: 1.05, z: 0 }, explode_vector: { x: 0, y: 1.35, z: 0 },
      health_status: 'healthy', associated_sensor_ids: ['SEN-M001-TEMP'],
      metadata: { material_spec: 'EN-GJL-250 Cast Iron', service_interval_hours: 20000, criticality: 'medium' },
    },
    {
      component_id: 'CMP-M001-STATOR', machine_id: 'M001', model_id: '3D-M001',
      component_name: 'Stator Core & Copper Windings', component_type: 'electromagnetic',
      parent_component_id: 'CMP-M001-HOUSING', mesh_identifier: 'stator_core',
      spatial_coordinates: { x: 0, y: 1.05, z: 0 }, explode_vector: { x: 0, y: 0.55, z: -0.95 },
      health_status: 'healthy', associated_sensor_ids: ['SEN-M001-TEMP', 'SEN-M001-CURR'],
      metadata: { material_spec: 'Laminated Silicon Steel / Class-F Copper', service_interval_hours: 15000, criticality: 'high' },
    },
    {
      component_id: 'CMP-M001-ROTOR', machine_id: 'M001', model_id: '3D-M001',
      component_name: 'Squirrel-Cage Rotor Assembly', component_type: 'rotating',
      parent_component_id: 'CMP-M001-SHAFT', mesh_identifier: 'rotor_assembly',
      spatial_coordinates: { x: 0, y: 1.05, z: 0 }, explode_vector: { x: 0, y: 0.15, z: 0 },
      health_status: 'healthy', associated_sensor_ids: ['SEN-M001-RPM', 'SEN-M001-CURR'],
      metadata: { material_spec: 'Die-Cast Aluminum / Electrical Steel', service_interval_hours: 25000, criticality: 'high' },
    },
    {
      component_id: 'CMP-M001-SHAFT', machine_id: 'M001', model_id: '3D-M001',
      component_name: 'Main Alloy Steel Drive Shaft', component_type: 'rotating',
      parent_component_id: null, mesh_identifier: 'drive_shaft',
      spatial_coordinates: { x: 0.1, y: 1.05, z: 0 }, explode_vector: { x: 0.75, y: 0, z: 0 },
      health_status: 'healthy', associated_sensor_ids: ['SEN-M001-RPM', 'SEN-M001-VIB'],
      metadata: { material_spec: '42CrMo4 Hardened Steel', service_interval_hours: 30000, criticality: 'high' },
    },
    {
      component_id: 'CMP-M001-DE-BEARING', machine_id: 'M001', model_id: '3D-M001',
      component_name: 'Drive-End Ball Bearing (SKF 6314)', component_type: 'bearing',
      parent_component_id: 'CMP-M001-SHAFT', mesh_identifier: 'de_bearing',
      spatial_coordinates: { x: 0.92, y: 1.05, z: 0 }, explode_vector: { x: 1.25, y: 0.25, z: 0.55 },
      health_status: 'healthy', associated_sensor_ids: ['SEN-M001-VIB', 'SEN-M001-TEMP', 'SEN-M001-AUD'],
      metadata: { material_spec: '100Cr6 Bearing Steel', service_interval_hours: 8000, criticality: 'high' },
    },
    {
      component_id: 'CMP-M001-NDE-BEARING', machine_id: 'M001', model_id: '3D-M001',
      component_name: 'Non-Drive-End Bearing (SKF 6312)', component_type: 'bearing',
      parent_component_id: 'CMP-M001-SHAFT', mesh_identifier: 'nde_bearing',
      spatial_coordinates: { x: -0.92, y: 1.05, z: 0 }, explode_vector: { x: -1.1, y: 0.25, z: 0.55 },
      health_status: 'healthy', associated_sensor_ids: ['SEN-M001-VIB'],
      metadata: { material_spec: '100Cr6 Bearing Steel', service_interval_hours: 10000, criticality: 'medium' },
    },
    {
      component_id: 'CMP-M001-FAN', machine_id: 'M001', model_id: '3D-M001',
      component_name: 'Bi-Directional Cooling Impeller Fan', component_type: 'cooling',
      parent_component_id: 'CMP-M001-SHAFT', mesh_identifier: 'cooling_fan',
      spatial_coordinates: { x: -1.25, y: 1.05, z: 0 }, explode_vector: { x: -1.65, y: 0, z: 0 },
      health_status: 'healthy', associated_sensor_ids: ['SEN-M001-AUD', 'SEN-M001-TEMP'],
      metadata: { material_spec: 'Glass-Reinforced Polyamide', service_interval_hours: 16000, criticality: 'low' },
    },
    {
      component_id: 'CMP-M001-FAN-COVER', machine_id: 'M001', model_id: '3D-M001',
      component_name: 'Perforated Fan Shroud Cover', component_type: 'enclosure',
      parent_component_id: 'CMP-M001-HOUSING', mesh_identifier: 'fan_shroud',
      spatial_coordinates: { x: -1.32, y: 1.05, z: 0 }, explode_vector: { x: -2.25, y: 0, z: 0 },
      health_status: 'healthy', associated_sensor_ids: [],
      metadata: { material_spec: 'Powder-Coated Sheet Steel', service_interval_hours: 30000, criticality: 'low' },
    },
    {
      component_id: 'CMP-M001-TERMINAL-BOX', machine_id: 'M001', model_id: '3D-M001',
      component_name: '3-Phase Power Terminal Box', component_type: 'electrical',
      parent_component_id: 'CMP-M001-HOUSING', mesh_identifier: 'terminal_box',
      spatial_coordinates: { x: 0.1, y: 1.92, z: 0.35 }, explode_vector: { x: 0.1, y: 2.05, z: 0.85 },
      health_status: 'healthy', associated_sensor_ids: ['SEN-M001-CURR'],
      metadata: { material_spec: 'IP65 Die-Cast Aluminum', service_interval_hours: 20000, criticality: 'medium' },
    },
    {
      component_id: 'CMP-M001-BASE', machine_id: 'M001', model_id: '3D-M001',
      component_name: 'Machined Mounting Base & Feet', component_type: 'structural',
      parent_component_id: null, mesh_identifier: 'mounting_base',
      spatial_coordinates: { x: 0, y: 0.16, z: 0 }, explode_vector: { x: 0, y: -0.55, z: 0 },
      health_status: 'healthy', associated_sensor_ids: [],
      metadata: { material_spec: 'Cast Iron / Grade 8.8 Anchor Bolts', service_interval_hours: 40000, criticality: 'low' },
    },
    {
      component_id: 'CMP-M001-COUPLING', machine_id: 'M001', model_id: '3D-M001',
      component_name: 'Jaw-Type Flexible Shaft Coupling', component_type: 'transmission',
      parent_component_id: 'CMP-M001-SHAFT', mesh_identifier: 'shaft_coupling',
      spatial_coordinates: { x: 1.5, y: 1.05, z: 0 }, explode_vector: { x: 2.15, y: 0, z: 0 },
      health_status: 'healthy', associated_sensor_ids: ['SEN-M001-VIB'],
      metadata: { material_spec: 'Sintered Steel / Polyurethane Spider', service_interval_hours: 10000, criticality: 'high' },
    },

    // M002 Centrifugal Pump (10 selectable components)
    {
      component_id: 'CMP-M002-CASING', machine_id: 'M002', model_id: '3D-M002',
      component_name: 'Volute Pump Casing', component_type: 'enclosure',
      parent_component_id: null, mesh_identifier: 'pump_casing',
      spatial_coordinates: { x: -0.55, y: 0.95, z: 0 }, explode_vector: { x: -0.95, y: 0.75, z: 0.75 },
      health_status: 'healthy', associated_sensor_ids: ['SEN-M002-PRES', 'SEN-M002-TEMP'],
      metadata: { material_spec: 'CF8M Duplex Stainless Steel', service_interval_hours: 25000, criticality: 'high' },
    },
    {
      component_id: 'CMP-M002-IMPELLER', machine_id: 'M002', model_id: '3D-M002',
      component_name: 'Closed Radial Impeller Wheel', component_type: 'rotating',
      parent_component_id: 'CMP-M002-SHAFT', mesh_identifier: 'impeller_wheel',
      spatial_coordinates: { x: -0.55, y: 0.95, z: 0 }, explode_vector: { x: -1.15, y: 0.15, z: 0 },
      health_status: 'healthy', associated_sensor_ids: ['SEN-M002-PRES', 'SEN-M002-VIB'],
      metadata: { material_spec: '316L Investment Cast Steel', service_interval_hours: 12000, criticality: 'high' },
    },
    {
      component_id: 'CMP-M002-SHAFT', machine_id: 'M002', model_id: '3D-M002',
      component_name: 'Pump Drive Shaft', component_type: 'rotating',
      parent_component_id: null, mesh_identifier: 'pump_shaft',
      spatial_coordinates: { x: 0.25, y: 0.95, z: 0 }, explode_vector: { x: 0.45, y: 0, z: 0 },
      health_status: 'healthy', associated_sensor_ids: ['SEN-M002-RPM'],
      metadata: { material_spec: '17-4PH Stainless Steel', service_interval_hours: 25000, criticality: 'high' },
    },
    {
      component_id: 'CMP-M002-DE-BEARING', machine_id: 'M002', model_id: '3D-M002',
      component_name: 'Pump Drive-End Bearing', component_type: 'bearing',
      parent_component_id: 'CMP-M002-SHAFT', mesh_identifier: 'pump_de_bearing',
      spatial_coordinates: { x: 0.85, y: 0.95, z: 0 }, explode_vector: { x: 1.05, y: 0.4, z: 0.45 },
      health_status: 'healthy', associated_sensor_ids: ['SEN-M002-VIB', 'SEN-M002-TEMP'],
      metadata: { material_spec: 'Angular Contact Ball Bearing', service_interval_hours: 9000, criticality: 'high' },
    },
    {
      component_id: 'CMP-M002-NDE-BEARING', machine_id: 'M002', model_id: '3D-M002',
      component_name: 'Pump Inboard Bearing', component_type: 'bearing',
      parent_component_id: 'CMP-M002-SHAFT', mesh_identifier: 'pump_nde_bearing',
      spatial_coordinates: { x: 0.25, y: 0.95, z: 0 }, explode_vector: { x: 0.35, y: 0.4, z: -0.45 },
      health_status: 'healthy', associated_sensor_ids: ['SEN-M002-VIB'],
      metadata: { material_spec: 'Deep Groove Ball Bearing', service_interval_hours: 10000, criticality: 'medium' },
    },
    {
      component_id: 'CMP-M002-SEAL', machine_id: 'M002', model_id: '3D-M002',
      component_name: 'Cartridge Mechanical Seal', component_type: 'seal',
      parent_component_id: 'CMP-M002-SHAFT', mesh_identifier: 'mechanical_seal',
      spatial_coordinates: { x: -0.1, y: 0.95, z: 0 }, explode_vector: { x: -0.25, y: 0.85, z: 0 },
      health_status: 'healthy', associated_sensor_ids: ['SEN-M002-PRES', 'SEN-M002-TEMP'],
      metadata: { material_spec: 'Silicon Carbide / Viton Elastomer', service_interval_hours: 7500, criticality: 'high' },
    },
    {
      component_id: 'CMP-M002-SUCTION', machine_id: 'M002', model_id: '3D-M002',
      component_name: 'Axial Suction Intake Flange', component_type: 'port',
      parent_component_id: 'CMP-M002-CASING', mesh_identifier: 'suction_port',
      spatial_coordinates: { x: -1.15, y: 0.95, z: 0 }, explode_vector: { x: -1.85, y: 0, z: 0 },
      health_status: 'healthy', associated_sensor_ids: ['SEN-M002-PRES'],
      metadata: { material_spec: 'DN150 PN16 Flange', service_interval_hours: 40000, criticality: 'medium' },
    },
    {
      component_id: 'CMP-M002-DISCHARGE', machine_id: 'M002', model_id: '3D-M002',
      component_name: 'Radial Discharge Outlet Flange', component_type: 'port',
      parent_component_id: 'CMP-M002-CASING', mesh_identifier: 'discharge_port',
      spatial_coordinates: { x: -0.55, y: 1.85, z: 0 }, explode_vector: { x: -0.55, y: 2.15, z: 0 },
      health_status: 'healthy', associated_sensor_ids: ['SEN-M002-PRES'],
      metadata: { material_spec: 'DN125 PN16 Flange', service_interval_hours: 40000, criticality: 'medium' },
    },
    {
      component_id: 'CMP-M002-COUPLING', machine_id: 'M002', model_id: '3D-M002',
      component_name: 'Spacer Shaft Coupling', component_type: 'transmission',
      parent_component_id: 'CMP-M002-SHAFT', mesh_identifier: 'pump_coupling',
      spatial_coordinates: { x: 1.35, y: 0.95, z: 0 }, explode_vector: { x: 1.85, y: 0, z: 0 },
      health_status: 'healthy', associated_sensor_ids: ['SEN-M002-VIB'],
      metadata: { material_spec: 'Balanced Steel Disc Coupling', service_interval_hours: 12000, criticality: 'medium' },
    },
    {
      component_id: 'CMP-M002-BASE', machine_id: 'M002', model_id: '3D-M002',
      component_name: 'Heavy Steel Pump Skid Base', component_type: 'structural',
      parent_component_id: null, mesh_identifier: 'pump_base',
      spatial_coordinates: { x: 0.15, y: 0.16, z: 0 }, explode_vector: { x: 0, y: -0.6, z: 0 },
      health_status: 'healthy', associated_sensor_ids: [],
      metadata: { material_spec: 'Fabricated Channel Steel', service_interval_hours: 50000, criticality: 'low' },
    },

    // M003 Conveyor System (7 selectable components)
    {
      component_id: 'CMP-M003-BELT', machine_id: 'M003', model_id: '3D-M003',
      component_name: 'Multi-Ply Industrial Conveyor Belt', component_type: 'belt',
      parent_component_id: null, mesh_identifier: 'conveyor_belt',
      spatial_coordinates: { x: 0, y: 1.15, z: 0 }, explode_vector: { x: 0, y: 1.15, z: 0 },
      health_status: 'healthy', associated_sensor_ids: ['SEN-M003-RPM'],
      metadata: { material_spec: 'EP400/3 Reinforced Rubber', service_interval_hours: 12000, criticality: 'high' },
    },
    {
      component_id: 'CMP-M003-DRIVE-MOTOR', machine_id: 'M003', model_id: '3D-M003',
      component_name: 'Conveyor Gear-Drive Motor', component_type: 'motor',
      parent_component_id: 'CMP-M003-GEARBOX', mesh_identifier: 'drive_motor_unit',
      spatial_coordinates: { x: 1.75, y: 0.85, z: 0.95 }, explode_vector: { x: 2.25, y: 0.65, z: 1.45 },
      health_status: 'healthy', associated_sensor_ids: ['SEN-M003-CURR', 'SEN-M003-TEMP'],
      metadata: { material_spec: '22kW IE4 Induction Motor', service_interval_hours: 18000, criticality: 'high' },
    },
    {
      component_id: 'CMP-M003-DRIVE-PULLEY', machine_id: 'M003', model_id: '3D-M003',
      component_name: 'Rubber-Lagged Head Drive Pulley', component_type: 'rotating',
      parent_component_id: 'CMP-M003-FRAME', mesh_identifier: 'drive_pulley',
      spatial_coordinates: { x: 1.65, y: 0.95, z: 0 }, explode_vector: { x: 2.15, y: 0.15, z: 0 },
      health_status: 'healthy', associated_sensor_ids: ['SEN-M003-RPM', 'SEN-M003-VIB'],
      metadata: { material_spec: 'Vulcanized Lagged Steel Drum', service_interval_hours: 15000, criticality: 'high' },
    },
    {
      component_id: 'CMP-M003-IDLERS', machine_id: 'M003', model_id: '3D-M003',
      component_name: 'Carry Idler Roller Bank (x5)', component_type: 'rotating',
      parent_component_id: 'CMP-M003-FRAME', mesh_identifier: 'idler_rollers',
      spatial_coordinates: { x: 0, y: 0.95, z: 0 }, explode_vector: { x: 0, y: 0.45, z: 0 },
      health_status: 'healthy', associated_sensor_ids: ['SEN-M003-VIB'],
      metadata: { material_spec: 'Precision Seamless Steel Rollers', service_interval_hours: 10000, criticality: 'medium' },
    },
    {
      component_id: 'CMP-M003-BEARINGS', machine_id: 'M003', model_id: '3D-M003',
      component_name: 'Pillow-Block Pulley Bearings', component_type: 'bearing',
      parent_component_id: 'CMP-M003-DRIVE-PULLEY', mesh_identifier: 'roller_bearings',
      spatial_coordinates: { x: 1.65, y: 0.95, z: 0.65 }, explode_vector: { x: 1.95, y: 0.35, z: 1.15 },
      health_status: 'healthy', associated_sensor_ids: ['SEN-M003-VIB', 'SEN-M003-TEMP'],
      metadata: { material_spec: 'Spherical Roller Pillow Block', service_interval_hours: 9000, criticality: 'high' },
    },
    {
      component_id: 'CMP-M003-GEARBOX', machine_id: 'M003', model_id: '3D-M003',
      component_name: 'Helical Bevel Reduction Gearbox', component_type: 'transmission',
      parent_component_id: 'CMP-M003-FRAME', mesh_identifier: 'gearbox_housing',
      spatial_coordinates: { x: 1.65, y: 0.85, z: 0.55 }, explode_vector: { x: 1.95, y: 0.2, z: 0.95 },
      health_status: 'healthy', associated_sensor_ids: ['SEN-M003-TEMP', 'SEN-M003-VIB'],
      metadata: { material_spec: 'Case-Hardened Helical Gearset', service_interval_hours: 12000, criticality: 'high' },
    },
    {
      component_id: 'CMP-M003-FRAME', machine_id: 'M003', model_id: '3D-M003',
      component_name: 'Structural Channel Frame & Legs', component_type: 'structural',
      parent_component_id: null, mesh_identifier: 'conveyor_frame',
      spatial_coordinates: { x: 0, y: 0.45, z: 0 }, explode_vector: { x: 0, y: -0.55, z: 0 },
      health_status: 'healthy', associated_sensor_ids: [],
      metadata: { material_spec: 'Structural Galvanized Steel', service_interval_hours: 50000, criticality: 'low' },
    },
  ];

  return { models, components };
}

function buildInitialMachines(): { machines: MachineRecord[]; sensors: SensorConfig[]; readings: SensorReadingRecord[] } {
  const now = Date.now();
  const m1Sensors: SensorConfig[] = [
    { sensor_id: 'SEN-M001-TEMP', machine_id: 'M001', component_id: 'CMP-M001-DE-BEARING', name: 'DE Bearing & Stator Thermal Probe', type: 'temperature', unit: '°C', min_normal: 42, max_normal: 68, warning_threshold: 75, critical_threshold: 88, sampling_hz: 2 },
    { sensor_id: 'SEN-M001-VIB', machine_id: 'M001', component_id: 'CMP-M001-DE-BEARING', name: 'Tri-Axial Accelerometer (DE)', type: 'vibration', unit: 'mm/s', min_normal: 0.8, max_normal: 2.8, warning_threshold: 4.5, critical_threshold: 7.1, sampling_hz: 1000 },
    { sensor_id: 'SEN-M001-RPM', machine_id: 'M001', component_id: 'CMP-M001-SHAFT', name: 'Optical Tachometer', type: 'rpm', unit: 'RPM', min_normal: 1460, max_normal: 1500, warning_threshold: 1410, critical_threshold: 1350, sampling_hz: 10 },
    { sensor_id: 'SEN-M001-CURR', machine_id: 'M001', component_id: 'CMP-M001-STATOR', name: '3-Phase Current Clamp', type: 'current', unit: 'A', min_normal: 185, max_normal: 235, warning_threshold: 255, critical_threshold: 280, sampling_hz: 100 },
    { sensor_id: 'SEN-M001-AUD', machine_id: 'M001', component_id: 'CMP-M001-DE-BEARING', name: 'Industrial Acoustic Microphone', type: 'acoustic', unit: 'dBA', min_normal: 64, max_normal: 76, warning_threshold: 82, critical_threshold: 90, sampling_hz: 16000 },
  ];
  const m2Sensors: SensorConfig[] = [
    { sensor_id: 'SEN-M002-TEMP', machine_id: 'M002', component_id: 'CMP-M002-SEAL', name: 'Seal Chamber Temp Probe', type: 'temperature', unit: '°C', min_normal: 38, max_normal: 60, warning_threshold: 70, critical_threshold: 82, sampling_hz: 2 },
    { sensor_id: 'SEN-M002-VIB', machine_id: 'M002', component_id: 'CMP-M002-DE-BEARING', name: 'Pump Casing Accelerometer', type: 'vibration', unit: 'mm/s', min_normal: 0.9, max_normal: 3.1, warning_threshold: 4.8, critical_threshold: 7.5, sampling_hz: 1000 },
    { sensor_id: 'SEN-M002-RPM', machine_id: 'M002', component_id: 'CMP-M002-SHAFT', name: 'Pump Shaft Speed Sensor', type: 'rpm', unit: 'RPM', min_normal: 2920, max_normal: 2980, warning_threshold: 2800, critical_threshold: 2600, sampling_hz: 10 },
    { sensor_id: 'SEN-M002-PRES', machine_id: 'M002', component_id: 'CMP-M002-CASING', name: 'Discharge Differential Pressure', type: 'pressure', unit: 'bar', min_normal: 5.2, max_normal: 6.8, warning_threshold: 4.3, critical_threshold: 3.2, sampling_hz: 10 },
  ];
  const m3Sensors: SensorConfig[] = [
    { sensor_id: 'SEN-M003-TEMP', machine_id: 'M003', component_id: 'CMP-M003-GEARBOX', name: 'Gearbox Sump Temp Sensor', type: 'temperature', unit: '°C', min_normal: 40, max_normal: 64, warning_threshold: 74, critical_threshold: 85, sampling_hz: 1 },
    { sensor_id: 'SEN-M003-VIB', machine_id: 'M003', component_id: 'CMP-M003-BEARINGS', name: 'Head Pulley Bearing Vibration', type: 'vibration', unit: 'mm/s', min_normal: 0.7, max_normal: 2.5, warning_threshold: 4.2, critical_threshold: 6.8, sampling_hz: 1000 },
    { sensor_id: 'SEN-M003-RPM', machine_id: 'M003', component_id: 'CMP-M003-DRIVE-PULLEY', name: 'Head Pulley Speed Encoder', type: 'rpm', unit: 'RPM', min_normal: 58, max_normal: 64, warning_threshold: 50, critical_threshold: 42, sampling_hz: 5 },
    { sensor_id: 'SEN-M003-CURR', machine_id: 'M003', component_id: 'CMP-M003-DRIVE-MOTOR', name: 'Drive Motor Current Sensor', type: 'current', unit: 'A', min_normal: 32, max_normal: 44, warning_threshold: 52, critical_threshold: 62, sampling_hz: 20 },
  ];

  const machines: MachineRecord[] = [
    {
      machine_id: 'M001',
      factory_id: 'FAC-01',
      name: 'Primary Induction Drive Motor',
      machine_type: 'electric_motor',
      manufacturer: 'Siemens Industrial',
      model: '1LE1501-2DB23 (150 kW)',
      installation_date: '2023-04-12',
      operating_hours: 14820,
      health_score: 94.2,
      operational_state: 'running',
      risk_level: 'low',
      temperature: 56.4,
      vibration: 1.85,
      rpm: 1485,
      current: 212.3,
      pressure: 0,
      energy_kw: 118.4,
      simulation_scenario: 'normal_operation',
      simulation_flag: true,
      data_origin: 'simulated',
      last_updated: new Date(now).toISOString(),
      sensors: m1Sensors,
    },
    {
      machine_id: 'M002',
      factory_id: 'FAC-01',
      name: 'Centrifugal Process Coolant Pump',
      machine_type: 'industrial_pump',
      manufacturer: 'Grundfos Process',
      model: 'NK 125-250/249',
      installation_date: '2023-08-19',
      operating_hours: 11410,
      health_score: 88.6,
      operational_state: 'running',
      risk_level: 'low',
      temperature: 51.2,
      vibration: 2.15,
      rpm: 2952,
      current: 68.4,
      pressure: 6.1,
      energy_kw: 41.2,
      simulation_scenario: 'normal_operation',
      simulation_flag: true,
      data_origin: 'simulated',
      last_updated: new Date(now).toISOString(),
      sensors: m2Sensors,
    },
    {
      machine_id: 'M003',
      factory_id: 'FAC-01',
      name: 'Main Assembly Belt Conveyor',
      machine_type: 'conveyor_system',
      manufacturer: 'Interroll Automation',
      model: 'HD-Convey-22kW',
      installation_date: '2024-01-22',
      operating_hours: 7940,
      health_score: 96.1,
      operational_state: 'running',
      risk_level: 'low',
      temperature: 48.9,
      vibration: 1.42,
      rpm: 61,
      current: 38.5,
      pressure: 0,
      energy_kw: 21.8,
      simulation_scenario: 'normal_operation',
      simulation_flag: true,
      data_origin: 'simulated',
      last_updated: new Date(now).toISOString(),
      sensors: m3Sensors,
    },
  ];

  // Deterministic 24-point initial historical telemetry buffer (clearly labeled simulated)
  const readings: SensorReadingRecord[] = [];
  for (let i = 23; i >= 0; i--) {
    const ts = new Date(now - i * 60000).toISOString();
    for (const m of machines) {
      const wave = Math.sin(i * 0.45 + m.machine_id.charCodeAt(3)) * 0.35;
      readings.push({
        reading_id: `RD-${m.machine_id}-${i}`,
        machine_id: m.machine_id,
        factory_id: m.factory_id,
        timestamp: ts,
        temperature: Number((m.temperature + wave * 1.4).toFixed(2)),
        vibration: Number((m.vibration + Math.abs(wave) * 0.18).toFixed(2)),
        rpm: Math.round(m.rpm + wave * 4),
        current: Number((m.current + wave * 2.1).toFixed(2)),
        pressure: m.pressure > 0 ? Number((m.pressure + wave * 0.08).toFixed(2)) : 0,
        energy_kw: Number((m.energy_kw + wave * 1.1).toFixed(2)),
        health_score: m.health_score,
        anomaly_score: 0.08,
        simulation_flag: true,
        data_origin: 'simulated',
        scenario_label: m.simulation_scenario,
      });
    }
  }

  return {
    machines,
    sensors: [...m1Sensors, ...m2Sensors, ...m3Sensors],
    readings,
  };
}

function createInitialDatabase(): DatabaseSchema {
  const { machines, sensors, readings } = buildInitialMachines();
  const { models, components } = buildInitial3DModelsAndComponents();
  const extMachines = buildExtendedUniversalMachines();
  const garmentFleet = buildSevenPromptMachines();
  const allDatasets = [...buildInitialDatasets(), ...buildExtendedCatalogDatasets()];
  const now = new Date().toISOString();

  // Annotate initial M001-M003 with universal metadata while preserving all existing fields
  machines[0].industry = 'Power & Drives';
  machines[0].associated_datasets = ['DS-CWRU', 'DS-PADERBORN', 'DS-MVTEC', 'DS-AI4I'];
  machines[0].known_failure_modes = ['Inner-race SKF 6314 bearing spall', 'Stator winding overheating', 'Shaft coupling misalignment'];
  machines[0].model_3d_id = '3D-M001';
  machines[0].provenance = 'SIMULATED';

  machines[1].industry = 'Chemical & Process Cooling';
  machines[1].associated_datasets = ['DS-MIMII', 'DS-UCI-HYDRAULIC', 'DS-SWAT'];
  machines[1].known_failure_modes = ['Suction cavitation', 'Mechanical seal face wear', 'Impeller erosion'];
  machines[1].model_3d_id = '3D-M002';
  machines[1].provenance = 'SIMULATED';

  machines[2].industry = 'Automated Assembly & Logistics';
  machines[2].associated_datasets = ['DS-TOYADMOS', 'DS-NEU-DET', 'DS-AI4I'];
  machines[2].known_failure_modes = ['Head pulley bearing fatigue', 'Helical gearbox oil degradation', 'Idler drag overload'];
  machines[2].model_3d_id = '3D-M003';
  machines[2].provenance = 'SIMULATED';

  // Deterministic 24-point historical telemetry buffer for all M001-M025 machines
  const allFleetMachines = [...machines, ...extMachines.machines, ...garmentFleet.machines];
  const existingReadingMachines = new Set(readings.map((r) => r.machine_id));
  const nowMs = Date.now();
  for (let i = 23; i >= 0; i--) {
    const ts = new Date(nowMs - i * 60000).toISOString();
    for (const m of allFleetMachines) {
      if (existingReadingMachines.has(m.machine_id)) continue;
      const codeSum = m.machine_id.split('').reduce((a, ch) => a + ch.charCodeAt(0), 0);
      const wave = Math.sin(i * 0.45 + codeSum) * 0.35;
      const currScale = m.current < 10 ? 0.12 : 2.1;
      readings.push({
        reading_id: `RD-${m.machine_id}-${i}`,
        machine_id: m.machine_id,
        factory_id: m.factory_id,
        timestamp: ts,
        temperature: Number((m.temperature + wave * 1.4).toFixed(2)),
        vibration: Number(Math.max(0.2, m.vibration + Math.abs(wave) * 0.18).toFixed(2)),
        rpm: m.rpm > 0 ? Math.max(0, Math.round(m.rpm + wave * 4)) : 0,
        current: Number(Math.max(0.1, m.current + wave * currScale).toFixed(2)),
        pressure: m.pressure > 0 ? Number((m.pressure + wave * 0.08).toFixed(2)) : 0,
        energy_kw: Number(Math.max(0.05, m.energy_kw + wave * (m.energy_kw < 5 ? 0.05 : 1.1)).toFixed(2)),
        health_score: m.health_score,
        anomaly_score: m.operational_state === 'warning' ? 0.48 : 0.08,
        simulation_flag: true,
        data_origin: 'simulated',
        scenario_label: m.simulation_scenario,
      });
    }
  }

  return {
    users: [],
    factories: [
      {
        factory_id: 'FAC-01',
        name: 'Apex Precision Manufacturing — Line A',
        location: 'Stuttgart Industrial Park, Sector 4',
        sector: 'Automated Drive & Coolant Line',
        timezone: 'UTC+1',
        created_at: now,
      },
      {
        factory_id: 'FAC-02',
        name: 'Nordic Turbine & Heavy Systems — Line B',
        location: 'Gothenburg Maritime Tech Hub',
        sector: 'Heavy Rotating & Robotic Machinery',
        timezone: 'UTC+1',
        created_at: now,
      },
      {
        factory_id: 'FAC-03',
        name: 'Apex Thermal, Process & Substation Complex — Line C',
        location: 'Zurich Energy & Process Corridor',
        sector: 'Power Grid, Chemical Process & Heavy Crushing',
        timezone: 'UTC+1',
        created_at: now,
      },
      ...garmentFleet.factories,
    ],
    machines: allFleetMachines,
    sensors: [...sensors, ...extMachines.sensors, ...garmentFleet.sensors],
    sensor_readings: readings,
    dataset_sources: build28DatasetSources(),
    datasets: allDatasets,
    dataset_imports: [],
    dataset_files: [],
    dataset_extraction_jobs: [],
    dataset_samples: [],
    dataset_provenance: [],
    model_registry: buildInitialModels(),
    model_training_jobs: [],
    model_evaluations: [],
    model_predictions: [],
    uploaded_files: [],
    cad_models: [],
    agent_executions: [],
    agent_messages: [],
    evidence_records: [],
    investigations: [],
    incidents: [],
    root_cause_hypotheses: [],
    risk_assessments: [],
    maintenance_work_orders: [],
    maintenance_history: [
      {
        history_id: 'HIST-001',
        machine_id: 'M001',
        component_id: 'CMP-M001-DE-BEARING',
        action_taken: 'Scheduled ultrasonic grease replenishment & laser shaft alignment check',
        technician: 'R. Vance (Senior Millwright)',
        outcome: 'resolved',
        pre_health: 89.4,
        post_health: 95.8,
        performed_at: new Date(Date.now() - 14 * 86400000).toISOString(),
        simulation_flag: true,
      },
      {
        history_id: 'HIST-002',
        machine_id: 'M002',
        component_id: 'CMP-M002-SEAL',
        action_taken: 'Cartridge mechanical seal flush line inspection & pressure calibration',
        technician: 'S. Lindqvist (Fluid Systems Tech)',
        outcome: 'resolved',
        pre_health: 84.1,
        post_health: 91.2,
        performed_at: new Date(Date.now() - 9 * 86400000).toISOString(),
        simulation_flag: true,
      },
    ],
    simulations: [],
    reports: [],
    notifications: [
      {
        notification_id: 'NOTIF-INIT-1',
        severity: 'info',
        title: 'Simulated Factory Telemetry Active',
        message: 'Machines M001–M018 are streaming deterministic simulated telemetry (SIMULATED) across 28 universal benchmark schemas.',
        read: false,
        created_at: now,
      },
    ],
    audit_logs: [],
    machine_3d_models: [...models, ...extMachines.models3d, ...garmentFleet.models3d],
    machine_components: [...components, ...extMachines.components, ...garmentFleet.components],
    spatial_fault_visualizations: [],
    ar_inspection_sessions: [],
    vr_training_sessions: [],
    failure_simulations: [],
    sensor_gateways: garmentFleet.gateways,
    fault_diagnoses: [],
  };
}

class IndustrialDatabase {
  private data: DatabaseSchema;
  private saveTimer: NodeJS.Timeout | null = null;

  constructor() {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(UPLOAD_DIR)) {
      fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    }
    if (fs.existsSync(DB_FILE)) {
      try {
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
        const defaults = createInitialDatabase();
        this.data = { ...defaults, ...parsed };
        // Ensure newly added 28 dataset sources & extended machines merge cleanly on existing stores
        if (!parsed.dataset_sources || parsed.dataset_sources.length < defaults.dataset_sources.length) {
          this.data.dataset_sources = defaults.dataset_sources;
        }
        const existingFactoryIds = new Set((this.data.factories || []).map((f) => f.factory_id));
        for (const f of defaults.factories) {
          if (!existingFactoryIds.has(f.factory_id)) this.data.factories.push(f);
        }
        const existingDsIds = new Set((this.data.datasets || []).map((d) => d.dataset_id));
        for (const ds of defaults.datasets) {
          if (!existingDsIds.has(ds.dataset_id)) this.data.datasets.push(ds);
        }
        const existingMachineIds = new Set((this.data.machines || []).map((m) => m.machine_id));
        const addedMachineIds = new Set<string>();
        for (const m of defaults.machines) {
          if (!existingMachineIds.has(m.machine_id)) {
            this.data.machines.push(m);
            addedMachineIds.add(m.machine_id);
          }
        }
        const existingSensorIds = new Set((this.data.sensors || []).map((s) => s.sensor_id));
        for (const s of defaults.sensors) {
          if (!existingSensorIds.has(s.sensor_id)) this.data.sensors.push(s);
        }
        if (addedMachineIds.size > 0) {
          const extraReadings = defaults.sensor_readings.filter((r) => addedMachineIds.has(r.machine_id));
          this.data.sensor_readings.push(...extraReadings);
        }
        const existingModelIds = new Set((this.data.machine_3d_models || []).map((m) => m.model_id));
        for (const mod of defaults.machine_3d_models) {
          if (!existingModelIds.has(mod.model_id)) this.data.machine_3d_models.push(mod);
        }
        const existingCompIds = new Set((this.data.machine_components || []).map((c) => c.component_id));
        for (const c of defaults.machine_components) {
          if (!existingCompIds.has(c.component_id)) this.data.machine_components.push(c);
        }
        if (!this.data.sensor_gateways || this.data.sensor_gateways.length === 0) {
          this.data.sensor_gateways = defaults.sensor_gateways;
        }
        if (!this.data.fault_diagnoses) {
          this.data.fault_diagnoses = [];
        }
      } catch {
        this.data = createInitialDatabase();
        this.persistImmediate();
      }
    } else {
      this.data = createInitialDatabase();
      this.persistImmediate();
    }
  }

  get state(): DatabaseSchema {
    return this.data;
  }

  persist(): void {
    if (this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      this.persistImmediate();
    }, 150);
  }

  persistImmediate(): void {
    try {
      const tmp = `${DB_FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2), 'utf-8');
      fs.renameSync(tmp, DB_FILE);
    } catch (err) {
      console.error('Database persist error:', err);
    }
  }

  resetDemoState(): void {
    const users = this.data.users;
    const datasets = this.data.datasets;
    const modelRegistry = this.data.model_registry;
    const fresh = createInitialDatabase();
    fresh.users = users;
    fresh.datasets = datasets;
    fresh.model_registry = modelRegistry;
    this.data = fresh;
    this.persistImmediate();
  }

  appendAudit(entry: Omit<AuditLogRecord, 'audit_id' | 'timestamp'>): void {
    this.data.audit_logs.unshift({
      audit_id: `AUD-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      ...entry,
    });
    if (this.data.audit_logs.length > 500) {
      this.data.audit_logs.length = 500;
    }
    this.persist();
  }

  // Indexed lookups
  getMachine(machineId: string): MachineRecord | undefined {
    return this.data.machines.find((m) => m.machine_id === machineId);
  }

  getComponentsByMachine(machineId: string): MachineComponentRecord[] {
    return this.data.machine_components.filter((c) => c.machine_id === machineId);
  }

  getComponent(componentId: string): MachineComponentRecord | undefined {
    return this.data.machine_components.find((c) => c.component_id === componentId);
  }
}

export const db = new IndustrialDatabase();
