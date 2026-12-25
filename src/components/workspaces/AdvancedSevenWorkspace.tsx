import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Atom,
  Building2,
  CheckCircle2,
  DollarSign,
  Download,
  Flame,
  HeartPulse,
  Network,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Truck,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { WorkspaceId } from '../../types/app';

export type AdvancedSevenModuleId =
  | 'supply_chain_risk'
  | 'human_safety'
  | 'materials_lifecycle'
  | 'disaster_sim'
  | 'financial_intel'
  | 'knowledge_graph_uni';

// --- Response Types matching advancedSevenEngine.ts ---
interface SupplierProfile {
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
  data_source: string;
  updated_at: string;
}

interface SupplyRiskAlert {
  risk_id: string;
  supplier_id: string;
  title: string;
  category: string;
  severity: string;
  affected_part_ids: string[];
  estimated_delay_days: number;
  resilience_action: string;
  status: 'open' | 'mitigated' | 'closed';
  provenance: string;
  created_at: string;
}

interface SupplyChainSnapshot {
  summary: {
    total_suppliers: number;
    single_source_critical: number;
    open_risk_alerts: number;
    avg_on_time_delivery_pct: number;
    overall_procurement_risk_score: number;
    shortage_risk_parts: number;
  };
  suppliers: SupplierProfile[];
  risks: SupplyRiskAlert[];
  shortage_forecast: Array<{
    part_id: string;
    part_number: string;
    name: string;
    stock_qty: number;
    reorder_threshold: number;
    lead_time_days: number;
    estimated_stockout_risk: string;
    supplier_name: string;
  }>;
  resilience_recommendations: string[];
  data_notice: string;
}

interface WorkforceMember {
  worker_id: string;
  display_name: string;
  role_title: string;
  factory_id: string;
  skills: string[];
  certifications: Array<{ name: string; expires_at: string; status: string }>;
  safety_training_valid: boolean;
  ppe_compliant_last_check: boolean;
  wearable_consented: boolean;
  fatigue_status: string;
  restricted_zone_clearance: boolean;
  available: boolean;
}

interface SafetyIncident {
  safety_inc_id: string;
  factory_id: string;
  machine_id?: string;
  zone_label: string;
  incident_type: string;
  severity: string;
  description: string;
  status: string;
  reported_by: string;
  approved_by?: string;
  corrective_action: string;
  created_at: string;
}

interface HumanSafetySnapshot {
  summary: {
    total_personnel: number;
    available_for_assignment: number;
    expiring_certs: number;
    wearable_consented_count: number;
    ppe_compliance_pct: number;
    open_safety_incidents: number;
  };
  workforce: WorkforceMember[];
  incidents: SafetyIncident[];
  privacy_notice: string;
}

interface MaterialSpec {
  material_id: string;
  grade: string;
  name: string;
  category: string;
  tensile_mpa: number;
  max_temp_c: number;
  corrosion_resistance: string;
  fatigue_limit_mpa: number;
  density_g_cm3: number;
  relative_cost_index: number;
  compatible_environments: string[];
  typical_components: string[];
  data_basis: string;
  notes: string;
}

interface MaterialsSnapshot {
  materials: MaterialSpec[];
  component_lifecycle: Array<{
    machine_id: string;
    machine_name: string;
    assigned_material: string;
    material_name: string;
    operating_hours: number;
    fatigue_wear_pct: number;
    corrosion_risk: string;
    estimated_rul_hours: number;
    lifecycle_cost_est_usd: number;
    basis: string;
  }>;
  disclaimer: string;
}

interface DisasterRun {
  run_id: string;
  factory_id: string;
  scenario_type: string;
  title: string;
  severity: string;
  affected_zone: string;
  hazard_radius_m: number;
  est_evacuation_sec: number;
  est_downtime_hrs: number;
  exposed_workers_est: number;
  required_resources: string[];
  response_steps: string[];
  recovery_plan: string;
  provenance: string;
  executed_by: string;
  created_at: string;
}

interface DisasterSnapshot {
  templates: Array<{ id: string; label: string; base_radius_m: number; base_evac_sec: number }>;
  runs: DisasterRun[];
  safety_notice: string;
}

interface FinancialEntry {
  entry_id: string;
  factory_id: string;
  machine_id?: string;
  entry_type: string;
  amount_usd: number;
  period: string;
  description: string;
  provenance: string;
  approval_status: string;
  created_by: string;
  created_at: string;
}

interface FinancialSnapshot {
  summary: {
    total_budget_usd: number;
    actual_spend_usd: number;
    downtime_loss_est_usd: number;
    variance_usd: number;
    maintenance_spend_usd: number;
    spare_parts_spend_usd: number;
    energy_cost_usd: number;
    verified_avoided_downtime_savings_est_usd: number;
    est_roi_pct: number;
  };
  factory_comparison: Array<{
    factory_id: string;
    name: string;
    budget_usd: number;
    actual_spend_usd: number;
    downtime_loss_est_usd: number;
    variance_usd: number;
  }>;
  repair_vs_replace: Array<{
    machine_id: string;
    name: string;
    health_score: number;
    est_repair_usd: number;
    est_replace_usd: number;
    recommendation: string;
  }>;
  entries: FinancialEntry[];
  disclaimer: string;
}

interface KgNode {
  id: string;
  label: string;
  type: 'factory' | 'machine' | 'scada' | 'incident' | 'spare_part' | 'supplier' | 'technician' | 'material' | 'agent';
  status?: string;
}

interface KgEdge {
  from: string;
  to: string;
  relation: string;
}

interface KgSnapshot {
  stats: {
    total_nodes: number;
    total_edges: number;
    visible_nodes: number;
    visible_edges: number;
  };
  nodes: KgNode[];
  edges: KgEdge[];
}

interface KgQueryResult {
  question: string;
  answer: string;
  supporting_evidence: string[];
  source_records: string[];
  confidence_pct: number;
  missing_information: string;
  timestamp: string;
}

const TABS: Array<{ id: AdvancedSevenModuleId; label: string; badge: string; icon: React.FC<{ className?: string }> }> = [
  { id: 'supply_chain_risk', label: 'Supply Chain Risk', badge: 'M11', icon: Truck },
  { id: 'human_safety', label: 'Human Safety & Workforce', badge: 'M12', icon: HeartPulse },
  { id: 'materials_lifecycle', label: 'Materials & Lifecycle', badge: 'M14', icon: Atom },
  { id: 'disaster_sim', label: 'Disaster Simulator', badge: 'M15', icon: Flame },
  { id: 'financial_intel', label: 'Financial Intelligence', badge: 'M16', icon: DollarSign },
  { id: 'knowledge_graph_uni', label: 'Universal Knowledge Graph', badge: 'M17', icon: Network },
];

const SEV_STYLE: Record<string, string> = {
  critical: 'bg-[#EF4444]/15 text-[#EF4444] border-[#EF4444]/40',
  severe: 'bg-[#EF4444]/15 text-[#EF4444] border-[#EF4444]/40',
  high: 'bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/40',
  medium: 'bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/40',
  moderate: 'bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/40',
  low: 'bg-[#22C55E]/15 text-[#22C55E] border-[#22C55E]/40',
  nominal: 'bg-[#22C55E]/15 text-[#22C55E] border-[#22C55E]/40',
};

const KG_TYPE_COLORS: Record<KgNode['type'], string> = {
  factory: '#00C8E8',
  machine: '#22C55E',
  scada: '#38BDF8',
  incident: '#EF4444',
  spare_part: '#F59E0B',
  supplier: '#A855F7',
  technician: '#14B8A6',
  material: '#94A3B8',
  agent: '#F472B6',
};

export const AdvancedSevenWorkspace: React.FC<{ initialModule?: AdvancedSevenModuleId }> = ({
  initialModule = 'supply_chain_risk',
}) => {
  const { data, selectedFactoryId, authStatus, apiFetch, pushToast, setWorkspace } = useApp();
  const [moduleTab, setModuleTab] = useState<AdvancedSevenModuleId>(initialModule);
  const [loading, setLoading] = useState(false);

  // Snapshots
  const [scData, setScData] = useState<SupplyChainSnapshot | null>(null);
  const [hsData, setHsData] = useState<HumanSafetySnapshot | null>(null);
  const [matData, setMatData] = useState<MaterialsSnapshot | null>(null);
  const [disData, setDisData] = useState<DisasterSnapshot | null>(null);
  const [finData, setFinData] = useState<FinancialSnapshot | null>(null);
  const [kgData, setKgData] = useState<KgSnapshot | null>(null);

  // M11: Supplier form
  const [supName, setSupName] = useState('');
  const [supCountry, setSupCountry] = useState('India');
  const [supCity, setSupCity] = useState('Bengaluru');
  const [supLat, setSupLat] = useState('12.97');
  const [supLon, setSupLon] = useState('77.59');
  const [supCats, setSupCats] = useState('Bearings, Electrical');
  const [supSingle, setSupSingle] = useState(false);
  const [supOtd, setSupOtd] = useState('92');

  // M12: Human safety forms
  const [wkName, setWkName] = useState('');
  const [wkRole, setWkRole] = useState('Maintenance Technician');
  const [wkSkills, setWkSkills] = useState('bearing, loto, safety');
  const [wkCert, setWkCert] = useState('LOTO Authorised');
  const [wkConsent, setWkConsent] = useState(false);
  const [wkClearance, setWkClearance] = useState(false);

  const [safZone, setSafZone] = useState('Zone A — Press Bay');
  const [safType, setSafType] = useState('near_miss');
  const [safSev, setSafSev] = useState('medium');
  const [safDesc, setSafDesc] = useState('');
  const [safAction, setSafAction] = useState('');

  // M15: Disaster simulator form
  const [disType, setDisType] = useState('fire_smoke');
  const [disSev, setDisSev] = useState('high');
  const [disZone, setDisZone] = useState('Production Zone A');
  const [disFactory, setDisFactory] = useState('');

  // M16: Financial entry form
  const [finFactory, setFinFactory] = useState('');
  const [finMachine, setFinMachine] = useState('');
  const [finType, setFinType] = useState('maintenance_spend');
  const [finAmount, setFinAmount] = useState('');
  const [finDesc, setFinDesc] = useState('');
  const [finProvenance, setFinProvenance] = useState<'MANUAL_ENTRY' | 'CALCULATED_ESTIMATE'>('MANUAL_ENTRY');

  // M17: Knowledge graph filters & query
  const [kgType, setKgType] = useState('ALL');
  const [kgSearch, setKgSearch] = useState('');
  const [selectedKgNodeId, setSelectedKgNodeId] = useState<string | null>(null);
  const [kgQuestion, setKgQuestion] = useState('');
  const [kgQueryLoading, setKgQueryLoading] = useState(false);
  const [kgQueryResult, setKgQueryResult] = useState<KgQueryResult | null>(null);

  useEffect(() => {
    setModuleTab(initialModule);
  }, [initialModule]);

  const canManage =
    authStatus?.authenticated && (authStatus.user?.role === 'admin' || authStatus.user?.role === 'engineer');

  const loadModule = useCallback(
    async (mod: AdvancedSevenModuleId) => {
      setLoading(true);
      try {
        if (mod === 'supply_chain_risk') {
          setScData(await apiFetch<SupplyChainSnapshot>('/api/adv7/supply-chain'));
        } else if (mod === 'human_safety') {
          setHsData(await apiFetch<HumanSafetySnapshot>('/api/adv7/human-safety'));
        } else if (mod === 'materials_lifecycle') {
          setMatData(await apiFetch<MaterialsSnapshot>('/api/adv7/materials'));
        } else if (mod === 'disaster_sim') {
          setDisData(await apiFetch<DisasterSnapshot>('/api/adv7/disaster'));
        } else if (mod === 'financial_intel') {
          const q =
            selectedFactoryId && selectedFactoryId !== 'ALL'
              ? `?factory_id=${encodeURIComponent(selectedFactoryId)}`
              : '';
          setFinData(await apiFetch<FinancialSnapshot>(`/api/adv7/financial${q}`));
        } else if (mod === 'knowledge_graph_uni') {
          const params = new URLSearchParams();
          if (kgType !== 'ALL') params.set('type', kgType);
          if (kgSearch.trim()) params.set('search', kgSearch.trim());
          setKgData(await apiFetch<KgSnapshot>(`/api/adv7/knowledge-graph?${params.toString()}`));
        }
      } catch (err) {
        pushToast('error', 'Load Error', err instanceof Error ? err.message : 'Unable to load module data.');
      } finally {
        setLoading(false);
      }
    },
    [apiFetch, kgSearch, kgType, pushToast, selectedFactoryId]
  );

  useEffect(() => {
    void loadModule(moduleTab);
  }, [moduleTab, selectedFactoryId]);

  const switchTab = (next: AdvancedSevenModuleId) => {
    setModuleTab(next);
    setWorkspace(next as WorkspaceId);
  };

  // --- M11 Handlers ---
  const handleAddSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/adv7/supply-chain/suppliers', {
        method: 'POST',
        body: JSON.stringify({
          name: supName,
          country: supCountry,
          city: supCity,
          lat: Number(supLat),
          lon: Number(supLon),
          categories: supCats.split(',').map((s) => s.trim()).filter(Boolean),
          single_source_critical: supSingle,
          on_time_delivery_pct: Number(supOtd),
        }),
      });
      setSupName('');
      pushToast('success', 'Supplier Added', 'Recorded with MANUAL_ENTRY provenance.');
      void loadModule('supply_chain_risk');
    } catch (err) {
      pushToast('error', 'Supplier Error', err instanceof Error ? err.message : 'Unable to add supplier.');
    }
  };

  const handleRiskStatus = async (riskId: string, status: 'mitigated' | 'closed' | 'open') => {
    try {
      await apiFetch(`/api/adv7/supply-chain/risks/${encodeURIComponent(riskId)}/status`, {
        method: 'POST',
        body: JSON.stringify({ status }),
      });
      pushToast('success', 'Risk Updated', `${riskId} marked ${status}.`);
      void loadModule('supply_chain_risk');
    } catch (err) {
      pushToast('error', 'Update Failed', err instanceof Error ? err.message : 'Admin or Engineer access required.');
    }
  };

  // --- M12 Handlers ---
  const handleAddWorkforce = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/adv7/human-safety/workforce', {
        method: 'POST',
        body: JSON.stringify({
          display_name: wkName,
          role_title: wkRole,
          factory_id: selectedFactoryId !== 'ALL' ? selectedFactoryId : data?.factories[0]?.factory_id,
          skills: wkSkills,
          cert_name: wkCert,
          wearable_consented: wkConsent,
          restricted_zone_clearance: wkClearance,
        }),
      });
      setWkName('');
      pushToast('success', 'Personnel Added', 'Safety profile saved with privacy consent flags.');
      void loadModule('human_safety');
    } catch (err) {
      pushToast('error', 'Workforce Error', err instanceof Error ? err.message : 'Unable to add personnel.');
    }
  };

  const handleReportSafetyIncident = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/adv7/human-safety/incidents', {
        method: 'POST',
        body: JSON.stringify({
          factory_id: selectedFactoryId !== 'ALL' ? selectedFactoryId : data?.factories[0]?.factory_id,
          zone_label: safZone,
          incident_type: safType,
          severity: safSev,
          description: safDesc,
          corrective_action: safAction,
        }),
      });
      setSafDesc('');
      setSafAction('');
      pushToast('warning', 'Safety Incident Logged', 'Awaiting human safety officer review & approval.');
      void loadModule('human_safety');
    } catch (err) {
      pushToast('error', 'Report Error', err instanceof Error ? err.message : 'Sign in to report a safety incident.');
    }
  };

  const handleApproveSafetyIncident = async (id: string, close: boolean) => {
    try {
      await apiFetch(`/api/adv7/human-safety/incidents/${encodeURIComponent(id)}/approve`, {
        method: 'POST',
        body: JSON.stringify({ close }),
      });
      pushToast('success', 'Officer Decision Saved', `${id} ${close ? 'closed' : 'approved by safety officer'}.`);
      void loadModule('human_safety');
    } catch (err) {
      pushToast('error', 'Approval Failed', err instanceof Error ? err.message : 'Admin or Engineer role required.');
    }
  };

  // --- M15 Handlers ---
  const handleRunDisaster = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ run: DisasterRun }>('/api/adv7/disaster/run', {
        method: 'POST',
        body: JSON.stringify({
          factory_id: disFactory || (selectedFactoryId !== 'ALL' ? selectedFactoryId : data?.factories[0]?.factory_id),
          scenario_type: disType,
          severity: disSev,
          affected_zone: disZone,
        }),
      });
      pushToast('info', 'Simulation Executed', `SIMULATED ${res.run.title} — no live alarms triggered.`);
      void loadModule('disaster_sim');
    } catch (err) {
      pushToast('error', 'Simulation Error', err instanceof Error ? err.message : 'Sign in to run emergency simulations.');
    }
  };

  // --- M16 Handlers ---
  const handleAddFinancialEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/adv7/financial/entries', {
        method: 'POST',
        body: JSON.stringify({
          factory_id: finFactory || (selectedFactoryId !== 'ALL' ? selectedFactoryId : data?.factories[0]?.factory_id),
          machine_id: finMachine || undefined,
          entry_type: finType,
          amount_usd: Number(finAmount),
          description: finDesc,
          provenance: finProvenance,
        }),
      });
      setFinAmount('');
      setFinDesc('');
      pushToast('success', 'Entry Recorded', 'Added with pending_approval status — no payments executed.');
      void loadModule('financial_intel');
    } catch (err) {
      pushToast('error', 'Financial Error', err instanceof Error ? err.message : 'Admin or Engineer role required.');
    }
  };

  // --- M17 Handlers ---
  const handleQueryKg = async (e: React.FormEvent, preset?: string) => {
    e.preventDefault();
    const q = (preset ?? kgQuestion).trim();
    if (!q) return;
    if (preset) setKgQuestion(preset);
    setKgQueryLoading(true);
    try {
      const res = await apiFetch<KgQueryResult>('/api/adv7/knowledge-graph/query', {
        method: 'POST',
        body: JSON.stringify({ question: q }),
      });
      setKgQueryResult(res);
    } catch (err) {
      pushToast('error', 'Query Error', err instanceof Error ? err.message : 'Knowledge graph query failed.');
    } finally {
      setKgQueryLoading(false);
    }
  };

  // Knowledge graph radial/layered coordinates
  const kgLayout = useMemo(() => {
    const nodes = kgData?.nodes || [];
    const byType = new Map<KgNode['type'], KgNode[]>();
    nodes.forEach((n) => {
      const arr = byType.get(n.type) || [];
      arr.push(n);
      byType.set(n.type, arr);
    });
    const positions = new Map<string, { x: number; y: number }>();
    const rings: Array<{ types: KgNode['type'][]; rx: number; ry: number }> = [
      { types: ['factory'], rx: 0, ry: 0 },
      { types: ['machine', 'scada'], rx: 185, ry: 115 },
      { types: ['incident', 'spare_part', 'technician'], rx: 325, ry: 185 },
      { types: ['supplier', 'material', 'agent'], rx: 430, ry: 235 },
    ];
    const cx = 500;
    const cy = 275;
    rings.forEach((ring) => {
      const list = ring.types.flatMap((t) => byType.get(t) || []);
      if (ring.rx === 0) {
        list.forEach((n, idx) => {
          const offset = (idx - (list.length - 1) / 2) * 90;
          positions.set(n.id, { x: cx + offset, y: cy });
        });
      } else {
        list.forEach((n, idx) => {
          const angle = (idx / Math.max(1, list.length)) * Math.PI * 2 - Math.PI / 2;
          positions.set(n.id, {
            x: cx + Math.cos(angle) * ring.rx,
            y: cy + Math.sin(angle) * ring.ry,
          });
        });
      }
    });
    return positions;
  }, [kgData]);

  const selectedKgNode = (kgData?.nodes || []).find((n) => n.id === selectedKgNodeId) || null;
  const connectedKgEdges = selectedKgNode
    ? (kgData?.edges || []).filter((e) => e.from === selectedKgNode.id || e.to === selectedKgNode.id)
    : [];

  const finExportUrl =
    selectedFactoryId && selectedFactoryId !== 'ALL'
      ? `/api/export/financial-excel?factory_id=${encodeURIComponent(selectedFactoryId)}`
      : '/api/export/financial-excel';

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-[#00C8E8]">
            Global Industry 5.0 Advanced Intelligence (Modules 11–17)
          </div>
          <h1 className="text-xl font-bold text-[#F8FAFC] mt-0.5">
            {TABS.find((t) => t.id === moduleTab)?.label}
          </h1>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            Additive intelligence modules integrated with existing assets, SCADA/PLC, Spare Parts, Incidents, and Excel exports.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setWorkspace('factory_twin_3d')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#0F192B] border border-[#00C8E8]/40 text-xs text-[#00C8E8] hover:bg-[#00C8E8]/10 cursor-pointer"
          >
            <Building2 className="w-3.5 h-3.5" />
            M13 3D Factory Twin
          </button>
          <button
            onClick={() => void loadModule(moduleTab)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#172437] border border-slate-700 text-xs text-[#F8FAFC] hover:border-[#00C8E8] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#00C8E8]' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Sub-navigation tabs */}
      <div className="flex flex-wrap gap-1.5">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = moduleTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => switchTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium border cursor-pointer transition ${
                active
                  ? 'bg-[#00C8E8]/15 border-[#00C8E8]/60 text-[#00C8E8]'
                  : 'bg-[#0F192B] border-slate-800 text-[#94A3B8] hover:text-[#F8FAFC] hover:border-slate-600'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span className="font-mono text-[10px] opacity-75">{t.badge}</span>
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* ================================================================= */}
      {/* MODULE 11: GLOBAL SUPPLY CHAIN RISK PREDICTION                    */}
      {/* ================================================================= */}
      {moduleTab === 'supply_chain_risk' && scData && (
        <div className="space-y-5">
          <div className="bg-[#172437] border border-[#00C8E8]/30 rounded-lg p-3 text-xs text-[#CBD5E1] flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-[#00C8E8] shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-[#F8FAFC]">Provenance Notice:</span> {scData.data_notice}
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
            {[
              { label: 'Suppliers Mapped', value: scData.summary.total_suppliers, color: 'text-[#00C8E8]' },
              { label: 'Single-Source Critical', value: scData.summary.single_source_critical, color: 'text-[#EF4444]' },
              { label: 'Open Risk Alerts', value: scData.summary.open_risk_alerts, color: 'text-[#F59E0B]' },
              { label: 'Avg On-Time Delivery', value: `${scData.summary.avg_on_time_delivery_pct}%`, color: 'text-[#22C55E]' },
              { label: 'Risk Index (0-100)', value: scData.summary.overall_procurement_risk_score, color: 'text-[#F59E0B]' },
              { label: 'Shortage-Risk Parts', value: scData.summary.shortage_risk_parts, color: 'text-[#EF4444]' },
            ].map((k) => (
              <div key={k.label} className="bg-[#0F192B] border border-slate-800 rounded-lg p-3">
                <div className="text-[10px] font-mono uppercase text-[#64748B]">{k.label}</div>
                <div className={`text-xl font-bold font-mono mt-1 tabular-nums ${k.color}`}>{k.value}</div>
              </div>
            ))}
          </div>

          {/* Interactive SVG Supplier Risk Map */}
          <div className="bg-[#0F192B] border border-slate-800 rounded-lg p-4 space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#F8FAFC]">Global Supplier Risk Map (Lat / Lon Pins)</h2>
              <div className="flex items-center gap-3 text-[10px] font-mono text-[#94A3B8]">
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#22C55E]" /> Low (&lt;40)</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#F59E0B]" /> Watch (40-64)</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#EF4444]" /> High (65+)</span>
              </div>
            </div>
            <div className="bg-[#0B1220] border border-slate-800 rounded overflow-hidden">
              <svg viewBox="0 0 900 320" className="w-full h-56 sm:h-64 block">
                <defs>
                  <pattern id="scGrid" width="45" height="40" patternUnits="userSpaceOnUse">
                    <path d="M 45 0 L 0 0 0 40" fill="none" stroke="#1E293B" strokeWidth="0.7" />
                  </pattern>
                </defs>
                <rect width="900" height="320" fill="url(#scGrid)" />
                {/* Simplified continent silhouettes */}
                <path d="M70,70 L210,60 L250,115 L195,165 L140,155 L95,120 Z" fill="#172437" stroke="#334155" strokeWidth="1" />
                <path d="M210,175 L265,180 L285,255 L245,295 L220,250 Z" fill="#172437" stroke="#334155" strokeWidth="1" />
                <path d="M405,65 L525,60 L540,125 L430,130 L405,105 Z" fill="#172437" stroke="#334155" strokeWidth="1" />
                <path d="M425,135 L520,135 L540,215 L485,265 L435,220 Z" fill="#172437" stroke="#334155" strokeWidth="1" />
                <path d="M535,65 L750,70 L780,145 L690,185 L590,175 L540,130 Z" fill="#172437" stroke="#334155" strokeWidth="1" />
                <path d="M695,215 L790,215 L805,270 L710,275 Z" fill="#172437" stroke="#334155" strokeWidth="1" />
                {/* Equator */}
                <line x1="0" y1="160" x2="900" y2="160" stroke="#00C8E8" strokeOpacity="0.18" strokeDasharray="4 4" />
                {scData.suppliers.map((s) => {
                  const x = ((s.lon + 180) / 360) * 900;
                  const y = ((90 - s.lat) / 180) * 320;
                  const pinColor = s.risk_score >= 65 ? '#EF4444' : s.risk_score >= 40 ? '#F59E0B' : '#22C55E';
                  return (
                    <g key={s.supplier_id}>
                      <circle cx={x} cy={y} r={s.single_source_critical ? 14 : 9} fill={pinColor} fillOpacity="0.18" />
                      <circle cx={x} cy={y} r={5.5} fill={pinColor} stroke="#0B1220" strokeWidth="1.5" />
                      <text x={x + 9} y={y + 4} fill="#E2E8F0" fontSize="10" fontFamily="monospace">
                        {s.city} ({s.risk_score})
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
            {/* Risk Alerts */}
            <div className="xl:col-span-2 bg-[#0F192B] border border-slate-800 rounded-lg p-4 space-y-3">
              <h2 className="text-sm font-bold text-[#F8FAFC]">Active Disruption Alerts & Resilience Actions</h2>
              <div className="space-y-2.5">
                {scData.risks.map((r) => (
                  <div key={r.risk_id} className="bg-[#0B1220] border border-slate-800 rounded p-3 space-y-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className={`px-1.5 py-0.5 rounded border text-[10px] font-mono uppercase ${SEV_STYLE[r.severity] || SEV_STYLE.low}`}>
                          {r.severity}
                        </span>
                        <span className="font-mono text-[#00C8E8]">{r.risk_id}</span>
                        <span className="font-semibold text-[#F8FAFC]">{r.title}</span>
                      </div>
                      <span className="text-[10px] font-mono text-[#94A3B8] border border-slate-700 px-1.5 py-0.5 rounded">
                        {r.provenance} · {r.status.toUpperCase()}
                      </span>
                    </div>
                    <p className="text-[#94A3B8]">
                      Delay Est: <span className="text-[#F59E0B] font-mono">{r.estimated_delay_days} days</span> · Resilience Action: {r.resilience_action}
                    </p>
                    {canManage && r.status === 'open' && (
                      <div className="flex gap-2">
                        <button
                          onClick={() => void handleRiskStatus(r.risk_id, 'mitigated')}
                          className="px-2.5 py-1 rounded bg-[#22C55E]/15 border border-[#22C55E]/40 text-[#22C55E] text-[11px] font-mono cursor-pointer hover:bg-[#22C55E]/25"
                        >
                          Mark Mitigated
                        </button>
                        <button
                          onClick={() => void handleRiskStatus(r.risk_id, 'closed')}
                          className="px-2.5 py-1 rounded bg-slate-800 border border-slate-700 text-[#CBD5E1] text-[11px] font-mono cursor-pointer hover:border-slate-500"
                        >
                          Close Alert
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Add Supplier Form */}
            <form onSubmit={handleAddSupplier} className="bg-[#0F192B] border border-slate-800 rounded-lg p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#F8FAFC] flex items-center gap-1.5">
                  <Plus className="w-4 h-4 text-[#00C8E8]" /> Register Supplier
                </h3>
                <span className="text-[10px] font-mono text-[#F59E0B]">MANUAL_ENTRY</span>
              </div>
              <input required value={supName} onChange={(e) => setSupName(e.target.value)} placeholder="Supplier Name" className="w-full bg-[#0B1220] border border-slate-800 rounded px-2.5 py-1.5 text-[#F8FAFC]" />
              <div className="grid grid-cols-2 gap-2">
                <input value={supCountry} onChange={(e) => setSupCountry(e.target.value)} placeholder="Country" className="bg-[#0B1220] border border-slate-800 rounded px-2.5 py-1.5 text-[#F8FAFC]" />
                <input value={supCity} onChange={(e) => setSupCity(e.target.value)} placeholder="City" className="bg-[#0B1220] border border-slate-800 rounded px-2.5 py-1.5 text-[#F8FAFC]" />
                <input type="number" step="0.01" value={supLat} onChange={(e) => setSupLat(e.target.value)} placeholder="Lat" className="bg-[#0B1220] border border-slate-800 rounded px-2.5 py-1.5 text-[#F8FAFC]" />
                <input type="number" step="0.01" value={supLon} onChange={(e) => setSupLon(e.target.value)} placeholder="Lon" className="bg-[#0B1220] border border-slate-800 rounded px-2.5 py-1.5 text-[#F8FAFC]" />
              </div>
              <input value={supCats} onChange={(e) => setSupCats(e.target.value)} placeholder="Categories (comma separated)" className="w-full bg-[#0B1220] border border-slate-800 rounded px-2.5 py-1.5 text-[#F8FAFC]" />
              <div className="flex items-center justify-between gap-2">
                <label className="text-[#94A3B8]">On-Time Delivery %</label>
                <input type="number" min={0} max={100} value={supOtd} onChange={(e) => setSupOtd(e.target.value)} className="w-20 bg-[#0B1220] border border-slate-800 rounded px-2 py-1 text-[#F8FAFC] font-mono" />
              </div>
              <label className="flex items-center gap-2 text-[#CBD5E1] cursor-pointer">
                <input type="checkbox" checked={supSingle} onChange={(e) => setSupSingle(e.target.checked)} />
                <span>Single-source critical dependency</span>
              </label>
              <button type="submit" className="w-full py-2 rounded bg-[#00C8E8] text-[#0B1220] font-bold cursor-pointer hover:opacity-90">
                Add Supplier to Registry
              </button>
            </form>
          </div>

          {/* Supplier Registry Table */}
          <div className="bg-[#0F192B] border border-slate-800 rounded-lg overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#0B1220] text-[#64748B] font-mono text-[10px] uppercase">
                <tr>
                  <th className="text-left px-3 py-2.5">ID / Supplier</th>
                  <th className="text-left px-3 py-2.5">Location</th>
                  <th className="text-left px-3 py-2.5">Categories</th>
                  <th className="text-left px-3 py-2.5">OTD %</th>
                  <th className="text-left px-3 py-2.5">Quality</th>
                  <th className="text-left px-3 py-2.5">Risk</th>
                  <th className="text-left px-3 py-2.5">Source / Tag</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {scData.suppliers.map((s) => (
                  <tr key={s.supplier_id} className="hover:bg-[#172437]/40">
                    <td className="px-3 py-2.5">
                      <div className="font-mono text-[#00C8E8]">{s.supplier_id}</div>
                      <div className="font-semibold text-[#F8FAFC]">{s.name}</div>
                    </td>
                    <td className="px-3 py-2.5 text-[#CBD5E1]">{s.city}, {s.country}</td>
                    <td className="px-3 py-2.5 text-[#94A3B8]">{s.categories.join(', ')}</td>
                    <td className="px-3 py-2.5 font-mono tabular-nums">{s.on_time_delivery_pct}%</td>
                    <td className="px-3 py-2.5 font-mono">{s.quality_score.toFixed(1)}/5</td>
                    <td className="px-3 py-2.5">
                      <span className={`px-2 py-0.5 rounded border font-mono text-[10px] ${s.risk_score >= 65 ? SEV_STYLE.critical : s.risk_score >= 40 ? SEV_STYLE.high : SEV_STYLE.low}`}>
                        {s.risk_score}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[10px] text-[#94A3B8]">
                      {s.single_source_critical && <span className="text-[#EF4444] mr-2">SINGLE-SOURCE</span>}
                      <span>{s.data_source}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Shortage Forecast + Resilience Recommendations */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-[#0F192B] border border-slate-800 rounded-lg p-4 space-y-2.5">
              <h3 className="text-sm font-bold text-[#F8FAFC]">Spare-Part Shortage Forecast (Linked to Module 7)</h3>
              {scData.shortage_forecast.length === 0 ? (
                <div className="text-xs text-[#94A3B8]">No parts currently below reorder threshold.</div>
              ) : (
                <div className="space-y-2">
                  {scData.shortage_forecast.map((p) => (
                    <div key={p.part_id} className="bg-[#0B1220] border border-slate-800 rounded p-2.5 flex items-center justify-between gap-2 text-xs">
                      <div>
                        <div className="font-mono text-[#F59E0B]">{p.part_number} · {p.name}</div>
                        <div className="text-[11px] text-[#94A3B8]">Supplier: {p.supplier_name} · Lead time: {p.lead_time_days}d</div>
                      </div>
                      <div className="text-right font-mono">
                        <div className="text-[#EF4444] font-bold">Stock {p.stock_qty}/{p.reorder_threshold}</div>
                        <div className="text-[10px] uppercase text-[#F59E0B]">{p.estimated_stockout_risk}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="bg-[#0F192B] border border-slate-800 rounded-lg p-4 space-y-2.5">
              <h3 className="text-sm font-bold text-[#F8FAFC]">Resilience Recommendations</h3>
              <ul className="space-y-2 text-xs text-[#CBD5E1]">
                {scData.resilience_recommendations.map((rec, i) => (
                  <li key={i} className="bg-[#0B1220] border border-slate-800 rounded p-2.5 flex gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0 mt-0.5" />
                    <span>{rec}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODULE 12: HUMAN SAFETY & WORKFORCE INTELLIGENCE                  */}
      {/* ================================================================= */}
      {moduleTab === 'human_safety' && hsData && (
        <div className="space-y-5">
          <div className="bg-[#172437] border border-[#22C55E]/40 rounded-lg p-3 text-xs text-[#CBD5E1] flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[#22C55E] shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-[#F8FAFC]">Privacy & Worker Protection Policy:</span> {hsData.privacy_notice}
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
            {[
              { label: 'Total Personnel', value: hsData.summary.total_personnel, color: 'text-[#00C8E8]' },
              { label: 'Trained & Available', value: hsData.summary.available_for_assignment, color: 'text-[#22C55E]' },
              { label: 'Expiring Certs', value: hsData.summary.expiring_certs, color: 'text-[#F59E0B]' },
              { label: 'Wearable Consented', value: hsData.summary.wearable_consented_count, color: 'text-[#00C8E8]' },
              { label: 'PPE Compliance', value: `${hsData.summary.ppe_compliance_pct}%`, color: 'text-[#22C55E]' },
              { label: 'Open Incidents', value: hsData.summary.open_safety_incidents, color: 'text-[#EF4444]' },
            ].map((k) => (
              <div key={k.label} className="bg-[#0F192B] border border-slate-800 rounded-lg p-3">
                <div className="text-[10px] font-mono uppercase text-[#64748B]">{k.label}</div>
                <div className={`text-xl font-bold font-mono mt-1 tabular-nums ${k.color}`}>{k.value}</div>
              </div>
            ))}
          </div>

          {/* Workforce Registry Table */}
          <div className="bg-[#0F192B] border border-slate-800 rounded-lg overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#0B1220] text-[#64748B] font-mono text-[10px] uppercase">
                <tr>
                  <th className="text-left px-3 py-2.5">ID / Name</th>
                  <th className="text-left px-3 py-2.5">Role & Skills</th>
                  <th className="text-left px-3 py-2.5">Certifications</th>
                  <th className="text-left px-3 py-2.5">PPE Check</th>
                  <th className="text-left px-3 py-2.5">Fatigue (Consent-Gated)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {hsData.workforce.map((w) => (
                  <tr key={w.worker_id} className="hover:bg-[#172437]/40">
                    <td className="px-3 py-2.5">
                      <div className="font-mono text-[#00C8E8]">{w.worker_id}</div>
                      <div className="font-semibold text-[#F8FAFC]">{w.display_name}</div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="text-[#CBD5E1]">{w.role_title}</div>
                      <div className="text-[11px] text-[#94A3B8]">{w.skills.join(', ')}</div>
                    </td>
                    <td className="px-3 py-2.5 space-y-1">
                      {w.certifications.map((c, idx) => (
                        <div key={idx} className="text-[11px] font-mono">
                          <span className={c.status === 'valid' ? 'text-[#22C55E]' : 'text-[#F59E0B]'}>
                            {c.name}
                          </span>{' '}
                          <span className="text-[#64748B]">(exp {c.expires_at})</span>
                        </div>
                      ))}
                    </td>
                    <td className="px-3 py-2.5">
                      <span className={`px-2 py-0.5 rounded border font-mono text-[10px] ${w.ppe_compliant_last_check ? SEV_STYLE.nominal : SEV_STYLE.high}`}>
                        {w.ppe_compliant_last_check ? 'COMPLIANT' : 'CHECK REQ'}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[11px]">
                      {w.wearable_consented ? (
                        <span className={w.fatigue_status === 'caution' ? 'text-[#F59E0B]' : 'text-[#22C55E]'}>
                          {w.fatigue_status.toUpperCase()} (consented)
                        </span>
                      ) : (
                        <span className="text-[#64748B]">NOT MONITORED (no consent)</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Add Workforce Member */}
            <form onSubmit={handleAddWorkforce} className="bg-[#0F192B] border border-slate-800 rounded-lg p-4 space-y-2.5 text-xs">
              <h3 className="text-sm font-bold text-[#F8FAFC] flex items-center gap-1.5">
                <Plus className="w-4 h-4 text-[#00C8E8]" /> Add Personnel Profile
              </h3>
              <div className="grid grid-cols-2 gap-2">
                <input required value={wkName} onChange={(e) => setWkName(e.target.value)} placeholder="Display Name (e.g. K. Rao)" className="bg-[#0B1220] border border-slate-800 rounded px-2.5 py-1.5 text-[#F8FAFC]" />
                <input value={wkRole} onChange={(e) => setWkRole(e.target.value)} placeholder="Role Title" className="bg-[#0B1220] border border-slate-800 rounded px-2.5 py-1.5 text-[#F8FAFC]" />
              </div>
              <input value={wkSkills} onChange={(e) => setWkSkills(e.target.value)} placeholder="Skills (comma separated)" className="w-full bg-[#0B1220] border border-slate-800 rounded px-2.5 py-1.5 text-[#F8FAFC]" />
              <input value={wkCert} onChange={(e) => setWkCert(e.target.value)} placeholder="Primary Safety Certification" className="w-full bg-[#0B1220] border border-slate-800 rounded px-2.5 py-1.5 text-[#F8FAFC]" />
              <label className="flex items-center gap-2 text-[#CBD5E1] cursor-pointer">
                <input type="checkbox" checked={wkConsent} onChange={(e) => setWkConsent(e.target.checked)} />
                <span>Explicit wearable fatigue-monitoring consent</span>
              </label>
              <label className="flex items-center gap-2 text-[#CBD5E1] cursor-pointer">
                <input type="checkbox" checked={wkClearance} onChange={(e) => setWkClearance(e.target.checked)} />
                <span>Restricted zone safety clearance verified</span>
              </label>
              <button type="submit" className="w-full py-2 rounded bg-[#00C8E8] text-[#0B1220] font-bold cursor-pointer">
                Save Workforce Profile
              </button>
            </form>

            {/* Report Safety Incident */}
            <form onSubmit={handleReportSafetyIncident} className="bg-[#0F192B] border border-slate-800 rounded-lg p-4 space-y-2.5 text-xs">
              <h3 className="text-sm font-bold text-[#F8FAFC] flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-[#F59E0B]" /> Report Safety Incident / Near Miss
              </h3>
              <div className="grid grid-cols-3 gap-2">
                <input value={safZone} onChange={(e) => setSafZone(e.target.value)} placeholder="Zone" className="bg-[#0B1220] border border-slate-800 rounded px-2.5 py-1.5 text-[#F8FAFC]" />
                <select value={safType} onChange={(e) => setSafType(e.target.value)} className="bg-[#0B1220] border border-slate-800 rounded px-2 py-1.5 text-[#F8FAFC]">
                  {['near_miss', 'ppe_alert', 'hazard_proximity', 'env_threshold', 'zone_access', 'injury_report'].map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
                <select value={safSev} onChange={(e) => setSafSev(e.target.value)} className="bg-[#0B1220] border border-slate-800 rounded px-2 py-1.5 text-[#F8FAFC]">
                  {['low', 'medium', 'high', 'critical'].map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <textarea required value={safDesc} onChange={(e) => setSafDesc(e.target.value)} rows={2} placeholder="Describe safety observation or hazard..." className="w-full bg-[#0B1220] border border-slate-800 rounded px-2.5 py-1.5 text-[#F8FAFC]" />
              <input value={safAction} onChange={(e) => setSafAction(e.target.value)} placeholder="Proposed corrective action" className="w-full bg-[#0B1220] border border-slate-800 rounded px-2.5 py-1.5 text-[#F8FAFC]" />
              <button type="submit" className="w-full py-2 rounded bg-[#F59E0B] text-[#0B1220] font-bold cursor-pointer">
                Submit Incident for Safety Officer Review
              </button>
            </form>
          </div>

          {/* Safety Incidents List with Officer Approval */}
          <div className="bg-[#0F192B] border border-slate-800 rounded-lg p-4 space-y-2.5">
            <h3 className="text-sm font-bold text-[#F8FAFC]">Safety Incidents & Officer Approval Log</h3>
            <div className="space-y-2">
              {hsData.incidents.map((inc) => (
                <div key={inc.safety_inc_id} className="bg-[#0B1220] border border-slate-800 rounded p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="space-y-1 max-w-2xl">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`px-1.5 py-0.5 rounded border text-[10px] font-mono uppercase ${SEV_STYLE[inc.severity] || SEV_STYLE.low}`}>
                        {inc.severity}
                      </span>
                      <span className="font-mono text-[#00C8E8]">{inc.safety_inc_id}</span>
                      <span className="font-semibold text-[#F8FAFC]">{inc.zone_label}</span>
                      <span className="text-[10px] font-mono text-[#94A3B8] border border-slate-700 px-1.5 py-0.5 rounded">
                        {inc.status.toUpperCase()}
                      </span>
                    </div>
                    <div className="text-[#CBD5E1]">{inc.description}</div>
                    <div className="text-[11px] text-[#94A3B8]">
                      Corrective: {inc.corrective_action}
                      {inc.approved_by ? ` · Approved by ${inc.approved_by}` : ''}
                    </div>
                  </div>
                  {canManage && inc.status !== 'closed' && (
                    <div className="flex gap-2">
                      {inc.status !== 'officer_approved' && (
                        <button
                          onClick={() => void handleApproveSafetyIncident(inc.safety_inc_id, false)}
                          className="px-2.5 py-1.5 rounded bg-[#22C55E]/15 border border-[#22C55E]/40 text-[#22C55E] font-mono text-[11px] cursor-pointer"
                        >
                          Officer Approve
                        </button>
                      )}
                      <button
                        onClick={() => void handleApproveSafetyIncident(inc.safety_inc_id, true)}
                        className="px-2.5 py-1.5 rounded bg-slate-800 border border-slate-700 text-[#CBD5E1] font-mono text-[11px] cursor-pointer"
                      >
                        Close
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODULE 14: MATERIALS & COMPONENT LIFECYCLE INTELLIGENCE           */}
      {/* ================================================================= */}
      {moduleTab === 'materials_lifecycle' && matData && (
        <div className="space-y-5">
          <div className="bg-[#172437] border border-[#F59E0B]/40 rounded-lg p-3 text-xs text-[#CBD5E1] flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-[#F8FAFC]">Engineering Reference Disclaimer:</span> {matData.disclaimer}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {matData.materials.map((m) => (
              <div key={m.material_id} className="bg-[#0F192B] border border-slate-800 rounded-lg p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[#00C8E8] font-bold">{m.grade}</span>
                  <span className="text-[10px] font-mono text-[#F59E0B] border border-[#F59E0B]/30 px-1.5 py-0.5 rounded">
                    {m.data_basis}
                  </span>
                </div>
                <div className="text-sm font-bold text-[#F8FAFC]">{m.name}</div>
                <div className="grid grid-cols-3 gap-2 pt-1 font-mono text-[11px]">
                  <div className="bg-[#0B1220] p-2 rounded">
                    <div className="text-[#64748B] text-[9px]">TENSILE</div>
                    <div className="text-[#F8FAFC]">{m.tensile_mpa} MPa</div>
                  </div>
                  <div className="bg-[#0B1220] p-2 rounded">
                    <div className="text-[#64748B] text-[9px]">MAX TEMP</div>
                    <div className="text-[#F8FAFC]">{m.max_temp_c}°C</div>
                  </div>
                  <div className="bg-[#0B1220] p-2 rounded">
                    <div className="text-[#64748B] text-[9px]">FATIGUE</div>
                    <div className="text-[#F8FAFC]">{m.fatigue_limit_mpa} MPa</div>
                  </div>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[#94A3B8]">Corrosion: <strong className="text-[#22C55E] uppercase">{m.corrosion_resistance}</strong></span>
                  <span className="text-[#94A3B8]">Cost Idx: <strong className="font-mono text-[#F8FAFC]">{m.relative_cost_index}x</strong></span>
                </div>
                <div className="text-[11px] text-[#94A3B8]">Environments: {m.compatible_environments.join(', ')}</div>
                <p className="text-[11px] text-[#CBD5E1] pt-1 border-t border-slate-800">{m.notes}</p>
              </div>
            ))}
          </div>

          <div className="bg-[#0F192B] border border-slate-800 rounded-lg overflow-x-auto">
            <div className="px-4 py-3 border-b border-slate-800 text-sm font-bold text-[#F8FAFC]">
              Component Lifecycle Wear, Corrosion & RUL Estimates (MODELLED_ESTIMATE)
            </div>
            <table className="w-full text-xs">
              <thead className="bg-[#0B1220] text-[#64748B] font-mono text-[10px] uppercase">
                <tr>
                  <th className="text-left px-3 py-2.5">Machine</th>
                  <th className="text-left px-3 py-2.5">Assigned Alloy</th>
                  <th className="text-left px-3 py-2.5">Hours</th>
                  <th className="text-left px-3 py-2.5">Fatigue Wear</th>
                  <th className="text-left px-3 py-2.5">Corrosion Risk</th>
                  <th className="text-left px-3 py-2.5">Est. RUL</th>
                  <th className="text-left px-3 py-2.5">Lifecycle Cost Est.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {matData.component_lifecycle.map((c) => (
                  <tr key={c.machine_id} className="hover:bg-[#172437]/40">
                    <td className="px-3 py-2.5">
                      <span className="font-mono text-[#00C8E8] mr-1.5">{c.machine_id}</span>
                      <span className="text-[#F8FAFC]">{c.machine_name}</span>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[#CBD5E1]">{c.assigned_material}</td>
                    <td className="px-3 py-2.5 font-mono tabular-nums">{c.operating_hours.toLocaleString()} h</td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-2">
                        <div className="w-20 h-1.5 bg-slate-800 rounded overflow-hidden">
                          <div
                            className={`h-full ${c.fatigue_wear_pct >= 70 ? 'bg-[#EF4444]' : c.fatigue_wear_pct >= 45 ? 'bg-[#F59E0B]' : 'bg-[#22C55E]'}`}
                            style={{ width: `${c.fatigue_wear_pct}%` }}
                          />
                        </div>
                        <span className="font-mono text-[11px]">{c.fatigue_wear_pct}%</span>
                      </div>
                    </td>
                    <td className="px-3 py-2.5 font-mono uppercase text-[10px]">{c.corrosion_risk}</td>
                    <td className="px-3 py-2.5 font-mono text-[#22C55E]">{c.estimated_rul_hours.toLocaleString()} h</td>
                    <td className="px-3 py-2.5 font-mono">${c.lifecycle_cost_est_usd.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODULE 15: INDUSTRIAL DISASTER & EMERGENCY SIMULATION             */}
      {/* ================================================================= */}
      {moduleTab === 'disaster_sim' && disData && (
        <div className="space-y-5">
          <div className="bg-[#EF4444]/10 border border-[#EF4444]/40 rounded-lg p-3 text-xs text-[#FECACA] flex items-start gap-2.5">
            <Flame className="w-4 h-4 text-[#EF4444] shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-[#F8FAFC]">STRICTLY SIMULATED TRAINING SANDBOX:</span> {disData.safety_notice}
            </div>
          </div>

          <form onSubmit={handleRunDisaster} className="bg-[#0F192B] border border-slate-800 rounded-lg p-4 grid grid-cols-1 md:grid-cols-5 gap-3 items-end text-xs">
            <div>
              <label className="block text-[10px] font-mono uppercase text-[#64748B] mb-1">Scenario Type</label>
              <select value={disType} onChange={(e) => setDisType(e.target.value)} className="w-full bg-[#0B1220] border border-slate-800 rounded px-2.5 py-2 text-[#F8FAFC]">
                {disData.templates.map((t) => (
                  <option key={t.id} value={t.id}>{t.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase text-[#64748B] mb-1">Severity</label>
              <select value={disSev} onChange={(e) => setDisSev(e.target.value)} className="w-full bg-[#0B1220] border border-slate-800 rounded px-2.5 py-2 text-[#F8FAFC]">
                <option value="moderate">Moderate</option>
                <option value="high">High</option>
                <option value="severe">Severe</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase text-[#64748B] mb-1">Facility</label>
              <select value={disFactory} onChange={(e) => setDisFactory(e.target.value)} className="w-full bg-[#0B1220] border border-slate-800 rounded px-2.5 py-2 text-[#F8FAFC]">
                {(data?.factories || []).map((f) => (
                  <option key={f.factory_id} value={f.factory_id}>{f.factory_id} · {f.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase text-[#64748B] mb-1">Affected Zone</label>
              <input value={disZone} onChange={(e) => setDisZone(e.target.value)} className="w-full bg-[#0B1220] border border-slate-800 rounded px-2.5 py-2 text-[#F8FAFC]" />
            </div>
            <button type="submit" className="py-2 px-4 rounded bg-[#EF4444] text-white font-bold cursor-pointer hover:opacity-90">
              Run SIMULATED Drill
            </button>
          </form>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {disData.runs.length === 0 ? (
              <div className="lg:col-span-2 bg-[#0F192B] border border-slate-800 rounded-lg p-6 text-center text-xs text-[#94A3B8]">
                No emergency drills recorded yet. Launch a strictly <span className="text-[#F59E0B] font-mono">SIMULATED</span> scenario above to calculate hazard radius, evacuation ETA, and recovery playbook.
              </div>
            ) : (
              disData.runs.map((run) => (
                <div key={run.run_id} className="bg-[#0F192B] border border-slate-800 rounded-lg p-4 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#EF4444]/15 border border-[#EF4444]/40 text-[#EF4444] mr-2">
                        SIMULATED
                      </span>
                      <span className="font-mono text-[#00C8E8]">{run.run_id}</span>
                      <h3 className="text-sm font-bold text-[#F8FAFC] mt-1">{run.title}</h3>
                    </div>
                    <span className="text-[11px] font-mono text-[#94A3B8]">{run.affected_zone}</span>
                  </div>
                  <div className="grid grid-cols-4 gap-2 font-mono text-center">
                    <div className="bg-[#0B1220] p-2 rounded">
                      <div className="text-[9px] text-[#64748B]">RADIUS</div>
                      <div className="text-[#EF4444] font-bold">{run.hazard_radius_m}m</div>
                    </div>
                    <div className="bg-[#0B1220] p-2 rounded">
                      <div className="text-[9px] text-[#64748B]">EVAC ETA</div>
                      <div className="text-[#F59E0B] font-bold">{run.est_evacuation_sec}s</div>
                    </div>
                    <div className="bg-[#0B1220] p-2 rounded">
                      <div className="text-[9px] text-[#64748B]">DOWNTIME</div>
                      <div className="text-[#00C8E8] font-bold">{run.est_downtime_hrs}h</div>
                    </div>
                    <div className="bg-[#0B1220] p-2 rounded">
                      <div className="text-[9px] text-[#64748B]">EXPOSED</div>
                      <div className="text-[#F8FAFC] font-bold">~{run.exposed_workers_est}</div>
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-mono uppercase text-[#64748B] mb-1">Response Steps</div>
                    <ol className="list-decimal list-inside space-y-0.5 text-[#CBD5E1]">
                      {run.response_steps.map((s, i) => <li key={i}>{s}</li>)}
                    </ol>
                  </div>
                  <div className="text-[11px] text-[#94A3B8]">
                    <strong className="text-[#F8FAFC]">Resources:</strong> {run.required_resources.join(' · ')}
                  </div>
                  <div className="text-[11px] text-[#22C55E] pt-1 border-t border-slate-800">
                    <strong>Recovery:</strong> {run.recovery_plan}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODULE 16: INDUSTRIAL FINANCIAL INTELLIGENCE                      */}
      {/* ================================================================= */}
      {moduleTab === 'financial_intel' && finData && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#172437] border border-[#00C8E8]/30 rounded-lg p-3 text-xs">
            <span className="text-[#CBD5E1]">
              <strong className="text-[#F8FAFC]">Financial Safeguard:</strong> {finData.disclaimer}
            </span>
            <a
              href={finExportUrl}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#22C55E] text-[#0B1220] font-bold hover:opacity-90 shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Download Financial Excel
            </a>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
            {[
              { label: 'Total Budget', value: `$${finData.summary.total_budget_usd.toLocaleString()}`, color: 'text-[#00C8E8]' },
              { label: 'Actual Spend', value: `$${finData.summary.actual_spend_usd.toLocaleString()}`, color: 'text-[#F8FAFC]' },
              { label: 'Downtime Loss Est.', value: `$${finData.summary.downtime_loss_est_usd.toLocaleString()}`, color: 'text-[#EF4444]' },
              { label: 'Budget Variance', value: `$${finData.summary.variance_usd.toLocaleString()}`, color: finData.summary.variance_usd >= 0 ? 'text-[#22C55E]' : 'text-[#EF4444]' },
              { label: 'Avoided Savings Est.', value: `$${finData.summary.verified_avoided_downtime_savings_est_usd.toLocaleString()}`, color: 'text-[#22C55E]' },
              { label: 'Est. ROI %', value: `${finData.summary.est_roi_pct}%`, color: 'text-[#00C8E8]' },
            ].map((k) => (
              <div key={k.label} className="bg-[#0F192B] border border-slate-800 rounded-lg p-3">
                <div className="text-[10px] font-mono uppercase text-[#64748B]">{k.label}</div>
                <div className={`text-lg font-bold font-mono mt-1 tabular-nums ${k.color}`}>{k.value}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
            {/* Multi-factory comparison */}
            <div className="xl:col-span-2 bg-[#0F192B] border border-slate-800 rounded-lg overflow-x-auto">
              <div className="px-4 py-3 border-b border-slate-800 text-sm font-bold text-[#F8FAFC]">Multi-Factory Cost & Variance Comparison</div>
              <table className="w-full text-xs">
                <thead className="bg-[#0B1220] text-[#64748B] font-mono text-[10px] uppercase">
                  <tr>
                    <th className="text-left px-3 py-2">Factory</th>
                    <th className="text-right px-3 py-2">Budget</th>
                    <th className="text-right px-3 py-2">Actual Spend</th>
                    <th className="text-right px-3 py-2">Downtime Loss</th>
                    <th className="text-right px-3 py-2">Variance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 font-mono">
                  {finData.factory_comparison.map((f) => (
                    <tr key={f.factory_id}>
                      <td className="px-3 py-2 font-sans text-[#F8FAFC]">{f.factory_id} · {f.name}</td>
                      <td className="px-3 py-2 text-right">${f.budget_usd.toLocaleString()}</td>
                      <td className="px-3 py-2 text-right">${f.actual_spend_usd.toLocaleString()}</td>
                      <td className="px-3 py-2 text-right text-[#EF4444]">${f.downtime_loss_est_usd.toLocaleString()}</td>
                      <td className={`px-3 py-2 text-right ${f.variance_usd >= 0 ? 'text-[#22C55E]' : 'text-[#EF4444]'}`}>${f.variance_usd.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Add Financial Entry */}
            <form onSubmit={handleAddFinancialEntry} className="bg-[#0F192B] border border-slate-800 rounded-lg p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#F8FAFC] flex items-center gap-1.5">
                  <Plus className="w-4 h-4 text-[#00C8E8]" /> Record Cost Entry
                </h3>
                <span className="text-[10px] font-mono text-[#F59E0B]">pending_approval</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select value={finFactory} onChange={(e) => setFinFactory(e.target.value)} className="bg-[#0B1220] border border-slate-800 rounded px-2 py-1.5 text-[#F8FAFC]">
                  {(data?.factories || []).map((f) => (
                    <option key={f.factory_id} value={f.factory_id}>{f.factory_id}</option>
                  ))}
                </select>
                <select value={finMachine} onChange={(e) => setFinMachine(e.target.value)} className="bg-[#0B1220] border border-slate-800 rounded px-2 py-1.5 text-[#F8FAFC]">
                  <option value="">Plant-level</option>
                  {(data?.machines || []).slice(0, 12).map((m) => (
                    <option key={m.machine_id} value={m.machine_id}>{m.machine_id}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select value={finType} onChange={(e) => setFinType(e.target.value)} className="bg-[#0B1220] border border-slate-800 rounded px-2 py-1.5 text-[#F8FAFC]">
                  {['maintenance_spend', 'spare_parts', 'operating_cost', 'energy_cost', 'downtime_loss', 'depreciation', 'budget'].map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
                <input required type="number" min={1} step="0.01" value={finAmount} onChange={(e) => setFinAmount(e.target.value)} placeholder="USD Amount" className="bg-[#0B1220] border border-slate-800 rounded px-2.5 py-1.5 text-[#F8FAFC] font-mono" />
              </div>
              <select value={finProvenance} onChange={(e) => setFinProvenance(e.target.value as 'MANUAL_ENTRY' | 'CALCULATED_ESTIMATE')} className="w-full bg-[#0B1220] border border-slate-800 rounded px-2 py-1.5 text-[#F8FAFC]">
                <option value="MANUAL_ENTRY">MANUAL_ENTRY (Verified invoice/record)</option>
                <option value="CALCULATED_ESTIMATE">CALCULATED_ESTIMATE (Modelled)</option>
              </select>
              <input required value={finDesc} onChange={(e) => setFinDesc(e.target.value)} placeholder="Description" className="w-full bg-[#0B1220] border border-slate-800 rounded px-2.5 py-1.5 text-[#F8FAFC]" />
              <button type="submit" className="w-full py-2 rounded bg-[#00C8E8] text-[#0B1220] font-bold cursor-pointer">
                Submit Pending Entry
              </button>
            </form>
          </div>

          {/* Repair vs Replace */}
          <div className="bg-[#0F192B] border border-slate-800 rounded-lg overflow-x-auto">
            <div className="px-4 py-3 border-b border-slate-800 text-sm font-bold text-[#F8FAFC]">Repair vs Replace Decision Matrix (Estimated)</div>
            <table className="w-full text-xs">
              <thead className="bg-[#0B1220] text-[#64748B] font-mono text-[10px] uppercase">
                <tr>
                  <th className="text-left px-3 py-2">Asset</th>
                  <th className="text-left px-3 py-2">Health</th>
                  <th className="text-right px-3 py-2">Est. Repair</th>
                  <th className="text-right px-3 py-2">Est. Replace</th>
                  <th className="text-left px-3 py-2">Recommendation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {finData.repair_vs_replace.map((r) => (
                  <tr key={r.machine_id}>
                    <td className="px-3 py-2"><span className="font-mono text-[#00C8E8] mr-2">{r.machine_id}</span>{r.name}</td>
                    <td className="px-3 py-2 font-mono">{r.health_score}%</td>
                    <td className="px-3 py-2 text-right font-mono">${r.est_repair_usd.toLocaleString()}</td>
                    <td className="px-3 py-2 text-right font-mono">${r.est_replace_usd.toLocaleString()}</td>
                    <td className="px-3 py-2">
                      <span className={`px-2 py-0.5 rounded border font-mono text-[10px] ${r.recommendation === 'EVALUATE_REPLACEMENT' ? SEV_STYLE.high : SEV_STYLE.nominal}`}>
                        {r.recommendation}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Ledger */}
          <div className="bg-[#0F192B] border border-slate-800 rounded-lg overflow-x-auto">
            <div className="px-4 py-3 border-b border-slate-800 text-sm font-bold text-[#F8FAFC]">Financial Entries Ledger</div>
            <table className="w-full text-xs">
              <thead className="bg-[#0B1220] text-[#64748B] font-mono text-[10px] uppercase">
                <tr>
                  <th className="text-left px-3 py-2">ID</th>
                  <th className="text-left px-3 py-2">Type</th>
                  <th className="text-right px-3 py-2">Amount</th>
                  <th className="text-left px-3 py-2">Provenance</th>
                  <th className="text-left px-3 py-2">Status</th>
                  <th className="text-left px-3 py-2">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {finData.entries.map((e) => (
                  <tr key={e.entry_id}>
                    <td className="px-3 py-2 font-mono text-[#00C8E8]">{e.entry_id}</td>
                    <td className="px-3 py-2 font-mono">{e.entry_type}</td>
                    <td className="px-3 py-2 text-right font-mono">${e.amount_usd.toLocaleString()}</td>
                    <td className="px-3 py-2 font-mono text-[10px] text-[#F59E0B]">{e.provenance}</td>
                    <td className="px-3 py-2 font-mono text-[10px] uppercase text-[#94A3B8]">{e.approval_status}</td>
                    <td className="px-3 py-2 text-[#CBD5E1]">{e.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODULE 17: UNIVERSAL INDUSTRIAL KNOWLEDGE GRAPH                   */}
      {/* ================================================================= */}
      {moduleTab === 'knowledge_graph_uni' && (
        <div className="space-y-5">
          {/* Natural-Language Reasoning Query Panel */}
          <div className="bg-[#0F192B] border border-[#00C8E8]/40 rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#F8FAFC] flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#00C8E8]" />
                Natural-Language Knowledge Graph Reasoning
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {[
                  'why did the machine fail?',
                  'which spare parts are compatible?',
                  'who is a qualified technician?',
                  'what is the financial impact?',
                ].map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={(e) => void handleQueryKg(e, prompt)}
                    className="px-2 py-1 rounded bg-[#0B1220] border border-slate-700 text-[10px] font-mono text-[#00C8E8] hover:border-[#00C8E8] cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
            <form onSubmit={(e) => void handleQueryKg(e)} className="flex gap-2">
              <input
                value={kgQuestion}
                onChange={(e) => setKgQuestion(e.target.value)}
                placeholder="Ask across factories, machines, SCADA, incidents, spare parts, suppliers, technicians, and finance..."
                className="flex-1 bg-[#0B1220] border border-slate-700 rounded px-3 py-2 text-xs text-[#F8FAFC]"
              />
              <button
                type="submit"
                disabled={kgQueryLoading}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-[#00C8E8] text-[#0B1220] text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                {kgQueryLoading ? 'Reasoning...' : 'Query Graph'}
              </button>
            </form>
            {kgQueryResult && (
              <div className="bg-[#0B1220] border border-slate-800 rounded p-3.5 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#F8FAFC]">{kgQueryResult.answer}</span>
                  <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#22C55E]/15 border border-[#22C55E]/40 text-[#22C55E] shrink-0">
                    CONF {kgQueryResult.confidence_pct}%
                  </span>
                </div>
                {kgQueryResult.supporting_evidence.length > 0 && (
                  <div className="text-[#CBD5E1]">
                    <strong className="text-[#94A3B8]">Evidence:</strong> {kgQueryResult.supporting_evidence.join(' · ')}
                  </div>
                )}
                <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-[#64748B] pt-1 border-t border-slate-800">
                  <span>Sources: {kgQueryResult.source_records.join(', ') || 'N/A'}</span>
                  <span>Gap Note: {kgQueryResult.missing_information}</span>
                  <span>{new Date(kgQueryResult.timestamp).toLocaleTimeString()}</span>
                </div>
              </div>
            )}
          </div>

          {/* Filter Bar */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={kgType}
              onChange={(e) => setKgType(e.target.value)}
              className="bg-[#0F192B] border border-slate-700 rounded px-2.5 py-1.5 text-[#F8FAFC]"
            >
              <option value="ALL">All Entity Types</option>
              {Object.keys(KG_TYPE_COLORS).map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 top-2" />
              <input
                value={kgSearch}
                onChange={(e) => setKgSearch(e.target.value)}
                placeholder="Search node label or ID..."
                className="w-full bg-[#0F192B] border border-slate-700 rounded pl-8 pr-3 py-1.5 text-[#F8FAFC]"
              />
            </div>
            <button
              onClick={() => void loadModule('knowledge_graph_uni')}
              className="px-3 py-1.5 rounded bg-[#172437] border border-[#00C8E8]/50 text-[#00C8E8] font-mono cursor-pointer"
            >
              Apply Filter
            </button>
            {kgData && (
              <span className="font-mono text-[11px] text-[#94A3B8]">
                Showing {kgData.stats.visible_nodes}/{kgData.stats.total_nodes} nodes · {kgData.stats.visible_edges}/{kgData.stats.total_edges} edges
              </span>
            )}
          </div>

          {/* Interactive SVG Graph + Node Inspector */}
          <div className="grid grid-cols-1 xl:grid-cols-4 gap-4">
            <div className="xl:col-span-3 bg-[#0F192B] border border-slate-800 rounded-lg p-3 overflow-hidden">
              <svg viewBox="0 0 1000 550" className="w-full h-[440px] bg-[#0B1220] rounded border border-slate-800">
                {(kgData?.edges || []).map((e, idx) => {
                  const p1 = kgLayout.get(e.from);
                  const p2 = kgLayout.get(e.to);
                  if (!p1 || !p2) return null;
                  const hi = selectedKgNodeId === e.from || selectedKgNodeId === e.to;
                  return (
                    <line
                      key={idx}
                      x1={p1.x}
                      y1={p1.y}
                      x2={p2.x}
                      y2={p2.y}
                      stroke={hi ? '#00C8E8' : '#334155'}
                      strokeOpacity={hi ? 0.95 : 0.45}
                      strokeWidth={hi ? 2 : 1}
                    />
                  );
                })}
                {(kgData?.nodes || []).map((n) => {
                  const p = kgLayout.get(n.id);
                  if (!p) return null;
                  const col = KG_TYPE_COLORS[n.type] || '#94A3B8';
                  const active = selectedKgNodeId === n.id;
                  return (
                    <g
                      key={n.id}
                      onClick={() => setSelectedKgNodeId(n.id)}
                      className="cursor-pointer"
                    >
                      <circle
                        cx={p.x}
                        cy={p.y}
                        r={active ? 14 : 9}
                        fill={col}
                        fillOpacity={active ? 0.35 : 0.2}
                        stroke={col}
                        strokeWidth={active ? 2.5 : 1.5}
                      />
                      <circle cx={p.x} cy={p.y} r={4} fill={col} />
                      <text
                        x={p.x}
                        y={p.y + 19}
                        textAnchor="middle"
                        fill={active ? '#F8FAFC' : '#94A3B8'}
                        fontSize="8.5"
                        fontFamily="monospace"
                      >
                        {n.id.split(':')[1] || n.id}
                      </text>
                    </g>
                  );
                })}
              </svg>
              <div className="flex flex-wrap gap-3 mt-2.5 text-[10px] font-mono text-[#94A3B8]">
                {(Object.entries(KG_TYPE_COLORS) as Array<[KgNode['type'], string]>).map(([t, col]) => (
                  <span key={t} className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: col }} />
                    {t}
                  </span>
                ))}
              </div>
            </div>

            <div className="bg-[#0F192B] border border-slate-800 rounded-lg p-4 space-y-3 text-xs">
              <h3 className="text-sm font-bold text-[#F8FAFC]">Node Inspector</h3>
              {!selectedKgNode ? (
                <div className="text-[#94A3B8]">Click any node in the Knowledge Graph canvas to inspect its entity attributes and connected relationships.</div>
              ) : (
                <div className="space-y-3">
                  <div className="bg-[#0B1220] border border-slate-800 rounded p-3 space-y-1">
                    <div className="font-mono text-[10px] uppercase" style={{ color: KG_TYPE_COLORS[selectedKgNode.type] }}>
                      {selectedKgNode.type}
                    </div>
                    <div className="font-mono text-[#00C8E8]">{selectedKgNode.id}</div>
                    <div className="font-semibold text-[#F8FAFC]">{selectedKgNode.label}</div>
                    {selectedKgNode.status && (
                      <div className="text-[11px] font-mono text-[#94A3B8]">Status: {selectedKgNode.status}</div>
                    )}
                  </div>
                  <div className="space-y-1.5 max-h-72 overflow-y-auto">
                    <div className="text-[10px] font-mono uppercase text-[#64748B]">
                      Connected Edges ({connectedKgEdges.length})
                    </div>
                    {connectedKgEdges.map((e, i) => (
                      <div key={i} className="bg-[#0B1220] border border-slate-800 rounded p-2 font-mono text-[10px]">
                        <div className="text-[#F59E0B]">{e.relation}</div>
                        <div className="text-[#CBD5E1]">{e.from} → {e.to}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
