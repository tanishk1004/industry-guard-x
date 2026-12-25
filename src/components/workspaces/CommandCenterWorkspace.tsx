import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Activity,
  AlertTriangle,
  Bot,
  Box,
  CheckCircle2,
  Cpu,
  Database,
  FileSpreadsheet,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Wrench,
  Zap,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { BarMetricChart, TimeSeriesChart } from '../Charts';
import {
  HERO_COMMAND_IMAGE,
  INDUSTRY_SECTOR_VISUALS,
  INDUSTRIAL_PARTS_VISUALS,
  TRANSPORT_VISUALS,
  VisualAssetEntry,
} from '../../data/visualLibrary';
import { UniversalAssetImage } from '../visuals/PartIllustration';
import { UniversalAssetModal } from '../visuals/UniversalAssetModal';

export const CommandCenterWorkspace: React.FC = () => {
  const {
    data,
    selectedFactoryId,
    selectedMachineId,
    setSelectedMachineId,
    selectedDatasetFilterId,
    setSelectedDatasetFilterId,
    setWorkspace,
    searchQuery,
    apiFetch,
    refreshData,
    pushToast,
  } = useApp();

  const [demoBusy, setDemoBusy] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [inspectAsset, setInspectAsset] = useState<VisualAssetEntry | null>(null);

  const machines = useMemo(() => {
    const all = data?.machines || [];
    return all.filter((m) => {
      const matchesFactory = selectedFactoryId === 'ALL' || m.factory_id === selectedFactoryId;
      const matchesFilter = statusFilter === 'all' || m.operational_state === statusFilter;
      const matchesDataset =
        selectedDatasetFilterId === 'ALL' ||
        (m.associated_datasets || []).includes(selectedDatasetFilterId);
      const matchesSearch =
        !searchQuery.trim() ||
        m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        m.machine_id.toLowerCase().includes(searchQuery.toLowerCase()) ||
        m.machine_type.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesFactory && matchesFilter && matchesDataset && matchesSearch;
    });
  }, [data?.machines, selectedFactoryId, statusFilter, selectedDatasetFilterId, searchQuery]);

  const scopedMachineIds = useMemo(() => new Set(machines.map((m) => m.machine_id)), [machines]);

  const readings = useMemo(() => {
    const all = data?.sensor_readings || [];
    return all.filter((r) => r.machine_id === selectedMachineId).slice(-24);
  }, [data?.sensor_readings, selectedMachineId]);

  const labels = useMemo(
    () =>
      readings.map((r) => {
        const d = new Date(r.timestamp);
        return `${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
      }),
    [readings]
  );

  // Reactive Executive KPIs driven by active machines / selected dataset / factory cross-filters
  const fleetAvgHealth = useMemo(() => {
    if (!machines.length) return 0;
    return Number((machines.reduce((acc, m) => acc + m.health_score, 0) / machines.length).toFixed(1));
  }, [machines]);

  const requiringAttentionCount = useMemo(
    () => machines.filter((m) => m.operational_state === 'warning' || m.operational_state === 'critical').length,
    [machines]
  );

  const highRiskCount = useMemo(
    () => machines.filter((m) => m.risk_level === 'high' || m.risk_level === 'critical').length,
    [machines]
  );

  const activeAlertsCount = useMemo(
    () =>
      (data?.incidents || []).filter(
        (i) => i.status !== 'resolved' && i.status !== 'closed' && scopedMachineIds.has(i.machine_id)
      ).length,
    [data?.incidents, scopedMachineIds]
  );

  const pendingApprovals = useMemo(
    () =>
      (data?.maintenance_work_orders || []).filter(
        (w) => (w.approval_status === 'pending' || w.status !== 'verified') && scopedMachineIds.has(w.machine_id)
      ).length,
    [data?.maintenance_work_orders, scopedMachineIds]
  );

  const agentRunsCompleted = useMemo(() => (data?.investigations || []).length, [data?.investigations]);

  const trainedModelsCount = useMemo(
    () => (data?.model_registry || []).filter((m) => m.status === 'trained').length,
    [data?.model_registry]
  );

  const downloadExcelWorkbook = async () => {
    setExportBusy(true);
    try {
      const res = await fetch('/api/export/excel');
      if (!res.ok) throw new Error('Excel export failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `industrial_guard_x_live_${new Date().toISOString().slice(0, 10)}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      pushToast('success', 'Excel Workbook Exported', 'Synced all KPIs, 28 datasets, machines, incidents & maintenance sheets.');
    } catch (err) {
      pushToast('error', 'Excel Export Failed', err instanceof Error ? err.message : 'Unable to build workbook');
    } finally {
      setExportBusy(false);
    }
  };

  const runBearingDemo = async () => {
    setDemoBusy(true);
    try {
      const res = await apiFetch<{
        machine: { machine_id: string };
        incident: { incident_id: string };
        investigation: { investigation_id: string };
      }>('/api/demo/run-bearing-fault', { method: 'POST' });
      await refreshData();
      setSelectedMachineId('M001');
      pushToast(
        'warning',
        'Simulated Bearing Fault Triggered',
        `${res.incident.incident_id} & 10-agent investigation ${res.investigation.investigation_id} generated (simulation_flag=true).`
      );
    } catch (err) {
      pushToast('error', 'Demo Trigger Failed', err instanceof Error ? err.message : 'Sign in required.');
    } finally {
      setDemoBusy(false);
    }
  };

  const resetDemo = async () => {
    setResetBusy(true);
    try {
      await apiFetch('/api/demo/reset', { method: 'POST' });
      await refreshData();
      pushToast('success', 'Factory Baseline Restored', 'All simulated machines and telemetry reset to nominal baseline.');
    } catch (err) {
      pushToast('error', 'Reset Failed', err instanceof Error ? err.message : 'Sign in required.');
    } finally {
      setResetBusy(false);
    }
  };

  const stateCounts = useMemo(() => {
    const counts = { running: 0, warning: 0, critical: 0, maintenance: 0, offline: 0 };
    machines.forEach((m) => {
      counts[m.operational_state] = (counts[m.operational_state] || 0) + 1;
    });
    return counts;
  }, [machines]);

  const incidentFrequencyItems = useMemo(() => {
    const map: Record<string, number> = { low: 0, moderate: 0, high: 0, critical: 0 };
    (data?.incidents || [])
      .filter((i) => scopedMachineIds.has(i.machine_id))
      .forEach((i) => {
        map[i.severity] = (map[i.severity] || 0) + 1;
      });
    return [
      { label: 'Critical Severity', value: map.critical, color: '#EF4444' },
      { label: 'High Severity', value: map.high, color: '#F59E0B' },
      { label: 'Moderate Severity', value: map.moderate, color: '#00C8E8' },
      { label: 'Low Severity', value: map.low, color: '#22C55E' },
    ];
  }, [data?.incidents, scopedMachineIds]);

  const agentActivityItems = useMemo(() => {
    const completed = (data?.agent_executions || []).filter((e) => e.status === 'completed').length;
    const skipped = (data?.agent_executions || []).filter((e) => e.status === 'skipped_missing_modality').length;
    const failed = (data?.agent_executions || []).filter((e) => e.status === 'failed').length;
    return [
      { label: 'Completed Agent Steps', value: completed, color: '#22C55E' },
      { label: 'Skipped (Missing Modality)', value: skipped, color: '#94A3B8' },
      { label: 'Failed Steps', value: failed, color: '#EF4444' },
    ];
  }, [data?.agent_executions]);

  const maintenanceActivityItems = useMemo(() => {
    const orders = (data?.maintenance_work_orders || []).filter((w) => scopedMachineIds.has(w.machine_id));
    return [
      { label: 'Pending Human Approval', value: orders.filter((w) => w.approval_status === 'pending').length, color: '#F59E0B' },
      { label: 'Approved / Scheduled', value: orders.filter((w) => w.approval_status === 'approved' && w.status !== 'verified').length, color: '#00C8E8' },
      { label: 'Verified by AGT-10', value: orders.filter((w) => w.status === 'verified').length, color: '#22C55E' },
    ];
  }, [data?.maintenance_work_orders, scopedMachineIds]);

  const datasetCoverageItems = useMemo(() => {
    const dsList = data?.datasets || [];
    const modalities = ['Vision', 'Audio', 'Vibration', 'Thermal', 'Sensor', 'CAD', 'Docs'];
    return modalities.map((mod, idx) => {
      const count = dsList.filter((d) =>
        (d.modality_category || d.modality || '').toLowerCase().includes(mod.toLowerCase().slice(0, 3))
      ).length;
      const palette = ['#00C8E8', '#8B5CF6', '#F59E0B', '#EF4444', '#22C55E', '#38BDF8', '#A78BFA'];
      return { label: `${mod} Sources`, value: count, color: palette[idx % palette.length] };
    });
  }, [data?.datasets]);

  return (
    <div className="space-y-6">
      {/* Cinematic Precision Facility Hero Banner */}
      <div className="relative overflow-hidden rounded-xl border border-slate-800 bg-[#060B14] min-h-[190px] flex items-end">
        <img
          src={HERO_COMMAND_IMAGE}
          alt="Precision automated industrial manufacturing floor"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-75"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#04070D]/95 via-[#04070D]/75 to-[#04070D]/30" />
        <div className="relative z-10 w-full p-5 sm:p-6 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="text-[11px] font-mono text-[#00C8E8]">
              Live Plant Telemetry · Interactive 3D Cutaways · Excel Synced
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#F8FAFC] tracking-tight" style={{ textWrap: 'balance' }}>
              Executive Plant Operations Overview
            </h1>
            <p className="text-xs text-[#CBD5E1] leading-relaxed">
              Cross-filter KPIs dynamically by active dataset or machine class — inspect mechanical assemblies, sectors, and sensor-linked faults in 3D.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setWorkspace('visual_library')}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#00A3FF] hover:bg-[#00C8E8] text-[#04070D] text-xs font-semibold transition cursor-pointer whitespace-nowrap"
            >
              <Box className="w-3.5 h-3.5" />
              Visual Library
            </button>
            <button
              type="button"
              onClick={() => setWorkspace('digital_twin')}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#0B1220]/90 border border-slate-700 hover:border-[#00C8E8] text-[#F8FAFC] text-xs font-medium transition cursor-pointer whitespace-nowrap"
            >
              Open 3D Twin
            </button>
          </div>
        </div>
      </div>

      {/* Featured Interactive Machine Parts & Industry Visual Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          INDUSTRIAL_PARTS_VISUALS[0],
          INDUSTRIAL_PARTS_VISUALS[4],
          INDUSTRY_SECTOR_VISUALS[0],
          INDUSTRY_SECTOR_VISUALS[1],
          TRANSPORT_VISUALS[0],
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setInspectAsset(item)}
            className="group text-left rounded-xl border border-slate-800 bg-[#0F192B] hover:border-[#00A3FF]/70 overflow-hidden transition cursor-pointer"
          >
            <UniversalAssetImage asset={item} aspectClass="aspect-[16/10]" showModeLabel />
            <div className="p-2.5">
              <div className="text-[10px] font-mono text-[#94A3B8] truncate">{item.category}</div>
              <div className="text-xs font-semibold text-[#F8FAFC] group-hover:text-[#00C8E8] truncate mt-0.5">
                {item.title}
              </div>
            </div>
          </button>
        ))}
      </div>

      {/* Existing Repeatable Demo + Excel Sync Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-mono text-[#00C8E8]">
            <span>Analytical Command Center</span>
            <span className="text-slate-600">·</span>
            <span className="text-[#F59E0B]">Reactive Dataset KPIs</span>
          </div>
          <p className="text-xs text-[#94A3B8] mt-1">
            All Fleet Health, Attention, Incident, Risk, and Maintenance records persist live to Excel.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={downloadExcelWorkbook}
            disabled={exportBusy}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-md bg-[#172437] border border-[#22C55E]/60 text-[#22C55E] text-xs font-semibold hover:bg-[#22C55E]/10 disabled:opacity-50 transition cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            {exportBusy ? 'Generating .xlsx...' : 'Download Live Excel (.xlsx)'}
          </button>

          <button
            onClick={runBearingDemo}
            disabled={demoBusy}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md bg-[#00C8E8] text-[#0B1220] text-xs font-semibold hover:bg-[#38BDF8] disabled:opacity-50 transition cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            {demoBusy ? 'Running Fault + 10 Agents...' : 'Run Bearing Fault Demo'}
          </button>

          <button
            onClick={resetDemo}
            disabled={resetBusy}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-md bg-[#172437] border border-slate-700 text-[#F8FAFC] text-xs font-medium hover:border-slate-500 disabled:opacity-50 transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {resetBusy ? 'Resetting...' : 'Reset'}
          </button>
        </div>
      </div>

      {/* Power BI Interactive Cross-Filter Slicer Bar */}
      <div className="bg-[#172437] border border-slate-800/80 rounded-lg p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-mono uppercase text-[10px] text-[#00C8E8]">Power BI Cross-Filter Slicers:</span>
          <select
            value={selectedDatasetFilterId}
            onChange={(e) => {
              const dsId = e.target.value;
              setSelectedDatasetFilterId(dsId);
              if (dsId !== 'ALL') {
                const match = (data?.machines || []).find((m) => (m.associated_datasets || []).includes(dsId));
                if (match) setSelectedMachineId(match.machine_id);
              }
            }}
            className="bg-[#0B1220] border border-slate-700 rounded px-2.5 py-1.5 text-xs text-[#F8FAFC]"
          >
            <option value="ALL">All Datasets ({(data?.datasets || []).length})</option>
            {(data?.datasets || []).map((ds) => (
              <option key={ds.dataset_id} value={ds.dataset_id}>
                Dataset: {ds.short_name} ({ds.modality})
              </option>
            ))}
          </select>

          <select
            value={selectedMachineId}
            onChange={(e) => setSelectedMachineId(e.target.value)}
            className="bg-[#0B1220] border border-slate-700 rounded px-2.5 py-1.5 text-xs text-[#F8FAFC]"
          >
            {(data?.machines || []).map((m) => (
              <option key={m.machine_id} value={m.machine_id}>
                Active Twin: {m.machine_id} · {m.name} ({m.machine_type})
              </option>
            ))}
          </select>
        </div>

        <button
          onClick={() => setWorkspace('digital_twin')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#0B1220] border border-[#00C8E8]/50 text-[#00C8E8] hover:bg-[#00C8E8]/10 cursor-pointer font-medium"
        >
          <Box className="w-3.5 h-3.5" /> Launch 3D Digital Twin ({selectedMachineId})
        </button>
      </div>

      {/* 8 Reactive Power BI KPI Cards with 3D Motion */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-3">
        {[
          {
            label: 'Fleet Health',
            val: `${fleetAvgHealth}%`,
            sub: `${machines.length} filtered assets`,
            icon: Activity,
            accent: fleetAvgHealth < 70 ? '#EF4444' : fleetAvgHealth < 85 ? '#F59E0B' : '#22C55E',
          },
          {
            label: 'Requiring Attention',
            val: requiringAttentionCount,
            sub: 'Warning / Critical',
            icon: AlertTriangle,
            accent: '#F59E0B',
          },
          {
            label: 'Active Incidents',
            val: activeAlertsCount,
            sub: `${(data?.incidents || []).filter((i) => i.severity === 'critical' && scopedMachineIds.has(i.machine_id)).length} critical`,
            icon: ShieldAlert,
            accent: '#EF4444',
          },
          {
            label: 'High Risk Assets',
            val: highRiskCount,
            sub: 'High / Critical Risk',
            icon: Zap,
            accent: '#EF4444',
          },
          {
            label: 'Pending Maintenance',
            val: pendingApprovals,
            sub: 'LOTO work orders',
            icon: Wrench,
            accent: '#00C8E8',
          },
          {
            label: '10-Agent Runs',
            val: agentRunsCompleted,
            sub: `${(data?.evidence_records || []).length} evidence`,
            icon: Bot,
            accent: '#00C8E8',
          },
          {
            label: 'Trained Models',
            val: trainedModelsCount,
            sub: `${(data?.dataset_sources || []).length || 28} sources`,
            icon: Database,
            accent: '#8B5CF6',
          },
          {
            label: 'Fleet Power Draw',
            val: `${machines.reduce((acc, m) => acc + m.energy_kw, 0).toFixed(0)} kW`,
            sub: 'Active filtered load',
            icon: ShieldCheck,
            accent: '#22C55E',
          },
        ].map((card, idx) => {
          const Icon = card.icon;
          return (
            <motion.div
              key={card.label}
              initial={{ opacity: 0, y: 12, rotateX: 8 }}
              animate={{ opacity: 1, y: 0, rotateX: 0 }}
              whileHover={{ y: -3, scale: 1.015 }}
              transition={{ duration: 0.25, delay: idx * 0.03 }}
              className="bg-[#172437] border border-slate-800/80 rounded-lg p-3.5 shadow-lg"
            >
              <div className="flex items-center justify-between text-[11px] text-[#94A3B8]">
                <span className="truncate">{card.label}</span>
                <Icon className="w-3.5 h-3.5 shrink-0" style={{ color: card.accent }} />
              </div>
              <div className="text-xl font-bold font-mono tabular-nums text-[#F8FAFC] mt-1.5" style={{ color: card.accent === '#EF4444' || card.accent === '#F59E0B' ? card.accent : undefined }}>
                {card.val}
              </div>
              <div className="text-[10px] text-[#94A3B8] mt-1 truncate">{card.sub}</div>
            </motion.div>
          );
        })}
      </div>

      {/* 8 Visualizations Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <TimeSeriesChart
          title={`Health Score Trend — ${selectedMachineId} (Simulated)`}
          subtitle="Live WebSocket telemetry history (Observed / Simulated)"
          labels={labels}
          unit="%"
          series={[
            {
              name: 'Health Score',
              color: '#00C8E8',
              values: readings.map((r) => r.health_score),
            },
          ]}
        />

        <TimeSeriesChart
          title={`Vibration RMS Trend — ${selectedMachineId} (mm/s)`}
          subtitle="ISO 10816 warning threshold: 4.5 mm/s · Critical: 7.5 mm/s"
          labels={labels}
          unit=" mm/s"
          series={[
            {
              name: 'Vibration RMS',
              color: '#F59E0B',
              values: readings.map((r) => r.vibration),
            },
          ]}
        />

        <TimeSeriesChart
          title={`Bearing / Housing Temperature — ${selectedMachineId} (°C)`}
          subtitle="Continuous thermal sensor telemetry"
          labels={labels}
          unit="°C"
          series={[
            {
              name: 'Temperature °C',
              color: '#EF4444',
              values: readings.map((r) => r.temperature),
            },
          ]}
        />

        <TimeSeriesChart
          title={`Energy Consumption & Anomaly Score — ${selectedMachineId}`}
          subtitle="Power draw (kW) vs normalized anomaly score (x100)"
          labels={labels}
          series={[
            {
              name: 'Energy (kW)',
              color: '#22C55E',
              values: readings.map((r) => r.energy_kw),
            },
            {
              name: 'Anomaly x100',
              color: '#8B5CF6',
              dashed: true,
              values: readings.map((r) => Number((r.anomaly_score * 100).toFixed(1))),
            },
          ]}
        />

        <BarMetricChart
          title="Equipment Operational State Distribution"
          subtitle="Current asset status across monitored factory floors"
          items={[
            { label: 'Running Nominal', value: stateCounts.running, color: '#22C55E' },
            { label: 'Warning Condition', value: stateCounts.warning, color: '#F59E0B' },
            { label: 'Critical Fault', value: stateCounts.critical, color: '#EF4444' },
            { label: 'Under Maintenance', value: stateCounts.maintenance, color: '#00C8E8' },
            { label: 'Offline / Isolated', value: stateCounts.offline, color: '#64748B' },
          ]}
        />

        <BarMetricChart
          title="Incident Frequency by Severity"
          subtitle="Persisted multimodal and telemetry incidents"
          items={incidentFrequencyItems}
        />

        <BarMetricChart
          title="AI Agent Activity Summary"
          subtitle="Missing modalities are skipped honestly without fabrication"
          items={agentActivityItems}
        />

        <BarMetricChart
          title="Maintenance & Verification Activity"
          subtitle="Work orders gated by human approval & AGT-10 verification"
          items={maintenanceActivityItems}
        />

        <BarMetricChart
          title="Machine Health Breakdown (Power BI Slicer Scope)"
          subtitle="Updates dynamically as datasets are bound or machines filtered"
          items={machines.slice(0, 8).map((m) => ({
            label: `${m.machine_id} · ${m.name}`,
            value: Number(m.health_score.toFixed(1)),
            unit: '%',
            color: m.health_score < 55 ? '#EF4444' : m.health_score < 78 ? '#F59E0B' : '#22C55E',
          }))}
        />

        <BarMetricChart
          title="28 Industrial Dataset Source Coverage"
          subtitle="Registered benchmarks across 7 engineering modalities"
          items={datasetCoverageItems}
        />
      </div>

      {/* Live Machine Status Table + Activity Feed */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 bg-[#172437] border border-slate-800/80 rounded-lg p-4">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <div>
              <h2 className="text-sm font-semibold text-[#F8FAFC]">Live Machine Status Matrix</h2>
              <p className="text-xs text-[#94A3B8]">Click any machine row to focus telemetry charts and 3D Digital Twin context</p>
            </div>
            <div className="flex items-center gap-2 text-xs">
              {(['all', 'running', 'warning', 'critical', 'maintenance'] as const).map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 rounded border capitalize cursor-pointer transition ${
                    statusFilter === st
                      ? 'bg-[#00C8E8]/15 border-[#00C8E8] text-[#00C8E8]'
                      : 'bg-[#0B1220] border-slate-800 text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-[#94A3B8] font-mono uppercase text-[11px]">
                <tr>
                  <th className="py-2 pr-3">ID / Asset</th>
                  <th className="py-2 pr-3">State</th>
                  <th className="py-2 pr-3 text-right">Health</th>
                  <th className="py-2 pr-3 text-right">Temp</th>
                  <th className="py-2 pr-3 text-right">Vib</th>
                  <th className="py-2 pr-3 text-right">RPM</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {machines.map((m) => {
                  const stateColor =
                    m.operational_state === 'critical'
                      ? 'text-[#EF4444]'
                      : m.operational_state === 'warning'
                        ? 'text-[#F59E0B]'
                        : m.operational_state === 'running'
                          ? 'text-[#22C55E]'
                          : 'text-[#00C8E8]';
                  const isSel = m.machine_id === selectedMachineId;
                  return (
                    <tr
                      key={m.machine_id}
                      onClick={() => setSelectedMachineId(m.machine_id)}
                      className={`cursor-pointer transition ${isSel ? 'bg-[#00C8E8]/10' : 'hover:bg-[#0B1220]/50'}`}
                    >
                      <td className="py-2.5 pr-3">
                        <div className="font-semibold text-[#F8FAFC] flex items-center gap-2">
                          <span className="font-mono text-[#00C8E8]">{m.machine_id}</span>
                          <span>{m.name}</span>
                        </div>
                        <div className="text-[11px] text-[#94A3B8]">
                          {m.manufacturer} · {m.model} · <span className="text-[#F59E0B]">Simulated</span>
                        </div>
                      </td>
                      <td className={`py-2.5 pr-3 font-mono uppercase text-[11px] font-semibold ${stateColor}`}>
                        {m.operational_state}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-[#F8FAFC]">{m.health_score.toFixed(1)}%</td>
                      <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-[#F8FAFC]">{m.temperature.toFixed(1)}°C</td>
                      <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-[#F8FAFC]">{m.vibration.toFixed(2)} mm/s</td>
                      <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-[#F8FAFC]">{Math.round(m.rpm)}</td>
                      <td className="py-2.5 text-right whitespace-nowrap">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedMachineId(m.machine_id);
                            setWorkspace('failure_xray');
                          }}
                          className="text-[11px] font-medium text-[#00C8E8] hover:underline mr-3 cursor-pointer"
                        >
                          3D X-Ray
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedMachineId(m.machine_id);
                            setWorkspace('machines');
                          }}
                          className="text-[11px] font-medium text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
                        >
                          Details
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {machines.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-[#94A3B8]">
                      No machines match the current factory or search filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Factory Activity Feed */}
        <div className="bg-[#172437] border border-slate-800/80 rounded-lg p-4 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-[#F8FAFC]">Factory Event & Audit Feed</h2>
            <Cpu className="w-4 h-4 text-[#00C8E8]" />
          </div>
          <div className="space-y-2.5 overflow-y-auto max-h-[340px] pr-1">
            {(data?.notifications || []).slice(0, 8).map((n) => (
              <div key={n.notification_id} className="p-2.5 rounded bg-[#0B1220] border border-slate-800/80 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`font-mono text-[10px] uppercase font-semibold ${
                      n.severity === 'critical'
                        ? 'text-[#EF4444]'
                        : n.severity === 'warning'
                          ? 'text-[#F59E0B]'
                          : 'text-[#22C55E]'
                    }`}
                  >
                    {n.severity}
                  </span>
                  <span className="text-[10px] font-mono text-[#64748B]">
                    {new Date(n.created_at).toLocaleTimeString()}
                  </span>
                </div>
                <div className="font-medium text-[#F8FAFC] mt-0.5">{n.title}</div>
                <div className="text-[11px] text-[#94A3B8] mt-0.5 leading-relaxed">{n.message}</div>
              </div>
            ))}
            {(data?.notifications || []).length === 0 && (
              <div className="flex items-center gap-2 text-xs text-[#94A3B8] py-8 justify-center">
                <CheckCircle2 className="w-4 h-4 text-[#22C55E]" />
                No recent incident notifications.
              </div>
            )}
          </div>
        </div>
      </div>

      {inspectAsset && (
        <UniversalAssetModal asset={inspectAsset} onClose={() => setInspectAsset(null)} />
      )}
    </div>
  );
};
