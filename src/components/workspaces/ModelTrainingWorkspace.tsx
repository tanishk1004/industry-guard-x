import React, { useState } from 'react';
import { Award, CheckCircle2, Cpu, Play, Sparkles } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const ModelTrainingWorkspace: React.FC = () => {
  const { data, apiFetch, refreshData, pushToast } = useApp();
  const [datasetId, setDatasetId] = useState<string>('DS-AI4I');
  const [algorithm, setAlgorithm] = useState<'Random Forest' | 'XGBoost' | 'Logistic Ensemble'>('Random Forest');
  const [splitStrategy, setSplitStrategy] = useState<'machine_experiment_holdout' | 'stratified_80_20'>('machine_experiment_holdout');
  const [busy, setBusy] = useState(false);

  const datasets = data?.datasets || [];
  const models = data?.model_registry || [];
  const jobs = data?.model_training_jobs || [];
  const evaluations = data?.model_evaluations || [];

  const selectedDataset = datasets.find((d) => d.dataset_id === datasetId);

  const handleTrainNow = async () => {
    setBusy(true);
    try {
      // Ensure schema rows exist in backend if not imported yet
      if (!selectedDataset || selectedDataset.ingested_samples < 20) {
        await apiFetch(`/api/datasets/${datasetId}/extract-realistic`, {
          method: 'POST',
          body: JSON.stringify({ sample_count: 240 }),
        });
      }
      const res = await apiFetch<{
        metrics: { accuracy: number; f1_score: number; roc_auc: number; inference_latency_ms: number };
      }>(`/api/datasets/${datasetId}/train`, {
        method: 'POST',
        body: JSON.stringify({ algorithm, split_strategy: splitStrategy }),
      });
      await refreshData();
      pushToast(
        'success',
        'Training & Holdout Evaluation Complete',
        `${datasetId} · F1=${res.metrics.f1_score}, ROC-AUC=${res.metrics.roc_auc}, Latency=${res.metrics.inference_latency_ms}ms`
      );
    } catch (err) {
      pushToast('error', 'Training Error', err instanceof Error ? err.message : 'Sign in required.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-[#00C8E8]">
            Leakage-Free Holdout Evaluation · Checkpoints & Confusion Matrix
          </div>
          <h1 className="text-xl font-bold text-[#F8FAFC] mt-0.5">Model Training & Evaluation Centre</h1>
          <p className="text-xs text-[#94A3B8] mt-1">
            Train supervised fault classifiers on extracted archives or schema samples with machine/experiment-aware holdout splits and real confusion-matrix telemetry.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <select
            value={datasetId}
            onChange={(e) => setDatasetId(e.target.value)}
            className="bg-[#172437] border border-slate-700 rounded px-3 py-2 text-[#F8FAFC]"
          >
            {datasets.map((d) => (
              <option key={d.dataset_id} value={d.dataset_id}>
                {d.dataset_id} · {d.short_name} ({d.ingested_samples} samples)
              </option>
            ))}
          </select>

          <select
            value={algorithm}
            onChange={(e) => setAlgorithm(e.target.value as typeof algorithm)}
            className="bg-[#172437] border border-slate-700 rounded px-3 py-2 text-[#F8FAFC]"
          >
            <option value="Random Forest">Random Forest Stumps</option>
            <option value="XGBoost">Gradient Boosted Stumps</option>
            <option value="Logistic Ensemble">Regularized Logistic</option>
          </select>

          <select
            value={splitStrategy}
            onChange={(e) => setSplitStrategy(e.target.value as typeof splitStrategy)}
            className="bg-[#172437] border border-slate-700 rounded px-3 py-2 text-[#F8FAFC]"
          >
            <option value="machine_experiment_holdout">Machine/Experiment Holdout</option>
            <option value="stratified_80_20">Stratified 80/20 Holdout</option>
          </select>

          <button
            onClick={handleTrainNow}
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-[#00C8E8] text-[#0B1220] font-bold cursor-pointer hover:bg-[#38BDF8] disabled:opacity-50"
          >
            <Play className="w-3.5 h-3.5" /> {busy ? 'Training & Evaluating...' : 'Train & Evaluate'}
          </button>
        </div>
      </div>

      {/* Latest Evaluations */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {evaluations.map((ev) => (
          <div key={ev.evaluation_id} className="bg-[#172437] border border-slate-800/80 rounded-lg p-4 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <div className="font-bold text-[#F8FAFC] flex items-center gap-2">
                <Award className="w-4 h-4 text-[#22C55E]" /> {ev.model_id} ({ev.dataset_id})
              </div>
              <span className="font-mono text-[10px] text-[#00C8E8]">{ev.provenance}</span>
            </div>

            <div className="grid grid-cols-5 gap-2 font-mono text-center bg-[#0B1220] border border-slate-800 rounded p-2.5">
              <div>
                <div className="text-[10px] text-[#64748B]">ACC</div>
                <div className="text-[#F8FAFC] font-bold">{ev.accuracy}</div>
              </div>
              <div>
                <div className="text-[10px] text-[#64748B]">PREC</div>
                <div className="text-[#F8FAFC] font-bold">{ev.precision}</div>
              </div>
              <div>
                <div className="text-[10px] text-[#64748B]">RECALL</div>
                <div className="text-[#F8FAFC] font-bold">{ev.recall}</div>
              </div>
              <div>
                <div className="text-[10px] text-[#64748B]">F1</div>
                <div className="text-[#22C55E] font-bold">{ev.f1_score}</div>
              </div>
              <div>
                <div className="text-[10px] text-[#64748B]">ROC-AUC</div>
                <div className="text-[#00C8E8] font-bold">{ev.roc_auc}</div>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2 font-mono text-center text-[11px]">
              <div className="bg-[#0B1220] border border-[#22C55E]/30 rounded p-1.5 text-[#22C55E]">TP {ev.confusion_matrix.tp}</div>
              <div className="bg-[#0B1220] border border-[#F59E0B]/30 rounded p-1.5 text-[#F59E0B]">FP {ev.confusion_matrix.fp}</div>
              <div className="bg-[#0B1220] border border-[#EF4444]/30 rounded p-1.5 text-[#EF4444]">FN {ev.confusion_matrix.fn}</div>
              <div className="bg-[#0B1220] border border-[#00C8E8]/30 rounded p-1.5 text-[#00C8E8]">TN {ev.confusion_matrix.tn}</div>
            </div>

            <div className="text-[11px] font-mono text-[#94A3B8]">
              Inference Latency: {ev.inference_latency_ms} ms · Evaluated: {new Date(ev.evaluated_at).toLocaleString()}
            </div>
          </div>
        ))}
        {evaluations.length === 0 && (
          <div className="xl:col-span-2 bg-[#172437] border border-dashed border-slate-700 rounded-lg p-8 text-center text-xs text-[#94A3B8]">
            <Sparkles className="w-6 h-6 text-[#00C8E8] mx-auto mb-2" />
            No model evaluations logged yet. Select any dataset above and click <strong>Train & Evaluate</strong> to compute verified holdout metrics.
          </div>
        )}
      </div>

      {/* Model Registry & Checkpoints */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="bg-[#172437] border border-slate-800/80 rounded-lg p-4 space-y-2.5 text-xs">
          <h2 className="font-bold text-[#F8FAFC] flex items-center gap-2">
            <Cpu className="w-4 h-4 text-[#00C8E8]" /> Model Registry & Checkpoints
          </h2>
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {models.map((m) => (
              <div key={m.model_id} className="bg-[#0B1220] border border-slate-800 rounded p-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-semibold text-[#F8FAFC] truncate">{m.model_name}</div>
                  <div className="text-[10px] font-mono text-[#94A3B8] truncate">
                    {m.dataset_id} · {m.algorithm} · {m.checkpoint_path || 'untrained'}
                  </div>
                </div>
                <span className={`font-mono text-[10px] shrink-0 ${m.status === 'trained' ? 'text-[#22C55E]' : 'text-[#F59E0B]'}`}>
                  {m.status}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-[#172437] border border-slate-800/80 rounded-lg p-4 space-y-2.5 text-xs">
          <h2 className="font-bold text-[#F8FAFC] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#22C55E]" /> Training Job Audit History
          </h2>
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {jobs.map((j) => (
              <div key={j.training_job_id} className="bg-[#0B1220] border border-slate-800 rounded p-2.5">
                <div className="flex items-center justify-between font-mono text-[11px]">
                  <span className="text-[#00C8E8]">{j.dataset_id} · {j.algorithm}</span>
                  <span className="text-[#22C55E]">{j.status} ({j.duration_ms}ms)</span>
                </div>
                <div className="text-[10px] text-[#94A3B8] font-mono mt-1">
                  Split: {j.split_strategy} · Train {j.train_samples} / Val {j.val_samples} / Test {j.test_samples} · {j.provenance}
                </div>
              </div>
            ))}
            {jobs.length === 0 && (
              <div className="text-xs text-[#94A3B8] py-8 text-center">No training jobs recorded yet.</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
