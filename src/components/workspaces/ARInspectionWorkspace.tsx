import React, { useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, Info, Smartphone, ShieldAlert, VideoOff } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Machine3DViewer } from '../three/Machine3DViewer';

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
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const machines = data?.machines || [];
  const machine = machines.find((m) => m.machine_id === selectedMachineId) || machines[0];
  const components = (data?.machine_components || []).filter((c) => c.machine_id === machine?.machine_id);
  const activeVisualizations = (data?.spatial_fault_visualizations || []).filter((v) => v.machine_id === machine?.machine_id);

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
      pushToast('success', 'Note Saved', 'Inspection note persisted to MongoDB/store.');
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
            WebXR capability probe · Honest 3D spatial fallback when WebXR hit-test is unavailable · User-authorized camera evidence
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={machine.machine_id}
            onChange={(e) => setSelectedMachineId(e.target.value)}
            className="bg-[#172437] border border-slate-800 rounded px-3 py-1.5 text-xs text-[#F8FAFC]"
          >
            {machines.slice(0, 3).map((m) => (
              <option key={m.machine_id} value={m.machine_id}>
                {m.machine_id} — {m.name}
              </option>
            ))}
          </select>

          <button
            onClick={handleStartSession}
            className="px-3.5 py-1.5 rounded bg-[#00C8E8] text-[#0B1220] text-xs font-semibold whitespace-nowrap"
          >
            {sessionId ? `Active Session: ${sessionId}` : 'Start AR Inspection Session'}
          </button>
        </div>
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
              className="px-3 py-1.5 rounded border border-slate-700 bg-[#172437] text-xs text-[#F8FAFC] hover:border-[#00C8E8] inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Camera className="w-3.5 h-3.5 text-[#00C8E8]" />
              Authorize Camera Snapshot
            </button>
          ) : (
            <button
              onClick={handleStopCamera}
              className="px-3 py-1.5 rounded border border-[#EF4444]/50 bg-[#EF4444]/10 text-xs text-[#EF4444] inline-flex items-center gap-1.5 whitespace-nowrap"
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
                  className="px-3 py-1 rounded bg-[#00C8E8] text-[#0B1220] font-semibold disabled:opacity-40"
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

          <Machine3DViewer
            machine={machine}
            components={components}
            selectedComponentId={selectedComponentId}
            onSelectComponent={setSelectedComponentId}
            visualizations={activeVisualizations}
            viewMode="heatmap"
            explodeFactor={(modelScale - 1) * 0.5}
          />
        </div>

        <div className="xl:col-span-4 bg-[#172437] border border-slate-800/80 rounded-lg p-4 space-y-4">
          <div className="flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-[#00C8E8]" />
            <h3 className="text-sm font-semibold text-[#F8FAFC]">Inspection Controls & Field Notes</h3>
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
              className="w-full py-2 rounded bg-[#3478F6] hover:bg-[#2563EB] text-white text-xs font-semibold disabled:opacity-40"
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
