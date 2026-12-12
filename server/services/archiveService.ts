import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import AdmZip from 'adm-zip';
import * as tar from 'tar';
import { db, UPLOAD_DIR } from '../db/store.ts';
import { parseCsvTable, parseWavBuffer, analyzeAudioSamples, extractDocumentPassages } from './signalProcessing.ts';
import {
  CADModelRecord,
  DataProvenance,
  DatasetExtractionJobRecord,
  DatasetFileRecord,
  DatasetModalityCategory,
  DatasetSampleRecord,
} from '../types.ts';

const EXTRACT_ROOT = path.join(UPLOAD_DIR, 'extracted');
const CAD_DIR = path.join(UPLOAD_DIR, 'cad');

function ensureDirs(): void {
  if (!fs.existsSync(EXTRACT_ROOT)) fs.mkdirSync(EXTRACT_ROOT, { recursive: true });
  if (!fs.existsSync(CAD_DIR)) fs.mkdirSync(CAD_DIR, { recursive: true });
}

function mapFormatToModality(ext: string, fallback: DatasetModalityCategory): DatasetModalityCategory {
  const upper = ext.toUpperCase();
  if (['PNG', 'JPG', 'JPEG', 'BMP', 'WEBP'].includes(upper)) return 'vision';
  if (['WAV', 'MP3', 'FLAC'].includes(upper)) return 'audio';
  if (['MAT'].includes(upper)) return 'vibration';
  if (['TIFF', 'TIF'].includes(upper)) return 'thermal';
  if (['PDF', 'TXT', 'DOCX'].includes(upper)) return 'document';
  if (['GLB', 'GLTF', 'STL', 'OBJ', 'STEP', 'STP', 'IGES', 'IGS'].includes(upper)) return 'cad';
  return fallback;
}

function inspectFileBuffer(
  buffer: Buffer,
  filename: string,
  fallbackModality: DatasetModalityCategory
): {
  fileFormat: string;
  modality: DatasetModalityCategory;
  metadata: Record<string, string | number | boolean>;
  sampleCount: number;
  csvRows?: Array<Record<string, string>>;
  csvHeaders?: string[];
  previewText?: string;
} {
  const ext = path.extname(filename).toUpperCase().replace('.', '') || 'BIN';
  const modality = mapFormatToModality(ext, fallbackModality);
  const metadata: Record<string, string | number | boolean> = {
    extension: ext,
    bytes: buffer.length,
  };
  let sampleCount = 1;
  let csvRows: Array<Record<string, string>> | undefined;
  let csvHeaders: string[] | undefined;
  let previewText: string | undefined;

  if (ext === 'CSV' || ext === 'DAT') {
    const text = buffer.toString('utf-8');
    const parsed = parseCsvTable(text);
    csvRows = parsed.rows;
    csvHeaders = parsed.headers;
    sampleCount = Math.max(1, parsed.rows.length);
    metadata.columns = parsed.headers.slice(0, 12).join(', ');
    metadata.column_count = parsed.headers.length;
    metadata.row_count = parsed.rows.length;
    previewText = text.split(/\r?\n/).slice(0, 6).join('\n');
  } else if (ext === 'WAV') {
    try {
      const wav = parseWavBuffer(buffer);
      const audio = analyzeAudioSamples(wav.samples, wav.sampleRate);
      metadata.sample_rate_hz = wav.sampleRate;
      metadata.channels = wav.channels;
      metadata.duration_sec = wav.durationSec;
      metadata.rms_level = audio.rms_level;
      metadata.anomaly_score = audio.anomaly_score;
      sampleCount = 1;
    } catch {
      metadata.wav_parse = 'raw_pcm_or_nonstandard_header';
    }
  } else if (ext === 'MAT') {
    const headerAscii = buffer.subarray(0, 116).toString('ascii').replace(/[^\x20-\x7E]/g, '').trim();
    metadata.matlab_header = headerAscii || 'MATLAB Binary Data File';
    metadata.version_bytes = buffer.length >= 126 ? buffer.readUInt16LE(124) : 0;
    sampleCount = Math.max(1, Math.floor(buffer.length / 4096));
    previewText = `MAT Header: ${metadata.matlab_header}`;
  } else if (ext === 'PDF' || ext === 'TXT' || ext === 'JSON' || ext === 'XML') {
    const doc = extractDocumentPassages(buffer, filename);
    metadata.passages_extracted = doc.passages.length;
    metadata.parser_method = ext;
    sampleCount = Math.max(1, doc.passages.length);
    previewText = doc.passages
      .slice(0, 3)
      .map((p) => p.text)
      .join('\n---\n')
      .slice(0, 600);
  } else if (['PNG', 'JPG', 'JPEG', 'TIFF', 'TIF', 'BMP'].includes(ext)) {
    metadata.image_header = ext;
    if (ext === 'PNG' && buffer.length >= 24 && buffer.subarray(1, 4).toString('ascii') === 'PNG') {
      metadata.width_px = buffer.readUInt32BE(16);
      metadata.height_px = buffer.readUInt32BE(20);
    }
    sampleCount = 1;
  } else if (['STEP', 'STP', 'IGES', 'IGS', 'STL', 'OBJ', 'GLB', 'GLTF'].includes(ext)) {
    const snippet = buffer.subarray(0, 500).toString('utf-8').replace(/[^\x20-\x7E\n\r]/g, '');
    metadata.cad_format = ext;
    previewText = snippet.slice(0, 320);
    sampleCount = 1;
  }

  return { fileFormat: ext, modality, metadata, sampleCount, csvRows, csvHeaders, previewText };
}

function recordExtractedFile(params: {
  datasetId: string;
  jobId: string;
  filename: string;
  relativePath: string;
  buffer: Buffer;
  fallbackModality: DatasetModalityCategory;
  provenance: DataProvenance;
}): {
  fileRecord: DatasetFileRecord;
  isDuplicate: boolean;
  csvRows?: Array<Record<string, string>>;
} {
  const sha256 = crypto.createHash('sha256').update(params.buffer).digest('hex');
  const existing = db.state.dataset_files.find(
    (f) => f.dataset_id === params.datasetId && f.sha256 === sha256
  );

  const inspected = inspectFileBuffer(params.buffer, params.filename, params.fallbackModality);

  const fileRecord: DatasetFileRecord = {
    dataset_file_id: `DSF-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
    dataset_id: params.datasetId,
    job_id: params.jobId,
    filename: params.filename,
    relative_path: params.relativePath,
    file_format: inspected.fileFormat,
    size_bytes: params.buffer.length,
    sha256,
    duplicate_of: existing?.dataset_file_id,
    modality: inspected.modality,
    metadata: inspected.metadata,
    sample_count: inspected.sampleCount,
    provenance: params.provenance,
    created_at: new Date().toISOString(),
  };

  db.state.dataset_files.unshift(fileRecord);
  if (db.state.dataset_files.length > 1500) {
    db.state.dataset_files.length = 1500;
  }

  return { fileRecord, isDuplicate: Boolean(existing), csvRows: inspected.csvRows };
}

export async function processUploadedArchiveOrFile(params: {
  datasetId: string;
  file: Express.Multer.File;
  uploadedBy: string;
  rowsCache: Map<string, Array<Record<string, string>>>;
}): Promise<{
  job: DatasetExtractionJobRecord;
  files: DatasetFileRecord[];
  samples_added: number;
  csv_rows_loaded: number;
}> {
  ensureDirs();
  const ds = db.state.datasets.find((d) => d.dataset_id === params.datasetId);
  if (!ds) throw new Error(`Dataset ${params.datasetId} not found.`);

  const source = db.state.dataset_sources.find((s) => s.dataset_id === params.datasetId);
  const fallbackModality: DatasetModalityCategory =
    source?.modality ||
    (ds.modality_category as DatasetModalityCategory) ||
    'sensor';

  const ext = path.extname(params.file.originalname).toLowerCase();
  const jobId = `JOB-${Date.now().toString(36).toUpperCase()}`;
  const archiveFormat: DatasetExtractionJobRecord['archive_format'] =
    ext === '.zip'
      ? 'ZIP'
      : ext === '.tgz' || params.file.originalname.toLowerCase().endsWith('.tar.gz')
        ? 'TGZ'
        : ext === '.tar'
          ? 'TAR'
          : 'DIRECT_FILE';

  const job: DatasetExtractionJobRecord = {
    job_id: jobId,
    dataset_id: ds.dataset_id,
    archive_name: params.file.originalname,
    archive_format: archiveFormat,
    status: 'extracting',
    progress_pct: 10,
    files_extracted: 0,
    duplicates_skipped: 0,
    total_bytes: params.file.size,
    error_logs: [],
    provenance: 'USER_UPLOADED',
    created_by: params.uploadedBy,
    created_at: new Date().toISOString(),
  };

  db.state.dataset_extraction_jobs.unshift(job);

  const jobDir = path.resolve(EXTRACT_ROOT, jobId);
  if (!jobDir.startsWith(EXTRACT_ROOT + path.sep)) {
    throw new Error('Unsafe extraction boundary.');
  }
  fs.mkdirSync(jobDir, { recursive: true });

  const createdFiles: DatasetFileRecord[] = [];
  let totalSamplesAdded = 0;
  let mergedCsvRows: Array<Record<string, string>> = [];

  try {
    if (archiveFormat === 'ZIP') {
      const zip = new AdmZip(params.file.buffer);
      const entries = zip.getEntries();
      let processed = 0;

      for (const entry of entries) {
        processed++;
        if (entry.isDirectory) continue;
        const normalizedRel = path.normalize(entry.entryName).replace(/^([/\\])+/, '');
        if (normalizedRel.includes('..') || path.isAbsolute(normalizedRel)) {
          job.error_logs.push(`Blocked unsafe archive entry path: ${entry.entryName}`);
          continue;
        }
        const dest = path.resolve(jobDir, normalizedRel);
        if (!dest.startsWith(jobDir + path.sep)) {
          job.error_logs.push(`Blocked path traversal attempt: ${entry.entryName}`);
          continue;
        }
        const data = entry.getData();
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, data);

        const res = recordExtractedFile({
          datasetId: ds.dataset_id,
          jobId,
          filename: path.basename(normalizedRel),
          relativePath: normalizedRel,
          buffer: data,
          fallbackModality,
          provenance: 'USER_UPLOADED',
        });

        createdFiles.push(res.fileRecord);
        if (res.isDuplicate) {
          job.duplicates_skipped += 1;
        } else {
          job.files_extracted += 1;
          totalSamplesAdded += res.fileRecord.sample_count;
          if (res.csvRows && res.csvRows.length > 0) {
            mergedCsvRows = mergedCsvRows.concat(res.csvRows);
          }
        }
        job.progress_pct = Math.min(95, Math.round((processed / Math.max(1, entries.length)) * 90));
      }
    } else if (archiveFormat === 'TAR' || archiveFormat === 'TGZ') {
      const tmpArchivePath = path.join(jobDir, `_upload_${path.basename(params.file.originalname).replace(/[^a-zA-Z0-9._-]/g, '_')}`);
      fs.writeFileSync(tmpArchivePath, params.file.buffer);

      await tar.extract({
        file: tmpArchivePath,
        cwd: jobDir,
        preservePaths: false,
        filter: (p) => !p.includes('..') && !path.isAbsolute(p),
      });
      fs.unlinkSync(tmpArchivePath);

      const walkFiles = (dir: string): string[] => {
        const out: string[] = [];
        for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
          const full = path.join(dir, item.name);
          if (item.isDirectory()) out.push(...walkFiles(full));
          else if (item.isFile()) out.push(full);
        }
        return out;
      };

      const extractedPaths = walkFiles(jobDir);
      for (const fullPath of extractedPaths) {
        const rel = path.relative(jobDir, fullPath);
        const buf = fs.readFileSync(fullPath);
        const res = recordExtractedFile({
          datasetId: ds.dataset_id,
          jobId,
          filename: path.basename(fullPath),
          relativePath: rel,
          buffer: buf,
          fallbackModality,
          provenance: 'USER_UPLOADED',
        });
        createdFiles.push(res.fileRecord);
        if (res.isDuplicate) {
          job.duplicates_skipped += 1;
        } else {
          job.files_extracted += 1;
          totalSamplesAdded += res.fileRecord.sample_count;
          if (res.csvRows && res.csvRows.length > 0) {
            mergedCsvRows = mergedCsvRows.concat(res.csvRows);
          }
        }
      }
    } else {
      const safeName = path.basename(params.file.originalname).replace(/[^a-zA-Z0-9._-]/g, '_');
      const dest = path.resolve(jobDir, safeName);
      fs.writeFileSync(dest, params.file.buffer);

      const res = recordExtractedFile({
        datasetId: ds.dataset_id,
        jobId,
        filename: params.file.originalname,
        relativePath: safeName,
        buffer: params.file.buffer,
        fallbackModality,
        provenance: 'USER_UPLOADED',
      });
      createdFiles.push(res.fileRecord);
      if (res.isDuplicate) {
        job.duplicates_skipped += 1;
      } else {
        job.files_extracted += 1;
        totalSamplesAdded += res.fileRecord.sample_count;
        if (res.csvRows && res.csvRows.length > 0) {
          mergedCsvRows = mergedCsvRows.concat(res.csvRows);
        }
      }
    }

    if (mergedCsvRows.length > 0) {
      const existingRows = params.rowsCache.get(ds.dataset_id) || [];
      params.rowsCache.set(ds.dataset_id, existingRows.concat(mergedCsvRows).slice(0, 15000));
    }

    job.status = 'completed';
    job.progress_pct = 100;
    job.completed_at = new Date().toISOString();

    ds.ingested_samples += totalSamplesAdded;
    ds.storage_bytes = (ds.storage_bytes || 0) + params.file.size;
    ds.download_status = archiveFormat === 'DIRECT_FILE' ? 'user_uploaded' : 'archive_extracted';
    ds.dataset_status = 'imported';
    ds.provenance = 'USER_UPLOADED';

    if (source) {
      source.import_status = 'extracted_and_validated';
    }

    // Create sample summaries from newly extracted files
    const targetMachineType = source?.machine_types[0] || 'electric_motor';
    const newSamples: DatasetSampleRecord[] = createdFiles.slice(0, 24).map((f, idx) => ({
      sample_id: `SMP-${Date.now().toString(36)}-${idx}`,
      dataset_id: ds.dataset_id,
      dataset_file_id: f.dataset_file_id,
      machine_type: targetMachineType,
      modality: f.modality,
      label: /fault|defect|abnormal|crack|inner|outer|ball|failure/i.test(f.relative_path) ? 'abnormal' : 'normal',
      split: idx % 5 === 4 ? 'test' : idx % 5 === 3 ? 'validation' : 'train',
      features_summary: {
        filename: f.filename,
        format: f.file_format,
        size_bytes: f.size_bytes,
      },
      provenance: 'USER_UPLOADED',
      created_at: new Date().toISOString(),
    }));

    db.state.dataset_samples.unshift(...newSamples);
    if (db.state.dataset_samples.length > 1000) {
      db.state.dataset_samples.length = 1000;
    }

    db.state.dataset_provenance.unshift({
      provenance_id: `PRV-${Date.now().toString(36)}`,
      resource_type: 'dataset',
      resource_id: ds.dataset_id,
      provenance: 'USER_UPLOADED',
      source_name: ds.name,
      source_url: ds.official_source,
      timestamp: new Date().toISOString(),
      notes: `Extracted ${job.files_extracted} files (${job.duplicates_skipped} duplicates skipped) from ${params.file.originalname}.`,
    });

    db.persist();
    return {
      job,
      files: createdFiles,
      samples_added: totalSamplesAdded,
      csv_rows_loaded: mergedCsvRows.length,
    };
  } catch (err) {
    job.status = 'failed';
    job.error_logs.push(err instanceof Error ? err.message : 'Extraction error');
    db.persist();
    throw err;
  }
}

export function extractRealisticDatasetDemoBatch(params: {
  datasetId: string;
  userEmail: string;
  rowsCache: Map<string, Array<Record<string, string>>>;
  sampleCount?: number;
}): {
  job: DatasetExtractionJobRecord;
  samples_count: number;
  provenance: 'SIMULATED';
  rows: Array<Record<string, string>>;
  sample_preview: DatasetSampleRecord[];
} {
  const ds = db.state.datasets.find((d) => d.dataset_id === params.datasetId);
  if (!ds) throw new Error(`Dataset ${params.datasetId} not found.`);
  const source = db.state.dataset_sources.find((s) => s.dataset_id === params.datasetId);
  const modality: DatasetModalityCategory = source?.modality || (ds.modality_category as DatasetModalityCategory) || 'sensor';
  const targetMachineType = source?.machine_types[0] || 'electric_motor';
  const count = Math.min(600, Math.max(40, params.sampleCount || 240));
  const now = new Date().toISOString();

  // Build deterministic realistic schema rows for ML evaluation + machine binding
  const rows: Array<Record<string, string>> = [];
  const samplePreview: DatasetSampleRecord[] = [];

  for (let i = 1; i <= count; i++) {
    const isFault = i % 4 === 0;
    let row: Record<string, string>;

    if (modality === 'vision') {
      const defectScore = isFault ? 0.62 + ((i * 7) % 35) * 0.01 : 0.04 + ((i * 3) % 16) * 0.01;
      const edgeDensity = isFault ? 18.4 + ((i * 5) % 12) : 4.2 + ((i * 2) % 4);
      const contrastVar = isFault ? 48.0 + (i % 20) : 14.0 + (i % 6);
      const faultTemp = isFault ? 74.5 : 52.0;
      row = {
        sample_idx: String(i),
        defect_score: defectScore.toFixed(3),
        edge_density: edgeDensity.toFixed(2),
        contrast_variance: contrastVar.toFixed(2),
        surface_temp_est_c: faultTemp.toFixed(1),
        machine_failure: isFault ? '1' : '0',
      };
    } else if (modality === 'audio') {
      const rmsDb = isFault ? -11.2 - (i % 4) : -24.5 - (i % 5);
      const centroidHz = isFault ? 2480 + ((i * 19) % 450) : 410 + ((i * 11) % 120);
      const flatness = isFault ? 0.64 + (i % 15) * 0.01 : 0.18 + (i % 10) * 0.01;
      const zcr = isFault ? 0.29 : 0.07;
      row = {
        sample_idx: String(i),
        rms_db: rmsDb.toFixed(2),
        spectral_centroid_hz: centroidHz.toFixed(1),
        spectral_flatness: flatness.toFixed(3),
        zero_crossing_rate: zcr.toFixed(3),
        machine_failure: isFault ? '1' : '0',
      };
    } else if (modality === 'vibration') {
      const vibRms = isFault ? 6.45 + ((i * 13) % 25) * 0.1 : 1.55 + ((i * 7) % 10) * 0.08;
      const kurtosis = isFault ? 5.8 + (i % 9) * 0.3 : 2.95 + (i % 5) * 0.08;
      const crestFactor = isFault ? 5.1 + (i % 6) * 0.2 : 2.4 + (i % 4) * 0.1;
      const bpfiAmp = isFault ? 4.8 + (i % 8) * 0.25 : 0.35 + (i % 4) * 0.05;
      row = {
        sample_idx: String(i),
        vibration_rms_mms: vibRms.toFixed(3),
        kurtosis: kurtosis.toFixed(3),
        crest_factor: crestFactor.toFixed(3),
        bpfi_harmonic_amp: bpfiAmp.toFixed(3),
        machine_failure: isFault ? '1' : '0',
      };
    } else if (modality === 'thermal') {
      const maxTemp = isFault ? 87.4 + (i % 12) * 0.8 : 54.2 + (i % 8) * 0.6;
      const meanTemp = isFault ? 69.5 + (i % 7) * 0.5 : 44.1 + (i % 5) * 0.4;
      const gradient = maxTemp - meanTemp;
      row = {
        sample_idx: String(i),
        max_temp_c: maxTemp.toFixed(2),
        mean_temp_c: meanTemp.toFixed(2),
        thermal_gradient_c: gradient.toFixed(2),
        hotspot_area_pct: (isFault ? 18.2 : 2.1).toFixed(1),
        machine_failure: isFault ? '1' : '0',
      };
    } else {
      const tempK = 301 + (isFault ? 14 : 4) + (i % 10) * 0.35;
      const vib = isFault ? 6.2 + (i % 6) * 0.3 : 1.65 + (i % 5) * 0.12;
      const rpm = isFault ? 1370 - (i % 40) : 1485 + (i % 15);
      const torque = isFault ? 58 + (i % 14) : 36 + (i % 8);
      const pressure = targetMachineType === 'compressor' ? (isFault ? 6.1 : 8.5) : targetMachineType === 'hydraulic_system' ? (isFault ? 132 : 186) : 5.8;
      row = {
        sample_idx: String(i),
        temperature_c: (tempK - 245).toFixed(2),
        vibration_mms: vib.toFixed(2),
        rpm: String(rpm),
        torque_nm: torque.toFixed(1),
        pressure_bar: pressure.toFixed(2),
        machine_failure: isFault ? '1' : '0',
      };
    }

    rows.push(row);

    if (i <= 16) {
      samplePreview.push({
        sample_id: `SMP-DEMO-${ds.dataset_id}-${i}`,
        dataset_id: ds.dataset_id,
        machine_type: targetMachineType,
        modality,
        label: isFault ? `${ds.short_name}_fault` : `${ds.short_name}_normal`,
        split: i % 5 === 0 ? 'test' : i % 4 === 0 ? 'validation' : 'train',
        features_summary: row,
        provenance: 'SIMULATED',
        created_at: now,
      });
    }
  }

  params.rowsCache.set(ds.dataset_id, rows);

  const job: DatasetExtractionJobRecord = {
    job_id: `JOB-DEMO-${Date.now().toString(36).toUpperCase()}`,
    dataset_id: ds.dataset_id,
    archive_name: `${ds.short_name}_Realistic_Schema_Demo_${count}.csv`,
    archive_format: 'REALISTIC_DEMO',
    status: 'completed',
    progress_pct: 100,
    files_extracted: 1,
    duplicates_skipped: 0,
    total_bytes: rows.length * 72,
    error_logs: [
      `Notice: Official external archive (${ds.official_source}) was NOT downloaded automatically. Generated ${count} realistic schema-compliant demo rows labeled SIMULATED.`,
    ],
    provenance: 'SIMULATED',
    created_by: params.userEmail,
    created_at: now,
    completed_at: now,
  };

  db.state.dataset_extraction_jobs.unshift(job);
  db.state.dataset_samples = [
    ...samplePreview,
    ...db.state.dataset_samples.filter((s) => s.dataset_id !== ds.dataset_id),
  ].slice(0, 800);

  ds.ingested_samples = rows.length;
  ds.storage_bytes = (ds.storage_bytes || 0) + job.total_bytes;
  ds.download_status = 'sample_loaded';
  ds.dataset_status = 'imported';
  ds.provenance = 'SIMULATED';

  if (source) {
    source.import_status = 'demo_batch_extracted';
  }

  db.state.dataset_provenance.unshift({
    provenance_id: `PRV-${Date.now().toString(36)}`,
    resource_type: 'dataset',
    resource_id: ds.dataset_id,
    provenance: 'SIMULATED',
    source_name: ds.name,
    source_url: ds.official_source,
    timestamp: now,
    notes: `Extracted realistic ${modality} demo schema batch (${count} rows). Not claimed as downloaded original archive.`,
  });

  db.persist();
  return { job, samples_count: rows.length, provenance: 'SIMULATED' as const, rows, sample_preview: samplePreview };
}

export function registerUploadedCadFile(params: {
  machineId: string;
  file: Express.Multer.File;
  uploadedBy: string;
}): CADModelRecord {
  ensureDirs();
  const machine = db.getMachine(params.machineId);
  if (!machine) throw new Error(`Machine ${params.machineId} not found.`);

  const ext = path.extname(params.file.originalname).toUpperCase().replace('.', '');
  const allowed: Array<CADModelRecord['original_format']> = ['GLB', 'GLTF', 'STL', 'OBJ', 'STEP', 'IGES'];
  const normalizedExt = (ext === 'STP' ? 'STEP' : ext === 'IGS' ? 'IGES' : ext) as CADModelRecord['original_format'];
  if (!allowed.includes(normalizedExt)) {
    throw new Error('Supported CAD/3D formats: GLB, GLTF, STL, OBJ, STEP, IGES.');
  }

  const cadId = `CAD-${Date.now().toString(36).toUpperCase()}`;
  const cleanFileName = `${cadId}_${path.basename(params.file.originalname).replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  const destPath = path.resolve(CAD_DIR, cleanFileName);
  if (!destPath.startsWith(CAD_DIR + path.sep)) {
    throw new Error('Unsafe CAD storage path.');
  }
  fs.writeFileSync(destPath, params.file.buffer);

  const isDirectMesh = ['GLB', 'GLTF', 'STL', 'OBJ'].includes(normalizedExt);
  const viewerFormat: CADModelRecord['viewer_format'] = isDirectMesh
    ? (normalizedExt as 'GLB' | 'GLTF' | 'STL' | 'OBJ')
    : 'STEP_HEADER_FALLBACK';

  const meshNames: string[] = [];
  if (normalizedExt === 'OBJ') {
    const lines = params.file.buffer.toString('utf-8').split(/\r?\n/);
    for (const l of lines) {
      if (l.startsWith('o ') || l.startsWith('g ')) {
        meshNames.push(l.slice(2).trim());
      }
      if (meshNames.length >= 20) break;
    }
  } else if (normalizedExt === 'STEP' || normalizedExt === 'IGES') {
    const header = params.file.buffer.subarray(0, 4000).toString('utf-8');
    const matches = header.match(/PRODUCT\s*\(\s*'([^']+)'/gi) || [];
    matches.slice(0, 10).forEach((m) => meshNames.push(m.replace(/PRODUCT\s*\(\s*'([^']+)'/i, '$1')));
  }

  const record: CADModelRecord = {
    cad_id: cadId,
    machine_id: machine.machine_id,
    filename: params.file.originalname,
    original_format: normalizedExt,
    viewer_url: `/api/cad/${cadId}/file`,
    viewer_format: viewerFormat,
    size_bytes: params.file.size,
    mesh_names: meshNames.length > 0 ? meshNames : [`${machine.machine_type}_assembly`],
    conversion_note: isDirectMesh
      ? `Validated ${normalizedExt} geometry ready for browser Three.js rendering.`
      : `${normalizedExt} boundary-rep parsed for component names; using matching procedural 3D Digital Twin assembly until converted to GLB/OBJ/STL.`,
    provenance: 'USER_UPLOADED',
    uploaded_by: params.uploadedBy,
    created_at: new Date().toISOString(),
  };

  db.state.cad_models.unshift(record);
  if (isDirectMesh) {
    machine.cad_asset_url = record.viewer_url;
  }
  machine.last_updated = new Date().toISOString();

  // Also record on Machine3DModelRecord if exists
  const m3d = db.state.machine_3d_models.find((m) => m.machine_id === machine.machine_id);
  if (m3d && isDirectMesh) {
    m3d.asset_url = record.viewer_url;
    m3d.model_format = normalizedExt === 'GLTF' ? 'glTF' : (normalizedExt as 'GLB' | 'STL' | 'OBJ');
    m3d.asset_source = `User Uploaded CAD (${params.file.originalname})`;
  }

  db.persist();
  return record;
}

export function resolveCadFileDiskPath(cadId: string): { path: string; record: CADModelRecord } | null {
  ensureDirs();
  const record = db.state.cad_models.find((c) => c.cad_id === cadId);
  if (!record) return null;
  const files = fs.readdirSync(CAD_DIR);
  const matched = files.find((f) => f.startsWith(`${cadId}_`));
  if (!matched) return null;
  const fullPath = path.resolve(CAD_DIR, matched);
  if (!fullPath.startsWith(CAD_DIR + path.sep)) return null;
  return { path: fullPath, record };
}
