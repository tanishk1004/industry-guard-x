import { GoogleGenAI } from '@google/genai';
import { db } from '../db/store.ts';
import { answerCopilotQuery, CopilotResponse } from './copilotService.ts';

export type GeminiVoiceName = 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';

export interface VoiceUIAction {
  type: 'navigate' | 'select_machine' | 'toggle_sound' | 'run_demo' | 'export_excel';
  value: string;
  label: string;
}

export interface VoiceAssistantReply {
  transcript: string;
  reply_text: string;
  spoken_text: string;
  facts: string[];
  predictions: string[];
  recommendations: string[];
  citations: CopilotResponse['citations'];
  powered_by: CopilotResponse['powered_by'];
  ui_actions: VoiceUIAction[];
  audio_base64: string | null;
  mime_type: string | null;
  tts_engine: 'gemini-3.8-flash-lite-tts' | 'browser_speech_synthesis' | 'disabled';
  tts_error?: string;
}

function getValidGeminiKey(): string | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === 'MY_GEMINI_API_KEY') return null;
  return key;
}

// Shared module-scope Gemini clients (per gemini-api guidelines)
let cachedApiKey: string | null = null;
let sharedAi: GoogleGenAI | null = null;
let sharedTtsAi: GoogleGenAI | null = null;

function getClients(): { ai: GoogleGenAI; ttsAi: GoogleGenAI } | null {
  const apiKey = getValidGeminiKey();
  if (!apiKey) return null;
  if (!sharedAi || !sharedTtsAi || cachedApiKey !== apiKey) {
    cachedApiKey = apiKey;
    sharedAi = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    // TTS speechMetadata/speechConfig requires v1beta on SDK >= 3.0.0
    sharedTtsAi = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return { ai: sharedAi, ttsAi: sharedTtsAi };
}

export async function transcribeAudioBuffer(
  buffer: Buffer,
  mimeType: string
): Promise<{ transcript: string; engine: string }> {
  const clients = getClients();
  if (!clients) {
    throw new Error('GEMINI_API_KEY is not configured on the server for audio transcription.');
  }

  const normalizedMime = mimeType.split(';')[0].trim() || 'audio/webm';
  const response = await clients.ai.models.generateContent({
    model: 'gemini-3.5-transcribe',
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: normalizedMime,
            data: buffer.toString('base64'),
          },
        },
        {
          text: 'Transcribe the industrial engineer spoken command or question accurately in plain text without commentary.',
        },
      ],
    },
  });

  const transcript = (response.text || '').trim();
  if (!transcript) {
    throw new Error('No speech could be transcribed from the audio recording.');
  }
  return { transcript, engine: 'gemini-3.5-transcribe' };
}

export async function synthesizeSpeechWav(
  text: string,
  voiceName: GeminiVoiceName = 'Kore'
): Promise<{ audio_base64: string; mime_type: string; tts_engine: 'gemini-3.8-flash-lite-tts' }> {
  const clients = getClients();
  if (!clients) {
    throw new Error('GEMINI_API_KEY is not configured on the server for Gemini TTS.');
  }

  const normalized = text
    .replace(/\[([A-Z0-9-]+)\]/g, '$1')
    .replace(/[*_`#]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const sentences = normalized.match(/[^.!?]+[.!?]+/g) || [normalized];
  const cleanText = sentences.slice(0, 2).join(' ').slice(0, 280).trim();

  const response = await clients.ttsAi.models.generateContent({
    model: 'gemini-3.8-flash-lite-tts',
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: cleanText,
            speechMetadata: {
              style: 'Clear, calm, authoritative industrial reliability engineering assistant',
            },
          },
        ],
      },
    ],
    config: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName },
        },
      },
    },
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64Audio) {
    throw new Error('Gemini TTS returned no audio payload.');
  }

  return {
    audio_base64: base64Audio,
    mime_type: 'audio/wav',
    tts_engine: 'gemini-3.8-flash-lite-tts',
  };
}

export function detectVoiceUIActions(transcript: string): {
  actions: VoiceUIAction[];
  resolvedMachineId?: string;
} {
  const q = transcript.toLowerCase();
  const actions: VoiceUIAction[] = [];
  let resolvedMachineId: string | undefined;

  // Detect explicit machine ID (M001..M099) or machine type / keyword
  const idMatch = transcript.match(/\b(M\d{3,4})\b/i);
  if (idMatch) {
    const found = db.state.machines.find((m) => m.machine_id.toUpperCase() === idMatch[1].toUpperCase());
    if (found) {
      resolvedMachineId = found.machine_id;
    }
  } else {
    for (const m of db.state.machines) {
      const typeWords = m.machine_type.replace(/_/g, ' ');
      if (
        q.includes(m.name.toLowerCase()) ||
        q.includes(typeWords) ||
        (typeWords.includes('compressor') && q.includes('compressor')) ||
        (typeWords.includes('gearbox') && q.includes('gearbox')) ||
        (typeWords.includes('turbine') && q.includes('turbine')) ||
        (typeWords.includes('robot') && q.includes('robot')) ||
        (typeWords.includes('hydraulic') && q.includes('hydraulic')) ||
        (typeWords.includes('conveyor') && q.includes('conveyor')) ||
        (typeWords.includes('pump') && q.includes('pump')) ||
        (typeWords.includes('motor') && q.includes('motor'))
      ) {
        resolvedMachineId = m.machine_id;
        break;
      }
    }
  }

  if (resolvedMachineId) {
    actions.push({
      type: 'select_machine',
      value: resolvedMachineId,
      label: `Focus asset ${resolvedMachineId}`,
    });
  }

  // Workspace navigation intents
  const navRules: Array<{ keywords: string[]; workspace: string; label: string }> = [
    { keywords: ['x-ray', 'xray', 'failure mode', 'fault overlay'], workspace: 'failure_xray', label: 'Open AI Failure X-Ray Mode' },
    { keywords: ['digital twin', '3d twin', '3d model', '3d machine'], workspace: 'digital_twin', label: 'Open 3D Digital Twin' },
    { keywords: ['3d explorer', 'exploded'], workspace: 'explorer_3d', label: 'Open 3D Machine Explorer' },
    { keywords: ['ar inspection', 'augmented reality'], workspace: 'ar_inspection', label: 'Open AR Inspection' },
    { keywords: ['vr factory', 'virtual reality'], workspace: 'vr_factory', label: 'Open VR Factory' },
    { keywords: ['28 dataset', 'dataset source', 'sources'], workspace: 'dataset_sources', label: 'Open 28 Dataset Sources' },
    { keywords: ['extract', 'archive', 'upload dataset'], workspace: 'dataset_extraction', label: 'Open Extraction Centre' },
    { keywords: ['dataset catalog', 'datasets'], workspace: 'datasets', label: 'Open Dataset Catalogue' },
    { keywords: ['machine library', 'universal machine', 'catalogue'], workspace: 'machine_catalogue', label: 'Open Universal Machine Library' },
    { keywords: ['component library', 'components'], workspace: 'component_library', label: 'Open Component Library' },
    { keywords: ['model training', 'train model'], workspace: 'model_training', label: 'Open Model Training Centre' },
    { keywords: ['multimodal', 'lab'], workspace: 'multimodal_lab', label: 'Open Multimodal Lab' },
    { keywords: ['incident', 'incidents', 'alert'], workspace: 'incidents', label: 'Open Incident Center' },
    { keywords: ['maintenance', 'work order', 'loto'], workspace: 'maintenance', label: 'Open Maintenance Mgmt' },
    { keywords: ['agent', 'agents', 'orchestration'], workspace: 'agents', label: 'Open AI Agent Center' },
    { keywords: ['dashboard', 'command center', 'overview', 'power bi'], workspace: 'dashboard', label: 'Open Executive Dashboard' },
  ];

  if (/\b(open|go to|switch to|show|navigate|launch|view)\b/.test(q)) {
    for (const rule of navRules) {
      if (rule.keywords.some((kw) => q.includes(kw))) {
        actions.push({ type: 'navigate', value: rule.workspace, label: rule.label });
        break;
      }
    }
  }

  if (q.includes('mute') || q.includes('silence') || q.includes('turn off sound')) {
    actions.push({ type: 'toggle_sound', value: 'off', label: 'Mute alert sounds' });
  } else if (q.includes('unmute') || q.includes('enable sound') || q.includes('turn on sound')) {
    actions.push({ type: 'toggle_sound', value: 'on', label: 'Enable alert sounds' });
  }

  if (q.includes('bearing demo') || q.includes('run demo') || q.includes('simulate fault')) {
    actions.push({ type: 'run_demo', value: 'bearing_fault', label: 'Trigger bearing fault demo' });
  }

  if (q.includes('excel') || q.includes('export sheet') || q.includes('download spreadsheet')) {
    actions.push({ type: 'export_excel', value: 'xlsx', label: 'Download live Excel workbook' });
  }

  return { actions, resolvedMachineId };
}

export async function handleVoiceAssistantQuery(params: {
  transcript: string;
  machineId?: string;
  voiceName?: GeminiVoiceName;
  speak?: boolean;
}): Promise<VoiceAssistantReply> {
  const { actions, resolvedMachineId } = detectVoiceUIActions(params.transcript);
  const targetMachineId = resolvedMachineId || params.machineId;

  const copilot = await answerCopilotQuery(params.transcript, targetMachineId);

  const actionNote =
    actions.length > 0 ? `Executing: ${actions.map((a) => a.label).join(', ')}. ` : '';

  const spokenText = `${actionNote}${copilot.answer}`
    .replace(/\[([A-Z0-9-]+)\]/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();

  let audioBase64: string | null = null;
  let mimeType: string | null = null;
  let ttsEngine: VoiceAssistantReply['tts_engine'] = params.speak === false ? 'disabled' : 'browser_speech_synthesis';
  let ttsError: string | undefined;

  if (params.speak !== false) {
    try {
      const tts = await synthesizeSpeechWav(spokenText, params.voiceName || 'Kore');
      audioBase64 = tts.audio_base64;
      mimeType = tts.mime_type;
      ttsEngine = tts.tts_engine;
    } catch (err) {
      ttsEngine = 'browser_speech_synthesis';
      ttsError = err instanceof Error ? err.message : 'TTS unavailable';
    }
  }

  return {
    transcript: params.transcript,
    reply_text: copilot.answer,
    spoken_text: spokenText,
    facts: copilot.facts,
    predictions: copilot.predictions,
    recommendations: copilot.recommendations,
    citations: copilot.citations,
    powered_by: copilot.powered_by,
    ui_actions: actions,
    audio_base64: audioBase64,
    mime_type: mimeType,
    tts_engine: ttsEngine,
    tts_error: ttsError,
  };
}
