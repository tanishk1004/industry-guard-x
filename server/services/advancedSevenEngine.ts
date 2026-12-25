import ExcelJS from 'exceljs';
import { db } from '../db/store.ts';
import {
  DisasterScenarioRunRecord,
  FactoryTwinLayoutRecord,
  FinancialEntryRecord,
  MaterialSpecRecord,
  SafetyIncidentRecord,
  SupplierProfileRecord,
  SupplyChainRiskAlertRecord,
  WorkforceMemberRecord,
} from '../types.ts';
import { ensureDefaultSpareParts, ensureZmTechnicians } from './finalFourEngine.ts';
import { ensureDefaultScadaDevices } from './industry5Engine.ts';
import { AGENT_DEFINITIONS } from '../agents/orchestrator.ts';

function safeCell(val: unknown): string {
  const s = String(val ?? '');
  return /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
}

// ============================================================================
// MODULE 11: GLOBAL SUPPLY CHAIN RISK PREDICTION
// ============================================================================
export function ensureDefaultSuppliers(): SupplierProfileRecord[] {
  if (!db.state.supply_chain_suppliers) db.state.supply_chain_suppliers = [];
  if (db.state.supply_chain_suppliers.length > 0) return db.state.supply_chain_suppliers;
  const now = new Date().toISOString();
  db.state.supply_chain_suppliers = [
    {
      supplier_id: 'SUP-01',
      name: 'Industrial Motion Supply (Demo)',
      country: 'Germany',
      city: 'Stuttgart',
      lat: 48.7758,
      lon: 9.1829,
      categories: ['Bearings', 'Seals'],
      single_source_critical: false,
      on_time_delivery_pct: 94.2,
      avg_delay_days: 1.4,
      quality_score: 4.8,
      risk_score: 28,
      status: 'active',
      alternative_supplier_id: 'SUP-04',
      data_source: 'DEMONSTRATION_DATA',
      updated_at: now,
    },
    {
      supplier_id: 'SUP-02',
      name: 'HydroTech Distributors (Demo)',
      country: 'India',
      city: 'Pune',
      lat: 18.5204,
      lon: 73.8567,
      categories: ['Hydraulics', 'Pumps'],
      single_source_critical: true,
      on_time_delivery_pct: 79.5,
      avg_delay_days: 5.8,
      quality_score: 4.5,
      risk_score: 68,
      status: 'watch',
      alternative_supplier_id: 'SUP-04',
      data_source: 'DEMONSTRATION_DATA',
      updated_at: now,
    },
    {
      supplier_id: 'SUP-03',
      name: 'AeroParts Authorised (Demo)',
      country: 'United States',
      city: 'Seattle',
      lat: 47.6062,
      lon: -122.3321,
      categories: ['Aviation', 'Turbines'],
      single_source_critical: true,
      on_time_delivery_pct: 84.0,
      avg_delay_days: 6.5,
      quality_score: 5.0,
      risk_score: 74,
      status: 'watch',
      data_source: 'DEMONSTRATION_DATA',
      updated_at: now,
    },
    {
      supplier_id: 'SUP-04',
      name: 'AsiaPacific Precision Parts (Demo)',
      country: 'Japan',
      city: 'Osaka',
      lat: 34.6937,
      lon: 135.5023,
      categories: ['Bearings', 'Hydraulics', 'Electrical'],
      single_source_critical: false,
      on_time_delivery_pct: 96.4,
      avg_delay_days: 0.9,
      quality_score: 4.9,
      risk_score: 21,
      status: 'active',
      data_source: 'DEMONSTRATION_DATA',
      updated_at: now,
    },
    {
      supplier_id: 'SUP-05',
      name: 'Harbour Supply Co (Demo)',
      country: 'Singapore',
      city: 'Singapore',
      lat: 1.3521,
      lon: 103.8198,
      categories: ['Marine Propulsion', 'Braking'],
      single_source_critical: false,
      on_time_delivery_pct: 88.7,
      avg_delay_days: 3.1,
      quality_score: 4.7,
      risk_score: 44,
      status: 'active',
      data_source: 'DEMONSTRATION_DATA',
      updated_at: now,
    },
  ];
  return db.state.supply_chain_suppliers;
}

export function ensureDefaultSupplyRisks(): SupplyChainRiskAlertRecord[] {
  if (!db.state.supply_chain_risks) db.state.supply_chain_risks = [];
  if (db.state.supply_chain_risks.length > 0) return db.state.supply_chain_risks;
  const now = new Date().toISOString();
  db.state.supply_chain_risks = [
    {
      risk_id: 'SCR-001',
      supplier_id: 'SUP-02',
      title: 'Single-Source Hydraulic Pump Lead-Time Variance (Forecast)',
      category: 'single_source',
      severity: 'high',
      affected_part_ids: ['SP-002'],
      estimated_delay_days: 9,
      resilience_action: 'Qualify SUP-04 (AsiaPacific Precision Parts) as secondary approved vendor and raise safety stock to 3 units.',
      status: 'open',
      provenance: 'FORECAST',
      created_at: now,
    },
    {
      risk_id: 'SCR-002',
      supplier_id: 'SUP-03',
      title: 'Specialty Titanium/Superalloy Turbine Raw-Material Tightness',
      category: 'raw_material',
      severity: 'critical',
      affected_part_ids: ['SP-005'],
      estimated_delay_days: 14,
      resilience_action: 'Pre-stage certified release documentation (8130-3 / Form 1) and maintain alternate MRO pool agreement.',
      status: 'open',
      provenance: 'DEMONSTRATION_DATA',
      created_at: now,
    },
  ];
  return db.state.supply_chain_risks;
}

export function buildSupplyChainRiskSnapshot() {
  const suppliers = ensureDefaultSuppliers();
  const risks = ensureDefaultSupplyRisks();
  const parts = ensureDefaultSpareParts();
  const lowStockParts = parts.filter((p) => p.stock_qty <= p.reorder_threshold);
  const singleSourceCount = suppliers.filter((s) => s.single_source_critical).length;
  const avgOtd = suppliers.length ? Number((suppliers.reduce((s, x) => s + x.on_time_delivery_pct, 0) / suppliers.length).toFixed(1)) : 0;
  const avgRisk = suppliers.length ? Math.round(suppliers.reduce((s, x) => s + x.risk_score, 0) / suppliers.length) : 0;

  return {
    summary: {
      total_suppliers: suppliers.length,
      single_source_critical: singleSourceCount,
      open_risk_alerts: risks.filter((r) => r.status === 'open').length,
      avg_on_time_delivery_pct: avgOtd,
      overall_procurement_risk_score: avgRisk,
      shortage_risk_parts: lowStockParts.length,
    },
    suppliers,
    risks,
    shortage_forecast: lowStockParts.map((p) => ({
      part_id: p.part_id,
      part_number: p.part_number,
      name: p.name,
      stock_qty: p.stock_qty,
      reorder_threshold: p.reorder_threshold,
      lead_time_days: p.lead_time_days,
      estimated_stockout_risk: p.stock_qty <= 1 ? 'critical' : 'high',
      supplier_name: p.supplier_name,
    })),
    resilience_recommendations: [
      `Diversify ${singleSourceCount} single-source critical vendor relationships to cut single-point disruption exposure.`,
      `Review ${lowStockParts.length} low-stock parts linked directly to Spare Parts Intelligence (Module 7).`,
      'Connect authorised EDI/ERP supplier APIs for live quotes, shipment tracking, and verified lead times.',
    ],
    data_notice: 'Supplier metrics, geographic risk markers, and delay forecasts are labelled DEMONSTRATION_DATA / FORECAST until authorised supplier APIs are connected.',
  };
}

// ============================================================================
// MODULE 12: HUMAN SAFETY & WORKFORCE INTELLIGENCE
// ============================================================================
export function ensureDefaultWorkforce(): WorkforceMemberRecord[] {
  if (!db.state.workforce_registry) db.state.workforce_registry = [];
  if (db.state.workforce_registry.length > 0) return db.state.workforce_registry;
  const f1 = db.state.factories[0]?.factory_id || 'FAC-01';
  const f2 = db.state.factories[1]?.factory_id || 'FAC-02';
  const now = Date.now();
  const dt = (days: number) => new Date(now + days * 86400000).toISOString().slice(0, 10);
  db.state.workforce_registry = [
    {
      worker_id: 'EMP-101',
      display_name: 'R. Vance',
      role_title: 'Senior Millwright',
      factory_id: f1,
      skills: ['bearing', 'vibration', 'loto', 'rigging'],
      certifications: [{ name: 'LOTO Authorised Person', expires_at: dt(210), status: 'valid' }, { name: 'Confined Space', expires_at: dt(18), status: 'expiring_soon' }],
      safety_training_valid: true,
      ppe_compliant_last_check: true,
      wearable_consented: true,
      fatigue_status: 'nominal',
      restricted_zone_clearance: true,
      available: true,
      created_at: new Date(now).toISOString(),
    },
    {
      worker_id: 'EMP-102',
      display_name: 'A. Nair',
      role_title: 'Electrical & HV Specialist',
      factory_id: f1,
      skills: ['electrical', 'motor', 'plc', 'arc_flash'],
      certifications: [{ name: 'HV Switching Cert', expires_at: dt(140), status: 'valid' }],
      safety_training_valid: true,
      ppe_compliant_last_check: true,
      wearable_consented: false,
      fatigue_status: 'not_monitored',
      restricted_zone_clearance: true,
      available: true,
      created_at: new Date(now).toISOString(),
    },
    {
      worker_id: 'EMP-103',
      display_name: 'M. Patel',
      role_title: 'Hydraulics & Fleet Engineer',
      factory_id: f2,
      skills: ['hydraulic', 'pressure', 'pump', 'safety_audit'],
      certifications: [{ name: 'High-Pressure Hydraulics', expires_at: dt(90), status: 'valid' }],
      safety_training_valid: true,
      ppe_compliant_last_check: false,
      wearable_consented: true,
      fatigue_status: 'caution',
      restricted_zone_clearance: true,
      available: true,
      created_at: new Date(now).toISOString(),
    },
  ];
  return db.state.workforce_registry;
}

export function ensureDefaultSafetyIncidents(): SafetyIncidentRecord[] {
  if (!db.state.safety_incidents) db.state.safety_incidents = [];
  if (db.state.safety_incidents.length > 0) return db.state.safety_incidents;
  const now = new Date().toISOString();
  db.state.safety_incidents = [
    {
      safety_inc_id: 'SAF-001',
      factory_id: db.state.factories[0]?.factory_id || 'FAC-01',
      machine_id: db.state.machines[0]?.machine_id || 'M001',
      zone_label: 'Zone A — Rotating Drive Bay',
      incident_type: 'hazard_proximity',
      severity: 'medium',
      description: 'Simulated proximity alert logged near high-vibration rotating coupling during walkthrough.',
      status: 'under_review',
      reported_by: 'Safety Sensor Bridge (Demo)',
      corrective_action: 'Confirm perimeter guard interlock and brief shift crew during toolbox talk.',
      created_at: now,
      updated_at: now,
    },
  ];
  return db.state.safety_incidents;
}

export function buildHumanSafetySnapshot() {
  const workforce = ensureDefaultWorkforce();
  const incidents = ensureDefaultSafetyIncidents();
  return {
    summary: {
      total_personnel: workforce.length,
      available_for_assignment: workforce.filter((w) => w.available && w.safety_training_valid).length,
      expiring_certs: workforce.reduce((s, w) => s + w.certifications.filter((c) => c.status !== 'valid').length, 0),
      wearable_consented_count: workforce.filter((w) => w.wearable_consented).length,
      ppe_compliance_pct: workforce.length
        ? Math.round((workforce.filter((w) => w.ppe_compliant_last_check).length / workforce.length) * 100)
        : 0,
      open_safety_incidents: incidents.filter((i) => i.status !== 'closed').length,
    },
    workforce,
    incidents,
    privacy_notice:
      'Privacy-controlled view: no covert surveillance, no biometric storage, and fatigue indicators are displayed ONLY for workers with explicit wearable consent. Employment decisions are never automated by AI; critical safety actions require human safety officer approval.',
  };
}

// ============================================================================
// MODULE 13: FULL FACTORY DIGITAL TWIN SIMULATOR
// ============================================================================
export function ensureDefaultFactoryTwinLayouts(): FactoryTwinLayoutRecord[] {
  if (!db.state.factory_twin_layouts) db.state.factory_twin_layouts = [];
  if (db.state.factory_twin_layouts.length > 0) return db.state.factory_twin_layouts;
  const f1 = db.state.factories[0]?.factory_id || 'FAC-01';
  db.state.factory_twin_layouts = [
    {
      layout_id: 'LAY-BASE',
      factory_id: f1,
      name: 'Baseline Plant Layout (Current)',
      description: 'Standard parallel production lines with central AGV aisle and rear warehouse racks.',
      zone_spacing_factor: 1.0,
      agv_lane_enabled: true,
      utility_overlay: 'all',
      projected_capacity_gain_pct: 0,
      created_by: 'system',
      created_at: new Date().toISOString(),
    },
    {
      layout_id: 'LAY-OPT',
      factory_id: f1,
      name: 'Proposed U-Cell Lean Layout',
      description: 'Reduced transport distance between high-output machines and staging warehouse (+11% est. flow).',
      zone_spacing_factor: 0.85,
      agv_lane_enabled: true,
      utility_overlay: 'electrical',
      projected_capacity_gain_pct: 11.4,
      created_by: 'system',
      created_at: new Date().toISOString(),
    },
  ];
  return db.state.factory_twin_layouts;
}

export function buildFactoryTwinSnapshot(factoryId?: string) {
  const layouts = ensureDefaultFactoryTwinLayouts();
  const targetFactory =
    db.state.factories.find((f) => f.factory_id === factoryId) || db.state.factories[0];
  const machines = db.state.machines.filter((m) => !targetFactory || m.factory_id === targetFactory.factory_id);
  const effectiveMachines = machines.length > 0 ? machines : db.state.machines.slice(0, 8);
  const bottlenecks = effectiveMachines.filter((m) => m.health_score < 70 || m.operational_state === 'warning' || m.operational_state === 'critical');

  return {
    factory: targetFactory,
    factories: db.state.factories,
    machines: effectiveMachines.map((m, idx) => ({
      machine_id: m.machine_id,
      name: m.name,
      machine_type: m.machine_type,
      line_index: idx % 2,
      slot_index: Math.floor(idx / 2),
      health_score: Number(m.health_score.toFixed(1)),
      temperature: Number(m.temperature.toFixed(1)),
      vibration: Number(m.vibration.toFixed(2)),
      energy_kw: Number((m.energy_kw || 6.5).toFixed(1)),
      operational_state: m.operational_state,
      is_bottleneck: bottlenecks.some((b) => b.machine_id === m.machine_id),
      geometry_provenance: 'APPROXIMATE_PROCEDURAL_MODEL',
    })),
    layouts: layouts.filter((l) => !targetFactory || l.factory_id === targetFactory.factory_id || l.layout_id === 'LAY-BASE' || l.layout_id === 'LAY-OPT'),
    utilities: {
      electrical_kw: Number(effectiveMachines.reduce((s, m) => s + (m.energy_kw || 6.5), 0).toFixed(1)),
      hvac_zones: 3,
      water_loops: 2,
      warehouse_bays: 6,
    },
    bottleneck_count: bottlenecks.length,
    model_notice: 'Factory floor reconstruction uses interactive approximate procedural 3D geometry synced with registered machine telemetry.',
  };
}

// ============================================================================
// MODULE 14: MATERIALS & COMPONENT LIFECYCLE INTELLIGENCE
// ============================================================================
export function ensureDefaultMaterials(): MaterialSpecRecord[] {
  if (!db.state.materials_catalog) db.state.materials_catalog = [];
  if (db.state.materials_catalog.length > 0) return db.state.materials_catalog;
  db.state.materials_catalog = [
    { material_id: 'MAT-52100', grade: 'AISI 52100', name: 'High-Carbon Chromium Bearing Steel', category: 'steel', tensile_mpa: 2240, max_temp_c: 150, corrosion_resistance: 'low', fatigue_limit_mpa: 820, density_g_cm3: 7.81, relative_cost_index: 1.2, compatible_environments: ['oil_lubricated', 'dry_indoor'], typical_components: ['bearing_unit', 'gearbox'], data_basis: 'REFERENCE_ESTIMATE', notes: 'Standard rolling-element bearing alloy; susceptible to rust without lubrication.' },
    { material_id: 'MAT-316L', grade: 'AISI 316L', name: 'Marine-Grade Austenitic Stainless Steel', category: 'stainless', tensile_mpa: 515, max_temp_c: 870, corrosion_resistance: 'excellent', fatigue_limit_mpa: 260, density_g_cm3: 8.0, relative_cost_index: 2.3, compatible_environments: ['marine', 'chemical', 'food_grade', 'humid'], typical_components: ['pump_impeller', 'valve', 'marine_shaft'], data_basis: 'REFERENCE_ESTIMATE', notes: 'Molybdenum-alloyed stainless steel for chloride/marine corrosion resistance.' },
    { material_id: 'MAT-TI64', grade: 'Ti-6Al-4V', name: 'Grade 5 Aerospace Titanium Alloy', category: 'titanium', tensile_mpa: 950, max_temp_c: 350, corrosion_resistance: 'excellent', fatigue_limit_mpa: 510, density_g_cm3: 4.43, relative_cost_index: 8.5, compatible_environments: ['aerospace', 'high_stress', 'marine'], typical_components: ['jet_turbine', 'rotor_disk'], data_basis: 'REFERENCE_ESTIMATE', notes: 'High strength-to-weight alloy; requires NDT inspection for fatigue cracks.' },
    { material_id: 'MAT-NIBRAL', grade: 'NiBrAl CuAl10Ni5Fe4', name: 'Nickel-Aluminium-Bronze Marine Alloy', category: 'alloy', tensile_mpa: 680, max_temp_c: 260, corrosion_resistance: 'excellent', fatigue_limit_mpa: 280, density_g_cm3: 7.58, relative_cost_index: 3.4, compatible_environments: ['marine', 'seawater'], typical_components: ['marine_propeller', 'pump_casing'], data_basis: 'REFERENCE_ESTIMATE', notes: 'Resistant to cavitation erosion and seawater biofouling.' },
    { material_id: 'MAT-AL6061', grade: 'Al 6061-T6', name: 'Structural Aluminium Alloy', category: 'aluminium', tensile_mpa: 310, max_temp_c: 180, corrosion_resistance: 'high', fatigue_limit_mpa: 96, density_g_cm3: 2.7, relative_cost_index: 1.4, compatible_environments: ['automotive', 'dry_indoor', 'aerospace_secondary'], typical_components: ['turbocharger', 'housing', 'chassis'], data_basis: 'REFERENCE_ESTIMATE', notes: 'Lightweight machinable housing alloy for compressors and fleet frames.' },
    { material_id: 'MAT-SIC', grade: 'SiC Ceramic', name: 'Silicon Carbide Mechanical Seal Ceramic', category: 'ceramic', tensile_mpa: 450, max_temp_c: 1200, corrosion_resistance: 'excellent', fatigue_limit_mpa: 340, density_g_cm3: 3.1, relative_cost_index: 5.2, compatible_environments: ['chemical', 'high_temp', 'abrasive'], typical_components: ['pump_seal', 'hybrid_bearing'], data_basis: 'REFERENCE_ESTIMATE', notes: 'Ultra-hard wear face material; brittle under severe shock loads.' },
  ];
  return db.state.materials_catalog;
}

export function buildMaterialsSnapshot() {
  const materials = ensureDefaultMaterials();
  const componentLifecycle = db.state.machines.slice(0, 12).map((m, idx) => {
    const mat = materials[idx % materials.length];
    const wearPct = Math.min(98, Math.max(8, Math.round(100 - m.health_score + m.operating_hours * 0.002)));
    const corrRisk = mat.corrosion_resistance === 'low' && m.temperature > 70 ? 'elevated' : mat.corrosion_resistance === 'low' ? 'moderate' : 'low';
    const rulEstHrs = Math.max(120, Math.round(((100 - wearPct) / 100) * 6500));
    return {
      machine_id: m.machine_id,
      machine_name: m.name,
      assigned_material: mat.grade,
      material_name: mat.name,
      operating_hours: m.operating_hours,
      fatigue_wear_pct: wearPct,
      corrosion_risk: corrRisk,
      estimated_rul_hours: rulEstHrs,
      lifecycle_cost_est_usd: Math.round(1200 * mat.relative_cost_index + wearPct * 28),
      basis: 'MODELLED_ESTIMATE',
    };
  });
  return {
    materials,
    component_lifecycle: componentLifecycle,
    disclaimer: 'Material properties and lifecycle RUL estimates are engineering reference estimates (NOT certified structural calculations). Validate with metallurgical testing/OEM specs before safety-critical substitution.',
  };
}

// ============================================================================
// MODULE 15: INDUSTRIAL DISASTER & EMERGENCY SIMULATION
// ============================================================================
const DISASTER_TEMPLATES: Record<DisasterScenarioRunRecord['scenario_type'], { label: string; radius: number; evacSec: number; downtime: number; resources: string[]; steps: string[]; recovery: string }> = {
  fire_smoke: { label: 'Fire & Smoke Scenario', radius: 32, evacSec: 165, downtime: 24, resources: ['ABC/CO2 Extinguishers', 'Fire Suppression Foam', 'Thermal Cameras', 'Breathing Apparatus'], steps: ['Sound plant alarm & isolate gas/fuel supply.', 'Evacuate Zone A-C via North/East muster exits.', 'Confirm headcount & guide emergency services.'], recovery: 'Structural/electrical sign-off and smoke remediation prior to restart.' },
  electrical_failure: { label: 'Electrical Arc / Switchgear Fault', radius: 18, evacSec: 120, downtime: 12, resources: ['Arc-Flash PPE Kit', 'Insulated Rescue Hook', 'Class-C Extinguisher'], steps: ['De-energise upstream breaker under LOTO.', 'Keep non-qualified staff outside arc boundary.', 'Notify licensed HV electrical officer.'], recovery: 'Megger insulation test and breaker relay calibration.' },
  explosion_risk: { label: 'Equipment Over-Pressure / Explosion Risk', radius: 48, evacSec: 210, downtime: 48, resources: ['Blast Barrier Perimeter', 'Hazmat Team', 'Remote Gas Monitors'], steps: ['Immediate wide-perimeter evacuation (48m+).', 'Maintain safe standoff; do NOT approach vessel.', 'Coordinate emergency response authority.'], recovery: 'NDT vessel inspection and statutory safety authority clearance.' },
  chemical_leak: { label: 'Chemical Containment Spill', radius: 24, evacSec: 150, downtime: 16, resources: ['Spill Containment Bunds', 'Chemical Neutraliser', 'Eyewash Station'], steps: ['Evacuate downwind personnel.', 'Deploy absorbent berms if trained & PPE equipped.', 'Isolate floor drains to prevent runoff.'], recovery: 'Hazmat disposal manifest and air-quality clearance.' },
  hazardous_gas: { label: 'Hazardous Gas Exposure', radius: 36, evacSec: 140, downtime: 14, resources: ['Multi-Gas Detectors', 'SCBA Packs', 'Ventilation Blowers'], steps: ['Evacuate upwind to designated muster point.', 'Activate forced exhaust ventilation.', 'Verify zero PPM before re-entry.'], recovery: 'Leak-source pressure test and sensor recalibration.' },
  flooding: { label: 'Plant Flooding & Water Ingress', radius: 40, evacSec: 190, downtime: 28, resources: ['Submersible Dewatering Pumps', 'Sandbags', 'GFCI Lockout'], steps: ['Isolate floor-level electrical panels.', 'Reroute workers above flood elevation.', 'Deploy dewatering pumps safely.'], recovery: 'Dry-out, electrical insulation testing, and rust mitigation.' },
  power_outage: { label: 'Total Grid Power Outage', radius: 60, evacSec: 95, downtime: 6, resources: ['Emergency Lighting', 'UPS Battery Banks', 'Backup Generator'], steps: ['Confirm safe-stop position of rotating/press loads.', 'Verify emergency egress lighting.', 'Switch critical life-safety loads to backup generator.'], recovery: 'Staggered machine startup sequence to avoid peak inrush.' },
  machine_breakdown: { label: 'Major Critical Line Breakdown', radius: 12, evacSec: 60, downtime: 10, resources: ['Overhead Crane', 'LOTO Locks', 'Spare Parts Kit'], steps: ['Activate machine E-stop & apply LOTO.', 'Cordon maintenance perimeter.', 'Trigger Zero-Manual & Spare Parts escalation.'], recovery: 'Post-repair sensor verification and test run.' },
};

export function runDisasterSimulation(params: {
  factoryId: string;
  scenarioType: DisasterScenarioRunRecord['scenario_type'];
  severity: DisasterScenarioRunRecord['severity'];
  affectedZone: string;
  executedBy: string;
}): DisasterScenarioRunRecord {
  const tpl = DISASTER_TEMPLATES[params.scenarioType] || DISASTER_TEMPLATES.fire_smoke;
  const mult = params.severity === 'severe' ? 1.4 : params.severity === 'high' ? 1.15 : 0.9;
  const run: DisasterScenarioRunRecord = {
    run_id: `DIS-${Date.now().toString(36).toUpperCase().slice(-5)}`,
    factory_id: params.factoryId || db.state.factories[0]?.factory_id || 'FAC-01',
    scenario_type: params.scenarioType,
    title: `${tpl.label} (${params.severity.toUpperCase()})`,
    severity: params.severity,
    affected_zone: params.affectedZone || 'Production Zone A',
    hazard_radius_m: Math.round(tpl.radius * mult),
    est_evacuation_sec: Math.round(tpl.evacSec * mult),
    est_downtime_hrs: Math.round(tpl.downtime * mult),
    exposed_workers_est: Math.max(2, Math.round(ensureDefaultWorkforce().length * mult * 1.5)),
    required_resources: tpl.resources,
    response_steps: tpl.steps,
    recovery_plan: tpl.recovery,
    provenance: 'SIMULATED',
    executed_by: params.executedBy,
    created_at: new Date().toISOString(),
  };
  if (!db.state.disaster_scenarios) db.state.disaster_scenarios = [];
  db.state.disaster_scenarios.unshift(run);
  db.state.disaster_scenarios = db.state.disaster_scenarios.slice(0, 40);
  db.persist();
  return run;
}

export function buildDisasterSnapshot() {
  if (!db.state.disaster_scenarios) db.state.disaster_scenarios = [];
  return {
    templates: Object.entries(DISASTER_TEMPLATES).map(([id, v]) => ({ id, label: v.label, base_radius_m: v.radius, base_evac_sec: v.evacSec })),
    runs: db.state.disaster_scenarios,
    safety_notice: 'ALL scenarios in this module are strictly SIMULATED for preparedness and training. No real emergency alarms, suppression systems, or evacuation controls are triggered.',
  };
}

// ============================================================================
// MODULE 16: INDUSTRIAL FINANCIAL INTELLIGENCE
// ============================================================================
export function ensureDefaultFinancialEntries(): FinancialEntryRecord[] {
  if (!db.state.financial_entries) db.state.financial_entries = [];
  if (db.state.financial_entries.length > 0) return db.state.financial_entries;
  const f1 = db.state.factories[0]?.factory_id || 'FAC-01';
  const f2 = db.state.factories[1]?.factory_id || 'FAC-02';
  const period = new Date().toISOString().slice(0, 7);
  const now = new Date().toISOString();
  db.state.financial_entries = [
    { entry_id: 'FIN-001', factory_id: f1, entry_type: 'budget', amount_usd: 85000, period, description: 'Monthly Plant Maintenance & Operations Budget (Demo)', provenance: 'MANUAL_ENTRY', approval_status: 'approved', created_by: 'system', created_at: now },
    { entry_id: 'FIN-002', factory_id: f1, machine_id: db.state.machines[0]?.machine_id || 'M001', entry_type: 'maintenance_spend', amount_usd: 14200, period, description: 'Scheduled bearing & lubrication preventive work (Demo)', provenance: 'MANUAL_ENTRY', approval_status: 'approved', created_by: 'system', created_at: now },
    { entry_id: 'FIN-003', factory_id: f1, entry_type: 'energy_cost', amount_usd: 19800, period, description: 'Estimated electricity expenditure derived from machine kW', provenance: 'CALCULATED_ESTIMATE', approval_status: 'recorded', created_by: 'system', created_at: now },
    { entry_id: 'FIN-004', factory_id: f1, entry_type: 'downtime_loss', amount_usd: 11400, period, description: 'Estimated lost contribution from active critical alerts', provenance: 'CALCULATED_ESTIMATE', approval_status: 'recorded', created_by: 'system', created_at: now },
    { entry_id: 'FIN-005', factory_id: f2, entry_type: 'budget', amount_usd: 64000, period, description: 'Plant 2 Monthly Operations Budget (Demo)', provenance: 'MANUAL_ENTRY', approval_status: 'approved', created_by: 'system', created_at: now },
    { entry_id: 'FIN-006', factory_id: f2, entry_type: 'spare_parts', amount_usd: 8650, period, description: 'Hydraulics & seals replacement spend (Demo)', provenance: 'MANUAL_ENTRY', approval_status: 'approved', created_by: 'system', created_at: now },
  ];
  return db.state.financial_entries;
}

export function buildFinancialSnapshot(factoryId?: string) {
  const all = ensureDefaultFinancialEntries();
  const entries = all.filter((e) => !factoryId || factoryId === 'ALL' || e.factory_id === factoryId);
  const sum = (t: FinancialEntryRecord['entry_type']) => entries.filter((e) => e.entry_type === t).reduce((s, e) => s + e.amount_usd, 0);
  const budget = sum('budget');
  const spend = sum('operating_cost') + sum('maintenance_spend') + sum('spare_parts') + sum('energy_cost');
  const downtimeLoss = sum('downtime_loss');
  const zmVerified = (db.state.zm_incidents || []).filter((z) => z.stage === 'VERIFIED');
  const estSavings = Math.round(zmVerified.reduce((s, z) => s + (z.estimated_downtime_avoided_hrs || 0) * 650, 0));

  const factoryComparison = db.state.factories.map((f) => {
    const fe = all.filter((e) => e.factory_id === f.factory_id);
    const b = fe.filter((e) => e.entry_type === 'budget').reduce((s, e) => s + e.amount_usd, 0);
    const actual = fe.filter((e) => ['operating_cost', 'maintenance_spend', 'spare_parts', 'energy_cost'].includes(e.entry_type)).reduce((s, e) => s + e.amount_usd, 0);
    const loss = fe.filter((e) => e.entry_type === 'downtime_loss').reduce((s, e) => s + e.amount_usd, 0);
    return {
      factory_id: f.factory_id,
      name: f.name,
      budget_usd: b,
      actual_spend_usd: actual,
      downtime_loss_est_usd: loss,
      variance_usd: b - actual,
    };
  });

  const repairVsReplace = db.state.machines.slice(0, 6).map((m) => {
    const repairCost = Math.round(1400 + (100 - m.health_score) * 180);
    const replaceCost = Math.round(18000 + (m.energy_kw || 8) * 620);
    return {
      machine_id: m.machine_id,
      name: m.name,
      health_score: Number(m.health_score.toFixed(1)),
      est_repair_usd: repairCost,
      est_replace_usd: replaceCost,
      recommendation: m.health_score < 38 && repairCost > replaceCost * 0.45 ? 'EVALUATE_REPLACEMENT' : 'REPAIR_OPTIMAL',
    };
  });

  return {
    summary: {
      total_budget_usd: budget,
      actual_spend_usd: spend,
      downtime_loss_est_usd: downtimeLoss,
      variance_usd: budget - spend,
      maintenance_spend_usd: sum('maintenance_spend'),
      spare_parts_spend_usd: sum('spare_parts'),
      energy_cost_usd: sum('energy_cost'),
      verified_avoided_downtime_savings_est_usd: estSavings,
      est_roi_pct: spend > 0 ? Number((((estSavings + Math.max(0, budget - spend)) / spend) * 100).toFixed(1)) : 0,
    },
    factory_comparison: factoryComparison,
    repair_vs_replace: repairVsReplace,
    entries,
    disclaimer: 'CALCULATED_ESTIMATE entries are clearly separated from actual/manual transactions. No payments, purchases, or transfers are executed without explicit authorised approval.',
  };
}

export async function buildFinancialExcelBuffer(factoryId?: string): Promise<Buffer> {
  const snap = buildFinancialSnapshot(factoryId);
  const wb = new ExcelJS.Workbook();
  wb.creator = 'INDUSTRIAL-GUARD X Financial Engine';
  const ws = wb.addWorksheet('Financial Summary');
  ws.columns = [
    { header: 'Entry ID', key: 'entry_id', width: 12 },
    { header: 'Factory', key: 'factory_id', width: 10 },
    { header: 'Machine', key: 'machine_id', width: 12 },
    { header: 'Type', key: 'entry_type', width: 20 },
    { header: 'Amount (USD)', key: 'amount_usd', width: 15 },
    { header: 'Period', key: 'period', width: 12 },
    { header: 'Provenance', key: 'provenance', width: 22 },
    { header: 'Status', key: 'approval_status', width: 18 },
    { header: 'Description', key: 'description', width: 44 },
  ];
  ws.addRows(snap.entries.map((e) => ({ ...e, machine_id: e.machine_id || 'PLANT', description: safeCell(e.description) })));
  ws.views = [{ state: 'frozen', ySplit: 1 }];
  const hdr = ws.getRow(1);
  hdr.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  hdr.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F192B' } };
  return Buffer.from(await wb.xlsx.writeBuffer());
}

// ============================================================================
// MODULE 17: UNIVERSAL INDUSTRIAL KNOWLEDGE GRAPH & AI REASONING ENGINE
// ============================================================================
export interface KgNode {
  id: string;
  label: string;
  type: 'factory' | 'machine' | 'scada' | 'incident' | 'spare_part' | 'supplier' | 'technician' | 'material' | 'agent';
  status?: string;
}
export interface KgEdge {
  from: string;
  to: string;
  relation: string;
}

export function buildUniversalKnowledgeGraph(filterType?: string, search?: string) {
  const nodes: KgNode[] = [];
  const edges: KgEdge[] = [];
  const seen = new Set<string>();
  const addNode = (n: KgNode) => {
    if (!seen.has(n.id)) {
      seen.add(n.id);
      nodes.push(n);
    }
  };
  const addEdge = (from: string, to: string, relation: string) => {
    if (seen.has(from) && seen.has(to)) {
      edges.push({ from, to, relation });
    }
  };

  db.state.factories.forEach((f) => addNode({ id: `FAC:${f.factory_id}`, label: f.name, type: 'factory', status: f.approval_status || 'approved' }));
  db.state.machines.slice(0, 12).forEach((m) => {
    addNode({ id: `MAC:${m.machine_id}`, label: `${m.machine_id} ${m.name}`, type: 'machine', status: m.operational_state });
    addEdge(`FAC:${m.factory_id}`, `MAC:${m.machine_id}`, 'CONTAINS_MACHINE');
  });
  ensureDefaultScadaDevices().forEach((d) => {
    addNode({ id: `OT:${d.device_id}`, label: `${d.device_id} (${d.protocol})`, type: 'scada', status: d.status });
    addEdge(`FAC:${d.factory_id}`, `OT:${d.device_id}`, 'HAS_OT_GATEWAY');
    if (d.machine_id) addEdge(`OT:${d.device_id}`, `MAC:${d.machine_id}`, 'MONITORS');
  });
  db.state.incidents.slice(0, 8).forEach((i) => {
    addNode({ id: `INC:${i.incident_id}`, label: `${i.incident_id} ${i.title}`, type: 'incident', status: i.severity });
    addEdge(`INC:${i.incident_id}`, `MAC:${i.machine_id}`, 'AFFECTS_MACHINE');
  });
  const suppliers = ensureDefaultSuppliers();
  suppliers.forEach((s) => addNode({ id: `SUP:${s.supplier_id}`, label: s.name, type: 'supplier', status: s.status }));
  ensureDefaultSpareParts().forEach((p) => {
    addNode({ id: `SP:${p.part_id}`, label: `${p.part_number} ${p.name}`, type: 'spare_part', status: p.stock_qty <= p.reorder_threshold ? 'low_stock' : 'in_stock' });
    p.compatible_machine_ids.forEach((mid) => addEdge(`SP:${p.part_id}`, `MAC:${mid}`, 'COMPATIBLE_WITH'));
    const sup = suppliers.find((s) => s.name === p.supplier_name);
    if (sup) addEdge(`SUP:${sup.supplier_id}`, `SP:${p.part_id}`, 'SUPPLIES');
  });
  ensureDefaultMaterials().forEach((mat) => {
    addNode({ id: `MAT:${mat.material_id}`, label: `${mat.grade} (${mat.name})`, type: 'material', status: mat.corrosion_resistance });
  });
  ensureZmTechnicians().forEach((t) => {
    addNode({ id: `TEC:${t.tech_id}`, label: `${t.name} (${t.role_title})`, type: 'technician', status: t.available ? 'available' : 'busy' });
    addEdge(`FAC:${t.factory_id}`, `TEC:${t.tech_id}`, 'EMPLOYS');
  });
  AGENT_DEFINITIONS.slice(0, 5).forEach((a) => {
    addNode({ id: `AGT:${a.agent_id}`, label: a.name, type: 'agent', status: 'active' });
  });

  const q = (search || '').trim().toLowerCase();
  const filteredNodes = nodes.filter((n) => (!filterType || filterType === 'ALL' || n.type === filterType) && (!q || n.label.toLowerCase().includes(q) || n.id.toLowerCase().includes(q)));
  const nodeIdSet = new Set(filteredNodes.map((n) => n.id));
  const filteredEdges = edges.filter((e) => nodeIdSet.has(e.from) && nodeIdSet.has(e.to));

  return {
    stats: { total_nodes: nodes.length, total_edges: edges.length, visible_nodes: filteredNodes.length, visible_edges: filteredEdges.length },
    nodes: filteredNodes,
    edges: filteredEdges,
  };
}

export function queryKnowledgeGraphNaturalLanguage(question: string) {
  const q = question.toLowerCase();
  const g = buildUniversalKnowledgeGraph('ALL', '');
  const now = new Date().toISOString();
  const evidence: string[] = [];
  const sources: string[] = [];
  let answer = '';
  let missing = 'Live ERP/external sensor correlation may add further specificity.';
  let confidence = 82;

  if (/why.*fail|root cause|incident/.test(q)) {
    const inc = db.state.incidents[0];
    if (inc) {
      answer = `Latest priority incident ${inc.incident_id} affects ${inc.machine_id} (${inc.severity.toUpperCase()}): ${inc.title}. Probable root cause: ${inc.root_cause || 'under multi-agent investigation'}.`;
      evidence.push(`Incident risk score: ${inc.risk_score}/100`, `Status: ${inc.status}`);
      sources.push(inc.incident_id, inc.machine_id);
    } else {
      answer = 'No active incidents are recorded in the knowledge graph.';
      confidence = 95;
    }
  } else if (/spare|part|compatible|supplier/.test(q)) {
    const low = ensureDefaultSpareParts().filter((p) => p.stock_qty <= p.reorder_threshold);
    answer = `${low.length} spare part(s) are currently at or below reorder threshold: ${low.map((p) => `${p.part_number} (${p.name}, stock ${p.stock_qty}) supplied by ${p.supplier_name}`).join('; ') || 'none'}.`;
    evidence.push(`${ensureDefaultSuppliers().length} suppliers mapped in graph`, `${ensureDefaultSpareParts().length} universal spare parts tracked`);
    sources.push(...low.map((p) => p.part_id));
  } else if (/technician|who|qualified|assign/.test(q)) {
    const techs = ensureZmTechnicians().filter((t) => t.available);
    answer = `Available qualified technicians: ${techs.map((t) => `${t.name} (${t.role_title}, skills: ${t.skills.join(', ')})`).join('; ')}.`;
    evidence.push(`Active task load balanced across ${techs.length} available personnel.`);
    sources.push(...techs.map((t) => t.tech_id));
  } else if (/financial|cost|budget|money/.test(q)) {
    const fin = buildFinancialSnapshot('ALL');
    answer = `Tracked budget is $${fin.summary.total_budget_usd.toLocaleString()}, actual spend $${fin.summary.actual_spend_usd.toLocaleString()}, and estimated downtime loss $${fin.summary.downtime_loss_est_usd.toLocaleString()}.`;
    evidence.push(`Estimated ROI: ${fin.summary.est_roi_pct}%`, `Variance: $${fin.summary.variance_usd.toLocaleString()}`);
    sources.push('FINANCIAL_SUMMARY');
    missing = 'Connect live ERP general ledger for audited financial figures.';
  } else if (/factory|downtime|highest/.test(q)) {
    const fStats = db.state.factories.map((f) => ({
      id: f.factory_id,
      name: f.name,
      openInc: db.state.incidents.filter((i) => i.factory_id === f.factory_id && i.status !== 'resolved').length,
    })).sort((a, b) => b.openInc - a.openInc);
    answer = `Factory with highest open incident load: ${fStats[0]?.name || 'N/A'} (${fStats[0]?.openInc || 0} open incidents).`;
    sources.push(...fStats.map((x) => x.id));
  } else {
    answer = `Knowledge Graph spans ${g.stats.total_nodes} connected entities and ${g.stats.total_edges} relationships across factories, machines, SCADA/PLC nodes, incidents, spare parts, suppliers, materials, technicians, and AI agents.`;
    evidence.push('Ask about root causes, compatible spare parts, suppliers, qualified technicians, downtime, or financial impact.');
    sources.push('UNIVERSAL_KG');
  }

  return {
    question,
    answer,
    supporting_evidence: evidence,
    source_records: sources,
    confidence_pct: confidence,
    missing_information: missing,
    timestamp: now,
  };
}
