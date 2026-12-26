export type WorkspaceId =
  | 'dashboard'
  | 'factory_monitor'
  | 'machines'
  | 'machine_catalogue'
  | 'component_library'
  | 'multimodal_lab'
  | 'agents'
  | 'incidents'
  | 'predictive'
  | 'digital_twin'
  | 'explorer_3d'
  | 'failure_xray'
  | 'ar_inspection'
  | 'vr_factory'
  | 'simulation_lab'
  | 'training'
  | 'model_training'
  | 'maintenance'
  | 'datasets'
  | 'dataset_sources'
  | 'dataset_extraction'
  | 'reports'
  | 'copilot'
  | 'settings'
  | 'testing_lab'
  | 'knowledge_graph'
  | 'sensor_monitoring'
  | 'access_management'
  | 'fault_studio'
  | 'phase2_ai'
  | 'phase2_ops'
  | 'operations_hub'
  | 'industry5_command'
  | 'scada_plc'
  | 'dt_simulator'
  | 'cybersecurity'
  | 'control_tower'
  | 'ar_remote'
  | 'energy_carbon'
  | 'spare_parts'
  | 'production_opt'
  | 'compliance_safety'
  | 'zero_manual'
  | 'global_xr_catalog'
  | 'supply_chain_risk'
  | 'human_safety'
  | 'factory_twin_3d'
  | 'materials_lifecycle'
  | 'disaster_sim'
  | 'financial_intel'
  | 'knowledge_graph_uni'
  | 'universal_industries'
  | 'universal_parts_3d'
  | 'india_factory_3d'
  | 'universal_transport_3d'
  | 'sensor_fault_sim'
  | 'universal_search'
  | 'visual_library'
  | 'enterprise_intelligence'
  | 'hardware_connectivity';

export type Role = 'admin' | 'engineer' | 'operator' | 'viewer';
export type DataOrigin = 'simulated' | 'uploaded_evidence' | 'dataset_sample' | 'live_telemetry';
export type DataProvenance =
  | 'REAL_DATASET'
  | 'USER_UPLOADED'
  | 'CONNECTED_LIVE'
  | 'SIMULATED'
  | 'DERIVED'
  | 'PREDICTED'
  | 'UNAVAILABLE';

export type UniversalMachineType =
  | 'electric_motor'
  | 'industrial_pump'
  | 'centrifugal_pump'
  | 'compressor'
  | 'industrial_fan'
  | 'bearing_rig'
  | 'gearbox'
  | 'turbine'
  | 'generator'
  | 'transformer'
  | 'conveyor_system'
  | 'cnc_machine'
  | 'hydraulic_system'
  | 'pneumatic_system'
  | 'robotic_arm'
  | 'crusher'
  | 'engine'
  | 'mixer'
  | 'valve'
  | 'packaging_machine'
  | 'industrial_sewing_machine'
  | 'heat_press'
  | 'textile_machine'
  | 'automotive_engine'
  | 'vehicle_bus'
  | 'heavy_truck'
  | 'aviation_equipment'
  | 'agricultural_machine'
  | 'construction_equipment'
  | 'welding_machine'
  | 'printing_machine';

export interface AuthUser {
  user_id: string;
  email: string;
  name: string;
  role: Role;
  extended_role?: 'super_admin' | 'admin' | 'industrial_engineer' | 'maintenance_engineer' | 'operator' | 'viewer';
  access_tier?: 'admin_global' | 'factory_monitoring' | 'engineering' | 'general_user';
  assigned_factory_ids?: string[];
  account_verified?: boolean;
  auth_provider?: 'local' | 'gmail' | 'google_oauth';
  picture_url?: string;
}

export interface AuthStatus {
  admin_configured: boolean;
  env_passcode_configured: boolean;
  authenticated: boolean;
  user: AuthUser | null;
  gemini_configured: boolean;
  google_oauth_configured?: boolean;
  google_client_id?: string | null;
  persistence_mode: string;
}

export interface FactoryRecord {
  factory_id: string;
  name: string;
  location: string;
  sector: string;
  timezone: string;
  company_name?: string;
  approval_status?: 'approved' | 'pending' | 'rejected';
  approved_by?: string;
}

export type SensorProtocol = 'SIMULATED' | 'MQTT' | 'OPC_UA' | 'MODBUS_TCP' | 'HTTP_API' | 'WEBSOCKET';

export interface SensorConfig {
  sensor_id: string;
  machine_id: string;
  component_id?: string;
  name: string;
  type:
    | 'temperature'
    | 'vibration'
    | 'rpm'
    | 'current'
    | 'pressure'
    | 'acoustic'
    | 'torque'
    | 'flow'
    | 'oil_level'
    | 'oil_pressure'
    | 'humidity'
    | 'voltage'
    | 'proximity'
    | 'position'
    | 'load'
    | 'speed';
  unit: string;
  min_normal: number;
  max_normal: number;
  warning_threshold: number;
  critical_threshold: number;
  sampling_hz: number;
  protocol?: SensorProtocol;
  source_mode?: 'simulated' | 'connected_live';
  last_value?: number;
  last_updated?: string;
  sensor_health?: 'healthy' | 'degraded' | 'offline';
}

export interface MachineRecord {
  machine_id: string;
  factory_id: string;
  name: string;
  machine_type: UniversalMachineType;
  industry?: string;
  manufacturer: string;
  model: string;
  serial_number?: string;
  country_of_origin?: string;
  heater_rating_w?: number;
  supply_voltage_v?: number;
  supply_phase?: string;
  oil_level_pct?: number;
  oil_pressure_bar?: number;
  humidity_pct?: number;
  voltage_v?: number;
  specification_provenance?: 'plate_verified' | 'dataset_backed' | 'schematic_estimated' | 'mixed_verified_and_estimated';
  plate_verified_fields?: string[];
  unavailable_specs_note?: string;
  reference_photo_note?: string;
  reference_photo_url?: string;
  installation_date: string;
  operating_hours: number;
  health_score: number;
  operational_state: 'running' | 'warning' | 'critical' | 'offline' | 'maintenance';
  risk_level: 'low' | 'moderate' | 'high' | 'critical';
  temperature: number;
  vibration: number;
  rpm: number;
  current: number;
  pressure: number;
  energy_kw: number;
  simulation_scenario: string;
  simulation_flag: boolean;
  data_origin: DataOrigin;
  provenance?: DataProvenance;
  associated_datasets?: string[];
  known_failure_modes?: string[];
  model_3d_id?: string;
  cad_asset_url?: string;
  connection_state?: 'physically_connected' | 'registered_offline' | 'virtual_only' | 'simulated' | 'historical_dataset';
  operating_environment?: string;
  technical_doc_url?: string;
  virtual_removed_components?: string[];
  active_injected_faults?: Array<{
    fault_type: string;
    component_id: string;
    severity: string;
    injected_at: string;
  }>;
  last_updated: string;
  sensors: SensorConfig[];
}

export interface SensorReadingRecord {
  reading_id: string;
  machine_id: string;
  factory_id: string;
  timestamp: string;
  temperature: number;
  vibration: number;
  rpm: number;
  current: number;
  pressure: number;
  energy_kw: number;
  health_score: number;
  anomaly_score: number;
  simulation_flag: boolean;
  data_origin: DataOrigin;
  scenario_label?: string;
}

export interface DatasetSourceRecord {
  source_id: string;
  dataset_id: string;
  source_name: string;
  url: string;
  secondary_url?: string;
  modality: 'vision' | 'audio' | 'vibration' | 'thermal' | 'sensor' | 'cad' | 'document';
  machine_types: string[];
  supported_formats: string[];
  licence: string;
  non_commercial_only: boolean;
  is_synthetic: boolean;
  download_availability: string;
  import_status: string;
  mapped_agents: string[];
  notes: string;
}

export interface DatasetFileRecord {
  dataset_file_id: string;
  dataset_id: string;
  job_id?: string;
  filename: string;
  relative_path: string;
  file_format: string;
  size_bytes: number;
  sha256: string;
  duplicate_of?: string;
  modality: string;
  metadata: Record<string, string | number | boolean>;
  sample_count: number;
  provenance: DataProvenance;
  created_at: string;
}

export interface DatasetExtractionJobRecord {
  job_id: string;
  dataset_id: string;
  archive_name: string;
  archive_format: string;
  status: string;
  progress_pct: number;
  files_extracted: number;
  duplicates_skipped: number;
  total_bytes: number;
  error_logs: string[];
  provenance: DataProvenance;
  created_by: string;
  created_at: string;
  completed_at?: string;
}

export interface DatasetSampleRecord {
  sample_id: string;
  dataset_id: string;
  machine_type: string;
  modality: string;
  label: string;
  split: string;
  features_summary: Record<string, number | string>;
  provenance: DataProvenance;
  created_at: string;
}

export interface DatasetRecord {
  dataset_id: string;
  name: string;
  short_name: string;
  official_source: string;
  secondary_source?: string;
  modality: string;
  modality_category?: string;
  verified_samples_label: string;
  ingested_samples: number;
  file_formats: string[];
  dataset_status: string;
  download_status: string;
  preprocessing_status: string;
  training_status: string;
  evaluation_status: string;
  licence: string;
  non_commercial_only: boolean;
  is_synthetic: boolean;
  provenance?: DataProvenance;
  limitations_note: string;
  version: string;
  mapped_agents?: string[];
  storage_bytes?: number;
  model_version?: string;
  evaluation_metrics?: {
    accuracy: number;
    precision: number;
    recall: number;
    f1_score: number;
    roc_auc?: number;
    inference_latency_ms?: number;
    sample_count: number;
    evaluated_at: string;
    provenance_note: string;
  };
}

export interface ModelRegistryRecord {
  model_id: string;
  dataset_id: string;
  model_name: string;
  algorithm: string;
  modality: string;
  version: string;
  checkpoint_path?: string;
  status: string;
  trained_on_samples: number;
  is_synthetic_data: boolean;
  provenance?: DataProvenance;
  metrics?: DatasetRecord['evaluation_metrics'];
}

export interface ModelTrainingJobRecord {
  training_job_id: string;
  dataset_id: string;
  model_id: string;
  algorithm: string;
  modality: string;
  split_strategy: string;
  status: string;
  progress_pct: number;
  train_samples: number;
  val_samples: number;
  test_samples: number;
  duration_ms: number;
  provenance: DataProvenance;
  created_by: string;
  created_at: string;
}

export interface ModelEvaluationRecord {
  evaluation_id: string;
  training_job_id: string;
  model_id: string;
  dataset_id: string;
  accuracy: number;
  precision: number;
  recall: number;
  f1_score: number;
  roc_auc: number;
  inference_latency_ms: number;
  confusion_matrix: { tp: number; fp: number; tn: number; fn: number };
  provenance: DataProvenance;
  evaluated_at: string;
}

export interface CADModelRecord {
  cad_id: string;
  machine_id: string;
  filename: string;
  original_format: string;
  viewer_url: string;
  viewer_format: string;
  size_bytes: number;
  mesh_names: string[];
  conversion_note: string;
  provenance: DataProvenance;
  uploaded_by: string;
  created_at: string;
}

export interface NotificationRecord {
  notification_id: string;
  severity: 'info' | 'warning' | 'critical' | 'success';
  title: string;
  message: string;
  machine_id?: string;
  incident_id?: string;
  read: boolean;
  created_at: string;
}

export interface ModelPredictionRecord {
  prediction_id: string;
  machine_id: string;
  model_id: string;
  algorithm: string;
  timestamp: string;
  predicted_failure_prob: number;
  anomaly_score: number;
  health_forecast: number;
  predicted_fault_mode: string;
  confidence: number;
  rul_hours_estimate: number | null;
  rul_enabled: boolean;
  rul_limitation_reason: string;
  feature_contributions: Array<{ feature: string; impact: number }>;
  simulation_flag: boolean;
  data_origin: DataOrigin;
}

export interface EvidenceRecord {
  evidence_id: string;
  investigation_id?: string;
  incident_id?: string;
  machine_id: string;
  component_id?: string;
  mesh_identifier?: string;
  modality: string;
  source_agent_id: string;
  summary: string;
  metrics: Record<string, number | string | boolean>;
  anomaly_detected: boolean;
  severity: 'normal' | 'warning' | 'critical';
  confidence: number;
  uncertainty: number;
  observed_or_predicted: 'observed' | 'predicted';
  simulation_flag: boolean;
  data_origin: DataOrigin;
  timestamp_range: { start: string; end: string };
  created_at: string;
}

export interface AgentFinding {
  agent_id: string;
  agent_name: string;
  role: string;
  status: 'completed' | 'skipped_missing_modality' | 'failed' | 'waiting_approval';
  machine_id: string;
  component_id: string | null;
  candidate_component_ids: string[];
  mesh_identifier: string | null;
  fault_type: string;
  evidence_ids: string[];
  observed_or_predicted: 'observed' | 'predicted';
  severity: 'normal' | 'warning' | 'critical';
  confidence: number;
  uncertainty: number;
  timestamp_range: { start: string; end: string };
  spatial_localisation_method: string;
  simulation_flag: boolean;
  execution_time_ms: number;
  findings_summary: string;
  details: Record<string, unknown>;
}

export interface AgentExecutionRecord {
  execution_id: string;
  investigation_id: string;
  agent_id: string;
  agent_name: string;
  step_order: number;
  status: AgentFinding['status'];
  input_summary: string;
  output_summary: string;
  finding: AgentFinding;
  started_at: string;
  completed_at: string;
  duration_ms: number;
  error_message?: string;
}

export interface AgentMessageRecord {
  message_id: string;
  investigation_id: string;
  from_agent_id: string;
  to_agent_id: string;
  message_type: string;
  summary: string;
  evidence_ids: string[];
  timestamp: string;
}

export interface RootCauseHypothesis {
  hypothesis_id: string;
  investigation_id: string;
  incident_id: string;
  machine_id: string;
  component_id: string | null;
  mesh_identifier: string | null;
  fault_title: string;
  description: string;
  supporting_evidence: string[];
  contradictory_evidence: string[];
  missing_evidence: string[];
  confidence: number;
  uncertainty: number;
  recommended_verification: string;
  rank: number;
}

export interface InvestigationRecord {
  investigation_id: string;
  incident_id: string;
  machine_id: string;
  status: string;
  modalities_provided: string[];
  modalities_missing: string[];
  agent_findings: AgentFinding[];
  hypotheses: RootCauseHypothesis[];
  risk_assessment?: {
    risk_score: number;
    severity: string;
    uncertainty: number;
    uncertainty_factors: string[];
    recommended_strategy: string;
    rationale: string;
  };
  recommended_actions: string[];
  fusion_summary: string;
  contradictions: string[];
  unresolved_spatial_mappings: string[];
  human_approval_status: 'pending' | 'approved' | 'rejected';
  approved_by?: string;
  simulation_flag: boolean;
  data_origin: DataOrigin;
  created_at: string;
}

export type IncidentWorkflowStage =
  | 'DETECTED'
  | 'INVESTIGATING'
  | 'ASSIGNED'
  | 'REPAIR IN PROGRESS'
  | 'REPAIR COMPLETED'
  | 'VERIFICATION'
  | 'CLOSED';

export interface IncidentRecord {
  incident_id: string;
  machine_id: string;
  factory_id: string;
  title: string;
  severity: 'low' | 'moderate' | 'high' | 'critical';
  status: string;
  workflow_stage?: IncidentWorkflowStage;
  component_id?: string;
  fault_category?: string;
  recommended_action?: string;
  root_cause?: string;
  acknowledged_by?: string;
  acknowledged_at?: string;
  closed_at?: string;
  verification_result?: string;
  workflow_history?: Array<{ stage: string; actor: string; note: string; timestamp: string }>;
  detection_timestamp: string;
  modalities_involved: string[];
  investigation_id?: string;
  risk_score: number;
  assigned_to?: string;
  notes: Array<{ note_id: string; author: string; text: string; created_at: string }>;
  simulation_flag: boolean;
  data_origin: DataOrigin;
  updated_at: string;
}

export interface MaintenanceWorkOrder {
  work_order_id: string;
  machine_id: string;
  component_id?: string;
  incident_id?: string;
  investigation_id?: string;
  title: string;
  description: string;
  priority: string;
  approval_status: 'pending' | 'approved' | 'rejected';
  status: 'scheduled' | 'in_progress' | 'completed' | 'verified';
  assigned_technician: string;
  scheduled_date: string;
  approved_by?: string;
  completion_notes?: string;
  post_maintenance_evidence_ids: string[];
  verification_result?: {
    verified: boolean;
    health_delta: number;
    vibration_delta: number;
    temperature_delta: number;
    summary: string;
    verified_at: string;
  };
  safety_loto_acknowledged: boolean;
  simulation_flag: boolean;
  created_at: string;
  completed_at?: string;
}

export interface Machine3DModelRecord {
  model_id: string;
  machine_id: string;
  model_name: string;
  model_format: string;
  asset_url: string;
  component_registry: string[];
  model_version: string;
  asset_source: string;
  licence: string;
}

export interface MachineComponentRecord {
  component_id: string;
  machine_id: string;
  model_id: string;
  component_name: string;
  component_type: string;
  parent_component_id: string | null;
  mesh_identifier: string;
  layer_number?: number;
  spatial_coordinates: { x: number; y: number; z: number };
  explode_vector: { x: number; y: number; z: number };
  health_status: 'healthy' | 'warning' | 'critical' | 'unknown' | 'predicted_risk';
  associated_sensor_ids: string[];
  connected_component_ids?: string[];
  metadata: {
    material_spec: string;
    service_interval_hours: number;
    criticality: string;
    function_description?: string;
    operating_conditions?: string;
    maintenance_instructions?: string;
    replacement_info?: string;
    manufacturer_reference?: string;
    geometry_provenance?: 'verified_cad' | 'procedural_schematic';
  };
}

export interface SensorGatewayRecord {
  gateway_id: string;
  name: string;
  protocol: SensorProtocol;
  endpoint: string;
  status: 'simulated_active' | 'configured_awaiting_broker' | 'connected_live' | 'disconnected';
  mapped_machine_ids: string[];
  last_heartbeat?: string;
  notes: string;
}

export interface FaultDiagnosisRecord {
  diagnosis_id: string;
  machine_id: string;
  component_id: string;
  fault_name: string;
  status: 'suspected' | 'confirmed' | 'cleared';
  severity: 'info' | 'warning' | 'high' | 'critical';
  evidence: string[];
  sensor_measurements: Record<string, number | string>;
  possible_root_causes: string[];
  confidence_level: number;
  recommended_action: string;
  maintenance_priority: 'low' | 'medium' | 'high' | 'urgent';
  human_approval_required: true;
  simulation_flag: boolean;
  timestamp: string;
}

export interface PresenceUser {
  client_id: string;
  user_id?: string;
  email: string;
  name: string;
  role: string;
  active_machine_id?: string;
  active_workspace?: string;
  connected_at: string;
}

export interface SpatialFaultVisualizationRecord {
  visualization_id: string;
  incident_id: string;
  machine_id: string;
  component_id: string;
  mesh_identifier: string;
  fault_type: string;
  overlay_type: string;
  severity: 'normal' | 'warning' | 'critical';
  evidence_references: string[];
  confidence: number;
  uncertainty: number;
  observed_or_predicted: 'observed' | 'predicted';
  simulation_flag: boolean;
  visualization_status: string;
  created_at: string;
}

export interface VRTrainingScenario {
  scenario_id: string;
  title: string;
  machine_id: string;
  target_component_id: string;
  learning_objective: string;
  starting_condition: string;
  suspected_problem: string;
  safety_reminders: string[];
  steps: Array<{
    step_id: string;
    instruction: string;
    required_action: string;
    expected_value?: string;
  }>;
  decision_options: Array<{ id: string; label: string; is_correct: boolean; feedback: string }>;
}

export interface VRTrainingSessionRecord {
  session_id: string;
  scenario_id: string;
  machine_id: string;
  progress: number;
  completed_steps: string[];
  selected_decision_id?: string;
  evaluation_score: number | null;
  completion_status: 'in_progress' | 'completed';
  feedback?: string;
  created_at: string;
}

export interface FailureSimulation3DRecord {
  simulation_id: string;
  machine_id: string;
  component_id: string;
  scenario_type: string;
  parameters: {
    severity_multiplier: number;
    rpm_factor: number;
    ambient_temp_c: number;
    load_percent: number;
  };
  simulation_results: {
    stages: Array<{
      stage_index: number;
      stage_name: string;
      time_offset_hours: number;
      status: 'observed' | 'predicted' | 'simulated_projection';
      affected_components: string[];
      vibration_mms: number;
      temperature_c: number;
      risk_score: number;
      uncertainty: number;
      summary: string;
    }>;
  };
  assumptions: string[];
  simulation_flag: true;
  created_at: string;
}

export interface ToastMessage {
  id: string;
  type: 'info' | 'success' | 'warning' | 'error';
  title: string;
  message: string;
}

export interface FaultCatalogItem {
  id: string;
  label: string;
  category: 'lubrication' | 'thermal' | 'mechanical' | 'electrical' | 'hydraulic' | 'sensor_comm';
  description: string;
  primary_signals: string[];
}

export interface RegistryPluginRecord {
  plugin_id: string;
  plugin_type: 'machine_class' | 'manufacturer' | 'sensor_type' | 'component_db' | 'cad_asset' | 'fault_model';
  name: string;
  vendor: string;
  version: string;
  description: string;
  schema_summary: string;
  status: 'active' | 'disabled';
  created_by: string;
  created_at: string;
}

export interface IndependentDetectedFault {
  fault_signature: string;
  affected_component_id: string;
  affected_component_name: string;
  severity: 'info' | 'warning' | 'high' | 'critical';
  confidence: number;
  is_unknown_anomaly: boolean;
  evidence: string[];
  possible_root_cause: string;
  recommended_action: string;
}

export interface FaultInjectionResult {
  injection_id: string;
  machine_id: string;
  mode: 'single' | 'multi';
  faults: Array<{ fault_type: string; component_id: string; severity: 'low' | 'moderate' | 'high' | 'critical' }>;
  duration_minutes: number;
  operating_conditions: {
    load_pct: number;
    ambient_temp_c: number;
    rpm_pct: number;
    duty_cycle: string;
  };
  simulated_telemetry: Record<string, number>;
  simulated_series: Array<{
    minute: number;
    temperature: number;
    vibration: number;
    current: number;
    pressure: number;
    oil_level_pct: number;
    voltage_v: number;
  }>;
  independent_detection: {
    detector_version: string;
    blinded_analysis: true;
    detection_latency_ms: number;
    anomaly_detected: boolean;
    composite_anomaly_score: number;
    detected_faults: IndependentDetectedFault[];
    sources_analyzed: string[];
    evaluated_at: string;
  };
  safety_boundary: 'virtual_simulation_only';
  simulation_flag: true;
  provenance: 'SIMULATED';
  created_by: string;
  created_at: string;
}

export interface MachineTestReport {
  report_id: string;
  machine_id: string;
  model_key: string;
  manufacturer: string;
  model: string;
  total_scenarios: number;
  true_positives: number;
  true_negatives: number;
  false_positives: number;
  false_negatives: number;
  precision: number;
  recall: number;
  f1_score: number;
  location_accuracy_pct: number;
  avg_detection_latency_ms: number;
  max_detection_latency_ms: number;
  scenarios: Array<{
    scenario_id: string;
    label: string;
    actual_faults: string[];
    actual_component_ids: string[];
    predicted_faults: string[];
    predicted_component_ids: string[];
    detection_latency_ms: number;
    outcome: 'TP' | 'TN' | 'FP' | 'FN';
    location_match: boolean;
    confidence: number;
    evidence_summary: string;
  }>;
  simulation_flag: true;
  created_by: string;
  created_at: string;
}

export interface FleetVehicleRecord {
  vehicle_id: string;
  factory_id: string;
  name: string;
  vehicle_type: 'car' | 'bus' | 'truck' | 'heavy_duty' | 'forklift' | 'tractor' | 'excavator' | 'railway' | 'marine' | 'transport';
  manufacturer: string;
  model: string;
  serial_or_vin: string;
  status: 'HEALTHY' | 'NORMAL' | 'WARNING' | 'CRITICAL' | 'UNDER MAINTENANCE' | 'OFFLINE';
  engine_temp_c: number;
  engine_rpm: number;
  fuel_level_pct: number;
  battery_health_pct: number;
  speed_kmh: number;
  engine_load_pct: number;
  tyre_pressure_psi: number;
  brake_health_pct: number;
  transmission_health_pct: number;
  operating_hours: number;
  dtc_codes: string[];
  connection_mode: 'simulated' | 'telematics_live';
  last_updated: string;
}

export interface AlertRuleRecord {
  rule_id: string;
  name: string;
  metric: 'temperature' | 'vibration' | 'pressure' | 'current' | 'oil_level' | 'health_score' | 'offline';
  threshold: number;
  severity: 'warning' | 'critical' | 'emergency_shutdown';
  channels: Array<'in_app' | 'sound' | 'browser_push' | 'voice'>;
  enabled: boolean;
  created_by: string;
  created_at: string;
}


