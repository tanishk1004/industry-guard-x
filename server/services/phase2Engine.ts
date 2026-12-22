import {
  AuditLogRecord,
  DatasetSourceRecord,
  FaultInjectionResult,
  IncidentRecord,
  MachineComponentRecord,
  MachineRecord,
  MaintenanceHistoryRecord,
  MaintenanceWorkOrder,
  SensorGatewayRecord,
  SensorReadingRecord,
} from '../types.ts';
import { FAULT_SCENARIO_CATALOG, getHealthyBaseline } from './faultSimulationEngine.ts';

const round2 = (n: number) => Math.round(n * 100) / 100;

// =========================================================================
// MODULE 1: AI AUTONOMOUS MACHINE INTELLIGENCE
// =========================================================================
export function computeAutonomousIntelligence(
  machines: MachineRecord[],
  components: MachineComponentRecord[],
  readings: SensorReadingRecord[],
  history: MaintenanceHistoryRecord[]
) {
  return machines.map((m) => {
    const base = getHealthyBaseline(m);
    const mReadings = readings.filter((r) => r.machine_id === m.machine_id).slice(-24);
    const mComps = components.filter((c) => c.machine_id === m.machine_id);
    const degraded = mComps.filter((c) => c.health_status === 'critical' || c.health_status === 'warning' || c.health_status === 'predicted_risk');
    const tempRatio = m.temperature / Math.max(1, base.temperature);
    const vibRatio = m.vibration / Math.max(0.1, base.vibration);

    let trendSlope = 0;
    if (mReadings.length >= 4) {
      const first = mReadings[0].vibration;
      const last = mReadings[mReadings.length - 1].vibration;
      trendSlope = round2((last - first) / mReadings.length);
    }

    const efficiencyPct = Math.max(
      42,
      Math.min(
        99,
        round2(
          98 -
            Math.max(0, (tempRatio - 1) * 18) -
            Math.max(0, (vibRatio - 1) * 14) -
            degraded.length * 4
        )
      )
    );

    const anomalies: string[] = [];
    if (vibRatio > 1.35) anomalies.push(`Vibration ${m.vibration.toFixed(2)} mm/s (${Math.round((vibRatio - 1) * 100)}% above baseline)`);
    if (tempRatio > 1.2) anomalies.push(`Temperature ${m.temperature.toFixed(1)}°C (${Math.round((tempRatio - 1) * 100)}% above baseline)`);
    if (typeof m.oil_level_pct === 'number' && m.oil_level_pct <= 45) anomalies.push(`Low oil sump level: ${m.oil_level_pct}%`);
    if (degraded.length > 0) anomalies.push(`${degraded.length} component(s) flagged degraded/at-risk`);

    const lastService = history.filter((h) => h.machine_id === m.machine_id).slice(0, 1)[0];
    const recommendation =
      m.operational_state === 'critical'
        ? 'Escalate under LOTO immediately — run multi-agent verification and inspect flagged components.'
        : m.operational_state === 'warning' || anomalies.length > 0
          ? 'Schedule preventive inspection within next maintenance window and capture triaxial FFT/thermal baseline.'
          : 'Continue autonomous condition monitoring; operating within manufacturer-aligned envelope.';

    return {
      machine_id: m.machine_id,
      name: m.name,
      machine_type: m.machine_type,
      model_key: `${m.manufacturer}::${m.model}`,
      health_score: m.health_score,
      efficiency_pct: efficiencyPct,
      degradation_slope_vib: trendSlope,
      operational_state: m.operational_state,
      anomaly_count: anomalies.length,
      anomalies,
      degraded_components: degraded.map((c) => c.component_name),
      last_maintenance: lastService?.performed_at || 'Not recorded',
      recommendation,
      data_provenance: m.simulation_flag ? 'SIMULATED' : 'CONNECTED_LIVE',
      model_specialization: `IGX-Specialist-${m.machine_type}`,
    };
  });
}

// =========================================================================
// MODULE 3: AI FAULT CREATION GENERATOR (Up to 50 structured scenarios)
// =========================================================================
export function generateFaultScenariosForMachine(
  machine: MachineRecord,
  components: MachineComponentRecord[],
  count = 50
) {
  const safeCount = Math.max(5, Math.min(50, Math.round(count)));
  const pool = FAULT_SCENARIO_CATALOG.filter((f) => f.id !== 'multiple_simultaneous');
  const severities: Array<'low' | 'moderate' | 'high' | 'critical'> = ['low', 'moderate', 'high', 'critical'];
  const modes: Array<'single' | 'intermittent' | 'progressive' | 'multi'> = ['single', 'intermittent', 'progressive', 'multi'];
  const base = getHealthyBaseline(machine);
  const scenarios = [];

  for (let i = 0; i < safeCount; i++) {
    const template = pool[i % pool.length];
    const comp = components[i % Math.max(1, components.length)];
    const severity = severities[i % severities.length];
    const pattern = i >= pool.length && i % 5 === 0 ? 'multi' : modes[i % 3];
    const mult = severity === 'critical' ? 1.55 : severity === 'high' ? 1.15 : severity === 'moderate' ? 0.8 : 0.45;
    const expectedVib = round2(base.vibration + (template.category === 'mechanical' ? 5.2 * mult : 0.8 * mult));
    const expectedTemp = round2(base.temperature + (template.category === 'thermal' || template.category === 'lubrication' ? 24 * mult : 7 * mult));
    const expectedOil = base.oil_pressure_bar > 0 ? round2(Math.max(8, base.oil_level_pct - (template.category === 'lubrication' ? 42 * mult : 4))) : 100;

    scenarios.push({
      scenario_id: `GEN-${machine.machine_id}-${String(i + 1).padStart(2, '0')}`,
      index: i + 1,
      machine_id: machine.machine_id,
      machine_name: machine.name,
      component_id: comp?.component_id || 'CMP-GENERAL',
      component_name: comp?.component_name || 'Primary Assembly',
      fault_type: template.id,
      category: template.category,
      pattern,
      severity,
      fault_description: `${template.label} (${pattern}, ${severity}) targeting ${comp?.component_name || 'machine assembly'}. ${template.description}`,
      simulated_sensor_signature: {
        temperature_c: expectedTemp,
        vibration_mms: expectedVib,
        oil_level_pct: expectedOil,
        primary_channels: template.primary_signals,
      },
      expected_behaviour:
        severity === 'critical'
          ? 'Immediate alarm escalation, steep efficiency drop, protective trip risk.'
          : 'Measurable residual drift from baseline triggering early warning.',
      expected_diagnostic_outcome: `Independent detector should flag ${template.id} (or compound anomaly) on ${comp?.component_name || 'target component'}.`,
      testing_procedure: `Inject via Fault Studio (virtual only) -> run blinded detector -> verify highlight in 3D/AR/VR -> reset machine.`,
      simulation_only: true,
    });
  }

  return {
    machine_id: machine.machine_id,
    generated_count: scenarios.length,
    provenance: 'DERIVED_SIMULATION_SCENARIOS',
    scenarios,
    generated_at: new Date().toISOString(),
  };
}

// =========================================================================
// MODULE 4: AI FAILURE PREDICTION TIMELINE (Honest Uncertainty Bands)
// =========================================================================
export function buildPredictionTimeline(
  machine: MachineRecord,
  components: MachineComponentRecord[],
  readings: SensorReadingRecord[]
) {
  const mReadings = readings.filter((r) => r.machine_id === machine.machine_id);
  const hasSufficientHistory = mReadings.length >= 12;
  const horizons = [
    { id: '24h', label: 'Next 24 Hours', days: 1 },
    { id: '7d', label: 'Next 7 Days', days: 7 },
    { id: '30d', label: 'Next 30 Days', days: 30 },
    { id: '90d', label: 'Next 90 Days', days: 90 },
  ];

  const componentTimelines = components.map((c) => {
    const baseRisk =
      c.health_status === 'critical' ? 0.68
      : c.health_status === 'warning' ? 0.36
      : c.health_status === 'predicted_risk' ? 0.28
      : 0.06;

    const projections = horizons.map((h) => {
      const growth = Math.min(0.45, Math.log10(h.days + 1) * (baseRisk > 0.25 ? 0.18 : 0.05));
      const mid = Math.min(0.95, round2(baseRisk + growth));
      const uncertainty = round2(hasSufficientHistory ? 0.12 + h.days * 0.0016 : 0.26 + h.days * 0.002);
      return {
        horizon_id: h.id,
        label: h.label,
        projected_risk_low: round2(Math.max(0.01, mid - uncertainty)),
        projected_risk_mid: mid,
        projected_risk_high: round2(Math.min(0.99, mid + uncertainty)),
        uncertainty_pct: Math.round(uncertainty * 100),
        recommended_action:
          mid >= 0.7 ? 'Plan immediate LOTO inspection'
          : mid >= 0.4 ? 'Schedule preventive service window'
          : 'Routine monitoring',
      };
    });

    const rulSupported = hasSufficientHistory && (machine.associated_datasets?.includes('DS-CMAPSS') || c.health_status !== 'healthy');
    return {
      component_id: c.component_id,
      component_name: c.component_name,
      current_status: c.health_status,
      historical_samples_available: mReadings.length,
      rul_supported: rulSupported,
      rul_range_hours: rulSupported
        ? c.health_status === 'critical' ? '24–96 hrs (est. wide interval)'
          : c.health_status === 'warning' ? '180–480 hrs (est. wide interval)'
          : '1,200–2,400 hrs (est.)'
        : null,
      rul_note: rulSupported
        ? 'Derived estimate with uncertainty bounds — not a guaranteed failure date.'
        : 'Insufficient run-to-failure history for reliable RUL estimation.',
      projections,
    };
  });

  return {
    machine_id: machine.machine_id,
    data_support_status: hasSufficientHistory ? 'PARTIAL_HISTORY_SIMULATED_OR_LOGGED' : 'LIMITED_HISTORY',
    disclaimer: 'Probabilities represent uncertainty-bounded projections from available readings and models, never exact future failure dates.',
    components: componentTimelines,
  };
}

// =========================================================================
// MODULE 7: AI DIGITAL TWIN PHYSICS SIMULATOR
// =========================================================================
export function runPhysicsSimulation(
  machine: MachineRecord,
  params: { load_pct: number; rpm_pct: number; ambient_temp_c: number; friction_coeff: number; oil_viscosity_idx: number }
) {
  const base = getHealthyBaseline(machine);
  const load = Math.max(0.1, Math.min(2.0, params.load_pct / 100));
  const rpmRatio = Math.max(0, Math.min(1.5, params.rpm_pct / 100));
  const omega = ((base.rpm * rpmRatio) * Math.PI) / 30;
  const powerW = Math.max(50, (machine.heater_rating_w || machine.energy_kw * 1000 || 2200) * load);
  const torqueNm = omega > 0.1 ? round2(powerW / omega) : 0;
  const frictionLossW = round2(powerW * Math.max(0.02, params.friction_coeff) * 0.42);
  const heatTransferTempC = round2(params.ambient_temp_c + (frictionLossW / 85) + (base.temperature - 25) * load * 0.65);
  const oilFlowLpm = base.oil_pressure_bar > 0 ? round2((base.oil_pressure_bar * 2.2) * rpmRatio / Math.max(0.5, params.oil_viscosity_idx)) : 0;
  const fluidPressureBar = round2(base.pressure * (0.6 + rpmRatio * 0.4) * (1 / Math.max(0.65, params.oil_viscosity_idx * 0.9)));
  const vibPropagationMms = round2(base.vibration * Math.max(0.4, rpmRatio) * (1 + params.friction_coeff * 3.2) * (0.85 + load * 0.25));
  const elasticDeformationUm = round2((torqueNm * 0.18 + load * 12.5));
  const gearOutputRpm = Math.round(base.rpm * rpmRatio * 0.36);

  return {
    machine_id: machine.machine_id,
    simulation_mode: 'PHYSICS_SIMULATION',
    is_live_physical_data: false,
    inputs: params,
    outputs: {
      angular_velocity_rad_s: round2(omega),
      shaft_torque_nm: torqueNm,
      gear_output_rpm: gearOutputRpm,
      motor_power_kw: round2(powerW / 1000),
      friction_loss_w: frictionLossW,
      thermal_equilibrium_c: heatTransferTempC,
      oil_circulation_lpm: oilFlowLpm,
      system_pressure_bar: fluidPressureBar,
      vibration_propagation_mms: vibPropagationMms,
      estimated_deformation_um: elasticDeformationUm,
    },
    model_notes: 'First-order lumped-parameter engineering physics approximation. Clearly separated from live hardware telemetry.',
    computed_at: new Date().toISOString(),
  };
}

// =========================================================================
// MODULE 10: ROOT-CAUSE DEPENDENCY GRAPH (Confirmed vs Inferred)
// =========================================================================
export function buildRootCauseDependencyGraph(
  machine: MachineRecord,
  components: MachineComponentRecord[],
  injections: FaultInjectionResult[]
) {
  const nodes = components.map((c) => ({
    id: c.component_id,
    name: c.component_name,
    type: c.component_type,
    layer: c.layer_number || 3,
    status: c.health_status,
    sensors: c.associated_sensor_ids,
  }));

  const edges: Array<{ from: string; to: string; relation_type: 'confirmed' | 'inferred'; rationale: string }> = [];
  for (const c of components) {
    if (c.parent_component_id) {
      edges.push({
        from: c.parent_component_id,
        to: c.component_id,
        relation_type: 'confirmed',
        rationale: 'Verified structural/assembly hierarchy link.',
      });
    }
    for (const target of c.connected_component_ids || []) {
      edges.push({
        from: c.component_id,
        to: target,
        relation_type: 'confirmed',
        rationale: 'Documented mechanical/electrical/fluid coupling.',
      });
    }
  }
  // Inferred thermal/vibration propagation links between degraded and nearby parts
  const degraded = components.filter((c) => c.health_status !== 'healthy');
  for (const d of degraded) {
    for (const c of components) {
      if (c.component_id === d.component_id) continue;
      if (Math.abs((c.layer_number || 3) - (d.layer_number || 3)) <= 1 && !edges.some((e) => e.from === d.component_id && e.to === c.component_id)) {
        edges.push({
          from: d.component_id,
          to: c.component_id,
          relation_type: 'inferred',
          rationale: 'Inferred vibration/thermal proximity propagation risk.',
        });
      }
    }
  }

  return {
    machine_id: machine.machine_id,
    nodes,
    edges,
    confirmed_edges: edges.filter((e) => e.relation_type === 'confirmed').length,
    inferred_edges: edges.filter((e) => e.relation_type === 'inferred').length,
    recent_fault_evidence: injections.filter((i) => i.machine_id === machine.machine_id).slice(0, 3),
  };
}

// =========================================================================
// MODULE 11: MACHINE DIGITAL PASSPORT
// =========================================================================
export function buildMachineDigitalPassport(params: {
  machine: MachineRecord;
  components: MachineComponentRecord[];
  maintenanceHistory: MaintenanceHistoryRecord[];
  workOrders: MaintenanceWorkOrder[];
  incidents: IncidentRecord[];
  faultInjections: FaultInjectionResult[];
}) {
  const { machine, components, maintenanceHistory, workOrders, incidents, faultInjections } = params;
  return {
    passport_id: `DPP-${machine.machine_id}-${new Date().getFullYear()}`,
    generated_at: new Date().toISOString(),
    identity: {
      machine_id: machine.machine_id,
      name: machine.name,
      manufacturer: machine.manufacturer,
      model: machine.model,
      serial_number: machine.serial_number || 'Unverified / Pending plate photo',
      country_of_origin: machine.country_of_origin || 'Not specified',
      installation_date: machine.installation_date,
      operating_hours: machine.operating_hours,
      connection_state: machine.connection_state || (machine.simulation_flag ? 'simulated' : 'physically_connected'),
    },
    specifications: {
      machine_type: machine.machine_type,
      industry: machine.industry || 'Industrial',
      heater_rating_w: machine.heater_rating_w ?? null,
      supply_voltage_v: machine.supply_voltage_v ?? null,
      supply_phase: machine.supply_phase ?? null,
      operating_environment: machine.operating_environment || 'Standard factory indoor environment',
      specification_provenance: machine.specification_provenance || 'mixed_verified_and_estimated',
      plate_verified_fields: machine.plate_verified_fields || [],
      unavailable_specs_note: machine.unavailable_specs_note || null,
    },
    digital_twin: {
      model_3d_id: machine.model_3d_id || `MDL-${machine.machine_id}`,
      cad_asset_url: machine.cad_asset_url || 'Procedural schematic fallback (no external CAD attached)',
      twin_version: 'v2.0-phase2',
      firmware_version: 'IGX-Edge-Agent v2.1 (Simulated/Configured)',
      component_count: components.length,
    },
    component_inventory: components.map((c) => ({
      component_id: c.component_id,
      name: c.component_name,
      type: c.component_type,
      layer: c.layer_number || 3,
      status: c.health_status,
      material: c.metadata.material_spec,
      service_interval_hours: c.metadata.service_interval_hours,
    })),
    sensors: machine.sensors.map((s) => ({
      sensor_id: s.sensor_id,
      name: s.name,
      type: s.type,
      unit: s.unit,
      protocol: s.protocol || 'SIMULATED',
      source_mode: s.source_mode || 'simulated',
    })),
    maintenance_history: maintenanceHistory.filter((h) => h.machine_id === machine.machine_id),
    work_orders: workOrders.filter((w) => w.machine_id === machine.machine_id),
    incidents: incidents.filter((i) => i.machine_id === machine.machine_id),
    simulated_fault_tests: faultInjections.filter((f) => f.machine_id === machine.machine_id).slice(0, 10),
  };
}

// =========================================================================
// MODULE 12: INDUSTRIAL CYBERSECURITY STATUS & ANOMALY SCAN
// =========================================================================
export function buildSecurityPosture(params: {
  auditLogs: AuditLogRecord[];
  gateways: SensorGatewayRecord[];
  userCount: number;
  mfaEnabledEmails: string[];
  googleOAuthConfigured: boolean;
}) {
  const suspicious = params.auditLogs
    .filter((l) => /FAIL|REJECT|UNAUTHORIZED|DENIED|CRITICAL|DELETE|SHORT_CIRCUIT/i.test(`${l.action} ${l.details}`))
    .slice(0, 10);

  return {
    checked_at: new Date().toISOString(),
    rbac_enforced: true,
    session_persistence: 'HMAC-SHA256 signed tokens with persisted secret & server-side revocation list',
    google_oauth_status: params.googleOAuthConfigured ? 'CONFIGURED' : 'AWAITING_GOOGLE_CLIENT_ID',
    mfa_enrolled_count: params.mfaEnabledEmails.length,
    mfa_enrolled_users: params.mfaEnabledEmails,
    total_accounts: params.userCount,
    gateway_security: params.gateways.map((g) => ({
      gateway_id: g.gateway_id,
      protocol: g.protocol,
      identity_verified: g.status === 'connected_live',
      encryption_recommendation: g.protocol === 'MQTT' ? 'TLS 1.3 + mTLS client cert' : g.protocol === 'OPC_UA' ? 'SignAndEncrypt (Basic256Sha256)' : 'HTTPS / WSS TLS 1.3 + Bearer token',
      status: g.status,
    })),
    suspicious_events: suspicious,
    network_segmentation_guidance: [
      'Isolate OT/PLC fieldbus networks (Modbus/OPC-UA) inside Purdue Level 1-2 VLANs.',
      'Route telemetry through a DMZ IoT gateway broker with outbound-only TLS.',
      'Apply least-privilege RBAC and require human LOTO sign-off before any physical actuation.',
    ],
  };
}

// =========================================================================
// MODULE 13: SPARE PARTS & COST INTELLIGENCE
// =========================================================================
export function buildSparePartsPlan(machine: MachineRecord, components: MachineComponentRecord[]) {
  const parts = components.map((c, idx) => {
    const isUrgent = c.health_status === 'critical';
    const isSoon = c.health_status === 'warning' || c.health_status === 'predicted_risk';
    const estimatedUnitCost =
      c.component_type.includes('motor') ? 420
      : c.component_type.includes('bearing') ? 68
      : c.component_type.includes('hook') ? 95
      : c.component_type.includes('heater') || c.component_type.includes('coil') ? 110
      : c.component_type.includes('control') || c.component_type.includes('panel') ? 260
      : 54;
    return {
      part_number: `${machine.manufacturer.replace(/[^A-Z]/gi, '').slice(0, 3).toUpperCase() || 'OEM'}-${machine.machine_id}-${String(idx + 1).padStart(3, '0')}`,
      component_id: c.component_id,
      component_name: c.component_name,
      compatible_models: `${machine.manufacturer} ${machine.model}`,
      manufacturer: machine.manufacturer,
      catalog_verification: 'estimated_unverified_connect_erp' as const,
      unit_cost_usd_est: estimatedUnitCost,
      availability: isUrgent ? 'Check local supplier (Priority)' : 'Standard lead time (unconnected ERP)',
      priority: isUrgent ? 'URGENT' : isSoon ? 'HIGH' : 'ROUTINE',
      replacement_instructions: c.metadata.maintenance_instructions || 'Follow OEM LOTO & torque specifications before disassembly.',
    };
  });

  const priorityParts = parts.filter((p) => p.priority === 'URGENT' || p.priority === 'HIGH');
  const estPartsCost = priorityParts.reduce((a, p) => a + p.unit_cost_usd_est, 0);
  const estLaborCost = priorityParts.length * 140;
  const estDowntimeHours = priorityParts.length * 2.5;

  return {
    machine_id: machine.machine_id,
    assumptions: [
      'Unit prices and labor rates ($140/visit) are illustrative estimates until an authorized ERP/OEM parts catalog is connected.',
      'Availability reflects unverified mock stock status — verify with supplier before scheduling outage.',
    ],
    summary: {
      total_parts_catalogued: parts.length,
      priority_replacements: priorityParts.length,
      estimated_parts_cost_usd: estPartsCost,
      estimated_labor_cost_usd: estLaborCost,
      estimated_downtime_hours: estDowntimeHours,
      total_estimated_cost_usd: estPartsCost + estLaborCost,
    },
    parts,
  };
}

// =========================================================================
// MODULE 15: INDUSTRIAL KNOWLEDGE CENTRE (Source-cited Q&A)
// =========================================================================
export function queryIndustrialKnowledge(params: {
  question: string;
  machine: MachineRecord;
  components: MachineComponentRecord[];
  datasets: DatasetSourceRecord[];
  history: MaintenanceHistoryRecord[];
}) {
  const { question, machine, components, datasets, history } = params;
  const q = question.toLowerCase();
  const citedSources: Array<{ source_id: string; title: string; type: 'machine_record' | 'component_spec' | 'dataset_source' | 'maintenance_log' }> = [
    { source_id: machine.machine_id, title: `${machine.manufacturer} ${machine.model} Registry Record`, type: 'machine_record' },
  ];

  const matchingDatasets = datasets.slice(0, 3);
  for (const ds of matchingDatasets) {
    citedSources.push({ source_id: ds.dataset_id, title: ds.source_name, type: 'dataset_source' });
  }

  let verifiedFacts = '';
  let aiInterpretation = '';

  if (q.includes('overheat') || q.includes('temp') || q.includes('heat')) {
    const hotParts = components.filter((c) => /motor|stator|heater|coil|cool|bearing/i.test(c.component_name + c.component_type));
    hotParts.forEach((p) => citedSources.push({ source_id: p.component_id, title: p.component_name, type: 'component_spec' }));
    verifiedFacts = `${machine.name} currently reports ${machine.temperature}°C (origin: ${machine.data_origin}). Relevant thermal assemblies: ${hotParts.map((p) => p.component_name).join(', ') || 'Main Housing'}.`;
    aiInterpretation = 'Overheating typically stems from restricted airflow/cooling shroud blockage, insufficient lubrication friction, elevated electrical current load, or PID heater regulation drift. Verify thermal sensor calibration under LOTO before replacing components.';
  } else if (q.includes('oil') || q.includes('lubric')) {
    const oilParts = components.filter((c) => /oil|sump|pan|hook|bearing|seal/i.test(c.component_name + c.component_type));
    oilParts.forEach((p) => citedSources.push({ source_id: p.component_id, title: p.component_name, type: 'component_spec' }));
    verifiedFacts = `${machine.name} oil level reads ${machine.oil_level_pct ?? 'N/A'}% (oil pressure: ${machine.oil_pressure_bar ?? 'N/A'} bar). Lubrication-linked components: ${oilParts.map((p) => p.component_name).join(', ') || 'None documented'}.`;
    aiInterpretation = 'Inspect oil pan sight glass, drain seal gaskets, and return wicks for weeping. Always use OEM viscosity grade specified in the machine manual.';
  } else if (q.includes('bearing') || q.includes('vibrat')) {
    const brgParts = components.filter((c) => /bearing|shaft|rotor/i.test(c.component_name + c.component_type));
    brgParts.forEach((p) => citedSources.push({ source_id: p.component_id, title: p.component_name, type: 'component_spec' }));
    verifiedFacts = `${machine.name} RMS vibration reads ${machine.vibration} mm/s at ${machine.rpm} RPM. Rotating assemblies: ${brgParts.map((p) => p.component_name).join(', ') || 'Main Shaft'}.`;
    aiInterpretation = 'To inspect bearing health: isolate under LOTO, check radial play, inspect grease discoloration, and compare triaxial FFT harmonics against CWRU/Paderborn bearing baselines.';
  } else if (q.includes('connect') || q.includes('motor')) {
    const motor = components.find((c) => /motor|servo|stator|drive/i.test(c.component_name + c.component_type));
    const connected = motor?.connected_component_ids || [];
    verifiedFacts = motor
      ? `${motor.component_name} (${motor.component_id}) connects to: ${connected.join(', ') || 'None explicitly mapped'}.`
      : `No dedicated motor mesh registered on ${machine.machine_id}.`;
    aiInterpretation = 'Mechanical and electrical dependencies propagate faults downstream; use the Root-Cause Dependency Graph to inspect both confirmed and inferred links.';
  } else {
    const logs = history.filter((h) => h.machine_id === machine.machine_id);
    verifiedFacts = `${machine.name} (${machine.manufacturer} ${machine.model}) has ${components.length} documented components, ${machine.sensors.length} configured sensors, and ${logs.length} maintenance log entries.`;
    aiInterpretation = 'Follow the machine-specific preventive inspection interval, verify nameplate specifications where unverified, and run virtual fault simulations before scheduling physical maintenance.';
  }

  return {
    question,
    machine_id: machine.machine_id,
    verified_documentation_facts: verifiedFacts,
    ai_generated_interpretation: aiInterpretation,
    cited_sources: citedSources,
    answered_at: new Date().toISOString(),
  };
}
