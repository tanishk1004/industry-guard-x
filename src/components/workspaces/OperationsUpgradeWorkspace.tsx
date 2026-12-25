import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bell,
  Building2,
  Download,
  Factory,
  FileSpreadsheet,
  Globe,
  Plus,
  RefreshCw,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { AlertRuleRecord, FleetVehicleRecord } from '../../types/app';
import {
  playAlertSound,
  requestBrowserNotificationPermission,
  sendBrowserAlertNotification,
} from '../../utils/soundAlerts';

type HubTab = 'productivity' | 'fleet' | 'incidents_excel' | 'sectors_integrations' | 'admin_rules';

interface ProductivityResponse {
  date: string;
  totals: {
    factories_count: number;
    total_machines: number;
    production_target_units: number;
    completed_units: number;
    production_loss_units: number;
    avg_utilization_pct: number;
    avg_efficiency_pct: number;
    total_downtime_hours: number;
    total_idle_hours: number;
    total_energy_kwh: number;
    active_incidents: number;
  };
  factories: Array<{
    factory_id: string;
    factory_name: string;
    sector: string;
    location: string;
    machine_count: number;
    running_count: number;
    warning_count: number;
    critical_count: number;
    offline_count: number;
    maintenance_count: number;
    production_target_units: number;
    completed_units: number;
    production_loss_units: number;
    utilization_pct: number;
    efficiency_pct: number;
    avg_health_pct: number;
    idle_hours: number;
    downtime_hours: number;
    energy_consumption_kwh: number;
    active_incidents: number;
    maintenance_interruptions: number;
    data_mode: string;
  }>;
  note: string;
}

interface IntegrationsResponse {
  checked_at: string;
  summary: {
    total_machines: number;
    physically_connected_machines: number;
    simulated_machines: number;
    total_factories: number;
    total_gateways: number;
  };
  integrations: Array<{ id: string; name: string; category: string; status: string; detail: string }>;
}

interface IncidentAnalyticsResponse {
  total_incidents: number;
  open_incidents: number;
  critical_incidents: number;
  acknowledged_count: number;
  mttr_hours: number | null;
  estimated_total_downtime_hrs: number;
  workflow_funnel: Array<{ stage: string; count: number }>;
  by_severity: Record<string, number>;
  repeat_fault_assets: Array<{ machine_id: string; machine_name: string; incident_count: number }>;
}

interface SectorItem {
  id: string;
  name: string;
  equipment: string[];
}

export const OperationsUpgradeWorkspace: React.FC = () => {
  const {
    data,
    selectedFactoryId,
    authStatus,
    apiFetch,
    refreshData,
    pushToast,
    setWorkspace,
  } = useApp();

  const [tab, setTab] = useState<HubTab>('productivity');
  const [prod, setProd] = useState<ProductivityResponse | null>(null);
  const [fleet, setFleet] = useState<FleetVehicleRecord[]>([]);
  const [sectors, setSectors] = useState<SectorItem[]>([]);
  const [integrations, setIntegrations] = useState<IntegrationsResponse | null>(null);
  const [analytics, setAnalytics] = useState<IncidentAnalyticsResponse | null>(null);
  const [rules, setRules] = useState<AlertRuleRecord[]>([]);
  const [notifPerm, setNotifPerm] = useState<string>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );

  // Filters for 12-sheet Excel & CSV export
  const [exportFactory, setExportFactory] = useState('ALL');
  const [exportSeverity, setExportSeverity] = useState('ALL');
  const [exportFrom, setExportFrom] = useState('');
  const [exportTo, setExportTo] = useState('');

  // Add Fleet Vehicle form
  const [vehName, setVehName] = useState('');
  const [vehType, setVehType] = useState<FleetVehicleRecord['vehicle_type']>('truck');
  const [vehMfg, setVehMfg] = useState('');
  const [vehModel, setVehModel] = useState('');

  // Register Factory form (Admin only)
  const [facName, setFacName] = useState('');
  const [facLoc, setFacLoc] = useState('');
  const [facSector, setFacSector] = useState('Automotive Manufacturing');

  // Add Alert Rule form
  const [ruleName, setRuleName] = useState('');
  const [ruleMetric, setRuleMetric] = useState<AlertRuleRecord['metric']>('temperature');
  const [ruleThreshold, setRuleThreshold] = useState('85');
  const [ruleSeverity, setRuleSeverity] = useState<AlertRuleRecord['severity']>('critical');

  const loadAll = useCallback(async () => {
    try {
      const [pRes, fRes, sRes, iRes, aRes, rRes] = await Promise.all([
        apiFetch<ProductivityResponse>(`/api/upgrade/productivity?factory_id=${encodeURIComponent(selectedFactoryId)}`),
        apiFetch<{ vehicles: FleetVehicleRecord[] }>(`/api/upgrade/fleet?factory_id=${encodeURIComponent(selectedFactoryId)}`),
        apiFetch<{ sectors: SectorItem[] }>('/api/upgrade/sectors'),
        apiFetch<IntegrationsResponse>('/api/upgrade/integrations'),
        apiFetch<IncidentAnalyticsResponse>('/api/upgrade/incident-analytics'),
        apiFetch<{ rules: AlertRuleRecord[] }>('/api/upgrade/alert-rules'),
      ]);
      setProd(pRes);
      setFleet(fRes.vehicles || []);
      setSectors(sRes.sectors || []);
      setIntegrations(iRes);
      setAnalytics(aRes);
      setRules(rRes.rules || []);
    } catch (err) {
      pushToast('warning', 'Operations Sync', err instanceof Error ? err.message : 'Could not load operations data.');
    }
  }, [apiFetch, selectedFactoryId, pushToast]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const buildFilterQuery = () => {
    const params = new URLSearchParams();
    if (exportFactory && exportFactory !== 'ALL') params.set('factory_id', exportFactory);
    if (exportSeverity && exportSeverity !== 'ALL') params.set('severity', exportSeverity);
    if (exportFrom) params.set('from', exportFrom);
    if (exportTo) params.set('to', exportTo);
    return params.toString();
  };

  const download12SheetExcel = async () => {
    try {
      const qs = buildFilterQuery();
      const res = await fetch(`/api/export/excel-12-sheets${qs ? `?${qs}` : ''}`);
      if (!res.ok) throw new Error(`Export failed (${res.status})`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `industrial_guard_x_12_sheet_report_${new Date().toISOString().slice(0, 10)}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      pushToast('success', '12-Sheet Excel Ready', 'Downloaded full transactional workbook (12 formatted sheets).');
    } catch (err) {
      pushToast('error', 'Excel Export Failed', err instanceof Error ? err.message : 'Unable to export.');
    }
  };

  const downloadIncidentsCsv = async () => {
    try {
      const qs = buildFilterQuery();
      const res = await fetch(`/api/export/incidents-csv${qs ? `?${qs}` : ''}`);
      if (!res.ok) throw new Error(`CSV export failed (${res.status})`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `industrial_guard_x_incidents_${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      pushToast('success', 'Incident CSV Downloaded', 'Exported filtered incident records.');
    } catch (err) {
      pushToast('error', 'CSV Export Failed', err instanceof Error ? err.message : 'Unable to export.');
    }
  };

  const handleAddVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/upgrade/fleet', {
        method: 'POST',
        body: JSON.stringify({
          name: vehName,
          vehicle_type: vehType,
          manufacturer: vehMfg,
          model: vehModel,
          factory_id: selectedFactoryId === 'ALL' ? 'FAC-01' : selectedFactoryId,
        }),
      });
      setVehName('');
      setVehMfg('');
      setVehModel('');
      await loadAll();
      pushToast('success', 'Vehicle Registered', 'Added to fleet monitoring (simulated telematics mode).');
    } catch (err) {
      pushToast('error', 'Registration Failed', err instanceof Error ? err.message : 'Sign in required.');
    }
  };

  const handleRegisterFactory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/upgrade/factories', {
        method: 'POST',
        body: JSON.stringify({ name: facName, location: facLoc, sector: facSector }),
      });
      setFacName('');
      setFacLoc('');
      await refreshData();
      await loadAll();
      pushToast('success', 'Factory Registered', 'Facility added with pending admin approval status.');
    } catch (err) {
      pushToast('error', 'Admin Action Required', err instanceof Error ? err.message : 'Administrator role required.');
    }
  };

  const handleFactoryApproval = async (factoryId: string, status: 'approved' | 'rejected') => {
    try {
      await apiFetch(`/api/upgrade/factories/${factoryId}/approve`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await refreshData();
      await loadAll();
      pushToast('success', 'Factory Status Updated', `${factoryId} marked ${status}.`);
    } catch (err) {
      pushToast('error', 'Approval Failed', err instanceof Error ? err.message : 'Admin role required.');
    }
  };

  const handleCreateRule = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/upgrade/alert-rules', {
        method: 'POST',
        body: JSON.stringify({
          name: ruleName,
          metric: ruleMetric,
          threshold: Number(ruleThreshold),
          severity: ruleSeverity,
          channels: ['in_app', 'sound', 'browser_push'],
        }),
      });
      setRuleName('');
      await loadAll();
      pushToast('success', 'Alert Rule Saved', 'Persisted notification rule and audited change.');
    } catch (err) {
      pushToast('error', 'Rule Save Failed', err instanceof Error ? err.message : 'Engineer/Admin access required.');
    }
  };

  const enableBrowserPush = async () => {
    const p = await requestBrowserNotificationPermission();
    setNotifPerm(p);
    if (p === 'granted') {
      sendBrowserAlertNotification('INDUSTRIAL-GUARD X Alerts Enabled', 'Critical and emergency alerts will display here.');
      pushToast('success', 'Browser Notifications Enabled', 'Device alerts active.');
    } else {
      pushToast('info', 'Notification Permission', `Browser returned: ${p}`);
    }
  };

  const TABS: Array<{ id: HubTab; label: string; icon: React.FC<{ className?: string }> }> = [
    { id: 'productivity', label: 'Daily Productivity', icon: Factory },
    { id: 'fleet', label: 'Fleet & Transport', icon: Truck },
    { id: 'incidents_excel', label: 'Incident Analytics & 12-Sheet Excel', icon: FileSpreadsheet },
    { id: 'sectors_integrations', label: '20 Sectors & Integrations', icon: Globe },
    { id: 'admin_rules', label: 'Admin & Alert Rules', icon: ShieldCheck },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-[#00C8E8] flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5" /> Real-Time Global Industrial Operations Upgrade
          </div>
          <h1 className="text-xl font-bold text-[#F8FAFC] mt-0.5">Operations, Fleet &amp; Reporting Hub</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => void download12SheetExcel()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#22C55E] text-[#0B1220] text-xs font-semibold cursor-pointer hover:opacity-90"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" /> Download 12-Sheet XLSX
          </button>
          <button
            onClick={() => void loadAll()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#172437] border border-slate-700 text-xs text-[#F8FAFC] cursor-pointer hover:border-[#00C8E8]"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>
      </div>

      {/* Tab Bar */}
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium border cursor-pointer transition ${
                active
                  ? 'bg-[#00C8E8]/15 text-[#00C8E8] border-[#00C8E8]/50'
                  : 'bg-[#172437] text-[#94A3B8] border-slate-800 hover:text-[#F8FAFC]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: DAILY PRODUCTIVITY */}
      {tab === 'productivity' && prod && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { label: 'Completed / Target Units', value: `${prod.totals.completed_units.toLocaleString()} / ${prod.totals.production_target_units.toLocaleString()}`, tone: 'text-[#00C8E8]' },
              { label: 'Avg Machine Utilisation', value: `${prod.totals.avg_utilization_pct}%`, tone: 'text-[#22C55E]' },
              { label: 'Avg Efficiency', value: `${prod.totals.avg_efficiency_pct}%`, tone: 'text-[#F8FAFC]' },
              { label: 'Downtime / Idle (hrs)', value: `${prod.totals.total_downtime_hours}h / ${prod.totals.total_idle_hours}h`, tone: 'text-[#F59E0B]' },
              { label: 'Production Losses (Units)', value: prod.totals.production_loss_units.toLocaleString(), tone: 'text-[#EF4444]' },
              { label: 'Energy Consumption (Est/Day)', value: `${prod.totals.total_energy_kwh.toLocaleString()} kWh`, tone: 'text-[#00C8E8]' },
              { label: 'Active Incidents', value: String(prod.totals.active_incidents), tone: 'text-[#F59E0B]' },
              { label: 'Active Facilities / Assets', value: `${prod.totals.factories_count} / ${prod.totals.total_machines}`, tone: 'text-[#F8FAFC]' },
            ].map((kpi) => (
              <div key={kpi.label} className="bg-[#172437] border border-slate-800 rounded-lg p-3.5">
                <div className="text-[10px] font-mono uppercase text-[#94A3B8]">{kpi.label}</div>
                <div className={`text-lg font-bold font-mono mt-1 ${kpi.tone}`}>{kpi.value}</div>
              </div>
            ))}
          </div>

          <div className="text-[11px] text-[#94A3B8] bg-[#0F192B] border border-slate-800 rounded px-3 py-2">
            Data Provenance: {prod.note}
          </div>

          <div className="bg-[#172437] border border-slate-800 rounded-lg p-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-[#94A3B8] font-mono text-[10px] uppercase">
                <tr>
                  <th className="py-2 pr-3">Factory</th>
                  <th className="py-2 pr-3">Sector</th>
                  <th className="py-2 pr-3">Units (Done/Target)</th>
                  <th className="py-2 pr-3">Util %</th>
                  <th className="py-2 pr-3">Efficiency %</th>
                  <th className="py-2 pr-3">Downtime</th>
                  <th className="py-2 pr-3">Energy (kWh)</th>
                  <th className="py-2">Mode</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {prod.factories.map((f) => (
                  <tr key={f.factory_id}>
                    <td className="py-2.5 pr-3 font-semibold text-[#F8FAFC]">{f.factory_id} · {f.factory_name}</td>
                    <td className="py-2.5 pr-3 text-[#CBD5E1]">{f.sector}</td>
                    <td className="py-2.5 pr-3 font-mono text-[#00C8E8]">{f.completed_units} / {f.production_target_units}</td>
                    <td className="py-2.5 pr-3 font-mono text-[#22C55E]">{f.utilization_pct}%</td>
                    <td className="py-2.5 pr-3 font-mono text-[#F8FAFC]">{f.efficiency_pct}%</td>
                    <td className="py-2.5 pr-3 font-mono text-[#F59E0B]">{f.downtime_hours}h</td>
                    <td className="py-2.5 pr-3 font-mono text-[#CBD5E1]">{f.energy_consumption_kwh}</td>
                    <td className="py-2.5 font-mono text-[10px] text-[#94A3B8] uppercase">{f.data_mode}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: TRANSPORTATION & FLEET */}
      {tab === 'fleet' && (
        <div className="space-y-4">
          <div className="bg-[#0F192B] border border-[#F59E0B]/40 rounded px-3 py-2 text-[11px] text-[#F59E0B]">
            Simulated Telematics Mode: Vehicle readings (cars, buses, trucks, forklifts, tractors, excavators, rail) are clearly labelled as simulated until authorised CAN-Bus / OBD-II / fleet telematics gateways are connected.
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {fleet.map((v) => (
              <div key={v.vehicle_id} className="bg-[#172437] border border-slate-800 rounded-lg p-4 space-y-2.5 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono text-[10px] text-[#00C8E8]">{v.vehicle_id} · {v.vehicle_type.toUpperCase()}</div>
                    <div className="font-bold text-[#F8FAFC]">{v.name}</div>
                    <div className="text-[11px] text-[#94A3B8]">{v.manufacturer} {v.model} · {v.factory_id}</div>
                  </div>
                  <span className={`font-mono text-[10px] px-1.5 py-0.5 rounded ${
                    v.status === 'CRITICAL' ? 'bg-[#EF4444]/20 text-[#EF4444]' : v.status === 'WARNING' ? 'bg-[#F59E0B]/20 text-[#F59E0B]' : 'bg-[#22C55E]/20 text-[#22C55E]'
                  }`}>
                    {v.status}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 font-mono text-[11px] bg-[#0B1220] border border-slate-800 rounded p-2">
                  <div><div className="text-[9px] text-[#64748B]">TEMP</div><div>{v.engine_temp_c}°C</div></div>
                  <div><div className="text-[9px] text-[#64748B]">RPM</div><div>{v.engine_rpm}</div></div>
                  <div><div className="text-[9px] text-[#64748B]">FUEL/CHG</div><div>{v.fuel_level_pct}%</div></div>
                  <div><div className="text-[9px] text-[#64748B]">BATTERY</div><div>{v.battery_health_pct}%</div></div>
                  <div><div className="text-[9px] text-[#64748B]">BRAKES</div><div>{v.brake_health_pct}%</div></div>
                  <div><div className="text-[9px] text-[#64748B]">LOAD</div><div>{v.engine_load_pct}%</div></div>
                </div>
                <div className="flex items-center justify-between text-[10px] font-mono text-[#94A3B8]">
                  <span>Hours: {v.operating_hours}h · {v.speed_kmh} km/h</span>
                  <span className={v.dtc_codes.length ? 'text-[#EF4444]' : 'text-[#22C55E]'}>
                    {v.dtc_codes.length ? `DTC: ${v.dtc_codes.join(', ')}` : 'NO DTC'}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddVehicle} className="bg-[#172437] border border-slate-800 rounded-lg p-4 space-y-3 text-xs">
            <div className="font-semibold text-[#F8FAFC] flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5 text-[#00C8E8]" /> Register Transportation Vehicle / Mobile Equipment
            </div>
            <div className="grid grid-cols-1 md:grid-cols-5 gap-2">
              <input value={vehName} onChange={(e) => setVehName(e.target.value)} placeholder="Vehicle Name" required className="bg-[#0B1220] border border-slate-700 rounded px-2.5 py-1.5 text-[#F8FAFC]" />
              <select value={vehType} onChange={(e) => setVehType(e.target.value as FleetVehicleRecord['vehicle_type'])} className="bg-[#0B1220] border border-slate-700 rounded px-2.5 py-1.5 text-[#F8FAFC]">
                <option value="truck">Truck</option>
                <option value="heavy_duty">Heavy-Duty Vehicle</option>
                <option value="bus">Bus</option>
                <option value="car">Car</option>
                <option value="forklift">Forklift</option>
                <option value="tractor">Tractor</option>
                <option value="excavator">Excavator</option>
                <option value="railway">Railway Engine</option>
                <option value="marine">Marine Vessel</option>
              </select>
              <input value={vehMfg} onChange={(e) => setVehMfg(e.target.value)} placeholder="Manufacturer" required className="bg-[#0B1220] border border-slate-700 rounded px-2.5 py-1.5 text-[#F8FAFC]" />
              <input value={vehModel} onChange={(e) => setVehModel(e.target.value)} placeholder="Model" required className="bg-[#0B1220] border border-slate-700 rounded px-2.5 py-1.5 text-[#F8FAFC]" />
              <button type="submit" className="bg-[#00C8E8] text-[#0B1220] font-semibold rounded px-3 py-1.5 cursor-pointer">
                Add Vehicle
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 3: INCIDENT ANALYTICS & 12-SHEET EXCEL */}
      {tab === 'incidents_excel' && (
        <div className="space-y-4">
          {analytics && (
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              <div className="bg-[#172437] border border-slate-800 rounded-lg p-3"><div className="text-[10px] font-mono text-[#94A3B8]">TOTAL INCIDENTS</div><div className="text-xl font-bold font-mono text-[#F8FAFC]">{analytics.total_incidents}</div></div>
              <div className="bg-[#172437] border border-slate-800 rounded-lg p-3"><div className="text-[10px] font-mono text-[#94A3B8]">OPEN</div><div className="text-xl font-bold font-mono text-[#F59E0B]">{analytics.open_incidents}</div></div>
              <div className="bg-[#172437] border border-slate-800 rounded-lg p-3"><div className="text-[10px] font-mono text-[#94A3B8]">CRITICAL</div><div className="text-xl font-bold font-mono text-[#EF4444]">{analytics.critical_incidents}</div></div>
              <div className="bg-[#172437] border border-slate-800 rounded-lg p-3"><div className="text-[10px] font-mono text-[#94A3B8]">ACKNOWLEDGED</div><div className="text-xl font-bold font-mono text-[#22C55E]">{analytics.acknowledged_count}</div></div>
              <div className="bg-[#172437] border border-slate-800 rounded-lg p-3"><div className="text-[10px] font-mono text-[#94A3B8]">EST DOWNTIME</div><div className="text-xl font-bold font-mono text-[#00C8E8]">{analytics.estimated_total_downtime_hrs}h</div></div>
            </div>
          )}

          {analytics && (
            <div className="bg-[#172437] border border-slate-800 rounded-lg p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#F8FAFC]">7-Stage Incident Workflow Funnel</h2>
                <button onClick={() => setWorkspace('incidents')} className="text-xs text-[#00C8E8] hover:underline cursor-pointer">
                  Open Incident Center →
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                {analytics.workflow_funnel.map((s) => (
                  <div key={s.stage} className="bg-[#0B1220] border border-slate-800 rounded p-2.5 text-center">
                    <div className="text-[9px] font-mono text-[#94A3B8] leading-tight">{s.stage}</div>
                    <div className="text-lg font-bold font-mono text-[#00C8E8] mt-1">{s.count}</div>
                  </div>
                ))}
              </div>
              {analytics.repeat_fault_assets.length > 0 && (
                <div className="text-xs text-[#F59E0B] pt-1">
                  Repeat-Fault Assets Detected: {analytics.repeat_fault_assets.map((r) => `${r.machine_id} (${r.incident_count}×)`).join(', ')}
                </div>
              )}
            </div>
          )}

          <div className="bg-[#172437] border border-slate-800 rounded-lg p-4 space-y-3 text-xs">
            <h2 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-[#22C55E]" /> 12-Sheet Excel Incident Workbook &amp; CSV Export
            </h2>
            <p className="text-[#94A3B8]">
              Sheets included: All Incidents, Critical Incidents, Machine Registry, Sensor Readings, Fault Detection History, Root Cause Analysis, Maintenance Records, Engineer Assignments, Factory Productivity, Machine Downtime, Repair Verification, and Audit Logs. Backed directly by the live transactional store.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <select value={exportFactory} onChange={(e) => setExportFactory(e.target.value)} className="bg-[#0B1220] border border-slate-700 rounded px-2.5 py-2 text-[#F8FAFC]">
                <option value="ALL">All Factories</option>
                {(data?.factories || []).map((f) => <option key={f.factory_id} value={f.factory_id}>{f.factory_id} · {f.name}</option>)}
              </select>
              <select value={exportSeverity} onChange={(e) => setExportSeverity(e.target.value)} className="bg-[#0B1220] border border-slate-700 rounded px-2.5 py-2 text-[#F8FAFC]">
                <option value="ALL">All Severities</option>
                <option value="critical">Critical</option>
                <option value="high">High</option>
                <option value="moderate">Moderate</option>
                <option value="low">Low</option>
              </select>
              <input type="date" value={exportFrom} onChange={(e) => setExportFrom(e.target.value)} className="bg-[#0B1220] border border-slate-700 rounded px-2.5 py-2 text-[#F8FAFC]" />
              <input type="date" value={exportTo} onChange={(e) => setExportTo(e.target.value)} className="bg-[#0B1220] border border-slate-700 rounded px-2.5 py-2 text-[#F8FAFC]" />
            </div>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => void download12SheetExcel()} className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-[#22C55E] text-[#0B1220] font-semibold cursor-pointer">
                <Download className="w-3.5 h-3.5" /> Export 12-Sheet XLSX
              </button>
              <button onClick={() => void downloadIncidentsCsv()} className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-[#0B1220] border border-slate-700 text-[#00C8E8] font-semibold cursor-pointer hover:border-[#00C8E8]">
                <Download className="w-3.5 h-3.5" /> Export Filtered CSV
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: 20 SECTORS & INTEGRATIONS */}
      {tab === 'sectors_integrations' && (
        <div className="space-y-4">
          {integrations && (
            <div className="bg-[#172437] border border-slate-800 rounded-lg p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-[#F8FAFC]">Live Integration &amp; Connectivity Status</h2>
                <span className="text-[11px] font-mono text-[#94A3B8]">
                  {integrations.summary.physically_connected_machines} live hardware · {integrations.summary.simulated_machines} simulated · {integrations.summary.total_gateways} gateways
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
                {integrations.integrations.map((intg) => (
                  <div key={intg.id} className="bg-[#0B1220] border border-slate-800 rounded p-3 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#F8FAFC]">{intg.name}</span>
                      <span className={`font-mono text-[10px] px-1.5 py-0.5 rounded uppercase ${
                        intg.status === 'connected_live' ? 'bg-[#22C55E]/20 text-[#22C55E]' : intg.status === 'simulated_mode' ? 'bg-[#F59E0B]/20 text-[#F59E0B]' : 'bg-slate-800 text-[#94A3B8]'
                      }`}>
                        {intg.status.replace(/_/g, ' ')}
                      </span>
                    </div>
                    <div className="text-[10px] font-mono text-[#00C8E8]">{intg.category}</div>
                    <div className="text-[11px] text-[#94A3B8]">{intg.detail}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="bg-[#172437] border border-slate-800 rounded-lg p-4 space-y-3">
            <h2 className="text-sm font-semibold text-[#F8FAFC]">Universal 20-Sector Industrial Coverage Registry</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
              {sectors.map((sec) => (
                <div key={sec.id} className="bg-[#0B1220] border border-slate-800 rounded p-3">
                  <div className="text-[10px] font-mono text-[#00C8E8]">{sec.id}</div>
                  <div className="font-semibold text-[#F8FAFC] mt-0.5">{sec.name}</div>
                  <div className="text-[11px] text-[#94A3B8] mt-1">{sec.equipment.join(' · ')}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: ADMIN, FACTORIES & ALERT RULES */}
      {tab === 'admin_rules' && (
        <div className="space-y-4">
          <div className="bg-[#172437] border border-slate-800 rounded-lg p-4 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#F59E0B]" /> Distinct Emergency Alert Sounds &amp; Push Notifications
              </h2>
              <button onClick={() => void enableBrowserPush()} className="px-3 py-1.5 rounded bg-[#00C8E8] text-[#0B1220] font-semibold cursor-pointer">
                Browser Notifications: {notifPerm.toUpperCase()}
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {([
                ['warning', 'Warning Chime', 'text-[#F59E0B] border-[#F59E0B]/40'],
                ['error', 'Critical Fault Siren', 'text-[#EF4444] border-[#EF4444]/40'],
                ['emergency_shutdown', 'Emergency Shutdown Klaxon', 'text-[#EF4444] border-[#EF4444]'],
                ['offline', 'Machine Offline Tone', 'text-[#CBD5E1] border-slate-600'],
                ['repair_completed', 'Repair Completed Chime', 'text-[#22C55E] border-[#22C55E]/40'],
              ] as const).map(([kind, label, cls]) => (
                <button key={kind} onClick={() => playAlertSound(kind)} className={`px-3 py-1.5 rounded bg-[#0B1220] border font-mono text-[11px] cursor-pointer ${cls}`}>
                  Test: {label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Factory Registration & Approval */}
            <div className="bg-[#172437] border border-slate-800 rounded-lg p-4 space-y-3 text-xs">
              <h2 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2">
                <Building2 className="w-4 h-4 text-[#00C8E8]" /> Registered Facilities ({data?.factories.length || 0})
              </h2>
              <div className="space-y-2 max-h-56 overflow-y-auto">
                {(data?.factories || []).map((f) => (
                  <div key={f.factory_id} className="bg-[#0B1220] border border-slate-800 rounded p-2.5 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-[#F8FAFC]">{f.factory_id} · {f.name}</div>
                      <div className="text-[11px] text-[#94A3B8]">{f.sector} · {f.location}</div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[10px] uppercase text-[#22C55E]">{f.approval_status || 'approved'}</span>
                      {authStatus?.user?.role === 'admin' && f.approval_status === 'pending' && (
                        <>
                          <button onClick={() => void handleFactoryApproval(f.factory_id, 'approved')} className="px-2 py-0.5 rounded bg-[#22C55E] text-[#0B1220] text-[10px] font-semibold cursor-pointer">Approve</button>
                          <button onClick={() => void handleFactoryApproval(f.factory_id, 'rejected')} className="px-2 py-0.5 rounded bg-[#EF4444]/20 text-[#EF4444] text-[10px] cursor-pointer">Reject</button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              <form onSubmit={handleRegisterFactory} className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-800">
                <input value={facName} onChange={(e) => setFacName(e.target.value)} placeholder="Factory Name" required className="bg-[#0B1220] border border-slate-700 rounded px-2 py-1.5 text-[#F8FAFC]" />
                <input value={facLoc} onChange={(e) => setFacLoc(e.target.value)} placeholder="Location" required className="bg-[#0B1220] border border-slate-700 rounded px-2 py-1.5 text-[#F8FAFC]" />
                <input value={facSector} onChange={(e) => setFacSector(e.target.value)} placeholder="Sector" className="bg-[#0B1220] border border-slate-700 rounded px-2 py-1.5 text-[#F8FAFC]" />
                <button type="submit" className="bg-[#00C8E8] text-[#0B1220] font-semibold rounded px-3 py-1.5 cursor-pointer">Register (Admin)</button>
              </form>
            </div>

            {/* Notification Rules */}
            <div className="bg-[#172437] border border-slate-800 rounded-lg p-4 space-y-3 text-xs">
              <h2 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-[#F59E0B]" /> Configured Alert Rules ({rules.length})
              </h2>
              <div className="space-y-2 max-h-56 overflow-y-auto">
                {rules.map((r) => (
                  <div key={r.rule_id} className="bg-[#0B1220] border border-slate-800 rounded p-2.5 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-[#F8FAFC]">{r.name}</div>
                      <div className="text-[11px] font-mono text-[#94A3B8]">{r.metric} threshold: {r.threshold} · {r.channels.join(', ')}</div>
                    </div>
                    <span className={`font-mono text-[10px] uppercase px-1.5 py-0.5 rounded ${
                      r.severity === 'emergency_shutdown' || r.severity === 'critical' ? 'bg-[#EF4444]/20 text-[#EF4444]' : 'bg-[#F59E0B]/20 text-[#F59E0B]'
                    }`}>{r.severity}</span>
                  </div>
                ))}
              </div>
              <form onSubmit={handleCreateRule} className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-800">
                <input value={ruleName} onChange={(e) => setRuleName(e.target.value)} placeholder="Rule Name" required className="bg-[#0B1220] border border-slate-700 rounded px-2 py-1.5 text-[#F8FAFC]" />
                <select value={ruleMetric} onChange={(e) => setRuleMetric(e.target.value as AlertRuleRecord['metric'])} className="bg-[#0B1220] border border-slate-700 rounded px-2 py-1.5 text-[#F8FAFC]">
                  <option value="temperature">Temperature</option>
                  <option value="vibration">Vibration</option>
                  <option value="pressure">Pressure</option>
                  <option value="current">Current</option>
                  <option value="health_score">Health Score</option>
                  <option value="offline">Offline</option>
                </select>
                <input value={ruleThreshold} onChange={(e) => setRuleThreshold(e.target.value)} type="number" step="0.1" className="bg-[#0B1220] border border-slate-700 rounded px-2 py-1.5 text-[#F8FAFC]" />
                <select value={ruleSeverity} onChange={(e) => setRuleSeverity(e.target.value as AlertRuleRecord['severity'])} className="bg-[#0B1220] border border-slate-700 rounded px-2 py-1.5 text-[#F8FAFC]">
                  <option value="warning">Warning</option>
                  <option value="critical">Critical</option>
                  <option value="emergency_shutdown">Emergency</option>
                </select>
                <button type="submit" className="sm:col-span-4 bg-[#00C8E8] text-[#0B1220] font-semibold rounded px-3 py-1.5 cursor-pointer">Add Notification Rule</button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
