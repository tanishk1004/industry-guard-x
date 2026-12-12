import fs from 'fs';
import path from 'path';
import ExcelJS from 'exceljs';
import { db } from '../db/store.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
export const EXCEL_WORKBOOK_PATH = path.join(DATA_DIR, 'industrial_guard_x.xlsx');

function computeFleetKpiSummary() {
  const machines = db.state.machines;
  const avgHealth =
    machines.length > 0
      ? Number((machines.reduce((acc, m) => acc + m.health_score, 0) / machines.length).toFixed(1))
      : 0;
  const requiringAttention = machines.filter(
    (m) => m.operational_state === 'warning' || m.operational_state === 'critical' || m.health_score < 75
  ).length;
  const activeIncidents = db.state.incidents.filter((i) => i.status !== 'resolved').length;
  const highRisk = machines.filter((m) => m.risk_level === 'high' || m.risk_level === 'critical').length;
  const pendingMaintenance = db.state.maintenance_work_orders.filter(
    (w) => w.status === 'scheduled' || w.status === 'in_progress' || w.approval_status === 'pending'
  ).length;
  const extractedDatasets = db.state.datasets.filter((d) => d.ingested_samples > 0).length;
  const evaluatedModels = db.state.model_registry.filter((m) => m.status === 'evaluated').length;

  return {
    total_machines: machines.length,
    fleet_avg_health_pct: avgHealth,
    requiring_attention: requiringAttention,
    active_incidents: activeIncidents,
    high_risk_machines: highRisk,
    pending_maintenance: pendingMaintenance,
    datasets_ingested: extractedDatasets,
    models_evaluated: evaluatedModels,
    last_synced: new Date().toISOString(),
  };
}

export async function createExcelWorkbook(): Promise<ExcelJS.Workbook> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'INDUSTRIAL-GUARD X';
  wb.created = new Date();

  const kpi = computeFleetKpiSummary();

  // Sheet 1: Executive KPIs
  const wsKpi = wb.addWorksheet('Executive_KPIs');
  wsKpi.columns = [
    { header: 'Metric', key: 'metric', width: 34 },
    { header: 'Value', key: 'value', width: 22 },
    { header: 'Scope / Notes', key: 'notes', width: 52 },
  ];
  wsKpi.addRows([
    { metric: 'Total Active Machines', value: kpi.total_machines, notes: 'Universal machine registry (FAC-01 & FAC-02)' },
    { metric: 'Fleet Average Health (%)', value: kpi.fleet_avg_health_pct, notes: 'Updates dynamically when datasets or scenarios bind' },
    { metric: 'Machines Requiring Attention', value: kpi.requiring_attention, notes: 'Warning, Critical, or Health < 75%' },
    { metric: 'Active Incidents', value: kpi.active_incidents, notes: 'Open / Investigating / Awaiting Approval / Escalated' },
    { metric: 'High & Critical Risk Assets', value: kpi.high_risk_machines, notes: 'Assets with risk_level = high or critical' },
    { metric: 'Pending Maintenance Work Orders', value: kpi.pending_maintenance, notes: 'Pending approval or scheduled under LOTO' },
    { metric: 'Datasets With Ingested Samples', value: kpi.datasets_ingested, notes: 'Across 28 official industrial data sources' },
    { metric: 'Evaluated ML Models', value: kpi.models_evaluated, notes: 'Real train/test holdout evaluations' },
    { metric: 'Last Workbook Sync (ISO)', value: kpi.last_synced, notes: 'Auto-synchronized by backend persistence engine' },
  ]);

  // Sheet 2: Machines
  const wsMachines = wb.addWorksheet('Machines');
  wsMachines.columns = [
    { header: 'Machine ID', key: 'machine_id', width: 14 },
    { header: 'Name', key: 'name', width: 32 },
    { header: 'Type', key: 'machine_type', width: 20 },
    { header: 'Factory', key: 'factory_id', width: 12 },
    { header: 'State', key: 'operational_state', width: 14 },
    { header: 'Risk Level', key: 'risk_level', width: 14 },
    { header: 'Health (%)', key: 'health_score', width: 12 },
    { header: 'Temp (°C)', key: 'temperature', width: 12 },
    { header: 'Vibration (mm/s)', key: 'vibration', width: 16 },
    { header: 'RPM', key: 'rpm', width: 10 },
    { header: 'Current (A)', key: 'current', width: 12 },
    { header: 'Pressure (bar)', key: 'pressure', width: 14 },
    { header: 'Energy (kW)', key: 'energy_kw', width: 12 },
    { header: 'Bound Datasets', key: 'bound_datasets', width: 28 },
    { header: 'Provenance', key: 'provenance', width: 18 },
    { header: 'Last Updated', key: 'last_updated', width: 24 },
  ];
  wsMachines.addRows(
    db.state.machines.map((m) => ({
      machine_id: m.machine_id,
      name: m.name,
      machine_type: m.machine_type,
      factory_id: m.factory_id,
      operational_state: m.operational_state,
      risk_level: m.risk_level,
      health_score: m.health_score,
      temperature: m.temperature,
      vibration: m.vibration,
      rpm: m.rpm,
      current: m.current,
      pressure: m.pressure,
      energy_kw: m.energy_kw,
      bound_datasets: (m.associated_datasets || []).join(', '),
      provenance: m.provenance || (m.simulation_flag ? 'SIMULATED' : 'USER_UPLOADED'),
      last_updated: m.last_updated,
    }))
  );

  // Sheet 3: Machine Components
  const wsComp = wb.addWorksheet('Components');
  wsComp.columns = [
    { header: 'Component ID', key: 'component_id', width: 22 },
    { header: 'Machine ID', key: 'machine_id', width: 12 },
    { header: 'Component Name', key: 'component_name', width: 34 },
    { header: 'Category', key: 'component_type', width: 18 },
    { header: 'Health Status', key: 'health_status', width: 14 },
    { header: 'Criticality', key: 'criticality', width: 12 },
    { header: 'Material Spec', key: 'material_spec', width: 30 },
    { header: 'Service Interval (hrs)', key: 'service_interval_hours', width: 20 },
  ];
  wsComp.addRows(
    db.state.machine_components.map((c) => ({
      component_id: c.component_id,
      machine_id: c.machine_id,
      component_name: c.component_name,
      component_type: c.component_type,
      health_status: c.health_status,
      criticality: c.metadata.criticality,
      material_spec: c.metadata.material_spec,
      service_interval_hours: c.metadata.service_interval_hours,
    }))
  );

  // Sheet 4: 28 Dataset Sources
  const wsDatasets = wb.addWorksheet('Datasets_28_Sources');
  wsDatasets.columns = [
    { header: 'Source ID', key: 'source_id', width: 12 },
    { header: 'Dataset ID', key: 'dataset_id', width: 20 },
    { header: 'Source Name', key: 'source_name', width: 36 },
    { header: 'Modality', key: 'modality', width: 14 },
    { header: 'URL', key: 'url', width: 46 },
    { header: 'Import Status', key: 'import_status', width: 24 },
    { header: 'Ingested Samples', key: 'ingested_samples', width: 16 },
    { header: 'Provenance', key: 'provenance', width: 16 },
    { header: 'Licence', key: 'licence', width: 34 },
  ];
  wsDatasets.addRows(
    db.state.dataset_sources.map((s) => {
      const ds = db.state.datasets.find((d) => d.dataset_id === s.dataset_id);
      return {
        source_id: s.source_id,
        dataset_id: s.dataset_id,
        source_name: s.source_name,
        modality: s.modality,
        url: s.url,
        import_status: s.import_status,
        ingested_samples: ds?.ingested_samples ?? 0,
        provenance: ds?.provenance || 'UNAVAILABLE',
        licence: s.licence,
      };
    })
  );

  // Sheet 5: Incidents
  const wsInc = wb.addWorksheet('Incidents');
  wsInc.columns = [
    { header: 'Incident ID', key: 'incident_id', width: 20 },
    { header: 'Machine ID', key: 'machine_id', width: 12 },
    { header: 'Title', key: 'title', width: 38 },
    { header: 'Severity', key: 'severity', width: 12 },
    { header: 'Status', key: 'status', width: 20 },
    { header: 'Risk Score', key: 'risk_score', width: 12 },
    { header: 'Modalities', key: 'modalities', width: 26 },
    { header: 'Provenance', key: 'provenance', width: 16 },
    { header: 'Detected At', key: 'detection_timestamp', width: 24 },
  ];
  wsInc.addRows(
    db.state.incidents.map((i) => ({
      incident_id: i.incident_id,
      machine_id: i.machine_id,
      title: i.title,
      severity: i.severity,
      status: i.status,
      risk_score: i.risk_score,
      modalities: i.modalities_involved.join(', '),
      provenance: i.provenance || (i.simulation_flag ? 'SIMULATED' : 'USER_UPLOADED'),
      detection_timestamp: i.detection_timestamp,
    }))
  );

  // Sheet 6: Maintenance Work Orders
  const wsWo = wb.addWorksheet('Maintenance_Work_Orders');
  wsWo.columns = [
    { header: 'Work Order ID', key: 'work_order_id', width: 18 },
    { header: 'Machine ID', key: 'machine_id', width: 12 },
    { header: 'Component ID', key: 'component_id', width: 22 },
    { header: 'Title', key: 'title', width: 34 },
    { header: 'Priority', key: 'priority', width: 12 },
    { header: 'Approval', key: 'approval_status', width: 14 },
    { header: 'Status', key: 'status', width: 14 },
    { header: 'Technician', key: 'assigned_technician', width: 24 },
    { header: 'Scheduled Date', key: 'scheduled_date', width: 16 },
    { header: 'LOTO Ack', key: 'safety_loto_acknowledged', width: 12 },
  ];
  wsWo.addRows(db.state.maintenance_work_orders);

  // Sheet 7: Model Evaluations
  const wsEval = wb.addWorksheet('Training_Evaluations');
  wsEval.columns = [
    { header: 'Evaluation ID', key: 'evaluation_id', width: 20 },
    { header: 'Model ID', key: 'model_id', width: 22 },
    { header: 'Dataset ID', key: 'dataset_id', width: 16 },
    { header: 'Accuracy', key: 'accuracy', width: 12 },
    { header: 'Precision', key: 'precision', width: 12 },
    { header: 'Recall', key: 'recall', width: 12 },
    { header: 'F1 Score', key: 'f1_score', width: 12 },
    { header: 'ROC AUC', key: 'roc_auc', width: 12 },
    { header: 'Latency (ms)', key: 'inference_latency_ms', width: 14 },
    { header: 'Provenance', key: 'provenance', width: 16 },
    { header: 'Evaluated At', key: 'evaluated_at', width: 24 },
  ];
  wsEval.addRows(db.state.model_evaluations);

  // Style header rows cleanly
  wb.worksheets.forEach((sheet) => {
    const headerRow = sheet.getRow(1);
    headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    headerRow.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF0F172A' },
    };
  });

  return wb;
}

let syncInProgress = false;
export async function syncWorkbookToDisk(): Promise<void> {
  if (syncInProgress) return;
  syncInProgress = true;
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    const wb = await createExcelWorkbook();
    await wb.xlsx.writeFile(EXCEL_WORKBOOK_PATH);
  } catch (err) {
    console.error('Excel workbook sync warning:', err);
  } finally {
    syncInProgress = false;
  }
}

export async function buildExcelBuffer(): Promise<Buffer> {
  const wb = await createExcelWorkbook();
  const arrayBuf = await wb.xlsx.writeBuffer();
  return Buffer.from(arrayBuf);
}
