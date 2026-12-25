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

export type OperationalState = 'running' | 'warning' | 'critical' | 'offline' | 'maintenance';
export type RiskLevel = 'low' | 'moderate' | 'high' | 'critical';
export type HealthStatus = 'healthy' | 'warning' | 'critical' | 'unknown' | 'predicted_risk';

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

export interface UserRecord {
  user_id: string;
  email: string;
  name: string;
  role: Role;
  extended_role?: 'super_admin' | 'admin' | 'industrial_engineer' | 'maintenance_engineer' | 'operator' | 'viewer';
  access_tier?: 'admin_global' | 'factory_monitoring' | 'engineering' | 'general_user';
  assigned_factory_ids?: string[];
  account_verified?: boolean;
  auth_provider?: 'local' | 'gmail' | 'google_oauth';
  google_sub?: string;
  picture_url?: string;
  password_hash: string;
  created_at: string;
  last_login_at?: string;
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
  created_at: string;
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
  operational_state: OperationalState;
  risk_level: RiskLevel;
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
  provenance?: DataProvenance;
  scenario_label?: string;
}

export type DatasetModalityCategory =
  | 'vision'
  | 'audio'
  | 'vibration'
  | 'thermal'
  | 'sensor'
  | 'cad'
  | 'document';

export interface DatasetSourceRecord {
  source_id: string;
  dataset_id: string;
  source_name: string;
  url: string;
  secondary_url?: string;
  modality: DatasetModalityCategory;
  machine_types: string[];
  supported_formats: string[];
  licence: string;
  non_commercial_only: boolean;
  is_synthetic: boolean;
  download_availability: 'direct_public_archive' | 'registration_required' | 'manual_download' | 'portal_reference';
  import_status: 'awaiting_upload' | 'demo_batch_extracted' | 'user_imported' | 'extracted_and_validated';
  mapped_agents: string[];
  notes: string;
}

export interface DatasetRecord {
  dataset_id: string;
  name: string;
  short_name: string;
  official_source: string;
  secondary_source?: string;
  modality: 'audio' | 'vibration' | 'multimodal_signal' | 'vision' | 'tabular_telemetry' | 'time_series_rul' | 'thermal' | 'cad' | 'document';
  modality_category?: DatasetModalityCategory;
  verified_samples_label: string;
  ingested_samples: number;
  file_formats: string[];
  dataset_status: 'registered' | 'imported' | 'validated' | 'preprocessed' | 'trained' | 'evaluated';
  download_status: 'manual_upload_required' | 'sample_loaded' | 'user_uploaded' | 'archive_extracted';
  preprocessing_status: 'pending' | 'completed';
  training_status: 'pending' | 'completed';
  evaluation_status: 'pending' | 'completed';
  licence: string;
  non_commercial_only: boolean;
  is_synthetic: boolean;
  provenance?: DataProvenance;
  limitations_note: string;
  version: string;
  mapped_agents?: string[];
  storage_bytes?: number;
  preprocessing_config: Record<string, unknown>;
  training_config: Record<string, unknown>;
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

export interface DatasetImportRecord {
  import_id: string;
  dataset_id: string;
  filename: string;
  file_format: string;
  file_size_bytes: number;
  record_count: number;
  validation_passed: boolean;
  validation_notes: string;
  duplicate_detected?: boolean;
  sha256?: string;
  provenance?: DataProvenance;
  uploaded_by: string;
  created_at: string;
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
  modality: DatasetModalityCategory;
  metadata: Record<string, string | number | boolean>;
  sample_count: number;
  provenance: DataProvenance;
  created_at: string;
}

export interface DatasetExtractionJobRecord {
  job_id: string;
  dataset_id: string;
  archive_name: string;
  archive_format: 'ZIP' | 'TAR' | 'TGZ' | 'DIRECT_FILE' | 'REALISTIC_DEMO';
  status: 'queued' | 'extracting' | 'completed' | 'failed';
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
  dataset_file_id?: string;
  machine_type: string;
  modality: DatasetModalityCategory;
  label: string;
  split: 'train' | 'validation' | 'test';
  features_summary: Record<string, number | string>;
  provenance: DataProvenance;
  created_at: string;
}

export interface DatasetProvenanceRecord {
  provenance_id: string;
  resource_type: 'dataset' | 'sample' | 'model' | 'investigation' | 'machine';
  resource_id: string;
  provenance: DataProvenance;
  source_name: string;
  source_url?: string;
  timestamp: string;
  notes: string;
}

export interface ModelRegistryRecord {
  model_id: string;
  dataset_id: string;
  model_name: string;
  algorithm: string;
  modality: string;
  version: string;
  checkpoint_path?: string;
  status: 'untrained' | 'trained' | 'evaluated';
  trained_on_samples: number;
  metrics?: DatasetRecord['evaluation_metrics'];
  feature_names: string[];
  weights_summary?: Record<string, unknown>;
  is_synthetic_data: boolean;
  provenance?: DataProvenance;
  created_at: string;
}

export interface ModelTrainingJobRecord {
  training_job_id: string;
  dataset_id: string;
  model_id: string;
  algorithm: string;
  modality: string;
  split_strategy: 'machine_experiment_holdout' | 'stratified_80_20';
  status: 'completed' | 'failed';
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
  provenance?: DataProvenance;
}

export interface UploadedFileRecord {
  file_id: string;
  original_name: string;
  stored_name: string;
  mime_type: string;
  size_bytes: number;
  modality: 'vision' | 'audio' | 'thermal' | 'vibration' | 'sensor' | 'document' | 'dataset' | 'ar_capture' | 'cad';
  machine_id?: string;
  uploaded_by: string;
  sha256: string;
  created_at: string;
}

export interface CADModelRecord {
  cad_id: string;
  machine_id: string;
  filename: string;
  original_format: 'GLB' | 'GLTF' | 'STL' | 'OBJ' | 'STEP' | 'IGES';
  viewer_url: string;
  viewer_format: 'GLB' | 'GLTF' | 'STL' | 'OBJ' | 'STEP_HEADER_FALLBACK';
  size_bytes: number;
  mesh_names: string[];
  conversion_note: string;
  provenance: DataProvenance;
  uploaded_by: string;
  created_at: string;
}

export interface EvidenceRecord {
  evidence_id: string;
  investigation_id?: string;
  incident_id?: string;
  machine_id: string;
  component_id?: string;
  mesh_identifier?: string;
  modality: 'vision' | 'audio' | 'thermal' | 'vibration' | 'sensor' | 'document' | 'fusion' | 'verification';
  source_agent_id: string;
  summary: string;
  metrics: Record<string, number | string | boolean>;
  file_id?: string;
  anomaly_detected: boolean;
  severity: 'normal' | 'warning' | 'critical';
  confidence: number;
  uncertainty: number;
  observed_or_predicted: 'observed' | 'predicted';
  simulation_flag: boolean;
  data_origin: DataOrigin;
  provenance?: DataProvenance;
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
  spatial_localisation_method: 'sensor_component_map' | 'harmonic_bearing_rule' | 'thermal_region_map' | 'vision_bbox_map' | 'unresolved';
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
  retry_count: number;
  error_message?: string;
}

export interface AgentMessageRecord {
  message_id: string;
  investigation_id: string;
  from_agent_id: string;
  to_agent_id: string;
  message_type: 'perception_report' | 'fusion_correlation' | 'hypothesis_proposal' | 'risk_escalation' | 'maintenance_plan' | 'verification_check';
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

export interface RiskAssessmentRecord {
  assessment_id: string;
  investigation_id: string;
  incident_id: string;
  machine_id: string;
  risk_score: number;
  severity: 'low' | 'moderate' | 'high' | 'critical';
  uncertainty: number;
  uncertainty_factors: string[];
  recommended_strategy: 'continue_monitoring' | 'schedule_inspection' | 'preventive_maintenance' | 'escalate_engineer';
  rationale: string;
  created_at: string;
}

export interface InvestigationRecord {
  investigation_id: string;
  incident_id: string;
  machine_id: string;
  status: 'running' | 'awaiting_approval' | 'approved' | 'rejected' | 'verified' | 'failed';
  modalities_provided: string[];
  modalities_missing: string[];
  agent_findings: AgentFinding[];
  hypotheses: RootCauseHypothesis[];
  risk_assessment?: RiskAssessmentRecord;
  recommended_actions: string[];
  fusion_summary: string;
  contradictions: string[];
  unresolved_spatial_mappings: string[];
  human_approval_status: 'pending' | 'approved' | 'rejected';
  approved_by?: string;
  simulation_flag: boolean;
  data_origin: DataOrigin;
  provenance?: DataProvenance;
  dataset_sources_used?: string[];
  created_at: string;
  updated_at: string;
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
  status: 'open' | 'investigating' | 'awaiting_approval' | 'maintenance_scheduled' | 'resolved' | 'escalated';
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
  provenance?: DataProvenance;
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
  priority: 'low' | 'medium' | 'high' | 'urgent';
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

export interface MaintenanceHistoryRecord {
  history_id: string;
  machine_id: string;
  component_id?: string;
  work_order_id?: string;
  action_taken: string;
  technician: string;
  outcome: 'resolved' | 'monitoring' | 'part_replaced';
  pre_health: number;
  post_health: number;
  performed_at: string;
  simulation_flag: boolean;
}

export interface SimulationRecord {
  simulation_id: string;
  machine_id: string;
  scenario_type: string;
  parameters: Record<string, number | string | boolean>;
  baseline_metrics: Record<string, number>;
  abnormal_metrics: Record<string, number>;
  strategy_comparison: Array<{
    strategy: string;
    estimated_downtime_hrs: number;
    estimated_cost_usd: number;
    failure_probability_30d: number;
    projected_health_score: number;
    note: string;
  }>;
  simulation_flag: true;
  created_at: string;
}

export interface ReportRecord {
  report_id: string;
  report_type: 'machine_health' | 'incident_investigation' | 'root_cause' | 'predictive_maintenance' | 'agent_performance' | 'factory_analytics';
  title: string;
  machine_id?: string;
  incident_id?: string;
  generated_by: string;
  summary: string;
  payload: Record<string, unknown>;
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

export interface AuditLogRecord {
  audit_id: string;
  user_id: string;
  user_email: string;
  action: string;
  resource_type: string;
  resource_id: string;
  details: string;
  timestamp: string;
}

export interface Machine3DModelRecord {
  model_id: string;
  machine_id: string;
  model_name: string;
  model_format: 'procedural_threejs_mesh' | 'GLB' | 'glTF' | 'STL' | 'OBJ';
  asset_url: string;
  component_registry: string[];
  model_version: string;
  asset_source: string;
  licence: string;
  model_status: 'active' | 'draft';
  created_at: string;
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
  health_status: HealthStatus;
  associated_sensor_ids: string[];
  connected_component_ids?: string[];
  metadata: {
    material_spec: string;
    service_interval_hours: number;
    criticality: 'low' | 'medium' | 'high';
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

export interface SpatialFaultVisualizationRecord {
  visualization_id: string;
  incident_id: string;
  machine_id: string;
  component_id: string;
  mesh_identifier: string;
  fault_type: string;
  overlay_type: 'fault_heatmap' | 'predicted_risk' | 'xray_highlight' | 'post_maintenance_verified';
  severity: 'normal' | 'warning' | 'critical';
  evidence_references: string[];
  confidence: number;
  uncertainty: number;
  observed_or_predicted: 'observed' | 'predicted';
  simulation_flag: boolean;
  visualization_status: 'active' | 'resolved' | 'unresolved';
  created_at: string;
}

export interface ARInspectionSessionRecord {
  session_id: string;
  user_id: string;
  machine_id: string;
  device_type: string;
  capability_status: {
    webxr_supported: boolean;
    immersive_ar_supported: boolean;
    hit_test_supported: boolean;
    camera_supported: boolean;
    fallback_mode: boolean;
    reason: string;
  };
  inspection_status: 'active' | 'completed';
  selected_components: string[];
  inspection_notes: Array<{ note_id: string; component_id?: string; text: string; created_at: string }>;
  evidence_references: string[];
  created_at: string;
  completed_at?: string;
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
    required_action: 'select_machine' | 'select_component' | 'open_inspection' | 'review_evidence' | 'toggle_exploded' | 'choose_decision' | 'ack_safety';
    expected_value?: string;
  }>;
  decision_options: Array<{ id: string; label: string; is_correct: boolean; feedback: string }>;
}

export interface VRTrainingSessionRecord {
  session_id: string;
  user_id: string;
  scenario_id: string;
  machine_id: string;
  progress: number;
  completed_steps: string[];
  selected_decision_id?: string;
  evaluation_score: number | null;
  completion_status: 'in_progress' | 'completed';
  feedback?: string;
  created_at: string;
  completed_at?: string;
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
  visualization_settings: {
    overlay_mode: string;
    illustrative_effects_enabled: boolean;
  };
  assumptions: string[];
  simulation_flag: true;
  created_at: string;
}

export interface DatabaseSchema {
  users: UserRecord[];
  factories: FactoryRecord[];
  machines: MachineRecord[];
  sensors: SensorConfig[];
  sensor_readings: SensorReadingRecord[];
  dataset_sources: DatasetSourceRecord[];
  datasets: DatasetRecord[];
  dataset_imports: DatasetImportRecord[];
  dataset_files: DatasetFileRecord[];
  dataset_extraction_jobs: DatasetExtractionJobRecord[];
  dataset_samples: DatasetSampleRecord[];
  dataset_provenance: DatasetProvenanceRecord[];
  model_registry: ModelRegistryRecord[];
  model_training_jobs: ModelTrainingJobRecord[];
  model_evaluations: ModelEvaluationRecord[];
  model_predictions: ModelPredictionRecord[];
  uploaded_files: UploadedFileRecord[];
  cad_models: CADModelRecord[];
  agent_executions: AgentExecutionRecord[];
  agent_messages: AgentMessageRecord[];
  evidence_records: EvidenceRecord[];
  investigations: InvestigationRecord[];
  incidents: IncidentRecord[];
  root_cause_hypotheses: RootCauseHypothesis[];
  risk_assessments: RiskAssessmentRecord[];
  maintenance_work_orders: MaintenanceWorkOrder[];
  maintenance_history: MaintenanceHistoryRecord[];
  simulations: SimulationRecord[];
  reports: ReportRecord[];
  notifications: NotificationRecord[];
  audit_logs: AuditLogRecord[];
  machine_3d_models: Machine3DModelRecord[];
  machine_components: MachineComponentRecord[];
  spatial_fault_visualizations: SpatialFaultVisualizationRecord[];
  ar_inspection_sessions: ARInspectionSessionRecord[];
  vr_training_sessions: VRTrainingSessionRecord[];
  failure_simulations: FailureSimulation3DRecord[];
  sensor_gateways?: SensorGatewayRecord[];
  fault_diagnoses?: FaultDiagnosisRecord[];
  registry_plugins?: RegistryPluginRecord[];
  fault_injections?: FaultInjectionResult[];
  machine_test_datasets?: Record<string, MachineTestReport[]>;
  fleet_vehicles?: FleetVehicleRecord[];
  alert_rules?: AlertRuleRecord[];
  scada_devices?: ScadaDeviceRecord[];
  scada_events?: ScadaEventRecord[];
  ot_security_incidents?: OtSecurityIncidentRecord[];
  dt_sim_runs?: DtFailureSimRun[];
  remote_expert_sessions?: RemoteExpertSessionRecord[];
  energy_config?: EnergyCarbonConfig;
  spare_parts?: SparePartRecord[];
  purchase_requests?: PurchaseRequestRecord[];
  production_schedules?: ProductionScheduleRecord[];
  compliance_records?: ComplianceRecord[];
  zm_policy?: ZeroManualPolicy;
  zm_incidents?: ZeroManualIncidentRecord[];
  zm_notifications?: ZeroManualNotificationRecord[];
  zm_technicians?: TechnicianProfileRecord[];
  supply_chain_suppliers?: SupplierProfileRecord[];
  supply_chain_risks?: SupplyChainRiskAlertRecord[];
  workforce_registry?: WorkforceMemberRecord[];
  safety_incidents?: SafetyIncidentRecord[];
  factory_twin_layouts?: FactoryTwinLayoutRecord[];
  materials_catalog?: MaterialSpecRecord[];
  disaster_scenarios?: DisasterScenarioRunRecord[];
  financial_entries?: FinancialEntryRecord[];
}

export type FaultInjectionType =
  | 'low_oil_level'
  | 'oil_leakage'
  | 'high_temperature'
  | 'abnormal_vibration'
  | 'bearing_damage'
  | 'motor_failure'
  | 'electrical_short_circuit'
  | 'voltage_fluctuations'
  | 'sensor_failure'
  | 'hydraulic_leakage'
  | 'pressure_loss'
  | 'gear_damage'
  | 'mechanical_misalignment'
  | 'blockage'
  | 'cooling_system_failure'
  | 'communication_failure'
  | 'component_wear'
  | 'multiple_simultaneous';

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

export interface InjectedFaultSpec {
  fault_type: Exclude<FaultInjectionType, 'multiple_simultaneous'>;
  component_id: string;
  severity: 'low' | 'moderate' | 'high' | 'critical';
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

export interface IndependentDetectionResult {
  detector_version: string;
  blinded_analysis: true;
  detection_latency_ms: number;
  anomaly_detected: boolean;
  composite_anomaly_score: number;
  detected_faults: IndependentDetectedFault[];
  sources_analyzed: string[];
  evaluated_at: string;
}

export interface FaultInjectionResult {
  injection_id: string;
  machine_id: string;
  mode: 'single' | 'multi';
  faults: InjectedFaultSpec[];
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
  independent_detection: IndependentDetectionResult;
  safety_boundary: 'virtual_simulation_only';
  simulation_flag: true;
  provenance: 'SIMULATED';
  created_by: string;
  created_at: string;
}

export interface TestScenarioComparison {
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
  scenarios: TestScenarioComparison[];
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

export interface ScadaDeviceRecord {
  device_id: string;
  factory_id: string;
  machine_id?: string;
  name: string;
  device_type: 'SCADA_SERVER' | 'PLC' | 'OPC_UA_SERVER' | 'MQTT_BROKER' | 'MODBUS_GATEWAY' | 'IIOT_GATEWAY';
  manufacturer: string;
  protocol: 'OPC_UA' | 'MQTT' | 'MODBUS_TCP' | 'REST_API' | 'WEBSOCKET' | 'MANUFACTURER_API';
  endpoint_label: string;
  status: 'connected_live' | 'simulated_active' | 'degraded' | 'offline';
  mode: 'read_only' | 'interlock_controlled';
  latency_ms: number;
  packet_loss_pct: number;
  firmware_version: string;
  last_heartbeat: string;
  registered_by: string;
  created_at: string;
}

export interface ScadaEventRecord {
  event_id: string;
  device_id: string;
  factory_id: string;
  machine_id?: string;
  event_type: 'telemetry' | 'alarm' | 'comm_interruption' | 'control_request' | 'alarm_correlated';
  severity: 'info' | 'warning' | 'critical';
  message: string;
  correlated_incident_id?: string;
  timestamp: string;
}

export interface OtSecurityIncidentRecord {
  sec_id: string;
  factory_id: string;
  device_id?: string;
  category:
    | 'unusual_device_access'
    | 'suspicious_login'
    | 'unauthorized_connection'
    | 'network_anomaly'
    | 'plc_comm_anomaly'
    | 'config_change'
    | 'unauthorized_api'
    | 'credential_risk'
    | 'data_integrity';
  severity: 'low' | 'medium' | 'high' | 'critical';
  status: 'detected' | 'investigating' | 'contained' | 'resolved';
  title: string;
  evidence: string;
  recommended_containment: string;
  operational_impact: string;
  investigated_by?: string;
  created_at: string;
  updated_at: string;
}

export interface DtFailureSimRun {
  sim_id: string;
  machine_id: string;
  component_id: string;
  scenario_id: string;
  scenario_label: string;
  parameters: {
    severity_pct: number;
    load_pct: number;
    ambient_temp_c: number;
    duration_hours: number;
  };
  baseline_telemetry: Record<string, number>;
  predicted_telemetry: Record<string, number>;
  progression: Array<{
    step: number;
    hour: number;
    stage_label: string;
    health_pct: number;
    temp_c: number;
    vibration_mms: number;
    risk_score: number;
  }>;
  estimated_rul_hours: number | null;
  rul_note: string;
  predicted_downtime_hours: number;
  maintenance_recommendation: string;
  linked_incident_id?: string;
  provenance: 'MODELLED_SIMULATION';
  created_by: string;
  created_at: string;
}

export interface RemoteExpertSessionRecord {
  session_id: string;
  factory_id: string;
  machine_id: string;
  incident_id?: string;
  title: string;
  status: 'active' | 'ended';
  recording_consent: boolean;
  participants: Array<{ email: string; name: string; role: string; joined_at: string }>;
  annotations: Array<{
    annotation_id: string;
    x_pct: number;
    y_pct: number;
    label: string;
    severity: 'info' | 'warning' | 'critical';
    author: string;
    created_at: string;
  }>;
  notes: Array<{ note_id: string; author: string; text: string; created_at: string }>;
  ai_summary?: string;
  created_by: string;
  created_at: string;
  ended_at?: string;
}

export interface EnergyCarbonConfig {
  emission_factor_kg_per_kwh: number;
  region_label: string;
  renewable_share_pct: number;
  source_note: string;
  updated_by: string;
  updated_at: string;
}

// ============================================================================
// FINAL FOUR MODULES (MODULES 7, 8, 9, 10) + GLOBAL TRANSPORT & SPARE XR
// ============================================================================

export type TransportMode = 'road' | 'air' | 'water' | 'industrial';

export interface SparePartRecord {
  part_id: string;
  part_number: string;
  name: string;
  category: string;
  sector: TransportMode;
  compatible_asset_types: string[];
  compatible_machine_ids: string[];
  manufacturer: string;
  supplier_name: string;
  unit_price_usd: number | null;
  currency: string;
  price_source: 'DEMONSTRATION_DATA' | 'MANUAL_ENTRY' | 'SUPPLIER_API';
  stock_qty: number;
  reorder_threshold: number;
  warehouse_location: string;
  lead_time_days: number;
  quality_rating: number;
  traceability_batch: string;
  counterfeit_risk: 'low' | 'medium' | 'high' | 'unverified';
  specifications: string;
  last_replaced_at?: string;
  model_3d_key: string;
  created_at: string;
  updated_at: string;
}

export interface PurchaseRequestRecord {
  request_id: string;
  part_id: string;
  part_number: string;
  part_name: string;
  quantity: number;
  estimated_total_usd: number | null;
  supplier_name: string;
  linked_incident_id?: string;
  linked_machine_id?: string;
  urgency: 'routine' | 'priority' | 'critical';
  status: 'requested' | 'approved' | 'rejected' | 'ordered' | 'delivered' | 'installed';
  requested_by: string;
  approved_by?: string;
  approval_note?: string;
  tracking_ref?: string;
  created_at: string;
  updated_at: string;
}

export interface ProductionScheduleRecord {
  schedule_id: string;
  factory_id: string;
  name: string;
  shift: 'Morning' | 'Afternoon' | 'Night' | '24x7';
  target_units: number;
  planned_machine_ids: string[];
  maintenance_window_hrs: number;
  workforce_count: number;
  estimated_cycle_sec: number;
  projected_efficiency_pct: number;
  projected_loss_units: number;
  status: 'draft' | 'approved' | 'published' | 'archived';
  created_by: string;
  approved_by?: string;
  safety_validated: boolean;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface ComplianceRecord {
  record_id: string;
  factory_id: string;
  machine_id?: string;
  record_type: 'inspection' | 'certificate' | 'safety_checklist' | 'risk_assessment' | 'corrective_action' | 'sop' | 'regulatory_doc';
  title: string;
  authority_or_standard: string;
  version: string;
  status: 'verified_signed' | 'pending_review' | 'expired' | 'expiring_soon' | 'ai_draft_suggestion';
  document_origin: 'SIGNED_VERIFIED_RECORD' | 'MANUAL_UPLOAD' | 'AI_SUGGESTION';
  issue_date: string;
  expiry_date?: string;
  inspector_or_owner: string;
  findings_summary: string;
  evidence_ref?: string;
  ai_classification?: string;
  unresolved_findings: number;
  created_at: string;
  updated_at: string;
}

export type AutomationLevel = 1 | 2 | 3 | 4 | 5;

export interface ZeroManualPolicy {
  automation_level: AutomationLevel;
  level_label: string;
  auto_detect_enabled: boolean;
  auto_investigate_enabled: boolean;
  auto_explain_enabled: boolean;
  auto_notify_enabled: boolean;
  auto_assign_enabled: boolean;
  auto_verify_close_enabled: boolean;
  require_human_approval_for_repair: boolean;
  require_human_approval_for_purchase: boolean;
  require_human_approval_for_plc: boolean;
  default_language: 'en-US' | 'kn-IN' | 'hi-IN';
  verification_window_minutes: number;
  updated_by: string;
  updated_at: string;
}

export type ZeroManualStage =
  | 'DETECTED'
  | 'INVESTIGATING'
  | 'EXPLAINED'
  | 'NOTIFIED'
  | 'ASSIGNED'
  | 'APPROVAL_PENDING'
  | 'REPAIR_IN_PROGRESS'
  | 'REPAIR_COMPLETED'
  | 'VERIFYING'
  | 'VERIFIED'
  | 'REOPENED';

export interface ZeroManualIncidentRecord {
  zm_id: string;
  incident_id?: string;
  factory_id: string;
  machine_id: string;
  machine_name: string;
  component_id: string;
  stage: ZeroManualStage;
  severity: 'low' | 'medium' | 'high' | 'critical';
  confidence_pct: number;
  is_recurring: boolean;
  provenance: 'SIMULATED_TELEMETRY' | 'CONNECTED_LIVE_SENSOR';
  detection_timestamp: string;
  first_notified_at?: string;
  assigned_technician_id?: string;
  assigned_technician_name?: string;
  assignment_mode: 'policy_auto' | 'manager_approval' | 'manual';
  assignment_status: 'unassigned' | 'pending_approval' | 'accepted' | 'in_progress' | 'completed';
  approved_by?: string;
  approval_timestamp?: string;
  pre_repair_snapshot: {
    health_score: number;
    temperature_c: number;
    vibration_mms: number;
    pressure_bar: number;
    current_a: number;
  };
  post_repair_snapshot?: {
    health_score: number;
    temperature_c: number;
    vibration_mms: number;
    pressure_bar: number;
    current_a: number;
  };
  sensors_triggered: string[];
  root_cause_hypotheses: string[];
  missing_information: string[];
  explanations: {
    en: {
      what_happened: string;
      affected_asset: string;
      first_observed: string;
      supporting_readings: string;
      probable_root_cause: string;
      severity_summary: string;
      consequence_if_unaddressed: string;
      recommended_actions: string[];
      supporting_evidence: string;
      missing_info: string;
    };
    kn_summary: string;
    hi_summary: string;
  };
  compatible_part_ids: string[];
  work_order_id?: string;
  repair_notes: Array<{ note_id: string; author: string; text: string; created_at: string }>;
  parts_used: Array<{ part_id: string; qty: number }>;
  repair_effectiveness_score: number | null;
  verification_summary?: string;
  estimated_downtime_avoided_hrs: number | null;
  downtime_basis_note: string;
  timeline: Array<{ stage: ZeroManualStage; actor: string; note: string; timestamp: string }>;
  updated_at: string;
  closed_at?: string;
}

export interface ZeroManualNotificationRecord {
  zm_notif_id: string;
  zm_id: string;
  factory_id: string;
  machine_id: string;
  severity: string;
  channels: string[];
  recipient_role: string;
  status: 'delivered' | 'queued' | 'deduplicated' | 'failed';
  message: string;
  created_at: string;
}

export interface TechnicianProfileRecord {
  tech_id: string;
  name: string;
  email: string;
  role_title: string;
  factory_id: string;
  skills: string[];
  available: boolean;
  active_tasks: number;
  location_label: string;
}

// ============================================================================
// MODULES 11–17: ADVANCED GLOBAL INDUSTRY 5.0 INTELLIGENCE EXPANSION
// ============================================================================

export interface SupplierProfileRecord {
  supplier_id: string;
  name: string;
  country: string;
  city: string;
  lat: number;
  lon: number;
  categories: string[];
  single_source_critical: boolean;
  on_time_delivery_pct: number;
  avg_delay_days: number;
  quality_score: number;
  risk_score: number;
  status: 'active' | 'watch' | 'disrupted';
  alternative_supplier_id?: string;
  data_source: 'DEMONSTRATION_DATA' | 'MANUAL_ENTRY' | 'SUPPLIER_API';
  updated_at: string;
}

export interface SupplyChainRiskAlertRecord {
  risk_id: string;
  supplier_id: string;
  title: string;
  category: 'logistics_delay' | 'single_source' | 'raw_material' | 'geopolitical' | 'quality' | 'shortage_forecast';
  severity: 'low' | 'medium' | 'high' | 'critical';
  affected_part_ids: string[];
  estimated_delay_days: number;
  resilience_action: string;
  status: 'open' | 'mitigated' | 'closed';
  provenance: 'FORECAST' | 'DEMONSTRATION_DATA' | 'MANUAL_ENTRY';
  created_at: string;
}

export interface WorkforceMemberRecord {
  worker_id: string;
  display_name: string;
  role_title: string;
  factory_id: string;
  skills: string[];
  certifications: Array<{ name: string; expires_at: string; status: 'valid' | 'expiring_soon' | 'expired' }>;
  safety_training_valid: boolean;
  ppe_compliant_last_check: boolean;
  wearable_consented: boolean;
  fatigue_status: 'not_monitored' | 'nominal' | 'caution';
  restricted_zone_clearance: boolean;
  available: boolean;
  created_at: string;
}

export interface SafetyIncidentRecord {
  safety_inc_id: string;
  factory_id: string;
  machine_id?: string;
  zone_label: string;
  incident_type: 'near_miss' | 'ppe_alert' | 'hazard_proximity' | 'env_threshold' | 'zone_access' | 'injury_report';
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  status: 'reported' | 'under_review' | 'officer_approved' | 'closed';
  reported_by: string;
  approved_by?: string;
  corrective_action: string;
  created_at: string;
  updated_at: string;
}

export interface FactoryTwinLayoutRecord {
  layout_id: string;
  factory_id: string;
  name: string;
  description: string;
  zone_spacing_factor: number;
  agv_lane_enabled: boolean;
  utility_overlay: 'all' | 'electrical' | 'water' | 'hvac';
  projected_capacity_gain_pct: number;
  created_by: string;
  created_at: string;
}

export interface MaterialSpecRecord {
  material_id: string;
  grade: string;
  name: string;
  category: 'steel' | 'stainless' | 'alloy' | 'titanium' | 'aluminium' | 'copper' | 'ceramic' | 'polymer';
  tensile_mpa: number;
  max_temp_c: number;
  corrosion_resistance: 'low' | 'medium' | 'high' | 'excellent';
  fatigue_limit_mpa: number;
  density_g_cm3: number;
  relative_cost_index: number;
  compatible_environments: string[];
  typical_components: string[];
  data_basis: 'REFERENCE_ESTIMATE' | 'VALIDATED_SPEC';
  notes: string;
}

export interface DisasterScenarioRunRecord {
  run_id: string;
  factory_id: string;
  scenario_type: 'fire_smoke' | 'electrical_failure' | 'explosion_risk' | 'chemical_leak' | 'hazardous_gas' | 'flooding' | 'power_outage' | 'machine_breakdown';
  title: string;
  severity: 'moderate' | 'high' | 'severe';
  affected_zone: string;
  hazard_radius_m: number;
  est_evacuation_sec: number;
  est_downtime_hrs: number;
  exposed_workers_est: number;
  required_resources: string[];
  response_steps: string[];
  recovery_plan: string;
  provenance: 'SIMULATED';
  executed_by: string;
  created_at: string;
}

export interface FinancialEntryRecord {
  entry_id: string;
  factory_id: string;
  machine_id?: string;
  entry_type: 'operating_cost' | 'maintenance_spend' | 'spare_parts' | 'energy_cost' | 'downtime_loss' | 'depreciation' | 'budget';
  amount_usd: number;
  period: string;
  description: string;
  provenance: 'ACTUAL_RECORD' | 'CALCULATED_ESTIMATE' | 'MANUAL_ENTRY';
  approval_status: 'recorded' | 'pending_approval' | 'approved';
  created_by: string;
  approved_by?: string;
  created_at: string;
}




