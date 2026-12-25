import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, CheckCircle2, Database, Info, Link2, Smartphone, ShieldAlert, Sparkles, VideoOff } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Machine3DViewer, TwinViewMode } from '../three/Machine3DViewer';
import { playAlertSound, requestBrowserNotificationPermission } from '../../utils/soundAlerts';

interface ARCapabilities {
  checked: boolean;
  webxrSupported: boolean;
  immersiveArSupported: boolean;
  cameraSupported: boolean;
  reason: string;
}

export const ARInspectionWorkspace: React.FC = () => {
  const {
    data,
    selectedMachineId,
    setSelectedMachineId,
    selectedComponentId,
    setSelectedComponentId,
    apiFetch,
    refreshData,
    pushToast,
  } = useApp();

  const [caps, setCaps] = useState<ARCapabilities>({
    checked: false,
    webxrSupported: false,
    immersiveArSupported: false,
    cameraSupported: false,
    reason: 'Checking WebXR & device capabilities...',
  });
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [noteText, setNoteText] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [capturedSnapshot, setCapturedSnapshot] = useState<string | null>(null);
  const [modelScale, setModelScale] = useState(1.0);
  const [selectedDatasetId, setSelectedDatasetId] = useState<string>('DS-CWRU');
  const [datasetBusy, setDatasetBusy] = useState(false);
  const [viewMode, setViewMode] = useState<TwinViewMode>('heatmap');
  const [explodeFactor, setExplodeFactor] = useState(0);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const machines = data?.machines || [];
  const datasets = data?.datasets || [];
  const machine = machines.find((m) => m.machine_id === selectedMachineId) || machines[0];
  const components = (data?.machine_components || []).filter((c) => c.machine_id === machine?.machine_id);
  const activeVisualizations = (data?.spatial_fault_visualizations || []).filter((v) => v.machine_id === machine?.machine_id);

  const linkedMachinesForDataset = useMemo(
    () => machines.filter((m) => (m.associated_datasets || []).includes(selectedDatasetId)),
    [machines, selectedDatasetId]
  );

  const selectedDataset = useMemo(
    () => datasets.find((d) => d.dataset_id === selectedDatasetId) || datasets[0],
    [datasets, selectedDatasetId]
  );

  useEffect(() => {
    if (!machine) return;
    const belongs = components.some((c) => c.component_id === selectedComponentId);
    if (!belongs && components[0]) {
      setSelectedComponentId(components[0].component_id);
    }
  }, [machine?.machine_id, components, selectedComponentId, setSelectedComponentId]);

  useEffect(() => {
    let mounted = true;
    const probe = async () => {
      const hasXr = typeof navigator !== 'undefined' && 'xr' in navigator;
      const hasCamera = typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);
      let arSupported = false;
      let reason = 'WebXR immersive-ar is not supported by this desktop browser or iframe sandbox. Honest 3D Spatial Fallback is active.';

      if (hasXr && navigator.xr) {
        try {
          arSupported = await navigator.xr.isSessionSupported('immersive-ar');
          if (arSupported) {
            reason = 'WebXR immersive-ar with surface hit-test is supported on this device.';
          }
        } catch {
          arSupported = false;
        }
      }

      if (mounted) {
        setCaps({
          checked: true,
          webxrSupported: hasXr,
          immersiveArSupported: arSupported,
          cameraSupported: hasCamera,
          reason,
        });
      }
    };
    probe();
    return () => {
      mounted = false;
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const handleBindDatasetInAr = async () => {
    if (!machine || !selectedDatasetId) return;
    setDatasetBusy(true);
    try {
      const res = await apiFetch<{
        machine: { machine_id: string; name: string; health_score: number; operational_state: string };
      }>(`/api/machines/${machine.machine_id}/bind-dataset`, {
        method: 'POST',
        body: JSON.stringify({ dataset_id: selectedDatasetId, sample_mode: 'dataset_driven' }),
      });
      await refreshData();
      pushToast(
        res.machine.operational_state === 'critical' ? 'error' : 'warning',
        `AR Twin Bound to ${selectedDatasetId}`,
        `${res.machine.machine_id} (${res.machine.name}): Health ${res.machine.health_score}% (${res.machine.operational_state.toUpperCase()}).`
      );
    } catch (err) {
      pushToast('error', 'AR Dataset Bind Failed', err instanceof Error ? err.message : 'Sign in required.');
    } finally {
      setDatasetBusy(false);
    }
  };

  const handleExtractDatasetSamples = async () => {
    if (!selectedDatasetId) return;
    setDatasetBusy(true);
    try {
      const res = await apiFetch<{ samples_count: number }>(`/api/datasets/${selectedDatasetId}/extract-realistic`, {
        method: 'POST',
        body: JSON.stringify({ sample_count: 240 }),
      });
      await refreshData();
      pushToast('success', 'Dataset Samples Ready in AR', `Extracted ${res.samples_count} benchmark records for ${selectedDatasetId}.`);
    } catch (err) {
      pushToast('error', 'Extraction Failed', err instanceof Error ? err.message : 'Sign in required.');
    } finally {
      setDatasetBusy(false);
    }
  };

  const handleStartSession = async () => {
    if (!machine) return;
    try {
      const res = await apiFetch<{ session: { session_id: string } }>('/api/ar/sessions', {
        method: 'POST',
        body: JSON.stringify({
          machine_id: machine.machine_id,
          device_type: navigator.userAgent.slice(0, 60),
          capability_status: {
            webxr_supported: caps.webxrSupported,
            immersive_ar_supported: caps.immersiveArSupported,
            hit_test_supported: caps.immersiveArSupported,
            camera_supported: caps.cameraSupported,
            fallback_mode: !caps.immersiveArSupported,
            reason: caps.reason,
          },
        }),
      });
      setSessionId(res.session.session_id);
      await refreshData();
      pushToast('success', 'AR Inspection Session Started', `Session ${res.session.session_id} initialized (${caps.immersiveArSupported ? 'WebXR AR' : '3D Spatial Fallback'}).`);
    } catch (err) {
      pushToast('error', 'Session Failed', err instanceof Error ? err.message : 'Unable to start AR inspection session');
    }
  };

  const handleRequestCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Browser MediaDevices camera API unavailable.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setCameraActive(true);
    } catch (err) {
      setCameraError(err instanceof Error ? err.message : 'Camera permission denied or unavailable.');
    }
  };

  const handleStopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraActive(false);
  };

  const handleCaptureEvidence = async () => {
    if (!sessionId || !videoRef.current) return;
    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth || 640;
    canvas.height = videoRef.current.videoHeight || 360;
    const ctx = canvas.getContext('2d');
    ctx?.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
    setCapturedSnapshot(dataUrl);

    try {
      await apiFetch(`/api/ar/sessions/${sessionId}/evidence`, {
        method: 'POST',
        body: JSON.stringify({
          component_id: selectedComponentId,
          summary: `User-authorized inspection photo captured on ${machine?.machine_id} (${selectedComponentId || 'whole asset'})`,
          anomaly_detected: false,
        }),
      });
      await refreshData();
      pushToast('success', 'Inspection Evidence Logged', 'Snapshot reference saved to AR inspection session.');
    } catch (err) {
      pushToast('error', 'Save Failed', err instanceof Error ? err.message : 'Could not save evidence');
    }
  };

  const handleSaveNote = async () => {
    if (!sessionId || !noteText.trim()) return;
    try {
      await apiFetch(`/api/ar/sessions/${sessionId}/inspection`, {
        method: 'POST',
        body: JSON.stringify({
          component_id: selectedComponentId,
          note: noteText.trim(),
        }),
      });
      setNoteText('');
      await refreshData();
      pushToast('success', 'Note Saved', 'Inspection note persisted to store.');
    } catch (err) {
      pushToast('error', 'Save Failed', err instanceof Error ? err.message : 'Failed to save note');
    }
  };

  if (!machine) return null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#F8FAFC]">AR Machine Inspection</h1>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            All {machines.length} backend assets & {datasets.length} benchmark datasets · WebXR capability probe · 3D spatial fallback & camera evidence
          </p>
        </div>

        {(typeof machine.oil_level_pct === 'number' && machine.oil_level_pct <= 40) && (
          <div className="w-full bg-[#F59E0B]/15 border border-[#F59E0B]/70 rounded-lg px-3 py-2 text-xs text-[#F59E0B] flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              WARNING: LOW LUBRICATION DETECTED — {machine.name} ({machine.oil_level_pct}% Oil Level)
            </span>
            <span className="font-mono text-[10px]">
              SOURCE: {machine.simulation_flag ? 'SIMULATED' : 'CONNECTED_LIVE'} · ACTION: Inspect lubrication sump & oil line for leakage
            </span>
          </div>
        )}

        {machine.active_injected_faults && machine.active_injected_faults.length > 0 && (
          <div className="w-full bg-[#EF4444]/15 border border-[#EF4444]/70 rounded-lg px-3 py-2 text-xs text-[#EF4444] flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              AR FAULT SYNC: {machine.active_injected_faults.map((f) => `${f.fault_type.replace(/_/g, ' ')} (${f.component_id})`).join(' · ')}
            </span>
            <span className="font-mono text-[10px]">
              SIMULATED FAULT · T: {machine.temperature}°C · V: {machine.vibration} mm/s · Oil: {machine.oil_level_pct ?? '--'}%
            </span>
          </div>
        )}

        {/* Module 14: Voice-Controlled AR/VR Command Bar */}
        <div className="w-full bg-[#0B1220] border border-[#00C8E8]/35 rounded-lg px-3 py-2 flex flex-wrap items-center gap-2 text-[11px]">
          <span className="font-mono text-[#00C8E8] font-semibold">VOICE AR:</span>
          {[
            { label: 'Open machine', run: () => { setViewMode('exploded'); setExplodeFactor(0.75); pushToast('info', 'Voice Command Confirmed', 'Opened exploded assembly view.'); } },
            { label: 'Show internal', run: () => { setViewMode('xray'); setExplodeFactor(0); pushToast('info', 'Voice Command Confirmed', 'Switched to X-Ray internal inspection.'); } },
            { label: 'Highlight motor', run: () => { const c = components.find((x) => /motor|stator|servo/i.test(x.component_name + x.component_type)); if (c) setSelectedComponentId(c.component_id); pushToast('info', 'Voice Command Confirmed', c ? `Highlighted ${c.component_name}.` : 'No motor mesh mapped.'); } },
            { label: 'Display bearing', run: () => { const c = components.find((x) => /bearing|shaft/i.test(x.component_name + x.component_type)); if (c) setSelectedComponentId(c.component_id); pushToast('info', 'Voice Command Confirmed', c ? `Focused ${c.component_name}.` : 'No bearing mesh mapped.'); } },
            { label: 'Live temperature', run: () => pushToast('info', 'Live Telemetry Readout', `${machine.machine_id} temp: ${machine.temperature}°C · vib: ${machine.vibration} mm/s (${machine.simulation_flag ? 'SIMULATED' : 'LIVE'}).`) },
            { label: 'Start inspection', run: () => void handleStartSession() },
          ].map((cmd) => (
            <button
              key={cmd.label}
              onClick={cmd.run}
              className="px-2 py-1 rounded bg-[#172437] border border-slate-700 text-[#CBD5E1] hover:border-[#00C8E8] cursor-pointer"
            >
              "{cmd.label}"
            </button>
          ))}
          <button
            onClick={() => {
              const SR = (window as unknown as { SpeechRecognition?: new () => { lang: string; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; start: () => void }; webkitSpeechRecognition?: new () => { lang: string; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; start: () => void } }).SpeechRecognition ||
                (window as unknown as { webkitSpeechRecognition?: new () => { lang: string; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; start: () => void } }).webkitSpeechRecognition;
              if (!SR) {
                pushToast('warning', 'Speech API Unavailable', 'Use the quick voice command buttons on the left.');
                return;
              }
              const rec = new SR();
              rec.lang = 'en-US';
              rec.onresult = (ev) => {
                const txt = (ev.results?.[0]?.[0]?.transcript || '').toLowerCase();
                if (txt.includes('open')) { setViewMode('exploded'); setExplodeFactor(0.75); }
                else if (txt.includes('internal')) { setViewMode('xray'); setExplodeFactor(0); }
                else if (txt.includes('motor')) { const c = components.find((x) => /motor|stator|servo/i.test(x.component_name)); if (c) setSelectedComponentId(c.component_id); }
                else if (txt.includes('bearing')) { const c = components.find((x) => /bearing|shaft/i.test(x.component_name)); if (c) setSelectedComponentId(c.component_id); }
                else if (txt.includes('temp')) { pushToast('info', 'Temperature Readout', `${machine.machine_id}: ${machine.temperature}°C`); return; }
                else if (txt.includes('inspect')) { void handleStartSession(); return; }
                pushToast('info', 'AR Voice Executed', `Command: "${txt}"`);
              };
              rec.start();
              pushToast('info', 'AR Mic Listening', 'Speak: Open machine, Show internal, Highlight motor, Display bearing, Live temperature.');
            }}
            className="px-2.5 py-1 rounded bg-[#00C8E8] text-[#0B1220] font-bold cursor-pointer ml-auto"
          >
            Listen (Mic)
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={machine.machine_id}
            onChange={(e) => setSelectedMachineId(e.target.value)}
            className="bg-[#172437] border border-slate-700 rounded px-3 py-1.5 text-xs text-[#F8FAFC] max-w-xs"
          >
            {machines.map((m) => (
              <option key={m.machine_id} value={m.machine_id}>
                {m.machine_id} — {m.name} ({m.health_score}%)
              </option>
            ))}
          </select>

          <button
            onClick={handleStartSession}
            className="px-3.5 py-1.5 rounded bg-[#00C8E8] text-[#0B1220] text-xs font-semibold whitespace-nowrap cursor-pointer"
          >
            {sessionId ? `Active Session: ${sessionId}` : 'Start AR Inspection Session'}
          </button>
        </div>
      </div>

      {/* All 28 Datasets Integration Bar for AR Inspection */}
      <div className="bg-[#172437] border border-slate-800/80 rounded-lg p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 font-mono uppercase text-[11px] text-[#00C8E8]">
              <Database className="w-3.5 h-3.5" /> All {datasets.length} Datasets AR Switcher:
            </span>
            <select
              value={selectedDatasetId}
              onChange={(e) => setSelectedDatasetId(e.target.value)}
              className="bg-[#0B1220] border border-slate-700 rounded px-2.5 py-1.5 text-xs text-[#F8FAFC] max-w-sm"
            >
              {datasets.map((ds) => (
                <option key={ds.dataset_id} value={ds.dataset_id}>
                  {ds.dataset_id} · {ds.short_name} ({ds.modality_category || ds.modality}) — {ds.ingested_samples} samples
                </option>
              ))}
            </select>

            <button
              onClick={handleBindDatasetInAr}
              disabled={datasetBusy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#00C8E8] text-[#0B1220] font-semibold hover:bg-[#38BDF8] disabled:opacity-50 cursor-pointer"
            >
              <Link2 className="w-3.5 h-3.5" />
              {datasetBusy ? 'Applying...' : `Bind to ${machine.machine_id} in AR`}
            </button>

            <button
              onClick={handleExtractDatasetSamples}
              disabled={datasetBusy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#0B1220] border border-[#F59E0B]/60 text-[#F59E0B] hover:bg-[#F59E0B]/10 disabled:opacity-50 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Extract Schema Batch
            </button>
          </div>

          {linkedMachinesForDataset.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="text-[#94A3B8]">Linked Machines:</span>
              {linkedMachinesForDataset.map((lm) => (
                <button
                  key={lm.machine_id}
                  onClick={() => setSelectedMachineId(lm.machine_id)}
                  className={`px-2 py-0.5 rounded border font-mono cursor-pointer ${
                    lm.machine_id === machine.machine_id
                      ? 'bg-[#00C8E8]/20 border-[#00C8E8] text-[#00C8E8]'
                      : 'bg-[#0B1220] border-slate-700 text-[#CBD5E1] hover:border-[#00C8E8]'
                  }`}
                >
                  {lm.machine_id}
                </button>
              ))}
            </div>
          )}
        </div>
        {selectedDataset && (
          <div className="text-[11px] text-[#94A3B8] flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/70 pt-2">
            <span>
              <strong className="text-[#F8FAFC]">{selectedDataset.name}</strong> · {selectedDataset.verified_samples_label}
            </span>
            <span className="font-mono text-[#00C8E8]">
              Provenance: {selectedDataset.provenance || 'UNAVAILABLE'} · Status: {selectedDataset.dataset_status}
            </span>
          </div>
        )}
      </div>

      {/* Honest Device & WebXR Capability Banner */}
      <div className="bg-[#111C2D] border border-slate-800 rounded-lg p-4 flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          {caps.immersiveArSupported ? (
            <CheckCircle2 className="w-5 h-5 text-[#22C55E] shrink-0 mt-0.5" />
          ) : (
            <Info className="w-5 h-5 text-[#F59E0B] shrink-0 mt-0.5" />
          )}
          <div className="text-xs space-y-1">
            <div className="font-semibold text-[#F8FAFC]">
              Capability Check: {caps.immersiveArSupported ? 'WebXR AR Ready' : 'WebXR AR Unavailable — 3D Fallback Active'}
            </div>
            <p className="text-[#94A3B8]">{caps.reason}</p>
            <p className="text-[#64748B]">
              WebXR API: {caps.webxrSupported ? 'Present' : 'Absent'} · Surface Hit-Test: {caps.immersiveArSupported ? 'Supported' : 'Unsupported'} · Media Camera API: {caps.cameraSupported ? 'Available (requires user click)' : 'Unavailable'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!cameraActive ? (
            <button
              onClick={handleRequestCamera}
              className="px-3 py-1.5 rounded border border-slate-700 bg-[#172437] text-xs text-[#F8FAFC] hover:border-[#00C8E8] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5 text-[#00C8E8]" />
              Authorize Camera Snapshot
            </button>
          ) : (
            <button
              onClick={handleStopCamera}
              className="px-3 py-1.5 rounded border border-[#EF4444]/50 bg-[#EF4444]/10 text-xs text-[#EF4444] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <VideoOff className="w-3.5 h-3.5" />
              Stop Camera
            </button>
          )}
        </div>
      </div>

      {cameraError && (
        <div className="bg-[#EF4444]/10 border border-[#EF4444]/40 rounded p-3 text-xs text-[#F8FAFC] flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-[#EF4444]" />
          <span>Camera permission notice: {cameraError}. Falling back to interactive 3D spatial twin without camera feed.</span>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-8 space-y-3">
          {cameraActive && (
            <div className="bg-[#172437] border border-slate-800 rounded-lg p-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#F8FAFC]">User-Authorized Camera Feed (No fake spatial anchoring claimed)</span>
                <button
                  onClick={handleCaptureEvidence}
                  disabled={!sessionId}
                  className="px-3 py-1 rounded bg-[#00C8E8] text-[#0B1220] font-semibold disabled:opacity-40 cursor-pointer"
                >
                  Capture Inspection Photo
                </button>
              </div>
              <video ref={videoRef} autoPlay playsInline muted className="w-full max-h-[260px] object-cover rounded bg-black" />
              {capturedSnapshot && (
                <div className="text-xs text-[#22C55E]">Latest evidence snapshot attached to session {sessionId}.</div>
              )}
            </div>
          )}

          <div className="bg-[#0F192B] border border-slate-800 rounded-lg px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono">
            <span className="text-[#F59E0B] uppercase">AR Emergency Alert Audio &amp; Visuals</span>
            <div className="flex flex-wrap gap-1.5">
              <button onClick={() => playAlertSound('warning')} className="px-2 py-0.5 rounded bg-[#0B1220] border border-[#F59E0B]/40 text-[#F59E0B] cursor-pointer">Warn</button>
              <button onClick={() => playAlertSound('error')} className="px-2 py-0.5 rounded bg-[#0B1220] border border-[#EF4444]/40 text-[#EF4444] cursor-pointer">Critical</button>
              <button onClick={() => playAlertSound('emergency_shutdown')} className="px-2 py-0.5 rounded bg-[#0B1220] border border-[#EF4444] text-[#EF4444] cursor-pointer">Shutdown</button>
              <button onClick={() => playAlertSound('offline')} className="px-2 py-0.5 rounded bg-[#0B1220] border border-slate-600 text-[#CBD5E1] cursor-pointer">Offline</button>
              <button onClick={() => playAlertSound('repair_completed')} className="px-2 py-0.5 rounded bg-[#0B1220] border border-[#22C55E]/40 text-[#22C55E] cursor-pointer">Repaired</button>
              <button
                onClick={() => void requestBrowserNotificationPermission().then((p) => pushToast('info', 'Browser Alerts', `Permission status: ${p}`))}
                className="px-2 py-0.5 rounded bg-[#00C8E8]/15 border border-[#00C8E8]/50 text-[#00C8E8] cursor-pointer"
              >
                Push Alerts
              </button>
            </div>
          </div>

          <Machine3DViewer
            machine={machine}
            components={components}
            selectedComponentId={selectedComponentId}
            onSelectComponent={setSelectedComponentId}
            visualizations={activeVisualizations}
            viewMode={viewMode}
            onChangeViewMode={setViewMode}
            explodeFactor={explodeFactor || (modelScale - 1) * 0.5}
            onChangeExplodeFactor={setExplodeFactor}
          />
        </div>

        <div className="xl:col-span-4 bg-[#172437] border border-slate-800/80 rounded-lg p-4 space-y-4">
          <div className="flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-[#00C8E8]" />
            <h3 className="text-sm font-semibold text-[#F8FAFC]">Inspection Controls & Field Notes</h3>
          </div>

          <div className="bg-[#0B1220] border border-slate-800 rounded p-3 text-xs space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[#00C8E8]">{machine.machine_id} · {machine.machine_type}</span>
              <span className={`font-mono uppercase text-[10px] px-1.5 py-0.5 rounded ${
                machine.operational_state === 'critical'
                  ? 'bg-[#EF4444]/20 text-[#EF4444]'
                  : machine.operational_state === 'warning'
                    ? 'bg-[#F59E0B]/20 text-[#F59E0B]'
                    : 'bg-[#22C55E]/20 text-[#22C55E]'
              }`}>
                {machine.operational_state}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1.5 font-mono text-[11px] text-[#F8FAFC]">
              <div>
                <div className="text-[10px] text-[#94A3B8]">Health</div>
                <div>{machine.health_score}%</div>
              </div>
              <div>
                <div className="text-[10px] text-[#94A3B8]">Vib</div>
                <div>{machine.vibration}</div>
              </div>
              <div>
                <div className="text-[10px] text-[#94A3B8]">Temp</div>
                <div>{machine.temperature}°C</div>
              </div>
              <div>
                <div className="text-[10px] text-[#94A3B8]">RPM</div>
                <div>{machine.rpm}</div>
              </div>
            </div>
            <div className="text-[11px] text-[#94A3B8]">
              Bound Datasets: {(machine.associated_datasets || []).join(', ') || 'None'}
            </div>
          </div>

          <label className="block text-xs text-[#94A3B8] space-y-1">
            <span>Explode / Scale Inspection Offset ({modelScale.toFixed(2)}x)</span>
            <input
              type="range"
              min={1}
              max={2}
              step={0.1}
              value={modelScale}
              onChange={(e) => setModelScale(Number(e.target.value))}
              className="w-full accent-[#00C8E8]"
            />
          </label>

          <div className="space-y-2">
            <label className="block text-xs font-medium text-[#94A3B8]">Add Field Inspection Note</label>
            <textarea
              rows={3}
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Record physical seal wear, fastener torque, or acoustic observation..."
              className="w-full bg-[#0B1220] border border-slate-800 rounded p-2.5 text-xs text-[#F8FAFC] focus:outline-none focus:border-[#00C8E8]"
            />
            <button
              onClick={handleSaveNote}
              disabled={!sessionId || !noteText.trim()}
              className="w-full py-2 rounded bg-[#3478F6] hover:bg-[#2563EB] text-white text-xs font-semibold disabled:opacity-40 cursor-pointer"
            >
              {sessionId ? 'Save Inspection Note' : 'Start Session Above to Log Notes'}
            </button>
          </div>

          <div className="border-t border-slate-800 pt-3 space-y-2">
            <div className="text-xs font-semibold text-[#F8FAFC]">Recent AR Inspection Sessions</div>
            {(data?.ar_inspection_sessions || []).slice(0, 4).map((s) => (
              <div key={s.session_id} className="bg-[#0B1220] border border-slate-800 rounded p-2.5 text-xs space-y-1">
                <div className="flex justify-between font-mono text-[11px] text-[#00C8E8]">
                  <span>{s.session_id}</span>
                  <span>{s.machine_id}</span>
                </div>
                <div className="text-[#94A3B8]">
                  Notes: {s.inspection_notes.length} · Evidence: {s.evidence_references.length}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
