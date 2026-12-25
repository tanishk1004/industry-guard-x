import ExcelJS from 'exceljs';
import { db } from '../db/store.ts';
import {
  DtFailureSimRun,
  EnergyCarbonConfig,
  OtSecurityIncidentRecord,
  RemoteExpertSessionRecord,
  ScadaDeviceRecord,
  ScadaEventRecord,
} from '../types.ts';

export const DT_FAILURE_SCENARIOS_15 = [
  { id: 'bearing_degradation', label: 'Bearing Degradation', tempDelta: 16, vibDelta: 5.4, currentDelta: 2.2, pressureDelta: 0, downtimeHrs: 6.5, action: 'Schedule LOTO bearing raceway inspection, ultrasound lubrication check, and replacement.' },
  { id: 'motor_overheating', label: 'Motor Overheating', tempDelta: 28, vibDelta: 1.4, currentDelta: 6.5, pressureDelta: 0, downtimeHrs: 8.0, action: 'De-energise under LOTO, clear cooling fan shroud, and verify winding insulation resistance.' },
  { id: 'oil_shortage', label: 'Oil Shortage', tempDelta: 22, vibDelta: 3.1, currentDelta: 2.8, pressureDelta: -1.8, downtimeHrs: 3.5, action: 'Verify sump sight glass level, inspect drain/seal points, and top up OEM-grade lubricant.' },
  { id: 'lubrication_failure', label: 'Lubrication Failure', tempDelta: 24, vibDelta: 4.5, currentDelta: 3.4, pressureDelta: -2.1, downtimeHrs: 5.0, action: 'Flush contaminated oil circuit, replace filter cartridge, and inspect bearing surfaces.' },
  { id: 'hydraulic_pressure_loss', label: 'Hydraulic Pressure Loss', tempDelta: 8, vibDelta: 1.9, currentDelta: 4.0, pressureDelta: -4.6, downtimeHrs: 4.5, action: 'Depressurise circuit, check relief valve seat, hose fittings, and pump vane wear.' },
  { id: 'gearbox_failure', label: 'Gearbox Failure', tempDelta: 19, vibDelta: 6.2, currentDelta: 5.1, pressureDelta: -0.4, downtimeHrs: 12.0, action: 'Perform borescope tooth inspection, magnetic drain plug analysis, and schedule gear-set overhaul.' },
  { id: 'electrical_overload', label: 'Electrical Overload', tempDelta: 26, vibDelta: 0.9, currentDelta: 14.5, pressureDelta: 0, downtimeHrs: 4.0, action: 'Measure phase current balance, verify overload relay calibration, and reduce mechanical drag.' },
  { id: 'cooling_system_failure', label: 'Cooling System Failure', tempDelta: 32, vibDelta: 1.1, currentDelta: 3.2, pressureDelta: -1.5, downtimeHrs: 5.5, action: 'Inspect heat-exchanger fins, coolant pump impeller, thermostat valve, and fan belt tension.' },
  { id: 'excessive_vibration', label: 'Excessive Vibration', tempDelta: 7, vibDelta: 7.5, currentDelta: 1.9, pressureDelta: 0, downtimeHrs: 4.0, action: 'Check anchor bolts, soft-foot shim conditions, dynamic rotor balance, and coupling alignment.' },
  { id: 'mechanical_misalignment', label: 'Mechanical Misalignment', tempDelta: 11, vibDelta: 5.8, currentDelta: 2.7, pressureDelta: 0, downtimeHrs: 3.5, action: 'Perform laser shaft alignment and replace worn elastomer coupling inserts under LOTO.' },
  { id: 'conveyor_belt_damage', label: 'Conveyor Belt Damage', tempDelta: 6, vibDelta: 3.9, currentDelta: 4.4, pressureDelta: 0, downtimeHrs: 5.0, action: 'Pull e-stop, apply LOTO, inspect belt splice, tracking rollers, and drive drum lagging.' },
  { id: 'pump_cavitation', label: 'Pump Cavitation', tempDelta: 9, vibDelta: 4.8, currentDelta: -1.2, pressureDelta: -3.8, downtimeHrs: 4.5, action: 'Clear suction strainer, verify NPSHa margin, inspect impeller pitting and mechanical seal faces.' },
  { id: 'compressor_failure', label: 'Compressor Failure', tempDelta: 23, vibDelta: 4.2, currentDelta: 8.1, pressureDelta: -3.2, downtimeHrs: 9.0, action: 'Inspect intake/discharge reed valves, intercooler, and oil separator differential pressure.' },
  { id: 'sensor_malfunction', label: 'Sensor Malfunction', tempDelta: 0, vibDelta: 0.2, currentDelta: 0, pressureDelta: 0, downtimeHrs: 1.0, action: 'Cross-check redundant sensor channel, inspect shielding/termination, and recalibrate probe.' },
  { id: 'excessive_machine_load', label: 'Excessive Machine Load', tempDelta: 18, vibDelta: 2.9, currentDelta: 9.8, pressureDelta: 1.6, downtimeHrs: 2.5, action: 'Reduce feed rate to nameplate limit, check material jam/choke, and verify drive torque limits.' },
];

export const REGIONAL_EMISSION_PRESETS = [
  { id: 'india_cea', label: 'India (CEA Grid Avg)', factor: 0.71, source: 'Central Electricity Authority India CO2 baseline (editable estimate)' },
  { id: 'us_epa', label: 'United States (EPA eGRID)', factor: 0.39, source: 'US EPA eGRID national average (editable estimate)' },
  { id: 'eu_avg', label: 'European Union (Avg)', factor: 0.25, source: 'EU grid average benchmark (editable estimate)' },
  { id: 'uk_defra', label: 'United Kingdom (DESNZ)', factor: 0.21, source: 'UK grid factor benchmark (editable estimate)' },
  { id: 'global_iea', label: 'Global Average (IEA)', factor: 0.44, source: 'IEA global electricity intensity estimate (editable)' },
];

export function ensureDefaultScadaDevices(): ScadaDeviceRecord[] {
  if (!db.state.scada_devices) db.state.scada_devices = [];
  if (db.state.scada_devices.length > 0) return db.state.scada_devices;
  const now = new Date().toISOString();
  db.state.scada_devices = [
    {
      device_id: 'PLC-S7-1500-01',
      factory_id: 'FAC-01',
      machine_id: db.state.machines[0]?.machine_id || 'M001',
      name: 'Main Drive Line PLC (Siemens S7-1500)',
      device_type: 'PLC',
      manufacturer: 'Siemens',
      protocol: 'OPC_UA',
      endpoint_label: 'opc.tcp://[internal-ot-vlan]:4840',
      status: 'simulated_active',
      mode: 'read_only',
      latency_ms: 18,
      packet_loss_pct: 0.1,
      firmware_version: 'V3.0.3',
      last_heartbeat: now,
      registered_by: 'system',
      created_at: now,
    },
    {
      device_id: 'PLC-AB-5069-02',
      factory_id: 'FAC-02',
      machine_id: db.state.machines[1]?.machine_id || 'M002',
      name: 'Pump & Hydraulics Controller (CompactLogix)',
      device_type: 'PLC',
      manufacturer: 'Rockwell Allen-Bradley',
      protocol: 'MODBUS_TCP',
      endpoint_label: 'modbus://[ot-gateway-02]:502 (Read-Only)',
      status: 'simulated_active',
      mode: 'read_only',
      latency_ms: 26,
      packet_loss_pct: 0.2,
      firmware_version: 'V35.011',
      last_heartbeat: now,
      registered_by: 'system',
      created_at: now,
    },
    {
      device_id: 'SCADA-HUB-01',
      factory_id: 'FAC-01',
      name: 'Plant Supervisory SCADA Node',
      device_type: 'SCADA_SERVER',
      manufacturer: 'Ignition / Unified OT Bridge',
      protocol: 'MQTT',
      endpoint_label: 'mqtts://[plant-broker]:8883 (Sparkplug B)',
      status: 'simulated_active',
      mode: 'read_only',
      latency_ms: 14,
      packet_loss_pct: 0.0,
      firmware_version: '8.1.38',
      last_heartbeat: now,
      registered_by: 'system',
      created_at: now,
    },
    {
      device_id: 'GW-IIOT-03',
      factory_id: 'FAC-03',
      machine_id: db.state.machines[2]?.machine_id || 'M003',
      name: 'Edge Vibration & Thermal Gateway',
      device_type: 'IIOT_GATEWAY',
      manufacturer: 'Advantech / Schneider',
      protocol: 'WEBSOCKET',
      endpoint_label: 'wss://[internal-edge-gw]/telemetry',
      status: 'degraded',
      mode: 'read_only',
      latency_ms: 112,
      packet_loss_pct: 2.4,
      firmware_version: '2.4.1',
      last_heartbeat: now,
      registered_by: 'system',
      created_at: now,
    },
  ];
  return db.state.scada_devices;
}

export function ensureDefaultScadaEvents(): ScadaEventRecord[] {
  if (!db.state.scada_events) db.state.scada_events = [];
  if (db.state.scada_events.length > 0) return db.state.scada_events;
  const now = new Date().toISOString();
  const topInc = db.state.incidents[0];
  db.state.scada_events = [
    {
      event_id: 'SCE-001',
      device_id: 'PLC-S7-1500-01',
      factory_id: 'FAC-01',
      machine_id: topInc?.machine_id || 'M001',
      event_type: 'alarm_correlated',
      severity: 'warning',
      message: 'SCADA high-vibration bit correlated with AI incident queue (simulated stream).',
      correlated_incident_id: topInc?.incident_id,
      timestamp: now,
    },
    {
      event_id: 'SCE-002',
      device_id: 'GW-IIOT-03',
      factory_id: 'FAC-03',
      event_type: 'comm_interruption',
      severity: 'warning',
      message: 'Transient packet loss spike (2.4%) detected on Edge Gateway — auto-reconnect active.',
      timestamp: now,
    },
  ];
  return db.state.scada_events;
}

export function ensureDefaultOtSecurityIncidents(): OtSecurityIncidentRecord[] {
  if (!db.state.ot_security_incidents) db.state.ot_security_incidents = [];
  if (db.state.ot_security_incidents.length > 0) return db.state.ot_security_incidents;
  const now = new Date().toISOString();
  db.state.ot_security_incidents = [
    {
      sec_id: 'SEC-OT-001',
      factory_id: 'FAC-02',
      device_id: 'PLC-AB-5069-02',
      category: 'plc_comm_anomaly',
      severity: 'medium',
      status: 'investigating',
      title: 'Unexpected Modbus Register Poll Rate Spike (Simulated Baseline)',
      evidence: 'Observed 4× normal read-only polling frequency from internal gateway VLAN (no write coils executed).',
      recommended_containment: 'Verify authorised historian schedule; confirm firewall ACL restricts Modbus TCP port 502 to allowlisted gateways only.',
      operational_impact: 'Minor PLC scan-cycle latency increase (~6ms). No physical equipment actuation occurred.',
      created_at: now,
      updated_at: now,
    },
    {
      sec_id: 'SEC-OT-002',
      factory_id: 'FAC-01',
      category: 'unauthorized_api',
      severity: 'low',
      status: 'contained',
      title: 'Unauthenticated API Mutation Blocked by RBAC Middleware',
      evidence: 'Server auth gate rejected write attempt lacking valid Bearer session token (HTTP 401).',
      recommended_containment: 'No action required unless repeated from an unfamiliar source; monitor immutable audit trail.',
      operational_impact: 'Zero impact — request blocked before touching operational state.',
      created_at: now,
      updated_at: now,
    },
  ];
  return db.state.ot_security_incidents;
}

export function ensureEnergyCarbonConfig(): EnergyCarbonConfig {
  if (!db.state.energy_config) {
    db.state.energy_config = {
      emission_factor_kg_per_kwh: 0.71,
      region_label: 'India (CEA Grid Avg)',
      renewable_share_pct: 18,
      source_note: 'Editable regional grid emission factor estimate. Connect certified smart meters & utility invoices for audited Scope 2 reporting.',
      updated_by: 'system',
      updated_at: new Date().toISOString(),
    };
  }
  return db.state.energy_config;
}

export function runDigitalTwinFailureSimulation(params: {
  machineId: string;
  componentId: string;
  scenarioId: string;
  severityPct: number;
  loadPct: number;
  ambientTempC: number;
  durationHours: number;
  createdBy: string;
}): DtFailureSimRun {
  const machine = db.getMachine(params.machineId);
  if (!machine) throw new Error('Machine not found.');
  const scenario = DT_FAILURE_SCENARIOS_15.find((s) => s.id === params.scenarioId) || DT_FAILURE_SCENARIOS_15[0];
  const sev = Math.max(10, Math.min(100, params.severityPct)) / 100;
  const loadFactor = Math.max(0.4, Math.min(1.5, params.loadPct / 80));
  const ambDelta = (params.ambientTempC - 25) * 0.35;
  const duration = Math.max(1, Math.min(168, params.durationHours));

  const baseline = {
    health_score: Number(machine.health_score.toFixed(1)),
    temperature_c: Number(machine.temperature.toFixed(1)),
    vibration_mms: Number(machine.vibration.toFixed(2)),
    current_a: Number(machine.current.toFixed(1)),
    pressure_bar: Number(machine.pressure.toFixed(1)),
    rpm: Math.round(machine.rpm),
  };

  const predTemp = Number((baseline.temperature_c + scenario.tempDelta * sev * loadFactor + ambDelta).toFixed(1));
  const predVib = Number(Math.max(0.1, baseline.vibration_mms + scenario.vibDelta * sev * loadFactor).toFixed(2));
  const predCurrent = Number(Math.max(0.5, baseline.current_a + scenario.currentDelta * sev * loadFactor).toFixed(1));
  const predPressure = Number(Math.max(0, baseline.pressure_bar + scenario.pressureDelta * sev).toFixed(1));
  const healthDrop = Math.min(baseline.health_score - 8, 12 + sev * 48 * loadFactor);
  const predHealth = Number(Math.max(8, baseline.health_score - healthDrop).toFixed(1));

  const stages = ['Incipient Onset', 'Early Degradation', 'Accelerated Stress', 'Pre-Fault Critical', 'Projected Failure Limit'];
  const progression = stages.map((stageLabel, idx) => {
    const frac = (idx + 1) / stages.length;
    const h = Number(Math.max(8, baseline.health_score - healthDrop * frac).toFixed(1));
    const t = Number((baseline.temperature_c + (predTemp - baseline.temperature_c) * frac).toFixed(1));
    const v = Number((baseline.vibration_mms + (predVib - baseline.vibration_mms) * frac).toFixed(2));
    const risk = Math.min(99, Math.round(20 + (100 - h) * 0.85));
    return {
      step: idx + 1,
      hour: Number((duration * frac).toFixed(1)),
      stage_label: stageLabel,
      health_pct: h,
      temp_c: t,
      vibration_mms: v,
      risk_score: risk,
    };
  });

  const estRulHours = scenario.id === 'sensor_malfunction'
    ? null
    : Number(Math.max(4, ((predHealth / 100) * 180) / Math.max(0.5, loadFactor * (0.6 + sev))).toFixed(0));

  const run: DtFailureSimRun = {
    sim_id: `DTS-${Date.now().toString(36).toUpperCase()}`,
    machine_id: machine.machine_id,
    component_id: params.componentId || 'GENERAL-ASSEMBLY',
    scenario_id: scenario.id,
    scenario_label: scenario.label,
    parameters: {
      severity_pct: Math.round(sev * 100),
      load_pct: params.loadPct,
      ambient_temp_c: params.ambientTempC,
      duration_hours: duration,
    },
    baseline_telemetry: baseline,
    predicted_telemetry: {
      health_score: predHealth,
      temperature_c: predTemp,
      vibration_mms: predVib,
      current_a: predCurrent,
      pressure_bar: predPressure,
      rpm: baseline.rpm,
    },
    progression,
    estimated_rul_hours: estRulHours,
    rul_note: estRulHours === null
      ? 'RUL not applicable for sensor/instrumentation drift.'
      : 'Modelled heuristic projection from current state and scenario severity — requires run-to-failure validation before maintenance deferrals.',
    predicted_downtime_hours: Number((scenario.downtimeHrs * (0.7 + sev * 0.6)).toFixed(1)),
    maintenance_recommendation: scenario.action,
    provenance: 'MODELLED_SIMULATION',
    created_by: params.createdBy,
    created_at: new Date().toISOString(),
  };

  if (!db.state.dt_sim_runs) db.state.dt_sim_runs = [];
  db.state.dt_sim_runs.unshift(run);
  db.state.dt_sim_runs = db.state.dt_sim_runs.slice(0, 60);
  db.persist();
  return run;
}

const FACTORY_GEO_DEFAULTS: Record<string, { lat: number; lon: number; country: string; state: string; city: string; facility_type: string }> = {
  'FAC-01': { lat: 12.9716, lon: 77.5946, country: 'India', state: 'Karnataka', city: 'Bengaluru', facility_type: 'Production Plant' },
  'FAC-02': { lat: 19.076, lon: 72.8777, country: 'India', state: 'Maharashtra', city: 'Mumbai', facility_type: 'Heavy Engineering Plant' },
  'FAC-03': { lat: 11.1085, lon: 77.3411, country: 'India', state: 'Tamil Nadu', city: 'Tiruppur', facility_type: 'Garment & Textile Plant' },
  'FAC-04': { lat: 28.4595, lon: 77.0266, country: 'India', state: 'Haryana', city: 'Gurugram', facility_type: 'Assembly & Logistics Depot' },
};

export function buildGlobalControlTowerSnapshot(userRole?: string, assignedFactoryIds?: string[]) {
  const isAdmin = userRole === 'admin';
  const restrict = !isAdmin && Array.isArray(assignedFactoryIds) && assignedFactoryIds.length > 0;
  const visibleFactories = db.state.factories.filter((f) => !restrict || assignedFactoryIds!.includes(f.factory_id));

  const factoryCards = visibleFactories.map((f, idx) => {
    const geo = FACTORY_GEO_DEFAULTS[f.factory_id] || {
      lat: 20 + ((idx * 17) % 35) - 10,
      lon: 10 + ((idx * 43) % 100) - 20,
      country: 'Global',
      state: 'Industrial Zone',
      city: f.location || 'Site',
      facility_type: 'Industrial Facility',
    };
    const machines = db.state.machines.filter((m) => m.factory_id === f.factory_id);
    const incidents = db.state.incidents.filter((i) => i.factory_id === f.factory_id && i.status !== 'resolved');
    const criticalFaults = incidents.filter((i) => i.severity === 'critical').length;
    const online = machines.filter((m) => m.operational_state !== 'offline').length;
    const offline = machines.filter((m) => m.operational_state === 'offline').length;
    const avgHealth = machines.length ? Number((machines.reduce((s, m) => s + m.health_score, 0) / machines.length).toFixed(1)) : 0;
    const powerKw = Number(machines.reduce((s, m) => s + (m.energy_kw || 0), 0).toFixed(1));
    const running = machines.filter((m) => m.operational_state === 'running').length;
    const utilPct = machines.length ? Number(((running / machines.length) * 100).toFixed(1)) : 0;
    const downtimeHrs = Number((criticalFaults * 2.4 + offline * 5.0).toFixed(1));
    const efficiencyPct = Number(Math.max(0, Math.min(100, avgHealth * 0.65 + utilPct * 0.35)).toFixed(1));
    const outputUnits = Math.round(machines.length * 140 * (efficiencyPct / 100));

    return {
      factory_id: f.factory_id,
      name: f.name,
      company_name: f.company_name || 'INDUSTRIAL-GUARD Partner Group',
      location: f.location,
      sector: f.sector,
      approval_status: f.approval_status || 'approved',
      ...geo,
      total_machines: machines.length,
      online_machines: online,
      offline_machines: offline,
      critical_faults: criticalFaults,
      active_incidents: incidents.length,
      production_output_units: outputUnits,
      utilization_pct: utilPct,
      efficiency_pct: efficiencyPct,
      avg_health_pct: avgHealth,
      downtime_hours: downtimeHrs,
      energy_consumption_kwh_day: Math.round(powerKw * 16),
      maintenance_open: db.state.maintenance_work_orders.filter((w) => machines.some((m) => m.machine_id === w.machine_id) && w.status !== 'verified').length,
    };
  });

  const sortedByEff = [...factoryCards].sort((a, b) => b.efficiency_pct - a.efficiency_pct);
  return {
    generated_at: new Date().toISOString(),
    tenant_scoped: restrict,
    summary: {
      total_factories: factoryCards.length,
      total_machines: factoryCards.reduce((s, f) => s + f.total_machines, 0),
      online_machines: factoryCards.reduce((s, f) => s + f.online_machines, 0),
      offline_machines: factoryCards.reduce((s, f) => s + f.offline_machines, 0),
      critical_faults: factoryCards.reduce((s, f) => s + f.critical_faults, 0),
      active_incidents: factoryCards.reduce((s, f) => s + f.active_incidents, 0),
      total_energy_kwh_day: factoryCards.reduce((s, f) => s + f.energy_consumption_kwh_day, 0),
      top_factory: sortedByEff[0]?.name || null,
    },
    factories: factoryCards,
    rankings: sortedByEff.map((f, i) => ({ rank: i + 1, factory_id: f.factory_id, name: f.name, efficiency_pct: f.efficiency_pct, downtime_hours: f.downtime_hours })),
  };
}

export function buildEnergyCarbonSnapshot(factoryId?: string) {
  const cfg = ensureEnergyCarbonConfig();
  const machines = db.state.machines.filter((m) => !factoryId || factoryId === 'ALL' || m.factory_id === factoryId);
  const netGridFactor = cfg.emission_factor_kg_per_kwh * (1 - Math.max(0, Math.min(100, cfg.renewable_share_pct)) / 100);

  const machineRows = machines.map((m) => {
    const powerKw = Math.max(0.4, Number(m.energy_kw || 5.2));
    const dailyKwh = Number((powerKw * 16).toFixed(1));
    const idleKwh = Number((powerKw * (m.operational_state === 'warning' ? 3.2 : m.operational_state === 'running' ? 1.1 : 0.6)).toFixed(1));
    const unitsDay = Math.max(10, Math.round(140 * Math.max(0.2, m.health_score / 100)));
    const kwhPerUnit = Number((dailyKwh / unitsDay).toFixed(3));
    const effPct = Number(Math.max(25, Math.min(98, m.health_score * 0.85 + 8)).toFixed(1));
    const co2KgDay = Number((dailyKwh * netGridFactor).toFixed(2));
    const abnormal = m.health_score < 68 || powerKw > 35;

    return {
      machine_id: m.machine_id,
      name: m.name,
      factory_id: m.factory_id,
      machine_type: m.machine_type,
      power_kw: powerKw,
      daily_kwh: dailyKwh,
      idle_kwh: idleKwh,
      operating_hours: m.operating_hours,
      kwh_per_unit: kwhPerUnit,
      efficiency_pct: effPct,
      co2_kg_day: co2KgDay,
      abnormal_usage: abnormal,
      provenance: m.simulation_flag ? 'SIMULATED_ESTIMATE' : 'METERED_DERIVED',
    };
  });

  const totalDailyKwh = Number(machineRows.reduce((s, r) => s + r.daily_kwh, 0).toFixed(1));
  const totalIdleKwh = Number(machineRows.reduce((s, r) => s + r.idle_kwh, 0).toFixed(1));
  const totalCo2KgDay = Number(machineRows.reduce((s, r) => s + r.co2_kg_day, 0).toFixed(1));
  const peakDemandKw = Number((machineRows.reduce((s, r) => s + r.power_kw, 0) * 1.18).toFixed(1));

  // Illustrative plant utility breakdowns derived proportionally from machine power
  const compressedAirKwh = Number((totalDailyKwh * 0.14).toFixed(1));
  const hvacCoolingKwh = Number((totalDailyKwh * 0.19).toFixed(1));
  const waterM3Est = Number((machines.length * 1.8).toFixed(1));
  const fuelLitersEst = Number((machines.length * 4.5).toFixed(1));
  const renewableKwh = Number((totalDailyKwh * (cfg.renewable_share_pct / 100)).toFixed(1));

  const excessiveMachines = machineRows.filter((r) => r.abnormal_usage);
  const potentialSavingsKwhDay = Number((totalIdleKwh * 0.55 + excessiveMachines.reduce((s, r) => s + r.daily_kwh * 0.12, 0)).toFixed(1));
  const potentialCo2SavedKgYear = Number((potentialSavingsKwhDay * netGridFactor * 300).toFixed(0));

  const recommendations = [
    ...(excessiveMachines.length > 0
      ? [`Inspect ${excessiveMachines.slice(0, 3).map((m) => m.machine_id).join(', ')} for elevated power draw relative to health score.`]
      : ['All tracked assets operating within nominal estimated energy bands.']),
    `Target ${Math.round(totalIdleKwh * 0.55)} kWh/day idle-load reduction via automated shift standby scheduling.`,
    `Peak demand estimated at ${peakDemandKw} kW — stagger heavy-load startups (compressors/presses) by 15 minutes.`,
    `Increasing solar/renewable share from ${cfg.renewable_share_pct}% to ${Math.min(80, cfg.renewable_share_pct + 15)}% could cut ~${Math.round(totalDailyKwh * 0.15 * cfg.emission_factor_kg_per_kwh * 300)} kg CO₂/year.`,
  ];

  return {
    config: cfg,
    presets: REGIONAL_EMISSION_PRESETS,
    summary: {
      total_daily_kwh: totalDailyKwh,
      peak_demand_kw: peakDemandKw,
      idle_kwh_day: totalIdleKwh,
      compressed_air_kwh_est: compressedAirKwh,
      hvac_cooling_kwh_est: hvacCoolingKwh,
      water_m3_est: waterM3Est,
      fuel_liters_est: fuelLitersEst,
      renewable_kwh_day: renewableKwh,
      estimated_co2_kg_day: totalCo2KgDay,
      estimated_co2_tons_year: Number(((totalCo2KgDay * 300) / 1000).toFixed(2)),
      potential_savings_kwh_day: potentialSavingsKwhDay,
      potential_co2_saved_kg_year: potentialCo2SavedKgYear,
    },
    machines: machineRows,
    recommendations,
    methodology: `CO2 = Daily kWh × Grid Factor (${cfg.emission_factor_kg_per_kwh} kg/kWh) × (1 − Renewable Share ${cfg.renewable_share_pct}%). Annualised over 300 operating days. Values are clearly labelled estimates until live smart meters and utility invoices are integrated.`,
  };
}

export async function buildEnergyCarbonExcelBuffer(factoryId?: string): Promise<Buffer> {
  const snap = buildEnergyCarbonSnapshot(factoryId);
  const wb = new ExcelJS.Workbook();
  wb.creator = 'INDUSTRIAL-GUARD X Sustainability Engine';
  wb.created = new Date();

  const wsSum = wb.addWorksheet('Sustainability Summary');
  wsSum.columns = [
    { header: 'Metric', key: 'metric', width: 38 },
    { header: 'Value', key: 'value', width: 22 },
    { header: 'Notes / Assumptions', key: 'note', width: 54 },
  ];
  wsSum.addRows([
    { metric: 'Region / Emission Factor', value: `${snap.config.region_label} (${snap.config.emission_factor_kg_per_kwh} kg CO2/kWh)`, note: snap.config.source_note },
    { metric: 'Renewable Energy Share (%)', value: snap.config.renewable_share_pct, note: 'Editable configuration' },
    { metric: 'Total Electricity Consumption (kWh/day)', value: snap.summary.total_daily_kwh, note: 'Derived from machine kW × 16h shift estimate' },
    { metric: 'Peak Power Demand (kW)', value: snap.summary.peak_demand_kw, note: 'Estimated coincident demand factor 1.18' },
    { metric: 'Idle Energy Usage (kWh/day)', value: snap.summary.idle_kwh_day, note: 'Reduction target via standby automation' },
    { metric: 'Compressed Air (kWh/day est)', value: snap.summary.compressed_air_kwh_est, note: 'Proportional estimate until flow/sub-meter connected' },
    { metric: 'Heating & Cooling (kWh/day est)', value: snap.summary.hvac_cooling_kwh_est, note: 'Proportional estimate' },
    { metric: 'Water Consumption (m3/day est)', value: snap.summary.water_m3_est, note: 'Estimated baseline' },
    { metric: 'Estimated CO2 Emissions (kg/day)', value: snap.summary.estimated_co2_kg_day, note: snap.methodology },
    { metric: 'Projected Annual CO2 (tonnes/yr)', value: snap.summary.estimated_co2_tons_year, note: '300 operating days/year' },
    { metric: 'Potential Energy Savings (kWh/day)', value: snap.summary.potential_savings_kwh_day, note: 'Idle + abnormal-draw optimization' },
  ]);

  const wsM = wb.addWorksheet('Machine Energy & Carbon');
  wsM.columns = [
    { header: 'Machine ID', key: 'machine_id', width: 12 },
    { header: 'Name', key: 'name', width: 32 },
    { header: 'Factory', key: 'factory_id', width: 10 },
    { header: 'Power (kW)', key: 'power_kw', width: 12 },
    { header: 'Daily kWh', key: 'daily_kwh', width: 12 },
    { header: 'Idle kWh', key: 'idle_kwh', width: 12 },
    { header: 'kWh / Unit', key: 'kwh_per_unit', width: 12 },
    { header: 'Efficiency %', key: 'efficiency_pct', width: 14 },
    { header: 'CO2 kg/day', key: 'co2_kg_day', width: 13 },
    { header: 'Abnormal', key: 'abnormal_usage', width: 10 },
    { header: 'Provenance', key: 'provenance', width: 20 },
  ];
  wsM.addRows(snap.machines);

  wb.worksheets.forEach((ws) => {
    ws.views = [{ state: 'frozen', ySplit: 1 }];
    const hdr = ws.getRow(1);
    hdr.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    hdr.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F192B' } };
  });

  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}

export function buildIndustry5CommandSnapshot() {
  const scada = ensureDefaultScadaDevices();
  const scadaEvents = ensureDefaultScadaEvents();
  const sec = ensureDefaultOtSecurityIncidents();
  const sims = db.state.dt_sim_runs || [];
  const remoteSessions = db.state.remote_expert_sessions || [];
  const energy = buildEnergyCarbonSnapshot('ALL');
  const tower = buildGlobalControlTowerSnapshot('admin');
  const activeMaintenance = db.state.maintenance_work_orders.filter((w) => w.status !== 'verified').length;

  return {
    generated_at: new Date().toISOString(),
    kpis: {
      global_machine_health_pct: db.state.machines.length
        ? Number((db.state.machines.reduce((s, m) => s + m.health_score, 0) / db.state.machines.length).toFixed(1))
        : 0,
      connected_factories: tower.summary.total_factories,
      critical_incidents: tower.summary.critical_faults,
      active_maintenance: activeMaintenance,
      scada_devices_total: scada.length,
      scada_degraded_or_offline: scada.filter((d) => d.status === 'degraded' || d.status === 'offline').length,
      cybersecurity_open_alerts: sec.filter((s) => s.status === 'detected' || s.status === 'investigating').length,
      dt_simulations_saved: sims.length,
      daily_energy_kwh: energy.summary.total_daily_kwh,
      estimated_co2_kg_day: energy.summary.estimated_co2_kg_day,
      active_remote_expert_sessions: remoteSessions.filter((r) => r.status === 'active').length,
      scada_events_logged: scadaEvents.length,
    },
    cross_module_trace: [
      { step: 1, module: 'SCADA & PLC', status: `${scada.length} devices (read-only default)` },
      { step: 2, module: 'Digital Twin', status: `${db.state.machines.length} twins + ${sims.length} failure sim runs` },
      { step: 3, module: '10 AI Agents', status: `${db.state.investigations.length} investigations` },
      { step: 4, module: 'OT Cybersecurity', status: `${sec.length} tracked security events` },
      { step: 5, module: 'Control Tower', status: `${tower.summary.total_factories} facilities mapped` },
      { step: 6, module: 'AR Remote Expert', status: `${remoteSessions.length} collaborative sessions` },
      { step: 7, module: 'Energy & Carbon', status: `${energy.summary.estimated_co2_kg_day} kg CO₂/day (est)` },
      { step: 8, module: 'Incident & Maintenance', status: `${db.state.incidents.length} incidents · ${activeMaintenance} open work orders` },
    ],
  };
}
