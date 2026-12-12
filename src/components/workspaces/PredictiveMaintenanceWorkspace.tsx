import React, { useMemo, useState } from 'react';
import { Activity, AlertCircle, BrainCircuit, Play } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { BarMetricChart, TimeSeriesChart } from '../Charts';

export const PredictiveMaintenanceWorkspace: React.FC = () => {
  const { data, selectedMachineId, setSelectedMachineId, apiFetch, refreshData, pushToast, setWorkspace } = useApp();
  const [algorithm, setAlgorithm] = useState<'Random Forest' | 'XGBoost' | 'Isolation Forest' | 'LSTM'>('Random Forest');
  const [busy, setBusy] = useState(false);

  const latestPred = useMemo(
    () => (data?.model_predictions || []).find((p) => p.machine_id === selectedMachineId && p.algorithm === algorithm) ||
      (data?.model_predictions || []).find((p) => p.machine_id === selectedMachineId) ||
      null,
    [data?.model_predictions, selectedMachineId, algorithm]
  );

  const readings = useMemo(
    () => (data?.sensor_readings || []).filter((r) => r.machine_id === selectedMachineId).slice(-20),
    [data?.sensor_readings, selectedMachineId]
  );

  const runPrediction = async () => {
    setBusy(true);
    try {
      await apiFetch('/api/prediction/run', {
        method: 'POST',
        body: JSON.stringify({ machine_id: selectedMachineId, algorithm }),
      });
      await refreshData();
      pushToast('success', 'Forecast Updated', `Executed ${algorithm} prediction on ${selectedMachineId}.`);
    } catch (err) {
      pushToast('error', 'Prediction Failed', err instanceof Error ? err.message : 'Sign in required.');
    } finally {
      setBusy(false);
    }
  };

  const forecastSeries = useMemo(() => {
    const hist = readings.map((r) => r.health_score);
    const base = hist[hist.length - 1] ?? 85;
    const forecastEnd = latestPred ? latestPred.health_forecast : Math.max(25, base - 12);
    const projected = Array.from({ length: 6 }, (_, i) => Number((base + ((forecastEnd - base) * (i + 1)) / 6).toFixed(1)));
    return {
      labels: [...readings.map((_, i) => `T-${readings.length - i}`), '+4h', '+8h', '+12h', '+16h', '+20h', '+24h'],
      historical: [...hist, ...Array(6).fill(null).map(() => base)],
      predicted: [...Array(Math.max(0, hist.length - 1)).fill(base), base, ...projected],
    };
  }, [readings, latestPred]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-[#00C8E8]">
            Predictive Models · Observed vs Forecasted Separation
          </div>
          <h1 className="text-xl font-bold text-[#F8FAFC] mt-0.5">Predictive Maintenance Intelligence</h1>
          <p className="text-xs text-[#94A3B8] mt-1">
            Compare Random Forest, XGBoost, Isolation Forest, and LSTM failure scoring. RUL estimation unlocks strictly when NASA PCoE run-to-failure is trained.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedMachineId}
            onChange={(e) => setSelectedMachineId(e.target.value)}
            className="bg-[#172437] border border-slate-700 rounded px-3 py-2 text-xs text-[#F8FAFC]"
          >
            {(data?.machines || []).map((m) => (
              <option key={m.machine_id} value={m.machine_id}>
                {m.machine_id} · {m.name}
              </option>
            ))}
          </select>

          <select
            value={algorithm}
            onChange={(e) => setAlgorithm(e.target.value as typeof algorithm)}
            className="bg-[#172437] border border-slate-700 rounded px-3 py-2 text-xs text-[#F8FAFC]"
          >
            <option value="Random Forest">Random Forest</option>
            <option value="XGBoost">XGBoost</option>
            <option value="Isolation Forest">Isolation Forest</option>
            <option value="LSTM">LSTM Sequence Scorer</option>
          </select>

          <button
            onClick={runPrediction}
            disabled={busy}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md bg-[#00C8E8] text-[#0B1220] text-xs font-semibold hover:bg-[#38BDF8] disabled:opacity-50 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            {busy ? 'Scoring...' : 'Run Predictive Model'}
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-[#172437] border border-slate-800/80 rounded-lg p-4">
          <div className="text-xs text-[#94A3B8]">Predicted Failure Probability (24h)</div>
          <div className="text-2xl font-mono font-bold text-[#F8FAFC] mt-1">
            {latestPred ? `${Math.round(latestPred.predicted_failure_prob * 100)}%` : '—'}
          </div>
          <div className="text-[11px] font-mono text-[#F59E0B] mt-1">Predicted · {latestPred?.algorithm || algorithm}</div>
        </div>

        <div className="bg-[#172437] border border-slate-800/80 rounded-lg p-4">
          <div className="text-xs text-[#94A3B8]">Anomaly Score</div>
          <div className="text-2xl font-mono font-bold text-[#F8FAFC] mt-1">
            {latestPred ? latestPred.anomaly_score.toFixed(2) : '—'}
          </div>
          <div className="text-[11px] text-[#94A3B8] mt-1">Fault Mode: {latestPred?.predicted_fault_mode || 'Run scoring above'}</div>
        </div>

        <div className="bg-[#172437] border border-slate-800/80 rounded-lg p-4">
          <div className="text-xs text-[#94A3B8]">Model Confidence & Forecast</div>
          <div className="text-2xl font-mono font-bold text-[#00C8E8] mt-1">
            {latestPred ? `${Math.round(latestPred.confidence * 100)}%` : '—'}
          </div>
          <div className="text-[11px] text-[#94A3B8] mt-1">
            Health Forecast: {latestPred ? `${latestPred.health_forecast.toFixed(1)}%` : '—'}
          </div>
        </div>

        <div className="bg-[#172437] border border-slate-800/80 rounded-lg p-4">
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Remaining Useful Life (RUL)</span>
            <BrainCircuit className="w-4 h-4 text-[#8B5CF6]" />
          </div>
          {latestPred?.rul_enabled && latestPred.rul_hours_estimate !== null ? (
            <>
              <div className="text-2xl font-mono font-bold text-[#8B5CF6] mt-1">{latestPred.rul_hours_estimate} hrs</div>
              <div className="text-[11px] text-[#22C55E] mt-1">NASA PCoE Run-to-Failure Model Trained</div>
            </>
          ) : (
            <>
              <div className="text-sm font-mono font-semibold text-[#F59E0B] mt-1.5">RUL Disabled (No Target Trained)</div>
              <button
                onClick={() => setWorkspace('datasets')}
                className="text-[11px] text-[#00C8E8] hover:underline mt-1 cursor-pointer"
              >
                Train DS-NASA in Dataset Center →
              </button>
            </>
          )}
        </div>
      </div>

      {latestPred && !latestPred.rul_enabled && (
        <div className="bg-[#0B1220] border border-[#F59E0B]/40 rounded-lg p-3 flex items-start gap-2.5 text-xs text-[#F59E0B]">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{latestPred.rul_limitation_reason}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <TimeSeriesChart
          title="Observed Health vs Predicted Trajectory (24h Horizon)"
          subtitle="Solid cyan = Observed telemetry · Dashed purple = Model forecast"
          labels={forecastSeries.labels}
          unit="%"
          series={[
            { name: 'Observed Health', color: '#00C8E8', values: forecastSeries.historical },
            { name: 'Predicted Forecast', color: '#8B5CF6', dashed: true, values: forecastSeries.predicted },
          ]}
        />

        <BarMetricChart
          title="Feature Attribution Weights"
          subtitle={latestPred ? `Active model: ${latestPred.algorithm} (${latestPred.data_origin})` : 'Run prediction to inspect feature impact'}
          items={(latestPred?.feature_contributions || [
            { feature: 'Vibration RMS', impact: 0.41 },
            { feature: 'Bearing Temp', impact: 0.29 },
            { feature: 'Current Draw', impact: 0.18 },
            { feature: 'RPM Variance', impact: 0.12 },
          ]).map((f) => ({
            label: f.feature,
            value: Math.round(f.impact * 100),
            color: '#8B5CF6',
            unit: '%',
          }))}
        />
      </div>

      <div className="bg-[#172437] border border-slate-800/80 rounded-lg p-4">
        <h2 className="text-sm font-semibold text-[#F8FAFC] mb-2 flex items-center gap-2">
          <Activity className="w-4 h-4 text-[#00C8E8]" /> Registered Model Artifacts
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3 text-xs">
          {(data?.model_registry || []).map((m) => (
            <div key={m.model_id} className="bg-[#0B1220] border border-slate-800 rounded p-3">
              <div className="font-mono text-[10px] text-[#00C8E8]">{m.model_id} · {m.version}</div>
              <div className="font-semibold text-[#F8FAFC] mt-0.5">{m.model_name}</div>
              <div className="text-[#94A3B8] mt-1">
                Status: <span className="font-mono text-[#F8FAFC]">{m.status}</span> · Samples: {m.trained_on_samples}
              </div>
              {m.metrics && (
                <div className="text-[#22C55E] font-mono text-[11px] mt-1">
                  F1 {m.metrics.f1_score} · Acc {m.metrics.accuracy}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
