import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  AgentExecutionRecord,
  AgentMessageRecord,
  AuthStatus,
  CADModelRecord,
  DatasetExtractionJobRecord,
  DatasetFileRecord,
  DatasetRecord,
  DatasetSampleRecord,
  DatasetSourceRecord,
  EvidenceRecord,
  FactoryRecord,
  FailureSimulation3DRecord,
  FaultCatalogItem,
  FaultDiagnosisRecord,
  FaultInjectionResult,
  IncidentRecord,
  InvestigationRecord,
  Machine3DModelRecord,
  MachineComponentRecord,
  MachineRecord,
  MachineTestReport,
  MaintenanceWorkOrder,
  ModelEvaluationRecord,
  ModelPredictionRecord,
  ModelRegistryRecord,
  ModelTrainingJobRecord,
  NotificationRecord,
  PresenceUser,
  RegistryPluginRecord,
  SensorGatewayRecord,
  SensorReadingRecord,
  SpatialFaultVisualizationRecord,
  ToastMessage,
  VRTrainingScenario,
  VRTrainingSessionRecord,
  WorkspaceId,
} from '../types/app';
import { playAlertSound, speakBrowserVoice, unlockAlertAudio } from '../utils/soundAlerts';

interface BootstrapPayload {
  factories: FactoryRecord[];
  machines: MachineRecord[];
  sensor_readings: SensorReadingRecord[];
  dataset_sources?: DatasetSourceRecord[];
  datasets: DatasetRecord[];
  dataset_files?: DatasetFileRecord[];
  dataset_extraction_jobs?: DatasetExtractionJobRecord[];
  dataset_samples?: DatasetSampleRecord[];
  model_registry: ModelRegistryRecord[];
  model_training_jobs?: ModelTrainingJobRecord[];
  model_evaluations?: ModelEvaluationRecord[];
  model_predictions: ModelPredictionRecord[];
  cad_models?: CADModelRecord[];
  incidents: IncidentRecord[];
  investigations: InvestigationRecord[];
  agent_executions: AgentExecutionRecord[];
  agent_messages: AgentMessageRecord[];
  evidence_records: EvidenceRecord[];
  maintenance_work_orders: MaintenanceWorkOrder[];
  maintenance_history: Array<{
    history_id: string;
    machine_id: string;
    component_id?: string;
    action_taken: string;
    technician: string;
    outcome: string;
    pre_health: number;
    post_health: number;
    performed_at: string;
    simulation_flag: boolean;
  }>;
  notifications: NotificationRecord[];
  reports: Array<{
    report_id: string;
    report_type: string;
    title: string;
    generated_by: string;
    summary: string;
    payload: Record<string, unknown>;
    created_at: string;
  }>;
  simulations: Array<{
    simulation_id: string;
    machine_id: string;
    scenario_type: string;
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
    simulation_flag: boolean;
    created_at: string;
  }>;
  machine_3d_models: Machine3DModelRecord[];
  machine_components: MachineComponentRecord[];
  spatial_fault_visualizations: SpatialFaultVisualizationRecord[];
  vr_training_scenarios: VRTrainingScenario[];
  vr_training_sessions: VRTrainingSessionRecord[];
  ar_inspection_sessions: Array<{
    session_id: string;
    machine_id: string;
    inspection_status: string;
    selected_components: string[];
    inspection_notes: Array<{ note_id: string; component_id?: string; text: string; created_at: string }>;
    evidence_references: string[];
    created_at: string;
  }>;
  failure_simulations: FailureSimulation3DRecord[];
  audit_logs: Array<{
    audit_id: string;
    user_email: string;
    action: string;
    resource_type: string;
    resource_id: string;
    details: string;
    timestamp: string;
  }>;
  universal_machine_types?: Array<{ id: string; label: string; industry: string }>;
  universal_component_categories?: string[];
  sensor_gateways?: SensorGatewayRecord[];
  fault_diagnoses?: FaultDiagnosisRecord[];
  layer_definitions?: Array<{ layer: number; name: string; description: string }>;
  presence_users?: PresenceUser[];
  registry_plugins?: RegistryPluginRecord[];
  fault_catalog?: FaultCatalogItem[];
  fault_injections?: FaultInjectionResult[];
  machine_test_datasets?: Record<string, MachineTestReport[]>;
}

interface AppContextValue {
  workspace: WorkspaceId;
  setWorkspace: (w: WorkspaceId) => void;
  selectedFactoryId: string;
  setSelectedFactoryId: (id: string) => void;
  selectedMachineId: string;
  setSelectedMachineId: (id: string) => void;
  selectedComponentId: string | null;
  setSelectedComponentId: (id: string | null) => void;
  selectedDatasetFilterId: string;
  setSelectedDatasetFilterId: (id: string) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  soundEnabled: boolean;
  setSoundEnabled: (v: boolean) => void;
  voiceAlertReadout: boolean;
  setVoiceAlertReadout: (v: boolean) => void;
  voiceDockOpen: boolean;
  setVoiceDockOpen: (v: boolean) => void;
  testAlertSound: (kind?: ToastMessage['type']) => void;
  data: BootstrapPayload | null;
  loading: boolean;
  wsConnected: boolean;
  authStatus: AuthStatus | null;
  authModalOpen: boolean;
  setAuthModalOpen: (v: boolean) => void;
  setAuthSession: (token: string, user: AuthStatus['user']) => void;
  clearAuthSession: () => void;
  apiFetch: <T = unknown>(url: string, init?: RequestInit) => Promise<T>;
  refreshData: () => Promise<void>;
  toasts: ToastMessage[];
  pushToast: (type: ToastMessage['type'], title: string, message: string) => void;
  dismissToast: (id: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [workspace, setWorkspace] = useState<WorkspaceId>('dashboard');
  const [selectedFactoryId, setSelectedFactoryId] = useState<string>('ALL');
  const [selectedMachineId, setSelectedMachineId] = useState<string>('M001');
  const [selectedComponentId, setSelectedComponentId] = useState<string | null>('CMP-M001-DE-BEARING');
  const [selectedDatasetFilterId, setSelectedDatasetFilterId] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [voiceAlertReadout, setVoiceAlertReadout] = useState<boolean>(false);
  const [voiceDockOpen, setVoiceDockOpen] = useState<boolean>(false);
  const [data, setData] = useState<BootstrapPayload | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [wsConnected, setWsConnected] = useState<boolean>(false);
  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Store Bearer session token strictly in React memory (never localStorage/sessionStorage)
  const tokenRef = useRef<string | null>(null);
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;
  const voiceAlertReadoutRef = useRef(voiceAlertReadout);
  voiceAlertReadoutRef.current = voiceAlertReadout;
  const machineStateMapRef = useRef<Record<string, string>>({});
  const seenNotifIdsRef = useRef<Set<string>>(new Set());
  const initialSyncDoneRef = useRef(false);

  useEffect(() => {
    unlockAlertAudio();
  }, []);

  const pushToast = useCallback((type: ToastMessage['type'], title: string, message: string) => {
    const id = `TST-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    setToasts((prev) => [{ id, type, title, message }, ...prev].slice(0, 4));
    if (soundEnabledRef.current) {
      playAlertSound(type);
      if (voiceAlertReadoutRef.current && (type === 'warning' || type === 'error')) {
        speakBrowserVoice(`${title}. ${message}`);
      }
    }
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5200);
  }, []);

  const testAlertSound = useCallback(
    (kind: ToastMessage['type'] = 'warning') => {
      unlockAlertAudio();
      playAlertSound(kind);
      const id = `TST-${Date.now()}`;
      setToasts((prev) =>
        [
          {
            id,
            type: kind,
            title: kind === 'error' ? 'Critical Alarm Sound Verified' : 'Notification Chime Verified',
            message: 'Audio alerts are active for threshold breaches, incidents, and agent completions.',
          },
          ...prev,
        ].slice(0, 4)
      );
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4000);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const apiFetch = useCallback(async <T = unknown>(url: string, init: RequestInit = {}): Promise<T> => {
    const headers = new Headers(init.headers || {});
    if (tokenRef.current) {
      headers.set('Authorization', `Bearer ${tokenRef.current}`);
    }
    if (!(init.body instanceof FormData) && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    const res = await fetch(url, { ...init, headers });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (res.status === 401) {
        setAuthModalOpen(true);
      }
      throw new Error((json as { error?: string; message?: string }).error || (json as { message?: string }).message || `Request failed (${res.status})`);
    }
    return json as T;
  }, []);

  const refreshAuth = useCallback(async () => {
    try {
      const status = await apiFetch<AuthStatus>('/api/auth/status');
      setAuthStatus(status);
    } catch {
      // ignore initial probe error
    }
  }, [apiFetch]);

  const refreshData = useCallback(async () => {
    try {
      const payload = await apiFetch<BootstrapPayload>('/api/bootstrap');
      payload.machines.forEach((m) => {
        machineStateMapRef.current[m.machine_id] = m.operational_state;
      });
      if (!initialSyncDoneRef.current) {
        payload.notifications.forEach((n) => seenNotifIdsRef.current.add(n.notification_id));
        initialSyncDoneRef.current = true;
      } else {
        const fresh = payload.notifications.filter((n) => !seenNotifIdsRef.current.has(n.notification_id));
        fresh.forEach((n) => seenNotifIdsRef.current.add(n.notification_id));
        if (fresh[0]) {
          const toastKind: ToastMessage['type'] =
            fresh[0].severity === 'critical' ? 'error' : fresh[0].severity === 'warning' ? 'warning' : fresh[0].severity === 'success' ? 'success' : 'info';
          pushToast(toastKind, fresh[0].title, fresh[0].message);
        }
      }
      setData(payload);
    } catch (err) {
      pushToast('error', 'Sync Error', err instanceof Error ? err.message : 'Unable to load platform state.');
    } finally {
      setLoading(false);
    }
  }, [apiFetch, pushToast]);

  const setAuthSession = useCallback((token: string, user: AuthStatus['user']) => {
    tokenRef.current = token;
    setAuthStatus((prev) => ({
      admin_configured: true,
      env_passcode_configured: prev?.env_passcode_configured ?? false,
      authenticated: true,
      user,
      gemini_configured: prev?.gemini_configured ?? false,
      persistence_mode: prev?.persistence_mode ?? 'Indexed Local Document Store',
    }));
    setAuthModalOpen(false);
    refreshAuth();
  }, [refreshAuth]);

  const clearAuthSession = useCallback(async () => {
    try {
      if (tokenRef.current) {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${tokenRef.current}` },
        });
      }
    } finally {
      tokenRef.current = null;
      setAuthStatus((prev) => (prev ? { ...prev, authenticated: false, user: null } : null));
    }
  }, []);

  useEffect(() => {
    refreshAuth();
    refreshData();
  }, [refreshAuth, refreshData]);

  const wsRef = useRef<WebSocket | null>(null);
  const authStatusRef = useRef(authStatus);
  authStatusRef.current = authStatus;
  const workspaceRef = useRef(workspace);
  workspaceRef.current = workspace;
  const machineIdRef = useRef(selectedMachineId);
  machineIdRef.current = selectedMachineId;

  // Send presence updates on auth/workspace/machine changes
  useEffect(() => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(
        JSON.stringify({
          type: 'presence:update',
          user_id: authStatus?.user?.user_id,
          email: authStatus?.user?.email || 'guest@local-viewer',
          name: authStatus?.user?.name || 'Observer Session',
          role: authStatus?.user?.role || 'viewer',
          active_machine_id: selectedMachineId,
          active_workspace: workspace,
        })
      );
    }
  }, [authStatus?.user, selectedMachineId, workspace]);

  // Real WebSocket telemetry & event listener
  useEffect(() => {
    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let alive = true;

    const connect = () => {
      if (!alive) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      ws = new WebSocket(`${proto}//${window.location.host}/ws/telemetry`);
      wsRef.current = ws;
      ws.onopen = () => {
        setWsConnected(true);
        ws?.send(
          JSON.stringify({
            type: 'presence:update',
            user_id: authStatusRef.current?.user?.user_id,
            email: authStatusRef.current?.user?.email || 'guest@local-viewer',
            name: authStatusRef.current?.user?.name || 'Observer Session',
            role: authStatusRef.current?.user?.role || 'viewer',
            active_machine_id: machineIdRef.current,
            active_workspace: workspaceRef.current,
          })
        );
      };
      ws.onclose = () => {
        setWsConnected(false);
        if (alive) {
          reconnectTimer = window.setTimeout(connect, 3500);
        }
      };
      ws.onerror = () => {
        ws?.close();
      };
      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(evt.data) as { event: string; payload: Record<string, unknown> };
          if (msg.event === 'telemetry:tick') {
            const machines = msg.payload.machines as MachineRecord[];
            const newReadings = msg.payload.readings as SensorReadingRecord[];
            machines.forEach((m) => {
              const prevState = machineStateMapRef.current[m.machine_id];
              if (
                prevState &&
                prevState !== m.operational_state &&
                (m.operational_state === 'warning' || m.operational_state === 'critical')
              ) {
                pushToast(
                  m.operational_state === 'critical' ? 'error' : 'warning',
                  `${m.machine_id} ${m.operational_state.toUpperCase()} Alert`,
                  `${m.name}: Health ${m.health_score.toFixed(1)}%, Vib ${m.vibration.toFixed(2)} mm/s, Temp ${m.temperature.toFixed(1)}°C`
                );
              }
              machineStateMapRef.current[m.machine_id] = m.operational_state;
            });
            setData((prev) => {
              if (!prev) return prev;
              const combined = [...prev.sensor_readings, ...newReadings].slice(-220);
              return { ...prev, machines, sensor_readings: combined };
            });
          } else if (msg.event === 'user:presence') {
            const users = (msg.payload.users as PresenceUser[]) || [];
            setData((prev) => (prev ? { ...prev, presence_users: users } : prev));
          } else if (msg.event === 'notification:alert') {
            const notif = msg.payload.notification as NotificationRecord | undefined;
            if (notif && !seenNotifIdsRef.current.has(notif.notification_id)) {
              seenNotifIdsRef.current.add(notif.notification_id);
              const toastKind: ToastMessage['type'] =
                notif.severity === 'critical' ? 'error' : notif.severity === 'warning' ? 'warning' : 'info';
              pushToast(toastKind, notif.title, notif.message);
              if (soundEnabledRef.current) {
                playAlertSound(toastKind);
              }
            }
          } else if (msg.event === 'component:updated' || msg.event === 'machine:updated' || msg.event === 'fault:detected') {
            refreshData();
          } else if (
            msg.event === 'machines:updated' ||
            msg.event === 'investigation:completed' ||
            msg.event === 'incident:updated' ||
            msg.event === 'maintenance:verified'
          ) {
            refreshData();
            if (msg.event === 'investigation:completed' && soundEnabledRef.current) {
              playAlertSound('warning');
            }
          }
        } catch {
          // ignore malformed ws frame
        }
      };
    };

    connect();
    return () => {
      alive = false;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, [refreshData, pushToast]);

  return (
    <AppContext.Provider
      value={{
        workspace,
        setWorkspace,
        selectedFactoryId,
        setSelectedFactoryId,
        selectedMachineId,
        setSelectedMachineId,
        selectedComponentId,
        setSelectedComponentId,
        selectedDatasetFilterId,
        setSelectedDatasetFilterId,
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
        loading,
        wsConnected,
        authStatus,
        authModalOpen,
        setAuthModalOpen,
        setAuthSession,
        clearAuthSession,
        apiFetch,
        refreshData,
        toasts,
        pushToast,
        dismissToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
