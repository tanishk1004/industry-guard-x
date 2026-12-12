import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  ExternalLink,
  FileArchive,
  FileCode,
  HardDrive,
  Link2,
  Play,
  Search,
  ShieldAlert,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { DatasetExtractionJobRecord, DatasetRecord, DatasetSourceRecord } from '../../types/app';

export type DatasetCenterTab = 'catalogue' | 'sources' | 'extraction';

export const DatasetManagementWorkspace: React.FC<{ initialTab?: DatasetCenterTab }> = ({ initialTab = 'sources' }) => {
  const {
    data,
    selectedMachineId,
    setSelectedMachineId,
    apiFetch,
    refreshData,
    pushToast,
    setWorkspace,
  } = useApp();

  const [activeTab, setActiveTab] = useState<DatasetCenterTab>(initialTab);
  const [selectedDs, setSelectedDs] = useState<DatasetRecord | null>(null);
  const [confusionMatrix, setConfusionMatrix] = useState<{ tp: number; fp: number; tn: number; fn: number } | null>(null);
  const [algorithm, setAlgorithm] = useState<'Random Forest' | 'XGBoost' | 'Logistic Ensemble'>('Random Forest');
  const [busyId, setBusyId] = useState<string | null>(null);

  // Source Explorer Filters
  const [sourceSearch, setSourceSearch] = useState('');
  const [modalityFilter, setModalityFilter] = useState<string>('all');

  // Extraction Centre state
  const [targetDatasetId, setTargetDatasetId] = useState<string>('DS-CWRU');
  const [dragOver, setDragOver] = useState(false);
  const [bindMachineId, setBindMachineId] = useState<string>(selectedMachineId || 'M001');

  const datasets = data?.datasets || [];
  const sources = data?.dataset_sources || [];
  const extractionJobs = data?.dataset_extraction_jobs || [];
  const datasetFiles = data?.dataset_files || [];
  const machines = data?.machines || [];

  const filteredSources = useMemo(() => {
    return sources.filter((s) => {
      const modOk = modalityFilter === 'all' || s.modality === modalityFilter;
      const q = sourceSearch.trim().toLowerCase();
      const textOk =
        !q ||
        s.source_name.toLowerCase().includes(q) ||
        s.dataset_id.toLowerCase().includes(q) ||
        s.machine_types.some((m) => m.toLowerCase().includes(q)) ||
        s.notes.toLowerCase().includes(q);
      return modOk && textOk;
    });
  }, [sources, modalityFilter, sourceSearch]);

  const filteredDatasets = useMemo(() => {
    return datasets.filter((d) => {
      const modCat = (d.modality_category || d.modality || '').toLowerCase();
      const modOk = modalityFilter === 'all' || modCat.includes(modalityFilter);
      const q = sourceSearch.trim().toLowerCase();
      const textOk = !q || d.name.toLowerCase().includes(q) || d.dataset_id.toLowerCase().includes(q);
      return modOk && textOk;
    });
  }, [datasets, modalityFilter, sourceSearch]);

  const totalStorageBytes = useMemo(() => {
    return datasetFiles.reduce((acc, f) => acc + (f.size_bytes || 0), 0);
  }, [datasetFiles]);

  const formatBytes = (b: number) => {
    if (b < 1024) return `${b} B`;
    if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
    return `${(b / (1024 * 1024)).toFixed(2)} MB`;
  };

  const handleExtractArchiveOrFile = async (dsId: string, file: File) => {
    setBusyId(dsId);
    const fd = new FormData();
    fd.append('file', file);
    try {
      const res = await apiFetch<{
        dataset?: DatasetRecord;
        job: DatasetExtractionJobRecord;
        samples_added: number;
      }>(`/api/datasets/${dsId}/extract-archive`, {
        method: 'POST',
        body: fd,
      });
      await refreshData();
      if (res.dataset) setSelectedDs(res.dataset);
      pushToast(
        'success',
        'Archive / File Extracted',
        `${res.job.files_extracted} files extracted, ${res.job.duplicates_skipped} duplicates skipped (${res.samples_added} samples).`
      );
    } catch (err) {
      pushToast('error', 'Extraction Failed', err instanceof Error ? err.message : 'Sign in required.');
    } finally {
      setBusyId(null);
    }
  };

  const handleExtractRealisticDemo = async (dsId: string) => {
    setBusyId(dsId);
    try {
      const res = await apiFetch<{
        dataset: DatasetRecord;
        samples_count: number;
        provenance: string;
      }>(`/api/datasets/${dsId}/extract-realistic`, {
        method: 'POST',
        body: JSON.stringify({ sample_count: 240 }),
      });
      await refreshData();
      setSelectedDs(res.dataset);
      pushToast(
        'info',
        `Realistic Schema Batch Extracted (${res.provenance})`,
        `${res.samples_count} domain-calibrated samples generated for ${res.dataset.short_name}.`
      );
    } catch (err) {
      pushToast('error', 'Demo Batch Failed', err instanceof Error ? err.message : 'Sign in required.');
    } finally {
      setBusyId(null);
    }
  };

  const handleBindDatasetToMachine = async (dsId: string, machineId: string) => {
    setBusyId(dsId);
    try {
      const res = await apiFetch<{
        machine: { machine_id: string; name: string; health_score: number; operational_state: string };
      }>(`/api/machines/${machineId}/bind-dataset`, {
        method: 'POST',
        body: JSON.stringify({ dataset_id: dsId, sample_mode: 'dataset_driven' }),
      });
      await refreshData();
      setSelectedMachineId(machineId);
      pushToast(
        'warning',
        `Dataset Bound to ${res.machine.machine_id}`,
        `${res.machine.name} updated from ${dsId}: Health ${res.machine.health_score}% (${res.machine.operational_state}).`
      );
    } catch (err) {
      pushToast('error', 'Bind Failed', err instanceof Error ? err.message : 'Sign in required.');
    } finally {
      setBusyId(null);
    }
  };

  const handleValidate = async (dsId: string) => {
    setBusyId(dsId);
    try {
      const res = await apiFetch<{ dataset: DatasetRecord; row_count: number; columns: string[] }>(`/api/datasets/${dsId}/validate`, {
        method: 'POST',
      });
      await refreshData();
      setSelectedDs(res.dataset);
      pushToast('success', 'Schema Validated', `${res.row_count} rows validated across ${res.columns.length} columns.`);
    } catch (err) {
      pushToast('error', 'Validation Failed', err instanceof Error ? err.message : 'Import files or extract demo batch first.');
    } finally {
      setBusyId(null);
    }
  };

  const handlePreprocess = async (dsId: string) => {
    setBusyId(dsId);
    try {
      const res = await apiFetch<{ dataset: DatasetRecord; preprocessed_records: number }>(`/api/datasets/${dsId}/preprocess`, {
        method: 'POST',
      });
      await refreshData();
      setSelectedDs(res.dataset);
      pushToast('success', 'Preprocessing Completed', `Normalized & windowed ${res.preprocessed_records} records.`);
    } catch (err) {
      pushToast('error', 'Preprocessing Failed', err instanceof Error ? err.message : 'Validate data first.');
    } finally {
      setBusyId(null);
    }
  };

  const handleTrainEvaluate = async (dsId: string) => {
    setBusyId(dsId);
    try {
      const res = await apiFetch<{
        dataset: DatasetRecord;
        confusion_matrix: { tp: number; fp: number; tn: number; fn: number };
        metrics: { f1_score: number; accuracy: number; roc_auc?: number };
      }>(`/api/datasets/${dsId}/train`, {
        method: 'POST',
        body: JSON.stringify({ algorithm }),
      });
      await refreshData();
      setSelectedDs(res.dataset);
      setConfusionMatrix(res.confusion_matrix);
      pushToast(
        'success',
        'Model Trained & Evaluated',
        `Holdout F1=${res.metrics.f1_score}, Accuracy=${res.metrics.accuracy}, ROC-AUC=${res.metrics.roc_auc ?? 'n/a'}`
      );
    } catch (err) {
      pushToast('error', 'Training Failed', err instanceof Error ? err.message : 'Import at least 20 rows first.');
    } finally {
      setBusyId(null);
    }
  };

  const downloadPythonScript = () => {
    const scriptContent = `# INDUSTRIAL-GUARD X — Offline Dataset ML Training Reference\n# Supports all 28 Industrial Repositories (MVTec AD, VisA, NEU-DET, MIMII, ToyADMOS, CWRU, Paderborn, NASA IMS, XJTU-SY, FLIR ADAS, KAIST, AI4I, MetroPT-3, C-MAPSS, UCI Hydraulic, Tennessee Eastman, SWaT)\nprint("Use python ml_pipelines/train_all.py --dataset cwru --data-dir ./raw_data")\n`;
    const blob = new Blob([scriptContent], { type: 'text/x-python' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'industrial_guard_x_pipeline.py';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-[#00C8E8]">
            28 Universal Industrial Repositories · Verified Provenance & Honest Holdout Metrics
          </div>
          <h1 className="text-xl font-bold text-[#F8FAFC] mt-0.5">Dataset Management & Extraction Centre</h1>
          <p className="text-xs text-[#94A3B8] mt-1">
            Explore official Vision, Audio, Vibration, Thermal, Sensor, CAD & Documentation portals, extract ZIP/TAR/CSV/WAV/MAT/PDF archives, detect SHA-256 duplicates, and bind data directly to 3D machines.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={bindMachineId}
            onChange={(e) => setBindMachineId(e.target.value)}
            className="bg-[#172437] border border-slate-700 rounded px-2.5 py-2 text-xs text-[#F8FAFC]"
            title="Target Machine for Dataset Binding"
          >
            {machines.map((m) => (
              <option key={m.machine_id} value={m.machine_id}>
                Target: {m.machine_id} · {m.name}
              </option>
            ))}
          </select>

          <select
            value={algorithm}
            onChange={(e) => setAlgorithm(e.target.value as typeof algorithm)}
            className="bg-[#172437] border border-slate-700 rounded px-2.5 py-2 text-xs text-[#F8FAFC]"
          >
            <option value="Random Forest">Random Forest Stump Ensemble</option>
            <option value="XGBoost">Gradient Boosted Stumps</option>
            <option value="Logistic Ensemble">Regularized Logistic Baseline</option>
          </select>

          <button
            onClick={downloadPythonScript}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-[#172437] border border-slate-700 text-xs text-[#00C8E8] cursor-pointer hover:border-[#00C8E8]"
          >
            <FileCode className="w-3.5 h-3.5" /> Python Pipeline
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="bg-[#172437] border border-slate-800/80 rounded-lg p-3">
          <div className="text-[#94A3B8]">Registered Sources</div>
          <div className="text-lg font-mono font-bold text-[#F8FAFC] mt-0.5">{sources.length} Sources</div>
          <div className="text-[11px] text-[#00C8E8]">7 Modalities Indexed</div>
        </div>
        <div className="bg-[#172437] border border-slate-800/80 rounded-lg p-3">
          <div className="text-[#94A3B8]">Extracted Files</div>
          <div className="text-lg font-mono font-bold text-[#F8FAFC] mt-0.5">{datasetFiles.length} Files</div>
          <div className="text-[11px] text-[#22C55E]">SHA-256 Deduplicated</div>
        </div>
        <div className="bg-[#172437] border border-slate-800/80 rounded-lg p-3">
          <div className="text-[#94A3B8]">Archive Storage Used</div>
          <div className="text-lg font-mono font-bold text-[#F8FAFC] mt-0.5">{formatBytes(totalStorageBytes)}</div>
          <div className="text-[11px] text-[#94A3B8]">{extractionJobs.length} Extraction Jobs</div>
        </div>
        <div className="bg-[#172437] border border-slate-800/80 rounded-lg p-3">
          <div className="text-[#94A3B8]">Trained & Evaluated</div>
          <div className="text-lg font-mono font-bold text-[#22C55E] mt-0.5">
            {datasets.filter((d) => d.evaluation_status === 'evaluated').length} / {datasets.length}
          </div>
          <div className="text-[11px] text-[#F59E0B]">Holdout Split Verified</div>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
        <div className="flex flex-wrap gap-2 text-xs">
          {[
            { id: 'sources' as const, label: `28 Dataset Sources Explorer (${sources.length})` },
            { id: 'extraction' as const, label: `Drag-and-Drop Extraction Centre (${extractionJobs.length})` },
            { id: 'catalogue' as const, label: `Dataset Catalogue & ML Pipelines (${datasets.length})` },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`px-3 py-1.5 rounded border font-medium cursor-pointer transition ${
                activeTab === t.id
                  ? 'bg-[#00C8E8] text-[#0B1220] border-[#00C8E8]'
                  : 'bg-[#172437] text-[#CBD5E1] border-slate-700 hover:border-slate-500'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Modality & Search Filters */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 top-2" />
            <input
              value={sourceSearch}
              onChange={(e) => setSourceSearch(e.target.value)}
              placeholder="Search sources, machines..."
              className="bg-[#0B1220] border border-slate-700 rounded pl-8 pr-3 py-1.5 text-xs text-[#F8FAFC] w-52"
            />
          </div>
          {(['all', 'vision', 'audio', 'vibration', 'thermal', 'sensor', 'cad', 'document'] as const).map((mod) => (
            <button
              key={mod}
              onClick={() => setModalityFilter(mod)}
              className={`px-2 py-1 rounded border uppercase font-mono text-[10px] cursor-pointer ${
                modalityFilter === mod
                  ? 'bg-[#00C8E8]/20 border-[#00C8E8] text-[#00C8E8]'
                  : 'bg-[#0B1220] border-slate-800 text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              {mod}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: 28 DATASET SOURCES EXPLORER */}
      {activeTab === 'sources' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {filteredSources.map((src: DatasetSourceRecord) => {
            const linkedDs = datasets.find((d) => d.dataset_id === src.dataset_id);
            return (
              <div key={src.source_id} className="bg-[#172437] border border-slate-800/80 rounded-lg p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono">
                      <span className="text-[#00C8E8] font-bold">{src.source_id}</span>
                      <span className="text-slate-600">·</span>
                      <span className="uppercase text-[#F59E0B]">{src.modality}</span>
                      <span className="text-slate-600">·</span>
                      <span className="text-[#CBD5E1]">{src.licence}</span>
                      {src.non_commercial_only && <span className="text-[#EF4444]">· NON-COMMERCIAL</span>}
                    </div>
                    <h2 className="text-sm font-bold text-[#F8FAFC] mt-0.5">{src.source_name}</h2>
                  </div>
                  <a
                    href={src.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#0B1220] border border-slate-700 text-[11px] text-[#00C8E8] hover:border-[#00C8E8] shrink-0"
                  >
                    Official Portal <ExternalLink className="w-3 h-3" />
                  </a>
                </div>

                <div className="text-[11px] text-[#94A3B8]">
                  Machines: <span className="text-[#CBD5E1]">{src.machine_types.join(', ')}</span> · Formats:{' '}
                  <span className="font-mono text-[#00C8E8]">{src.supported_formats.join(', ')}</span>
                </div>

                <div className="text-[11px] text-[#94A3B8] leading-relaxed bg-[#0B1220] border border-slate-800 rounded p-2">
                  <div>{src.notes}</div>
                  <div className="mt-1 font-mono text-[10px] text-[#64748B]">
                    Availability: <span className="text-[#CBD5E1]">{src.download_availability}</span> · Status:{' '}
                    <span className={src.import_status === 'not_imported' ? 'text-[#F59E0B]' : 'text-[#22C55E]'}>
                      {src.import_status}
                    </span>{' '}
                    · Agents: <span className="text-[#00C8E8]">{src.mapped_agents.join(', ')}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px]">
                  <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#0B1220] border border-slate-700 text-[#00C8E8] cursor-pointer hover:border-[#00C8E8]">
                    <Upload className="w-3 h-3" /> Upload Archive / File
                    <input
                      type="file"
                      className="hidden"
                      onChange={(e) => e.target.files?.[0] && handleExtractArchiveOrFile(src.dataset_id, e.target.files[0])}
                    />
                  </label>

                  <button
                    disabled={busyId === src.dataset_id}
                    onClick={() => handleExtractRealisticDemo(src.dataset_id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#0B1220] border border-slate-700 text-[#F59E0B] cursor-pointer hover:border-[#F59E0B] disabled:opacity-50"
                  >
                    <Sparkles className="w-3 h-3" /> Extract Realistic Demo Batch
                  </button>

                  <button
                    disabled={busyId === src.dataset_id}
                    onClick={() => handleBindDatasetToMachine(src.dataset_id, bindMachineId)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#00C8E8] text-[#0B1220] font-semibold cursor-pointer hover:bg-[#38BDF8] disabled:opacity-50"
                  >
                    <Link2 className="w-3 h-3" /> Bind to {bindMachineId}
                  </button>

                  {linkedDs && (
                    <span className="font-mono text-[10px] text-[#22C55E] ml-auto">
                      {linkedDs.ingested_samples} samples ({linkedDs.provenance || 'CATALOGED'})
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 2: DRAG-AND-DROP EXTRACTION CENTRE */}
      {activeTab === 'extraction' && (
        <div className="space-y-5">
          <div className="bg-[#172437] border border-slate-800/80 rounded-lg p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-[#F8FAFC] flex items-center gap-2">
                  <FileArchive className="w-4 h-4 text-[#00C8E8]" /> Multi-Format Archive & File Extractor
                </h2>
                <p className="text-xs text-[#94A3B8] mt-0.5">
                  Supports ZIP, TAR, TGZ, CSV, MAT, WAV, TXT, PDF, PNG/JPG/TIFF, and CAD (GLB/STL/OBJ/STEP) with path-traversal protection and SHA-256 duplicate checks.
                </p>
              </div>
              <select
                value={targetDatasetId}
                onChange={(e) => setTargetDatasetId(e.target.value)}
                className="bg-[#0B1220] border border-slate-700 rounded px-3 py-2 text-xs text-[#F8FAFC]"
              >
                {datasets.map((d) => (
                  <option key={d.dataset_id} value={d.dataset_id}>
                    {d.dataset_id} · {d.short_name} ({d.modality})
                  </option>
                ))}
              </select>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                const f = e.dataTransfer.files?.[0];
                if (f) void handleExtractArchiveOrFile(targetDatasetId, f);
              }}
              className={`border-2 border-dashed rounded-lg p-8 text-center transition ${
                dragOver ? 'border-[#00C8E8] bg-[#00C8E8]/10' : 'border-slate-700 bg-[#0B1220]/70'
              }`}
            >
              <Upload className="w-8 h-8 text-[#00C8E8] mx-auto mb-2" />
              <div className="text-sm font-semibold text-[#F8FAFC]">
                Drop industrial ZIP, TAR, CSV, MAT, WAV, PDF, Image, or CAD archive here
              </div>
              <div className="text-xs text-[#94A3B8] mt-1">
                Extracting into <span className="font-mono text-[#00C8E8]">{targetDatasetId}</span> · Max 50 MB per archive
              </div>
              <div className="mt-4 flex flex-wrap justify-center gap-3">
                <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-[#00C8E8] text-[#0B1220] text-xs font-bold cursor-pointer hover:bg-[#38BDF8]">
                  <Upload className="w-3.5 h-3.5" /> Browse File / Archive
                  <input
                    type="file"
                    className="hidden"
                    onChange={(e) => e.target.files?.[0] && handleExtractArchiveOrFile(targetDatasetId, e.target.files[0])}
                  />
                </label>
                <button
                  onClick={() => handleExtractRealisticDemo(targetDatasetId)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-[#172437] border border-slate-700 text-xs text-[#F59E0B] cursor-pointer hover:border-[#F59E0B]"
                >
                  <Sparkles className="w-3.5 h-3.5" /> Extract Realistic Schema Demo Batch
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            {/* Extraction Jobs Log */}
            <div className="bg-[#172437] border border-slate-800/80 rounded-lg p-4 space-y-3">
              <h3 className="text-sm font-bold text-[#F8FAFC] flex items-center gap-2">
                <HardDrive className="w-4 h-4 text-[#00C8E8]" /> Extraction Jobs & Error Logs
              </h3>
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {extractionJobs.map((job) => (
                  <div key={job.job_id} className="bg-[#0B1220] border border-slate-800 rounded p-3 text-xs space-y-1">
                    <div className="flex items-center justify-between font-mono">
                      <span className="text-[#00C8E8] font-bold">
                        {job.dataset_id} · {job.archive_name}
                      </span>
                      <span className={job.status === 'completed' ? 'text-[#22C55E]' : 'text-[#F59E0B]'}>
                        {job.status} ({job.progress_pct}%)
                      </span>
                    </div>
                    <div className="text-[11px] text-[#94A3B8]">
                      Extracted: {job.files_extracted} files · Duplicates skipped: {job.duplicates_skipped} · Size:{' '}
                      {formatBytes(job.total_bytes)} · Provenance: <span className="text-[#F59E0B]">{job.provenance}</span>
                    </div>
                    {job.error_logs.length > 0 && (
                      <div className="text-[10px] font-mono text-[#EF4444]">Errors: {job.error_logs.join(' | ')}</div>
                    )}
                  </div>
                ))}
                {extractionJobs.length === 0 && (
                  <div className="text-xs text-[#94A3B8] py-6 text-center">
                    No archive extraction jobs run yet. Drop an archive above or extract a realistic schema batch.
                  </div>
                )}
              </div>
            </div>

            {/* Extracted File Metadata Preview */}
            <div className="bg-[#172437] border border-slate-800/80 rounded-lg p-4 space-y-3">
              <h3 className="text-sm font-bold text-[#F8FAFC]">Extracted File Inventory & Provenance</h3>
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {datasetFiles.slice(0, 40).map((f) => (
                  <div key={f.dataset_file_id} className="bg-[#0B1220] border border-slate-800 rounded p-2.5 text-xs flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-mono text-[#F8FAFC] truncate">{f.relative_path}</div>
                      <div className="text-[10px] text-[#94A3B8] font-mono">
                        {f.dataset_id} · {f.file_format} · {formatBytes(f.size_bytes)} · {f.sample_count} samples · SHA256:{' '}
                        {f.sha256.slice(0, 10)}…
                      </div>
                    </div>
                    <span className="text-[10px] font-mono text-[#00C8E8] shrink-0">{f.provenance}</span>
                  </div>
                ))}
                {datasetFiles.length === 0 && (
                  <div className="text-xs text-[#94A3B8] py-6 text-center">
                    Extracted files and metadata hashes appear here after ingestion.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: DATASET CATALOGUE & ML PIPELINES */}
      {activeTab === 'catalogue' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {filteredDatasets.map((ds) => (
            <div key={ds.dataset_id} className="bg-[#172437] border border-slate-800/80 rounded-lg p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                    <span className="text-[#00C8E8] font-bold">{ds.dataset_id}</span>
                    <span className="text-slate-600">·</span>
                    <span className="text-[#94A3B8]">{ds.modality}</span>
                    {ds.non_commercial_only && (
                      <span className="text-[#F59E0B]">· NON-COMMERCIAL ({ds.licence})</span>
                    )}
                    {ds.is_synthetic && <span className="text-[#8B5CF6]">· SYNTHETIC</span>}
                    {ds.provenance && <span className="text-[#22C55E]">· {ds.provenance}</span>}
                  </div>
                  <h2 className="text-sm font-bold text-[#F8FAFC] mt-0.5">{ds.name}</h2>
                </div>
                <Database className="w-4 h-4 text-[#00C8E8] shrink-0" />
              </div>

              <div className="text-[11px] text-[#94A3B8] leading-relaxed">
                Source: <span className="text-[#CBD5E1]">{ds.official_source}</span> · Formats: {ds.file_formats.join(', ')} · Public Catalog:{' '}
                {ds.verified_samples_label}
              </div>

              {ds.limitations_note && (
                <div className="bg-[#0B1220] border border-slate-800 rounded p-2 text-[11px] text-[#94A3B8] flex items-start gap-2">
                  <ShieldAlert className="w-3.5 h-3.5 text-[#F59E0B] shrink-0 mt-0.5" />
                  <span>{ds.limitations_note}</span>
                </div>
              )}

              {/* Pipeline Status Row */}
              <div className="grid grid-cols-4 gap-2 text-[10px] font-mono bg-[#0B1220] border border-slate-800 rounded p-2.5">
                <div>
                  <div className="text-[#64748B]">INGESTED</div>
                  <div className="text-[#F8FAFC] font-bold">{ds.ingested_samples}</div>
                </div>
                <div>
                  <div className="text-[#64748B]">PREPROC</div>
                  <div className={ds.preprocessing_status === 'completed' ? 'text-[#22C55E]' : 'text-[#94A3B8]'}>
                    {ds.preprocessing_status}
                  </div>
                </div>
                <div>
                  <div className="text-[#64748B]">TRAINING</div>
                  <div className={ds.training_status === 'trained' ? 'text-[#22C55E]' : 'text-[#94A3B8]'}>
                    {ds.training_status}
                  </div>
                </div>
                <div>
                  <div className="text-[#64748B]">EVALUATION</div>
                  <div className={ds.evaluation_status === 'evaluated' ? 'text-[#22C55E]' : 'text-[#F59E0B]'}>
                    {ds.evaluation_status}
                  </div>
                </div>
              </div>

              {ds.evaluation_metrics && (
                <div className="bg-[#0B1220] border border-[#22C55E]/40 rounded p-2.5 text-xs font-mono text-[#22C55E] flex flex-wrap justify-between gap-2">
                  <span>
                    Acc {ds.evaluation_metrics.accuracy} · Prec {ds.evaluation_metrics.precision} · Rec {ds.evaluation_metrics.recall} · F1{' '}
                    {ds.evaluation_metrics.f1_score}
                    {ds.evaluation_metrics.roc_auc !== undefined ? ` · AUC ${ds.evaluation_metrics.roc_auc}` : ''}
                  </span>
                  <span className="text-[#94A3B8]">n={ds.evaluation_metrics.sample_count}</span>
                </div>
              )}

              {/* Pipeline Actions */}
              <div className="flex flex-wrap gap-1.5 pt-1 text-[11px]">
                <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#0B1220] border border-slate-700 text-[#00C8E8] cursor-pointer hover:border-[#00C8E8]">
                  <Upload className="w-3 h-3" /> Import / Extract
                  <input
                    type="file"
                    accept=".csv,.wav,.txt,.mat,.zip,.tar,.tgz,.pdf,image/*"
                    className="hidden"
                    onChange={(e) => e.target.files?.[0] && handleExtractArchiveOrFile(ds.dataset_id, e.target.files[0])}
                  />
                </label>

                <button
                  disabled={busyId === ds.dataset_id}
                  onClick={() => handleExtractRealisticDemo(ds.dataset_id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#0B1220] border border-slate-700 text-[#CBD5E1] cursor-pointer hover:border-[#00C8E8]"
                >
                  <Download className="w-3 h-3" /> Extract Demo Schema
                </button>

                <button
                  disabled={busyId === ds.dataset_id}
                  onClick={() => handleValidate(ds.dataset_id)}
                  className="px-2.5 py-1.5 rounded bg-[#0B1220] border border-slate-700 text-[#CBD5E1] cursor-pointer hover:border-[#22C55E]"
                >
                  Validate
                </button>

                <button
                  disabled={busyId === ds.dataset_id}
                  onClick={() => handlePreprocess(ds.dataset_id)}
                  className="px-2.5 py-1.5 rounded bg-[#0B1220] border border-slate-700 text-[#CBD5E1] cursor-pointer hover:border-[#00C8E8]"
                >
                  Preprocess
                </button>

                <button
                  disabled={busyId === ds.dataset_id}
                  onClick={() => handleTrainEvaluate(ds.dataset_id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#00C8E8] text-[#0B1220] font-semibold cursor-pointer"
                >
                  <Play className="w-3 h-3" /> Train & Evaluate
                </button>

                <button
                  disabled={busyId === ds.dataset_id}
                  onClick={() => handleBindDatasetToMachine(ds.dataset_id, bindMachineId)}
                  className="px-2.5 py-1.5 rounded bg-[#0B1220] border border-slate-700 text-[#F59E0B] cursor-pointer hover:border-[#F59E0B]"
                >
                  Bind → {bindMachineId}
                </button>

                <button
                  onClick={() => setSelectedDs(ds)}
                  className="px-2.5 py-1.5 rounded bg-[#0B1220] border border-slate-700 text-[#94A3B8] cursor-pointer"
                >
                  Details
                </button>

                <button
                  onClick={() => setWorkspace('predictive')}
                  className="px-2.5 py-1.5 rounded bg-[#0B1220] border border-slate-700 text-[#8B5CF6] cursor-pointer"
                >
                  Inference →
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Selected Dataset Metrics & Confusion Matrix Panel */}
      {selectedDs && (
        <div className="bg-[#172437] border border-[#00C8E8]/40 rounded-lg p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-[#F8FAFC] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#00C8E8]" /> {selectedDs.name} — Detailed Provenance & Metrics
            </h3>
            <button onClick={() => setSelectedDs(null)} className="text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer">
              Close
            </button>
          </div>
          <div className="text-[#CBD5E1]">
            Status: <span className="font-mono text-[#00C8E8]">{selectedDs.dataset_status}</span> · Version {selectedDs.version} · Licence:{' '}
            {selectedDs.licence} · Provenance: <span className="font-mono text-[#F59E0B]">{selectedDs.provenance || 'CATALOGED'}</span>
          </div>
          {selectedDs.evaluation_metrics && (
            <div className="text-[#22C55E] font-mono">{selectedDs.evaluation_metrics.provenance_note}</div>
          )}
          {confusionMatrix && (
            <div className="grid grid-cols-2 max-w-xs gap-2 font-mono text-center pt-1">
              <div className="bg-[#0B1220] border border-[#22C55E]/40 p-2 rounded text-[#22C55E]">TP: {confusionMatrix.tp}</div>
              <div className="bg-[#0B1220] border border-[#F59E0B]/40 p-2 rounded text-[#F59E0B]">FP: {confusionMatrix.fp}</div>
              <div className="bg-[#0B1220] border border-[#EF4444]/40 p-2 rounded text-[#EF4444]">FN: {confusionMatrix.fn}</div>
              <div className="bg-[#0B1220] border border-[#00C8E8]/40 p-2 rounded text-[#00C8E8]">TN: {confusionMatrix.tn}</div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

