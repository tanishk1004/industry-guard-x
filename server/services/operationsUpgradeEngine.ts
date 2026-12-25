import ExcelJS from 'exceljs';
import { db } from '../db/store.ts';
import {
  AlertRuleRecord,
  FleetVehicleRecord,
  IncidentRecord,
  IncidentWorkflowStage,
} from '../types.ts';

export const INCIDENT_WORKFLOW_STAGES: IncidentWorkflowStage[] = [
  'DETECTED',
  'INVESTIGATING',
  'ASSIGNED',
  'REPAIR IN PROGRESS',
  'REPAIR COMPLETED',
  'VERIFICATION',
  'CLOSED',
];

export const INDUSTRIAL_SECTORS_20 = [
  { id: 'SEC-01', name: 'Automotive Manufacturing', equipment: ['CNC Milling', 'Welding Robots', 'Hydraulic Presses', 'Assembly Lines', 'Cars'] },
  { id: 'SEC-02', name: 'Aerospace & Aviation', equipment: ['Aircraft Engines', 'Turbines', 'Precision CNC', 'Composite Autoclaves', 'NDT Scanners'] },
  { id: 'SEC-03', name: 'Heavy Engineering', equipment: ['CNC Turning', 'Hydraulic Presses', 'Cranes', 'Gearboxes', 'Electric Motors'] },
  { id: 'SEC-04', name: 'Steel & Metal Production', equipment: ['Boilers', 'Rolling Mills', 'Induction Furnaces', 'Compressors', 'Overhead Cranes'] },
  { id: 'SEC-05', name: 'Mining & Minerals', equipment: ['Crushers', 'Excavators', 'Conveyors', 'Slurry Pumps', 'Bulldozers'] },
  { id: 'SEC-06', name: 'Oil & Gas', equipment: ['Centrifugal Pumps', 'Compressors', 'Turbines', 'Control Valves', 'Generators'] },
  { id: 'SEC-07', name: 'Chemical & Petrochemical', equipment: ['Reactors', 'Process Pumps', 'Heat Exchangers', 'Boilers', 'Mixers'] },
  { id: 'SEC-08', name: 'Pharmaceutical Manufacturing', equipment: ['Cleanroom HVAC', 'Mixers', 'Packaging Machinery', 'Sterilizers', 'Precision Pumps'] },
  { id: 'SEC-09', name: 'Food Processing', equipment: ['Conveyors', 'Packaging Lines', 'Mixers', 'Cold Compressors', 'Boilers'] },
  { id: 'SEC-10', name: 'Textile Manufacturing', equipment: ['Industrial Sewing Machines', 'Heat Presses', 'Spinning Frames', 'Looms', 'Motors'] },
  { id: 'SEC-11', name: 'Cement Production', equipment: ['Ball Mills', 'Rotary Kilns', 'Crushers', 'Conveyors', 'Industrial Fans'] },
  { id: 'SEC-12', name: 'Power Generation', equipment: ['Steam/Gas Turbines', 'Generators', 'Transformers', 'Boilers', 'Cooling Pumps'] },
  { id: 'SEC-13', name: 'Electronics Manufacturing', equipment: ['SMT Pick-and-Place', 'Robotic Arms', 'Reflow Ovens', 'CNC Micro-Milling', 'AOI Cameras'] },
  { id: 'SEC-14', name: 'Construction & Infrastructure', equipment: ['Excavators', 'Cranes', 'Bulldozers', 'Concrete Mixers', 'Generators'] },
  { id: 'SEC-15', name: 'Agriculture & Machinery', equipment: ['Tractors', 'Harvesters', 'Irrigation Pumps', 'Grain Conveyors', 'Generators'] },
  { id: 'SEC-16', name: 'Logistics & Warehousing', equipment: ['Forklifts', 'Conveyors', 'Heavy-Duty Trucks', 'Automated AS/RS', 'Fleet Buses'] },
  { id: 'SEC-17', name: 'Marine & Shipbuilding', equipment: ['Marine Engines', 'Ballast Pumps', 'Welding Machines', 'Deck Cranes', 'Generators'] },
  { id: 'SEC-18', name: 'Railways & Transportation', equipment: ['Railway Engines', 'Traction Motors', 'Bogie Bearings', 'Buses', 'Heavy Trucks'] },
  { id: 'SEC-19', name: 'Renewable Energy', equipment: ['Wind Turbines', 'Yaw Gearboxes', 'Solar Inverters', 'Transformers', 'Cooling Systems'] },
  { id: 'SEC-20', name: 'Robotics & Automation', equipment: ['Robotic Arms', 'Industrial Robots', 'Injection Moulding', 'Servo Drives', 'Assembly Lines'] },
];

export function deriveWorkflowStage(inc: IncidentRecord): IncidentWorkflowStage {
  if (inc.workflow_stage && INCIDENT_WORKFLOW_STAGES.includes(inc.workflow_stage)) {
    return inc.workflow_stage;
  }
  switch (inc.status) {
    case 'resolved':
      return 'CLOSED';
    case 'maintenance_scheduled':
      return 'REPAIR IN PROGRESS';
    case 'awaiting_approval':
      return 'ASSIGNED';
    case 'investigating':
    case 'escalated':
      return 'INVESTIGATING';
    default:
      return 'DETECTED';
  }
}

export function ensureDefaultFleetVehicles(): FleetVehicleRecord[] {
  if (!db.state.fleet_vehicles) {
    db.state.fleet_vehicles = [];
  }
  if (db.state.fleet_vehicles.length > 0) return db.state.fleet_vehicles;

  const now = new Date().toISOString();
  db.state.fleet_vehicles = [
    {
      vehicle_id: 'FLT-TRK-01',
      factory_id: 'FAC-01',
      name: 'Heavy Haul Logistics Truck #01',
      vehicle_type: 'heavy_duty',
      manufacturer: 'Volvo Trucks',
      model: 'FH16 750',
      serial_or_vin: 'YV2RT40A0NB001012',
      status: 'NORMAL',
      engine_temp_c: 88.4,
      engine_rpm: 1380,
      fuel_level_pct: 74,
      battery_health_pct: 94,
      speed_kmh: 62,
      engine_load_pct: 58,
      tyre_pressure_psi: 112,
      brake_health_pct: 91,
      transmission_health_pct: 95,
      operating_hours: 4120,
      dtc_codes: [],
      connection_mode: 'simulated',
      last_updated: now,
    },
    {
      vehicle_id: 'FLT-FLT-02',
      factory_id: 'FAC-01',
      name: 'Warehouse Electric Forklift #02',
      vehicle_type: 'forklift',
      manufacturer: 'Toyota Material Handling',
      model: '8FBE20',
      serial_or_vin: 'TMH-8FBE20-4402',
      status: 'WARNING',
      engine_temp_c: 64.2,
      engine_rpm: 0,
      fuel_level_pct: 28,
      battery_health_pct: 72,
      speed_kmh: 8,
      engine_load_pct: 76,
      tyre_pressure_psi: 98,
      brake_health_pct: 68,
      transmission_health_pct: 89,
      operating_hours: 2940,
      dtc_codes: ['P0A80-SIM'],
      connection_mode: 'simulated',
      last_updated: now,
    },
    {
      vehicle_id: 'FLT-EXC-03',
      factory_id: 'FAC-02',
      name: 'Hydraulic Quarry Excavator #03',
      vehicle_type: 'excavator',
      manufacturer: 'Caterpillar',
      model: '336 Next Gen',
      serial_or_vin: 'CAT00336H99210',
      status: 'CRITICAL',
      engine_temp_c: 103.5,
      engine_rpm: 1890,
      fuel_level_pct: 46,
      battery_health_pct: 88,
      speed_kmh: 4,
      engine_load_pct: 92,
      tyre_pressure_psi: 0,
      brake_health_pct: 83,
      transmission_health_pct: 74,
      operating_hours: 6830,
      dtc_codes: ['SPN110-FMI00', 'HYD-P0841'],
      connection_mode: 'simulated',
      last_updated: now,
    },
    {
      vehicle_id: 'FLT-BUS-04',
      factory_id: 'FAC-03',
      name: 'Plant Shift Shuttle Bus #04',
      vehicle_type: 'bus',
      manufacturer: 'Tata Motors',
      model: 'Starbus EV Ultra',
      serial_or_vin: 'MAT449082P3B11204',
      status: 'HEALTHY',
      engine_temp_c: 42.0,
      engine_rpm: 2150,
      fuel_level_pct: 89,
      battery_health_pct: 97,
      speed_kmh: 34,
      engine_load_pct: 41,
      tyre_pressure_psi: 105,
      brake_health_pct: 96,
      transmission_health_pct: 98,
      operating_hours: 1480,
      dtc_codes: [],
      connection_mode: 'simulated',
      last_updated: now,
    },
    {
      vehicle_id: 'FLT-TRC-05',
      factory_id: 'FAC-04',
      name: 'Agricultural Utility Tractor #05',
      vehicle_type: 'tractor',
      manufacturer: 'John Deere',
      model: '6155M',
      serial_or_vin: '1L06155MKL900215',
      status: 'NORMAL',
      engine_temp_c: 86.0,
      engine_rpm: 1650,
      fuel_level_pct: 61,
      battery_health_pct: 91,
      speed_kmh: 19,
      engine_load_pct: 66,
      tyre_pressure_psi: 34,
      brake_health_pct: 88,
      transmission_health_pct: 92,
      operating_hours: 3250,
      dtc_codes: [],
      connection_mode: 'simulated',
      last_updated: now,
    },
    {
      vehicle_id: 'FLT-RAL-06',
      factory_id: 'FAC-02',
      name: 'Yard Rail Shunter Locomotive #06',
      vehicle_type: 'railway',
      manufacturer: 'Siemens Mobility',
      model: 'Vectron Dual Mode',
      serial_or_vin: 'SIE-VDM-2026-06',
      status: 'NORMAL',
      engine_temp_c: 82.5,
      engine_rpm: 920,
      fuel_level_pct: 79,
      battery_health_pct: 95,
      speed_kmh: 22,
      engine_load_pct: 49,
      tyre_pressure_psi: 0,
      brake_health_pct: 94,
      transmission_health_pct: 93,
      operating_hours: 5410,
      dtc_codes: [],
      connection_mode: 'simulated',
      last_updated: now,
    },
  ];
  return db.state.fleet_vehicles;
}

export function ensureDefaultAlertRules(): AlertRuleRecord[] {
  if (!db.state.alert_rules) {
    db.state.alert_rules = [
      {
        rule_id: 'ALR-001',
        name: 'High Stator/Bearing Temperature',
        metric: 'temperature',
        threshold: 85,
        severity: 'critical',
        channels: ['in_app', 'sound', 'browser_push'],
        enabled: true,
        created_by: 'system',
        created_at: new Date().toISOString(),
      },
      {
        rule_id: 'ALR-002',
        name: 'Excessive Vibration RMS',
        metric: 'vibration',
        threshold: 6.5,
        severity: 'warning',
        channels: ['in_app', 'sound'],
        enabled: true,
        created_by: 'system',
        created_at: new Date().toISOString(),
      },
      {
        rule_id: 'ALR-003',
        name: 'Critical Fleet/Machine Health Drop',
        metric: 'health_score',
        threshold: 45,
        severity: 'emergency_shutdown',
        channels: ['in_app', 'sound', 'browser_push', 'voice'],
        enabled: true,
        created_by: 'system',
        created_at: new Date().toISOString(),
      },
    ];
  }
  return db.state.alert_rules;
}

export function computeDailyFactoryProductivity(factoryId?: string) {
  const factories = db.state.factories.filter((f) => !factoryId || factoryId === 'ALL' || f.factory_id === factoryId);
  const rows = factories.map((f) => {
    const machines = db.state.machines.filter((m) => m.factory_id === f.factory_id);
    const activeIncidents = db.state.incidents.filter(
      (i) => i.factory_id === f.factory_id && i.status !== 'resolved'
    );
    const maintenanceOrders = db.state.maintenance_work_orders.filter((w) =>
      machines.some((m) => m.machine_id === w.machine_id) && w.status !== 'verified'
    );

    const runningCount = machines.filter((m) => m.operational_state === 'running').length;
    const warningCount = machines.filter((m) => m.operational_state === 'warning').length;
    const criticalCount = machines.filter((m) => m.operational_state === 'critical').length;
    const offlineCount = machines.filter((m) => m.operational_state === 'offline').length;
    const maintCount = machines.filter((m) => m.operational_state === 'maintenance').length;

    const totalMachines = Math.max(1, machines.length);
    const avgHealth = machines.length
      ? Number((machines.reduce((s, m) => s + m.health_score, 0) / machines.length).toFixed(1))
      : 0;
    const energyKw = Number(machines.reduce((s, m) => s + (m.energy_kw || 0), 0).toFixed(1));
    const energyKwhEstDay = Number((energyKw * 16).toFixed(0));

    // Transparently derived estimates from live/simulated machine operational states
    const targetUnits = machines.length * 140;
    const efficiencyPct = Number(
      Math.max(0, Math.min(100, (avgHealth * 0.65) + ((runningCount / totalMachines) * 35))).toFixed(1)
    );
    const completedUnits = Math.round(targetUnits * (efficiencyPct / 100));
    const utilizationPct = Number((((runningCount + warningCount * 0.7) / totalMachines) * 100).toFixed(1));
    const downtimeHrs = Number(((criticalCount * 2.4) + (offlineCount * 5.0) + (maintCount * 3.5)).toFixed(1));
    const idleHrs = Number(((warningCount * 0.9) + Math.max(0, (totalMachines - runningCount - criticalCount) * 0.4)).toFixed(1));
    const productionLossUnits = Math.max(0, targetUnits - completedUnits);

    return {
      factory_id: f.factory_id,
      factory_name: f.name,
      sector: f.sector,
      location: f.location,
      machine_count: machines.length,
      running_count: runningCount,
      warning_count: warningCount,
      critical_count: criticalCount,
      offline_count: offlineCount,
      maintenance_count: maintCount,
      production_target_units: targetUnits,
      completed_units: completedUnits,
      production_loss_units: productionLossUnits,
      utilization_pct: utilizationPct,
      efficiency_pct: efficiencyPct,
      avg_health_pct: avgHealth,
      idle_hours: idleHrs,
      downtime_hours: downtimeHrs,
      energy_consumption_kwh: energyKwhEstDay,
      active_incidents: activeIncidents.length,
      maintenance_interruptions: maintenanceOrders.length,
      data_mode: machines.some((m) => !m.simulation_flag) ? 'mixed_live_and_simulated' : 'simulated_derived',
      calculated_at: new Date().toISOString(),
    };
  });

  const totals = {
    factories_count: rows.length,
    total_machines: rows.reduce((s, r) => s + r.machine_count, 0),
    production_target_units: rows.reduce((s, r) => s + r.production_target_units, 0),
    completed_units: rows.reduce((s, r) => s + r.completed_units, 0),
    production_loss_units: rows.reduce((s, r) => s + r.production_loss_units, 0),
    avg_utilization_pct: rows.length ? Number((rows.reduce((s, r) => s + r.utilization_pct, 0) / rows.length).toFixed(1)) : 0,
    avg_efficiency_pct: rows.length ? Number((rows.reduce((s, r) => s + r.efficiency_pct, 0) / rows.length).toFixed(1)) : 0,
    total_downtime_hours: Number(rows.reduce((s, r) => s + r.downtime_hours, 0).toFixed(1)),
    total_idle_hours: Number(rows.reduce((s, r) => s + r.idle_hours, 0).toFixed(1)),
    total_energy_kwh: Math.round(rows.reduce((s, r) => s + r.energy_consumption_kwh, 0)),
    active_incidents: rows.reduce((s, r) => s + r.active_incidents, 0),
  };

  return {
    date: new Date().toISOString().slice(0, 10),
    totals,
    factories: rows,
    note: 'Derived from real-time machine state, health scores, and open work orders. Connect plant ERP/MES feed for audited unit counts.',
  };
}

export function buildIntegrationStatusMatrix() {
  const geminiOk = Boolean(process.env.GEMINI_API_KEY?.trim() && process.env.GEMINI_API_KEY.trim() !== 'MY_GEMINI_API_KEY');
  const rawGoogleId = process.env.GOOGLE_CLIENT_ID?.trim() || '';
  const googleOAuthOk = /^[^\s]+\.apps\.googleusercontent\.com$/i.test(rawGoogleId);
  const gateways = db.state.sensor_gateways || [];
  const connectedMachines = db.state.machines.filter((m) => !m.simulation_flag && m.connection_state === 'physically_connected').length;
  const simulatedMachines = db.state.machines.length - connectedMachines;

  return {
    checked_at: new Date().toISOString(),
    summary: {
      total_machines: db.state.machines.length,
      physically_connected_machines: connectedMachines,
      simulated_machines: simulatedMachines,
      total_factories: db.state.factories.length,
      total_gateways: gateways.length,
    },
    integrations: [
      {
        id: 'INT-DB',
        name: 'Transactional Persistence Store',
        category: 'Database',
        status: 'connected_live',
        detail: `Persisting ${db.state.machines.length} machines, ${db.state.incidents.length} incidents, ${db.state.audit_logs.length} audit logs`,
      },
      {
        id: 'INT-WS',
        name: 'Real-Time WebSocket Telemetry Bus',
        category: 'Streaming',
        status: 'connected_live',
        detail: 'Active at /ws/telemetry (3s authoritative tick + instant event broadcast)',
      },
      {
        id: 'INT-GEMINI',
        name: 'Gemini AI Reasoning, Vision & Voice',
        category: 'AI Services',
        status: geminiOk ? 'connected_live' : 'awaiting_credentials',
        detail: geminiOk ? 'GEMINI_API_KEY configured on server' : 'Add GEMINI_API_KEY secret for live LLM & TTS',
      },
      {
        id: 'INT-OAUTH',
        name: 'Google OAuth 2.0 (GSI)',
        category: 'Authentication',
        status: googleOAuthOk ? 'connected_live' : 'awaiting_credentials',
        detail: googleOAuthOk
          ? 'Valid *.apps.googleusercontent.com client configured'
          : 'Awaiting valid Google Cloud Web Client ID (*.apps.googleusercontent.com); Gmail & local sign-in remain active',
      },
      {
        id: 'INT-EXCEL',
        name: '12-Sheet ExcelJS Reporting Engine',
        category: 'Reporting',
        status: 'connected_live',
        detail: 'Exports transactional DB snapshots at /api/export/excel-12-sheets & /api/export/excel',
      },
      {
        id: 'INT-MQTT',
        name: 'MQTT / Sparkplug B Industrial Broker',
        category: 'IIoT Gateway',
        status: gateways.some((g) => g.protocol === 'MQTT' && g.status === 'connected_live') ? 'connected_live' : 'simulated_mode',
        detail: 'REST ingest ready at POST /api/sensors/ingest; broker credentials not yet attached',
      },
      {
        id: 'INT-OPCUA',
        name: 'OPC UA Server Bridge',
        category: 'IIoT Gateway',
        status: gateways.some((g) => g.protocol === 'OPC_UA' && g.status === 'connected_live') ? 'connected_live' : 'simulated_mode',
        detail: 'Awaiting physical plant OPC UA endpoint URI; simulated stream clearly labelled',
      },
      {
        id: 'INT-MODBUS',
        name: 'Modbus TCP / PLC Gateway',
        category: 'IIoT Gateway',
        status: gateways.some((g) => g.protocol === 'MODBUS_TCP' && g.status === 'connected_live') ? 'connected_live' : 'simulated_mode',
        detail: 'Authorised gateway registration available via Machine Registry',
      },
      {
        id: 'INT-FLEET',
        name: 'Fleet Telematics / CAN-Bus / OBD-II',
        category: 'Transportation',
        status: (db.state.fleet_vehicles || []).some((v) => v.connection_mode === 'telematics_live') ? 'connected_live' : 'simulated_mode',
        detail: `${ensureDefaultFleetVehicles().length} vehicles tracked (simulated until telematics API connected)`,
      },
    ],
  };
}

export function computeIncidentAnalytics() {
  const incidents = db.state.incidents;
  const stageCounts: Record<IncidentWorkflowStage, number> = {
    DETECTED: 0,
    INVESTIGATING: 0,
    ASSIGNED: 0,
    'REPAIR IN PROGRESS': 0,
    'REPAIR COMPLETED': 0,
    VERIFICATION: 0,
    CLOSED: 0,
  };
  const repeatByMachine: Record<string, number> = {};
  const bySeverity: Record<string, number> = { critical: 0, high: 0, moderate: 0, low: 0 };

  let closedWithTimes = 0;
  let totalMttrHours = 0;

  for (const inc of incidents) {
    const stage = deriveWorkflowStage(inc);
    stageCounts[stage] = (stageCounts[stage] || 0) + 1;
    repeatByMachine[inc.machine_id] = (repeatByMachine[inc.machine_id] || 0) + 1;
    bySeverity[inc.severity] = (bySeverity[inc.severity] || 0) + 1;
    if (inc.closed_at) {
      const start = new Date(inc.detection_timestamp).getTime();
      const end = new Date(inc.closed_at).getTime();
      if (Number.isFinite(start) && Number.isFinite(end) && end >= start) {
        totalMttrHours += (end - start) / 3_600_000;
        closedWithTimes += 1;
      }
    }
  }

  const repeatFaultAssets = Object.entries(repeatByMachine)
    .filter(([, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1])
    .map(([machine_id, count]) => ({
      machine_id,
      machine_name: db.getMachine(machine_id)?.name || machine_id,
      incident_count: count,
    }));

  return {
    total_incidents: incidents.length,
    open_incidents: incidents.filter((i) => deriveWorkflowStage(i) !== 'CLOSED').length,
    critical_incidents: bySeverity.critical || 0,
    acknowledged_count: incidents.filter((i) => Boolean(i.acknowledged_at)).length,
    mttr_hours: closedWithTimes > 0 ? Number((totalMttrHours / closedWithTimes).toFixed(2)) : null,
    estimated_total_downtime_hrs: Number(
      incidents.reduce((sum, i) => sum + (i.severity === 'critical' ? 3.5 : i.severity === 'high' ? 1.8 : 0.6), 0).toFixed(1)
    ),
    workflow_funnel: INCIDENT_WORKFLOW_STAGES.map((stage) => ({ stage, count: stageCounts[stage] || 0 })),
    by_severity: bySeverity,
    repeat_fault_assets: repeatFaultAssets,
  };
}

export interface ExcelFilterOptions {
  factory_id?: string;
  machine_id?: string;
  severity?: string;
  from?: string;
  to?: string;
}

function filterIncidents(opts: ExcelFilterOptions): IncidentRecord[] {
  return db.state.incidents.filter((i) => {
    if (opts.factory_id && opts.factory_id !== 'ALL' && i.factory_id !== opts.factory_id) return false;
    if (opts.machine_id && opts.machine_id !== 'ALL' && i.machine_id !== opts.machine_id) return false;
    if (opts.severity && opts.severity !== 'ALL' && i.severity !== opts.severity) return false;
    if (opts.from) {
      const fromTs = new Date(opts.from).getTime();
      if (Number.isFinite(fromTs) && new Date(i.detection_timestamp).getTime() < fromTs) return false;
    }
    if (opts.to) {
      const toTs = new Date(opts.to).getTime() + 86_400_000;
      if (Number.isFinite(toTs) && new Date(i.detection_timestamp).getTime() > toTs) return false;
    }
    return true;
  });
}

function styleSheetHeader(sheet: ExcelJS.Worksheet, columnCount: number) {
  sheet.views = [{ state: 'frozen', ySplit: 1 }];
  const header = sheet.getRow(1);
  header.height = 22;
  header.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
  header.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F192B' } };
  header.alignment = { vertical: 'middle', horizontal: 'left' };
  if (columnCount > 0) {
    sheet.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: 1, column: columnCount },
    };
  }
}

export async function buildTwelveSheetIncidentWorkbook(opts: ExcelFilterOptions = {}): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'INDUSTRIAL-GUARD X';
  wb.created = new Date();
  wb.title = 'INDUSTRIAL-GUARD X 12-Sheet Operational & Incident Workbook';

  const incidents = filterIncidents(opts);
  const machines = db.state.machines.filter(
    (m) =>
      (!opts.factory_id || opts.factory_id === 'ALL' || m.factory_id === opts.factory_id) &&
      (!opts.machine_id || opts.machine_id === 'ALL' || m.machine_id === opts.machine_id)
  );
  const prod = computeDailyFactoryProductivity(opts.factory_id);

  const mapIncidentRow = (i: IncidentRecord) => {
    const m = db.getMachine(i.machine_id);
    const f = db.state.factories.find((x) => x.factory_id === i.factory_id);
    const inv = db.state.investigations.find((v) => v.incident_id === i.incident_id);
    const wo = db.state.maintenance_work_orders.find((w) => w.incident_id === i.incident_id);
    return {
      incident_id: i.incident_id,
      factory: f?.name || i.factory_id,
      machine_name: m?.name || i.machine_id,
      manufacturer_model: m ? `${m.manufacturer} ${m.model}` : 'Unknown',
      serial_number: m?.serial_number || 'N/A',
      component_id: i.component_id || inv?.hypotheses?.[0]?.component_id || 'General Assembly',
      fault_category: i.fault_category || i.title,
      severity: i.severity.toUpperCase(),
      workflow_stage: deriveWorkflowStage(i),
      status: i.status,
      risk_score: i.risk_score,
      assigned_engineer: i.assigned_to || wo?.assigned_technician || 'Unassigned',
      root_cause: i.root_cause || inv?.hypotheses?.[0]?.fault_title || 'Under Investigation',
      recommended_action: i.recommended_action || inv?.recommended_actions?.[0] || 'Inspect under LOTO',
      acknowledged_by: i.acknowledged_by || 'Pending',
      verification_result: i.verification_result || wo?.verification_result?.summary || 'Pending',
      provenance: i.simulation_flag ? 'SIMULATED' : i.data_origin,
      detected_at: i.detection_timestamp,
      closed_at: i.closed_at || '',
    };
  };

  // 1. All Incidents
  const s1 = wb.addWorksheet('All Incidents');
  s1.columns = [
    { header: 'Incident ID', key: 'incident_id', width: 20 },
    { header: 'Factory', key: 'factory', width: 26 },
    { header: 'Machine', key: 'machine_name', width: 28 },
    { header: 'Manufacturer & Model', key: 'manufacturer_model', width: 26 },
    { header: 'Serial No', key: 'serial_number', width: 20 },
    { header: 'Component', key: 'component_id', width: 22 },
    { header: 'Fault Category', key: 'fault_category', width: 32 },
    { header: 'Severity', key: 'severity', width: 12 },
    { header: 'Workflow Stage', key: 'workflow_stage', width: 20 },
    { header: 'Status', key: 'status', width: 18 },
    { header: 'Risk Score', key: 'risk_score', width: 12 },
    { header: 'Assigned Engineer', key: 'assigned_engineer', width: 24 },
    { header: 'Root Cause', key: 'root_cause', width: 32 },
    { header: 'Recommended Action', key: 'recommended_action', width: 36 },
    { header: 'Acknowledged By', key: 'acknowledged_by', width: 20 },
    { header: 'Verification', key: 'verification_result', width: 26 },
    { header: 'Data Mode', key: 'provenance', width: 14 },
    { header: 'Detected At', key: 'detected_at', width: 24 },
    { header: 'Closed At', key: 'closed_at', width: 24 },
  ];
  incidents.forEach((i) => {
    const row = s1.addRow(mapIncidentRow(i));
    const sevCell = row.getCell('severity');
    if (i.severity === 'critical') {
      sevCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEE2E2' } };
      sevCell.font = { color: { argb: 'FFB91C1C' }, bold: true };
    } else if (i.severity === 'high') {
      sevCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF3C7' } };
      sevCell.font = { color: { argb: 'FFB45309' }, bold: true };
    }
  });
  styleSheetHeader(s1, s1.columns.length);

  // 2. Critical Incidents
  const s2 = wb.addWorksheet('Critical Incidents');
  s2.columns = s1.columns.map((c) => ({ header: c.header as string, key: c.key as string, width: c.width as number }));
  incidents.filter((i) => i.severity === 'critical' || i.severity === 'high').forEach((i) => s2.addRow(mapIncidentRow(i)));
  styleSheetHeader(s2, s2.columns.length);

  // 3. Machine Registry
  const s3 = wb.addWorksheet('Machine Registry');
  s3.columns = [
    { header: 'Machine ID', key: 'machine_id', width: 12 },
    { header: 'Factory', key: 'factory_id', width: 12 },
    { header: 'Name', key: 'name', width: 32 },
    { header: 'Category', key: 'machine_type', width: 24 },
    { header: 'Manufacturer', key: 'manufacturer', width: 22 },
    { header: 'Model', key: 'model', width: 20 },
    { header: 'Serial No', key: 'serial_number', width: 20 },
    { header: 'Connection State', key: 'connection_state', width: 20 },
    { header: 'State', key: 'operational_state', width: 14 },
    { header: 'Health (%)', key: 'health_score', width: 12 },
    { header: 'Operating Hours', key: 'operating_hours', width: 16 },
    { header: 'Last Updated', key: 'last_updated', width: 24 },
  ];
  s3.addRows(machines.map((m) => ({
    machine_id: m.machine_id,
    factory_id: m.factory_id,
    name: m.name,
    machine_type: m.machine_type,
    manufacturer: m.manufacturer,
    model: m.model,
    serial_number: m.serial_number || 'N/A',
    connection_state: m.connection_state || (m.simulation_flag ? 'simulated' : 'registered_offline'),
    operational_state: m.operational_state,
    health_score: m.health_score,
    operating_hours: m.operating_hours,
    last_updated: m.last_updated,
  })));
  styleSheetHeader(s3, s3.columns.length);

  // 4. Sensor Readings
  const s4 = wb.addWorksheet('Sensor Readings');
  s4.columns = [
    { header: 'Reading ID', key: 'reading_id', width: 22 },
    { header: 'Machine ID', key: 'machine_id', width: 12 },
    { header: 'Factory', key: 'factory_id', width: 10 },
    { header: 'Temp (C)', key: 'temperature', width: 11 },
    { header: 'Vib (mm/s)', key: 'vibration', width: 12 },
    { header: 'RPM', key: 'rpm', width: 10 },
    { header: 'Current (A)', key: 'current', width: 12 },
    { header: 'Pressure (bar)', key: 'pressure', width: 14 },
    { header: 'Energy (kW)', key: 'energy_kw', width: 12 },
    { header: 'Health (%)', key: 'health_score', width: 12 },
    { header: 'Anomaly', key: 'anomaly_score', width: 10 },
    { header: 'Simulated', key: 'simulation_flag', width: 11 },
    { header: 'Timestamp', key: 'timestamp', width: 24 },
  ];
  s4.addRows(db.state.sensor_readings.slice(-300));
  styleSheetHeader(s4, s4.columns.length);

  // 5. Fault Detection History
  const s5 = wb.addWorksheet('Fault Detection History');
  s5.columns = [
    { header: 'ID', key: 'id', width: 20 },
    { header: 'Machine ID', key: 'machine_id', width: 12 },
    { header: 'Component', key: 'component_id', width: 22 },
    { header: 'Fault Name', key: 'fault_name', width: 32 },
    { header: 'Status', key: 'status', width: 14 },
    { header: 'Severity', key: 'severity', width: 12 },
    { header: 'Confidence', key: 'confidence', width: 12 },
    { header: 'Source', key: 'source', width: 18 },
    { header: 'Timestamp', key: 'timestamp', width: 24 },
  ];
  (db.state.fault_diagnoses || []).forEach((d) =>
    s5.addRow({
      id: d.diagnosis_id,
      machine_id: d.machine_id,
      component_id: d.component_id,
      fault_name: d.fault_name,
      status: d.status,
      severity: d.severity,
      confidence: d.confidence_level,
      source: d.simulation_flag ? 'SIMULATED' : 'LIVE',
      timestamp: d.timestamp,
    })
  );
  (db.state.fault_injections || []).forEach((fi) =>
    s5.addRow({
      id: fi.injection_id,
      machine_id: fi.machine_id,
      component_id: fi.faults.map((f) => f.component_id).join(', '),
      fault_name: fi.faults.map((f) => f.fault_type).join(', '),
      status: fi.independent_detection.anomaly_detected ? 'detected' : 'normal',
      severity: fi.faults[0]?.severity || 'moderate',
      confidence: fi.independent_detection.composite_anomaly_score,
      source: 'FAULT_STUDIO_SIM',
      timestamp: fi.created_at,
    })
  );
  styleSheetHeader(s5, s5.columns.length);

  // 6. Root Cause Analysis
  const s6 = wb.addWorksheet('Root Cause Analysis');
  s6.columns = [
    { header: 'Incident ID', key: 'incident_id', width: 20 },
    { header: 'Machine ID', key: 'machine_id', width: 12 },
    { header: 'Hypothesis', key: 'fault_title', width: 32 },
    { header: 'Rank', key: 'rank', width: 8 },
    { header: 'Confidence', key: 'confidence', width: 12 },
    { header: 'Uncertainty', key: 'uncertainty', width: 12 },
    { header: 'Supporting Evidence', key: 'supporting', width: 32 },
    { header: 'Verification Step', key: 'verification', width: 36 },
  ];
  db.state.investigations.forEach((inv) => {
    inv.hypotheses.forEach((h) => {
      s6.addRow({
        incident_id: inv.incident_id,
        machine_id: inv.machine_id,
        fault_title: h.fault_title,
        rank: h.rank,
        confidence: h.confidence,
        uncertainty: h.uncertainty,
        supporting: h.supporting_evidence.join(', '),
        verification: h.recommended_verification,
      });
    });
  });
  styleSheetHeader(s6, s6.columns.length);

  // 7. Maintenance Records
  const s7 = wb.addWorksheet('Maintenance Records');
  s7.columns = [
    { header: 'Work Order ID', key: 'work_order_id', width: 18 },
    { header: 'Machine ID', key: 'machine_id', width: 12 },
    { header: 'Incident ID', key: 'incident_id', width: 18 },
    { header: 'Title', key: 'title', width: 32 },
    { header: 'Priority', key: 'priority', width: 12 },
    { header: 'Approval', key: 'approval_status', width: 12 },
    { header: 'Status', key: 'status', width: 14 },
    { header: 'Assigned Tech', key: 'assigned_technician', width: 24 },
    { header: 'Scheduled Date', key: 'scheduled_date', width: 16 },
    { header: 'LOTO Ack', key: 'safety_loto_acknowledged', width: 12 },
  ];
  s7.addRows(db.state.maintenance_work_orders);
  styleSheetHeader(s7, s7.columns.length);

  // 8. Engineer Assignments
  const s8 = wb.addWorksheet('Engineer Assignments');
  s8.columns = [
    { header: 'Record ID', key: 'record_id', width: 20 },
    { header: 'Type', key: 'type', width: 14 },
    { header: 'Machine ID', key: 'machine_id', width: 12 },
    { header: 'Assignee', key: 'assignee', width: 28 },
    { header: 'Status', key: 'status', width: 18 },
    { header: 'Severity / Priority', key: 'priority', width: 16 },
    { header: 'Updated At', key: 'updated_at', width: 24 },
  ];
  incidents.forEach((i) =>
    s8.addRow({
      record_id: i.incident_id,
      type: 'Incident',
      machine_id: i.machine_id,
      assignee: i.assigned_to || 'Unassigned',
      status: deriveWorkflowStage(i),
      priority: i.severity,
      updated_at: i.updated_at,
    })
  );
  db.state.maintenance_work_orders.forEach((w) =>
    s8.addRow({
      record_id: w.work_order_id,
      type: 'Work Order',
      machine_id: w.machine_id,
      assignee: w.assigned_technician,
      status: w.status,
      priority: w.priority,
      updated_at: w.completed_at || w.scheduled_date,
    })
  );
  styleSheetHeader(s8, s8.columns.length);

  // 9. Factory Productivity
  const s9 = wb.addWorksheet('Factory Productivity');
  s9.columns = [
    { header: 'Factory ID', key: 'factory_id', width: 12 },
    { header: 'Factory Name', key: 'factory_name', width: 28 },
    { header: 'Sector', key: 'sector', width: 22 },
    { header: 'Machines', key: 'machine_count', width: 11 },
    { header: 'Target Units', key: 'production_target_units', width: 14 },
    { header: 'Completed Units', key: 'completed_units', width: 16 },
    { header: 'Loss Units', key: 'production_loss_units', width: 12 },
    { header: 'Utilization (%)', key: 'utilization_pct', width: 15 },
    { header: 'Efficiency (%)', key: 'efficiency_pct', width: 14 },
    { header: 'Downtime (hrs)', key: 'downtime_hours', width: 15 },
    { header: 'Energy (kWh)', key: 'energy_consumption_kwh', width: 14 },
    { header: 'Data Mode', key: 'data_mode', width: 24 },
  ];
  s9.addRows(prod.factories);
  styleSheetHeader(s9, s9.columns.length);

  // 10. Machine Downtime
  const s10 = wb.addWorksheet('Machine Downtime');
  s10.columns = [
    { header: 'Machine ID', key: 'machine_id', width: 12 },
    { header: 'Name', key: 'name', width: 32 },
    { header: 'Factory', key: 'factory_id', width: 10 },
    { header: 'State', key: 'operational_state', width: 14 },
    { header: 'Incident Count', key: 'incident_count', width: 14 },
    { header: 'Est Downtime (hrs)', key: 'downtime_hrs', width: 18 },
    { header: 'Risk Level', key: 'risk_level', width: 12 },
  ];
  machines.forEach((m) => {
    const incCount = incidents.filter((i) => i.machine_id === m.machine_id).length;
    const estHrs = Number(
      (
        (m.operational_state === 'offline' ? 5 : m.operational_state === 'critical' ? 2.5 : m.operational_state === 'maintenance' ? 3.5 : 0) +
        incCount * 0.8
      ).toFixed(1)
    );
    s10.addRow({
      machine_id: m.machine_id,
      name: m.name,
      factory_id: m.factory_id,
      operational_state: m.operational_state,
      incident_count: incCount,
      downtime_hrs: estHrs,
      risk_level: m.risk_level,
    });
  });
  styleSheetHeader(s10, s10.columns.length);

  // 11. Repair Verification
  const s11 = wb.addWorksheet('Repair Verification');
  s11.columns = [
    { header: 'History/WO ID', key: 'id', width: 20 },
    { header: 'Machine ID', key: 'machine_id', width: 12 },
    { header: 'Technician', key: 'technician', width: 24 },
    { header: 'Outcome', key: 'outcome', width: 20 },
    { header: 'Pre Health (%)', key: 'pre_health', width: 14 },
    { header: 'Post Health (%)', key: 'post_health', width: 15 },
    { header: 'Notes', key: 'action_taken', width: 40 },
    { header: 'Performed At', key: 'performed_at', width: 24 },
  ];
  db.state.maintenance_history.forEach((h) =>
    s11.addRow({
      id: h.history_id,
      machine_id: h.machine_id,
      technician: h.technician,
      outcome: h.outcome,
      pre_health: h.pre_health,
      post_health: h.post_health,
      action_taken: h.action_taken,
      performed_at: h.performed_at,
    })
  );
  styleSheetHeader(s11, s11.columns.length);

  // 12. Audit Logs
  const s12 = wb.addWorksheet('Audit Logs');
  s12.columns = [
    { header: 'Audit ID', key: 'audit_id', width: 24 },
    { header: 'User Email', key: 'user_email', width: 28 },
    { header: 'Action', key: 'action', width: 26 },
    { header: 'Resource Type', key: 'resource_type', width: 16 },
    { header: 'Resource ID', key: 'resource_id', width: 20 },
    { header: 'Details', key: 'details', width: 44 },
    { header: 'Timestamp', key: 'timestamp', width: 24 },
  ];
  s12.addRows(db.state.audit_logs.slice(0, 500));
  styleSheetHeader(s12, s12.columns.length);

  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}

export function buildIncidentsCsv(opts: ExcelFilterOptions = {}): string {
  const incidents = filterIncidents(opts);
  const headers = [
    'incident_id',
    'factory_id',
    'machine_id',
    'title',
    'severity',
    'workflow_stage',
    'status',
    'risk_score',
    'assigned_to',
    'acknowledged_by',
    'detection_timestamp',
    'simulation_flag',
  ];
  const esc = (v: unknown) => {
    const s = String(v ?? '');
    // Guard against spreadsheet formula injection
    const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const lines = [headers.join(',')];
  for (const i of incidents) {
    lines.push(
      [
        i.incident_id,
        i.factory_id,
        i.machine_id,
        i.title,
        i.severity,
        deriveWorkflowStage(i),
        i.status,
        i.risk_score,
        i.assigned_to || 'Unassigned',
        i.acknowledged_by || '',
        i.detection_timestamp,
        i.simulation_flag,
      ]
        .map(esc)
        .join(',')
    );
  }
  return lines.join('\n');
}
