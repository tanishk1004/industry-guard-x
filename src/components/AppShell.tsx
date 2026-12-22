import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  Bot,
  Box,
  Compass,
  Cpu,
  Database,
  Eye,
  FileArchive,
  FileText,
  FlaskConical,
  GitFork,
  Globe,
  GraduationCap,
  Layers,
  LayoutDashboard,
  Lock,
  Menu,
  Mic,
  Radio,
  Search,
  Settings,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { WorkspaceId } from '../types/app';
import { VoiceAssistantWidget } from './VoiceAssistantWidget';

interface NavGroup {
  title: string;
  items: Array<{ id: WorkspaceId; label: string; icon: React.FC<{ className?: string }> }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: 'Operations & Monitoring',
    items: [
      { id: 'dashboard', label: 'Executive Dashboard', icon: LayoutDashboard },
      { id: 'factory_monitor', label: 'Factory Monitor', icon: Activity },
      { id: 'machines', label: 'Machine Management', icon: Cpu },
      { id: 'machine_catalogue', label: 'Universal Machines (25)', icon: Box },
      { id: 'component_library', label: 'Component Library', icon: Layers },
      { id: 'sensor_monitoring', label: 'Live Sensor Monitoring', icon: Radio },
    ],
  },
  {
    title: 'Multimodal & Agentic AI',
    items: [
      { id: 'multimodal_lab', label: 'Multimodal Lab', icon: Eye },
      { id: 'agents', label: 'AI Agent Center', icon: Bot },
      { id: 'incidents', label: 'Incident Center', icon: AlertTriangle },
      { id: 'predictive', label: 'Predictive Maintenance', icon: BarChart3 },
      { id: 'model_training', label: 'Model Training Centre', icon: Sparkles },
      { id: 'copilot', label: 'Explainable Copilot', icon: Sparkles },
      { id: 'phase2_ai', label: 'Phase 2 AI Suite', icon: Bot },
    ],
  },
  {
    title: '3D Twin, X-Ray & XR',
    items: [
      { id: 'digital_twin', label: 'Industrial Digital Twin', icon: Box },
      { id: 'explorer_3d', label: '3D Machine Explorer', icon: Compass },
      { id: 'failure_xray', label: 'AI Failure X-Ray Mode', icon: Layers },
      { id: 'knowledge_graph', label: 'Component Knowledge Graph', icon: GitFork },
      { id: 'testing_lab', label: 'Universal Testing Lab', icon: FlaskConical },
      { id: 'fault_studio', label: 'Fault Studio & Test Runner', icon: AlertTriangle },
      { id: 'ar_inspection', label: 'AR Machine Inspection', icon: Smartphone },
      { id: 'vr_factory', label: 'VR Factory Experience', icon: ShieldCheck },
      { id: 'simulation_lab', label: 'Failure Simulation Lab', icon: FlaskConical },
      { id: 'training', label: 'Maintenance Training', icon: GraduationCap },
      { id: 'phase2_ops', label: 'Factory, Physics & Passport', icon: Globe },
    ],
  },
  {
    title: 'Governance & 28 Datasets',
    items: [
      { id: 'dataset_sources', label: '28 Dataset Sources', icon: Globe },
      { id: 'dataset_extraction', label: 'Extraction Centre', icon: FileArchive },
      { id: 'datasets', label: 'Dataset Catalogue', icon: Database },
      { id: 'maintenance', label: 'Maintenance Mgmt', icon: Wrench },
      { id: 'reports', label: 'Reports & Analytics', icon: FileText },
      { id: 'access_management', label: 'User & Access Mgmt', icon: Users },
      { id: 'settings', label: 'Settings & Audit', icon: Settings },
    ],
  },
];

const FULL_WIDTH_SPATIAL_VIEWS: Set<WorkspaceId> = new Set([
  'digital_twin',
  'explorer_3d',
  'failure_xray',
  'ar_inspection',
  'vr_factory',
  'training',
]);

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    workspace,
    setWorkspace,
    selectedFactoryId,
    setSelectedFactoryId,
    selectedMachineId,
    searchQuery,
    setSearchQuery,
    soundEnabled,
    setSoundEnabled,
    voiceAlertReadout,
    setVoiceAlertReadout,
    voiceDockOpen,
    setVoiceDockOpen,
    testAlertSound,
    data,
    wsConnected,
    authStatus,
    setAuthModalOpen,
    toasts,
    dismissToast,
  } = useApp();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [clock, setClock] = useState(() => new Date().toLocaleTimeString());

  useEffect(() => {
    const id = window.setInterval(() => setClock(new Date().toLocaleTimeString()), 1000);
    return () => clearInterval(id);
  }, []);

  const selectedMachine = (data?.machines || []).find((m) => m.machine_id === selectedMachineId) || data?.machines?.[0];
  const showRightContext = !FULL_WIDTH_SPATIAL_VIEWS.has(workspace) && workspace !== 'dashboard';

  return (
    <div className="min-h-screen bg-[#0B1220] text-[#F8FAFC] flex">
      {/* Left Sidebar (Desktop) */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-[#0F192B] border-r border-slate-800/80 flex flex-col transition-transform lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="p-4 border-b border-slate-800/80 flex items-center justify-between">
          <div>
            <div className="text-sm font-bold tracking-wide text-[#F8FAFC] flex items-center gap-2">
              <span className="w-2 h-2 rounded-sm bg-[#00C8E8] inline-block" />
              INDUSTRIAL-GUARD X
            </div>
            <div className="text-[10px] font-mono text-[#94A3B8] mt-0.5">Detect. Understand. Visualize. Prevent.</div>
          </div>
          <button onClick={() => setMobileMenuOpen(false)} className="lg:hidden text-[#94A3B8] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Factory Selector */}
        <div className="px-3 py-2.5 border-b border-slate-800/60">
          <label className="block text-[10px] font-mono uppercase text-[#64748B] mb-1">Active Facility</label>
          <select
            value={selectedFactoryId}
            onChange={(e) => setSelectedFactoryId(e.target.value)}
            className="w-full bg-[#0B1220] border border-slate-800 rounded px-2.5 py-1.5 text-xs text-[#F8FAFC]"
          >
            <option value="ALL">All Facilities (Global)</option>
            {(data?.factories || []).map((f) => (
              <option key={f.factory_id} value={f.factory_id}>
                {f.factory_id} · {f.name}
              </option>
            ))}
          </select>
        </div>

        {/* Grouped Navigation for all 19 Workspaces */}
        <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
          {NAV_GROUPS.map((group) => (
            <div key={group.title}>
              <div className="px-2 text-[10px] font-mono uppercase tracking-wider text-[#64748B] mb-1.5">{group.title}</div>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = workspace === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        setWorkspace(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-xs font-medium transition cursor-pointer ${
                        active
                          ? 'bg-[#00C8E8]/15 text-[#00C8E8] border border-[#00C8E8]/40'
                          : 'text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#172437]/70 border border-transparent'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Bottom Auth & Health */}
        <div className="p-3 border-t border-slate-800/80 text-xs space-y-2">
          <div className="flex items-center justify-between text-[11px] font-mono">
            <span className="text-[#94A3B8]">Telemetry Stream</span>
            <span className={wsConnected ? 'text-[#22C55E]' : 'text-[#F59E0B]'}>
              {wsConnected ? 'WS CONNECTED' : 'RECONNECTING'}
            </span>
          </div>
          <button
            onClick={() => setAuthModalOpen(true)}
            className="w-full flex items-center justify-between px-2.5 py-2 rounded bg-[#0B1220] border border-slate-800 hover:border-[#00C8E8] transition cursor-pointer"
          >
            <span className="truncate text-[#F8FAFC] font-medium">
              {authStatus?.authenticated && authStatus.user
                ? `${authStatus.user.auth_provider === 'gmail' ? '[GMAIL] ' : ''}${authStatus.user.name} (${authStatus.user.role})`
                : authStatus?.admin_configured
                  ? 'Sign In (Gmail / Local)'
                  : 'Claim First-Run Admin'}
            </span>
            <Lock className="w-3.5 h-3.5 text-[#00C8E8] shrink-0" />
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="h-14 border-b border-slate-800/80 bg-[#0F192B]/90 px-4 flex items-center justify-between gap-3 sticky top-0 z-30">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button onClick={() => setMobileMenuOpen(true)} className="lg:hidden text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer">
              <Menu className="w-5 h-5" />
            </button>
            <div className="relative max-w-md w-full hidden sm:block">
              <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-2.5" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter machines by ID or asset name..."
                className="w-full bg-[#0B1220] border border-slate-800 rounded-md pl-8 pr-3 py-1.5 text-xs text-[#F8FAFC]"
              />
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs">
            <span className="hidden md:inline font-mono text-[11px] text-[#94A3B8] tabular-nums">{clock}</span>
            <span className={`font-mono text-[11px] ${wsConnected ? 'text-[#22C55E]' : 'text-[#F59E0B]'}`}>
              {wsConnected ? 'LIVE WS' : 'OFFLINE'}
            </span>

            <button
              onClick={() => setVoiceDockOpen(!voiceDockOpen)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border cursor-pointer text-[11px] font-medium ${
                voiceDockOpen
                  ? 'bg-[#00C8E8] text-[#0B1220] border-[#00C8E8]'
                  : 'bg-[#0B1220] border-slate-800 text-[#00C8E8] hover:border-[#00C8E8]'
              }`}
              title="Toggle AI Voice Assistant"
            >
              <Mic className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">AI Voice</span>
            </button>

            <button
              onClick={() => setSoundEnabled(!soundEnabled)}
              className={`p-1.5 rounded bg-[#0B1220] border cursor-pointer ${
                soundEnabled ? 'border-[#00C8E8]/50 text-[#00C8E8]' : 'border-slate-800 text-[#64748B]'
              }`}
              title={soundEnabled ? 'Mute Alert Sounds' : 'Enable Alert Sounds'}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>

            <div className="relative">
              <button
                onClick={() => setNotifOpen((v) => !v)}
                className="p-1.5 rounded bg-[#0B1220] border border-slate-800 text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer relative"
                title="Incident Notifications & Sound Alerts"
              >
                <Bell className="w-4 h-4" />
                {(data?.notifications || []).length > 0 && (
                  <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-[#F59E0B]" />
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-[#172437] border border-slate-700 rounded-lg shadow-xl p-3 z-50 space-y-2.5 max-h-96 overflow-y-auto">
                  <div className="flex items-center justify-between text-xs font-semibold text-[#F8FAFC] border-b border-slate-800 pb-1.5">
                    <span>Alert Notifications & Audio</span>
                    <button onClick={() => setNotifOpen(false)} className="text-[#94A3B8] cursor-pointer">
                      Close
                    </button>
                  </div>

                  <div className="bg-[#0B1220] border border-slate-800 rounded p-2 space-y-2 text-[11px]">
                    <div className="flex items-center justify-between">
                      <span className="text-[#CBD5E1]">Sound Alerts</span>
                      <button
                        onClick={() => setSoundEnabled(!soundEnabled)}
                        className={`px-2 py-0.5 rounded font-mono cursor-pointer ${
                          soundEnabled ? 'bg-[#22C55E]/20 text-[#22C55E]' : 'bg-slate-800 text-[#94A3B8]'
                        }`}
                      >
                        {soundEnabled ? 'ENABLED' : 'MUTED'}
                      </button>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#CBD5E1]">Spoken Voice Readout</span>
                      <button
                        onClick={() => setVoiceAlertReadout(!voiceAlertReadout)}
                        className={`px-2 py-0.5 rounded font-mono cursor-pointer ${
                          voiceAlertReadout ? 'bg-[#00C8E8]/20 text-[#00C8E8]' : 'bg-slate-800 text-[#94A3B8]'
                        }`}
                      >
                        {voiceAlertReadout ? 'ON' : 'OFF'}
                      </button>
                    </div>
                    <div className="flex gap-1.5 pt-0.5">
                      <button
                        onClick={() => testAlertSound('warning')}
                        className="flex-1 py-1 rounded bg-[#172437] border border-slate-700 text-[#F59E0B] hover:border-[#F59E0B] cursor-pointer text-[10px] font-mono"
                      >
                        Test Warning Chime
                      </button>
                      <button
                        onClick={() => testAlertSound('error')}
                        className="flex-1 py-1 rounded bg-[#172437] border border-slate-700 text-[#EF4444] hover:border-[#EF4444] cursor-pointer text-[10px] font-mono"
                      >
                        Test Critical Alarm
                      </button>
                    </div>
                  </div>

                  {(data?.notifications || []).slice(0, 6).map((n) => (
                    <div key={n.notification_id} className="bg-[#0B1220] border border-slate-800 rounded p-2 text-[11px]">
                      <div className="font-semibold text-[#F8FAFC]">{n.title}</div>
                      <div className="text-[#94A3B8] mt-0.5">{n.message}</div>
                    </div>
                  ))}
                  {(data?.notifications || []).length === 0 && (
                    <div className="text-xs text-[#94A3B8] py-4 text-center">No active notifications.</div>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Body + Optional Right Machine Context Drawer */}
        <div className="flex-1 flex min-w-0">
          <main className="flex-1 p-4 sm:p-6 overflow-x-hidden min-w-0">{children}</main>

          {showRightContext && selectedMachine && (
            <aside className="hidden 2xl:block w-72 border-l border-slate-800/80 bg-[#0F192B]/60 p-4 space-y-4 shrink-0">
              <div className="text-[10px] font-mono uppercase text-[#64748B]">Focused Asset Context</div>
              <div className="bg-[#172437] border border-slate-800 rounded-lg p-3 space-y-2 text-xs">
                <div className="font-mono text-[#00C8E8]">{selectedMachine.machine_id}</div>
                <div className="font-bold text-[#F8FAFC]">{selectedMachine.name}</div>
                <div className="grid grid-cols-2 gap-2 pt-1 font-mono text-[11px]">
                  <div>
                    <div className="text-[#64748B]">HEALTH</div>
                    <div className="text-[#F8FAFC] font-bold">{selectedMachine.health_score.toFixed(1)}%</div>
                  </div>
                  <div>
                    <div className="text-[#64748B]">TEMP</div>
                    <div className="text-[#F8FAFC] font-bold">{selectedMachine.temperature.toFixed(1)}°C</div>
                  </div>
                  <div>
                    <div className="text-[#64748B]">VIB</div>
                    <div className="text-[#F8FAFC] font-bold">{selectedMachine.vibration.toFixed(2)}</div>
                  </div>
                  <div>
                    <div className="text-[#64748B]">STATE</div>
                    <div className="text-[#00C8E8] uppercase">{selectedMachine.operational_state}</div>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5 text-xs">
                <div className="text-[10px] font-mono uppercase text-[#64748B]">Quick Jump</div>
                <button
                  onClick={() => setWorkspace('failure_xray')}
                  className="w-full text-left px-3 py-2 rounded bg-[#172437] border border-slate-800 text-[#00C8E8] hover:border-[#00C8E8] cursor-pointer"
                >
                  AI Failure X-Ray Mode →
                </button>
                <button
                  onClick={() => setWorkspace('multimodal_lab')}
                  className="w-full text-left px-3 py-2 rounded bg-[#172437] border border-slate-800 text-[#CBD5E1] hover:border-slate-600 cursor-pointer"
                >
                  Upload Multimodal Evidence →
                </button>
                <button
                  onClick={() => setWorkspace('copilot')}
                  className="w-full text-left px-3 py-2 rounded bg-[#172437] border border-slate-800 text-[#CBD5E1] hover:border-slate-600 cursor-pointer"
                >
                  Ask Explainable Copilot →
                </button>
              </div>
            </aside>
          )}
        </div>
      </div>

      {/* Toast Stack */}
      <div className="fixed top-16 right-4 z-50 space-y-2 max-w-sm">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`p-3 rounded-lg border shadow-xl text-xs flex items-start justify-between gap-3 bg-[#172437] ${
              t.type === 'error'
                ? 'border-[#EF4444]'
                : t.type === 'warning'
                  ? 'border-[#F59E0B]'
                  : t.type === 'success'
                    ? 'border-[#22C55E]'
                    : 'border-[#00C8E8]'
            }`}
          >
            <div>
              <div className="font-bold text-[#F8FAFC]">{t.title}</div>
              <div className="text-[#CBD5E1] mt-0.5">{t.message}</div>
            </div>
            <button onClick={() => dismissToast(t.id)} className="text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>

      {/* Global AI Voice Assistant Dock */}
      <VoiceAssistantWidget />
    </div>
  );
};
