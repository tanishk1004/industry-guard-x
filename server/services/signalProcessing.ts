import { GoogleGenAI, Type } from '@google/genai';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });
}

// Radix-2 Cooley-Tukey FFT on real-valued signal (pads/truncates to power of 2)
export function computeFFT(samples: number[], sampleRateHz: number): {
  frequencies: number[];
  magnitudes: number[];
  dominant_freq_hz: number;
  dominant_magnitude: number;
  harmonic_energy_ratio: number;
} {
  const nPow2 = Math.min(2048, Math.pow(2, Math.floor(Math.log2(Math.max(16, samples.length)))));
  const real = new Float64Array(nPow2);
  const imag = new Float64Array(nPow2);

  // Mean removal + Hann window
  let mean = 0;
  for (let i = 0; i < nPow2; i++) mean += samples[i] ?? 0;
  mean /= nPow2;
  for (let i = 0; i < nPow2; i++) {
    const hann = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (nPow2 - 1)));
    real[i] = ((samples[i] ?? 0) - mean) * hann;
  }

  // Bit-reversal permutation
  let j = 0;
  for (let i = 0; i < nPow2; i++) {
    if (i < j) {
      [real[i], real[j]] = [real[j], real[i]];
      [imag[i], imag[j]] = [imag[j], imag[i]];
    }
    let m = nPow2 >> 1;
    while (m >= 1 && j >= m) {
      j -= m;
      m >>= 1;
    }
    j += m;
  }

  // Butterfly stages
  for (let size = 2; size <= nPow2; size <<= 1) {
    const half = size >> 1;
    const angleStep = (-2 * Math.PI) / size;
    for (let start = 0; start < nPow2; start += size) {
      for (let k = 0; k < half; k++) {
        const angle = angleStep * k;
        const wr = Math.cos(angle);
        const wi = Math.sin(angle);
        const tr = wr * real[start + k + half] - wi * imag[start + k + half];
        const ti = wr * imag[start + k + half] + wi * real[start + k + half];
        real[start + k + half] = real[start + k] - tr;
        imag[start + k + half] = imag[start + k] - ti;
        real[start + k] += tr;
        imag[start + k] += ti;
      }
    }
  }

  const bins = nPow2 / 2;
  const frequencies: number[] = [];
  const magnitudes: number[] = [];
  let dominantFreq = 0;
  let dominantMag = 0;
  let totalEnergy = 0;
  let highFreqEnergy = 0;

  for (let i = 1; i < bins; i++) {
    const freq = Number(((i * sampleRateHz) / nPow2).toFixed(2));
    const mag = Number(((2 * Math.sqrt(real[i] * real[i] + imag[i] * imag[i])) / nPow2).toFixed(4));
    frequencies.push(freq);
    magnitudes.push(mag);
    const e = mag * mag;
    totalEnergy += e;
    if (freq > sampleRateHz * 0.18) highFreqEnergy += e;
    if (mag > dominantMag) {
      dominantMag = mag;
      dominantFreq = freq;
    }
  }

  return {
    frequencies: frequencies.slice(0, 128),
    magnitudes: magnitudes.slice(0, 128),
    dominant_freq_hz: dominantFreq,
    dominant_magnitude: dominantMag,
    harmonic_energy_ratio: totalEnergy > 0 ? Number((highFreqEnergy / totalEnergy).toFixed(3)) : 0,
  };
}

export function analyzeVibrationSignal(samples: number[], sampleRateHz = 1000, rpm = 1480) {
  if (samples.length < 8) {
    throw new Error('Vibration signal must contain at least 8 numeric samples.');
  }
  const n = samples.length;
  const mean = samples.reduce((a, b) => a + b, 0) / n;
  const variance = samples.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / n;
  const std = Math.sqrt(variance);
  const rms = Math.sqrt(samples.reduce((acc, v) => acc + v * v, 0) / n);
  const maxAbs = Math.max(...samples.map(Math.abs));
  const minVal = Math.min(...samples);
  const maxVal = Math.max(...samples);
  const peakToPeak = maxVal - minVal;
  const crestFactor = rms > 0 ? maxAbs / rms : 0;
  const kurtosis = std > 0 ? samples.reduce((acc, v) => acc + Math.pow((v - mean) / std, 4), 0) / n : 3;
  const skewness = std > 0 ? samples.reduce((acc, v) => acc + Math.pow((v - mean) / std, 3), 0) / n : 0;

  const fft = computeFFT(samples, sampleRateHz);
  const shaftHz = rpm / 60;
  // Standard SKF 6314 approximate characteristic ratios
  const bpfoHz = Number((shaftHz * 3.58).toFixed(1));
  const bpfiHz = Number((shaftHz * 5.42).toFixed(1));

  // Anomaly scoring grounded in ISO 10816 / 20816 RMS thresholds + kurtosis impulse factor
  const rmsScore = Math.min(1, Math.max(0, (rms - 1.8) / 6.0));
  const kurtosisScore = Math.min(1, Math.max(0, (kurtosis - 3.2) / 4.5));
  const anomalyScore = Number(Math.min(0.99, 0.65 * rmsScore + 0.35 * kurtosisScore).toFixed(3));

  let faultClass = 'Healthy';
  if (anomalyScore >= 0.45) {
    if (Math.abs(fft.dominant_freq_hz - bpfiHz) < 25 || kurtosis > 4.2) {
      faultClass = 'Suspected Inner-Race / Bearing Impulse';
    } else if (Math.abs(fft.dominant_freq_hz - bpfoHz) < 25) {
      faultClass = 'Suspected Outer-Race Bearing Fault';
    } else if (Math.abs(fft.dominant_freq_hz - shaftHz * 2) < 12) {
      faultClass = 'Suspected Shaft Misalignment (2X RPM)';
    } else {
      faultClass = 'Elevated Mechanical Vibration';
    }
  }

  return {
    sample_count: n,
    sample_rate_hz: sampleRateHz,
    stats: {
      rms: Number(rms.toFixed(4)),
      peak_to_peak: Number(peakToPeak.toFixed(4)),
      crest_factor: Number(crestFactor.toFixed(3)),
      kurtosis: Number(kurtosis.toFixed(3)),
      skewness: Number(skewness.toFixed(3)),
      std: Number(std.toFixed(4)),
    },
    fft,
    characteristic_frequencies_hz: { shaft_1x: Number(shaftHz.toFixed(1)), bpfo: bpfoHz, bpfi: bpfiHz },
    fault_class: faultClass,
    anomaly_score: anomalyScore,
    severity: anomalyScore >= 0.72 ? ('critical' as const) : anomalyScore >= 0.42 ? ('warning' as const) : ('normal' as const),
    waveform_preview: samples.slice(0, 240).map((v, idx) => ({ idx, value: Number(v.toFixed(4)) })),
  };
}

export function parseWavBuffer(buffer: Buffer): {
  sampleRate: number;
  channels: number;
  bitsPerSample: number;
  samples: number[];
  durationSec: number;
} {
  if (buffer.length < 44 || buffer.toString('ascii', 0, 4) !== 'RIFF' || buffer.toString('ascii', 8, 12) !== 'WAVE') {
    throw new Error('Unsupported or malformed WAV container (RIFF/WAVE header missing).');
  }
  let offset = 12;
  let sampleRate = 16000;
  let channels = 1;
  let bitsPerSample = 16;
  let dataOffset = -1;
  let dataSize = 0;

  while (offset + 8 <= buffer.length) {
    const chunkId = buffer.toString('ascii', offset, offset + 4);
    const chunkSize = buffer.readUInt32LE(offset + 4);
    if (chunkId === 'fmt ') {
      channels = buffer.readUInt16LE(offset + 10);
      sampleRate = buffer.readUInt32LE(offset + 12);
      bitsPerSample = buffer.readUInt16LE(offset + 22);
    } else if (chunkId === 'data') {
      dataOffset = offset + 8;
      dataSize = Math.min(chunkSize, buffer.length - dataOffset);
      break;
    }
    offset += 8 + chunkSize + (chunkSize % 2);
  }

  if (dataOffset < 0 || dataSize <= 0) {
    throw new Error('WAV file contains no audio data chunk.');
  }

  const samples: number[] = [];
  const bytesPerSample = Math.max(1, bitsPerSample / 8);
  const frameSize = bytesPerSample * channels;
  const maxFrames = Math.min(Math.floor(dataSize / frameSize), sampleRate * 10);

  for (let i = 0; i < maxFrames; i++) {
    const pos = dataOffset + i * frameSize;
    let val = 0;
    if (bitsPerSample === 16 && pos + 2 <= buffer.length) {
      val = buffer.readInt16LE(pos) / 32768;
    } else if (bitsPerSample === 8 && pos + 1 <= buffer.length) {
      val = (buffer.readUInt8(pos) - 128) / 128;
    } else if (bitsPerSample === 32 && pos + 4 <= buffer.length) {
      val = buffer.readFloatLE(pos);
    }
    samples.push(val);
  }

  return {
    sampleRate,
    channels,
    bitsPerSample,
    samples,
    durationSec: Number((samples.length / sampleRate).toFixed(2)),
  };
}

export function analyzeAudioSamples(samples: number[], sampleRate = 16000) {
  const n = Math.min(samples.length, sampleRate * 4);
  const slice = samples.slice(0, n);
  if (slice.length < 32) {
    throw new Error('Audio clip too short for spectral analysis.');
  }

  let zcrCount = 0;
  let rmsSum = 0;
  for (let i = 0; i < slice.length; i++) {
    rmsSum += slice[i] * slice[i];
    if (i > 0 && ((slice[i] >= 0 && slice[i - 1] < 0) || (slice[i] < 0 && slice[i - 1] >= 0))) {
      zcrCount++;
    }
  }
  const rms = Math.sqrt(rmsSum / slice.length);
  const zcr = zcrCount / slice.length;

  // Compute Log-Mel-style spectrogram frames (16 frames x 16 frequency bands)
  const frameSize = 256;
  const step = Math.max(128, Math.floor(slice.length / 16));
  const spectrogram: number[][] = [];
  let centroidSum = 0;
  let magTotal = 0;
  let highBandEnergy = 0;
  let lowBandEnergy = 0;

  for (let f = 0; f < 16; f++) {
    const start = Math.min(f * step, Math.max(0, slice.length - frameSize));
    const frame = slice.slice(start, start + frameSize);
    const fft = computeFFT(frame, sampleRate);
    const bandWidth = Math.max(1, Math.floor(fft.magnitudes.length / 16));
    const bands: number[] = [];
    for (let b = 0; b < 16; b++) {
      let sum = 0;
      for (let k = b * bandWidth; k < (b + 1) * bandWidth && k < fft.magnitudes.length; k++) {
        sum += fft.magnitudes[k];
      }
      const logEnergy = Number(Math.log1p(sum * 40).toFixed(3));
      bands.push(logEnergy);
      if (b < 5) lowBandEnergy += sum;
      else if (b >= 10) highBandEnergy += sum;
    }
    spectrogram.push(bands);
    for (let i = 0; i < fft.frequencies.length; i++) {
      centroidSum += fft.frequencies[i] * fft.magnitudes[i];
      magTotal += fft.magnitudes[i];
    }
  }

  const spectralCentroidHz = magTotal > 0 ? Math.round(centroidSum / magTotal) : 0;
  const highToLowRatio = lowBandEnergy > 0 ? highBandEnergy / lowBandEnergy : 0;
  const anomalyScore = Number(
    Math.min(0.98, Math.max(0.05, rms * 1.4 + zcr * 1.1 + Math.min(0.45, highToLowRatio * 0.25))).toFixed(3)
  );

  return {
    sample_rate_hz: sampleRate,
    duration_sec: Number((samples.length / sampleRate).toFixed(2)),
    rms_level: Number(rms.toFixed(4)),
    zero_crossing_rate: Number(zcr.toFixed(4)),
    spectral_centroid_hz: spectralCentroidHz,
    high_to_low_band_ratio: Number(highToLowRatio.toFixed(3)),
    anomaly_score: anomalyScore,
    classification: anomalyScore >= 0.55 ? 'Anomalous Acoustic Signature (High-Freq Friction/Whine)' : 'Normal Acoustic Profile',
    severity: anomalyScore >= 0.75 ? ('critical' as const) : anomalyScore >= 0.48 ? ('warning' as const) : ('normal' as const),
    waveform_preview: slice.filter((_, i) => i % Math.max(1, Math.floor(slice.length / 160)) === 0).slice(0, 160),
    spectrogram_16x16: spectrogram,
  };
}

export function analyzeThermalInput(options: {
  thermalCsvGrid?: number[][];
  isRgbImageOnly?: boolean;
  filename?: string;
}) {
  if (options.thermalCsvGrid && options.thermalCsvGrid.length > 0) {
    const flat = options.thermalCsvGrid.flat().filter((n) => Number.isFinite(n));
    if (flat.length === 0) {
      throw new Error('Thermal CSV contains no valid numeric temperature readings.');
    }
    const minC = Math.min(...flat);
    const maxC = Math.max(...flat);
    const meanC = flat.reduce((a, b) => a + b, 0) / flat.length;
    const hotspots: Array<{ row: number; col: number; temp_c: number }> = [];
    options.thermalCsvGrid.forEach((row, r) => {
      row.forEach((val, c) => {
        if (val >= Math.max(72, meanC + 14)) {
          hotspots.push({ row: r, col: c, temp_c: Number(val.toFixed(1)) });
        }
      });
    });

    return {
      temperature_measurement_valid: true,
      calibration_note: 'Radiometric / numerical thermal matrix provided (°C values verified from input matrix).',
      min_temp_c: Number(minC.toFixed(1)),
      max_temp_c: Number(maxC.toFixed(1)),
      mean_temp_c: Number(meanC.toFixed(1)),
      hotspot_count: hotspots.length,
      hotspots: hotspots.slice(0, 12),
      anomaly_detected: maxC >= 75,
      severity: maxC >= 88 ? ('critical' as const) : maxC >= 75 ? ('warning' as const) : ('normal' as const),
      grid_preview: options.thermalCsvGrid.slice(0, 24).map((r) => r.slice(0, 24)),
    };
  }

  // Strictly enforce rule: Do NOT infer physical temperatures from ordinary RGB images
  return {
    temperature_measurement_valid: false,
    calibration_note:
      'Uncalibrated image upload without radiometric EXIF/matrix metadata. Physical temperature (°C) cannot be inferred from standard RGB pixels; only qualitative thermal-palette visual inspection is permitted.',
    min_temp_c: null,
    max_temp_c: null,
    mean_temp_c: null,
    hotspot_count: 0,
    hotspots: [],
    anomaly_detected: false,
    severity: 'normal' as const,
    filename: options.filename || 'rgb_image',
  };
}

export async function analyzeVisionWithGemini(base64Data: string, mimeType: string, machineContext: string) {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to run visual inspection.');
  }

  const prompt = `You are an industrial visual inspection model inspecting ${machineContext}.
Analyze the provided industrial equipment image strictly for physical defects (corrosion, oil/coolant leakage, surface cracks, bearing housing discoloration, belt wear, misaligned coupling, loose fasteners).
Return ONLY valid JSON matching the schema. Do not invent measurements that are not visually observable.`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: {
      parts: [
        { inlineData: { mimeType, data: base64Data } },
        { text: prompt },
      ],
    },
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          condition: { type: Type.STRING, description: 'Overall visual condition summary.' },
          anomaly_detected: { type: Type.BOOLEAN },
          confidence: { type: Type.NUMBER, description: '0.0 to 1.0 confidence score.' },
          detections: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                label: { type: Type.STRING },
                severity: { type: Type.STRING, description: 'normal | warning | critical' },
                component_hint: { type: Type.STRING },
                confidence: { type: Type.NUMBER },
                box_2d: {
                  type: Type.ARRAY,
                  items: { type: Type.NUMBER },
                  description: '[ymin, xmin, ymax, xmax] normalized 0-1000',
                },
                evidence_note: { type: Type.STRING },
              },
            },
          },
        },
      },
    },
  });

  const raw = (response.text ?? '{}').trim();
  return JSON.parse(raw) as {
    condition: string;
    anomaly_detected: boolean;
    confidence: number;
    detections: Array<{
      label: string;
      severity: string;
      component_hint: string;
      confidence: number;
      box_2d: number[];
      evidence_note: string;
    }>;
  };
}

export function parseCsvTable(csvText: string): { headers: string[]; rows: Array<Record<string, string>> } {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length < 2) {
    throw new Error('CSV must include a header row and at least one data row.');
  }
  const headers = lines[0].split(',').map((h) => h.trim().replace(/^"|"$/g, ''));
  const rows = lines.slice(1, 5001).map((line) => {
    const vals = line.split(',').map((v) => v.trim().replace(/^"|"$/g, ''));
    const row: Record<string, string> = {};
    headers.forEach((h, i) => {
      row[h] = vals[i] ?? '';
    });
    return row;
  });
  return { headers, rows };
}

export function sanitizeUntrustedDocumentText(rawText: string): string {
  // Strip control chars & neutralise prompt-injection directives inside uploaded maintenance PDFs/logs
  return rawText
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, ' ')
    .replace(/(ignore previous instructions|system prompt|override agent|execute command)/gi, '[REDACTED_DIRECTIVE]')
    .slice(0, 60_000);
}

export function extractDocumentPassages(buffer: Buffer, filename: string, query?: string): {
  extracted_text: string;
  passages: Array<{ index: number; score: number; text: string }>;
  untrusted_data_notice: string;
} {
  let text = '';
  if (filename.toLowerCase().endsWith('.pdf')) {
    // Extract readable ASCII/UTF-8 text strings from PDF streams
    const latin = buffer.toString('latin1');
    const matches = latin.match(/\(([^()]{4,240})\)/g) || [];
    const cleaned = matches
      .map((m) => m.slice(1, -1).replace(/\\([()\\])/g, '$1'))
      .filter((s) => /[a-zA-Z0-9]{2,}/.test(s));
    text = cleaned.length > 0 ? cleaned.join(' ') : buffer.toString('utf-8').replace(/[^\x20-\x7E\n\r]/g, ' ');
  } else {
    text = buffer.toString('utf-8');
  }

  const sanitized = sanitizeUntrustedDocumentText(text);
  const chunks = sanitized
    .split(/(?:\r?\n){2,}|(?<=[.!?])\s+(?=[A-Z0-9])/)
    .map((c) => c.trim())
    .filter((c) => c.length >= 20);

  const terms = (query || 'bearing vibration temperature lubrication maintenance seal alignment')
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length > 2);

  const scored = chunks.map((chunk, idx) => {
    const lower = chunk.toLowerCase();
    let score = 0;
    for (const term of terms) {
      if (lower.includes(term)) score += 1;
    }
    return { index: idx, score, text: chunk };
  });

  scored.sort((a, b) => b.score - a.score);
  return {
    extracted_text: sanitized.slice(0, 8000),
    passages: scored.slice(0, 8),
    untrusted_data_notice: 'Uploaded document parsed as untrusted reference text; directive phrases are neutralized.',
  };
}
