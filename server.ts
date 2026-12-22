import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import multer from 'multer';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';

import { db, UPLOAD_DIR, VR_TRAINING_SCENARIOS } from './server/db/store.ts';
import {
  AuthenticatedRequest,
  extractAuth,
  hasAdminConfigured,
  hashPassword,
  rateLimit,
  requireAuth,
  requireRole,
  revokeToken,
  safeUploadPath,
  signToken,
  verifyPassword,
} from './server/auth/authMiddleware.ts';
import {
  analyzeAudioSamples,
  analyzeThermalInput,
  analyzeVibrationSignal,
  analyzeVisionWithGemini,
  extractDocumentPassages,
  parseCsvTable,
  parseWavBuffer,
} from './server/services/signalProcessing.ts';
import {
  generateSyntheticAI4ISampleCsv,
  predictMachineFailure,
  trainAndEvaluateDatasetModel,
} from './server/services/mlPipelines.ts';
import {
  AGENT_DEFINITIONS,
  executeVerificationAgent,
  runTenAgentInvestigation,
} from './server/agents/orchestrator.ts';
import {
  applyScenarioToMachine,
  generateDeterministicAudioSample,
  generateDeterministicVibrationSample,
  run3DFailureProgressionSimulation,
  runScenarioComparisonSimulation,
  SimulationScenarioType,
  stepSimulatedTelemetry,
} from './server/services/simulationEngine.ts';
import { answerCopilotQuery } from './server/services/copilotService.ts';
import { validateAndMaterializeSpatialVisualizations } from './server/services/spatialService.ts';
import {
  FAULT_SCENARIO_CATALOG,
  getHealthyBaseline,
  runAutomatedMachineTestSuite,
  runIndependentFaultDetector,
  simulateFaultInjection,
} from './server/services/faultSimulationEngine.ts';
import {
  buildMachineDigitalPassport,
  buildPredictionTimeline,
  buildRootCauseDependencyGraph,
  buildSecurityPosture,
  buildSparePartsPlan,
  computeAutonomousIntelligence,
  generateFaultScenariosForMachine,
  queryIndustrialKnowledge,
  runPhysicsSimulation,
} from './server/services/phase2Engine.ts';
import {
  extractRealisticDatasetDemoBatch,
  processUploadedArchiveOrFile,
  registerUploadedCadFile,
  resolveCadFileDiskPath,
} from './server/services/archiveService.ts';
import { buildExcelBuffer, syncWorkbookToDisk } from './server/services/excelSync.ts';
import {
  GeminiVoiceName,
  handleVoiceAssistantQuery,
  synthesizeSpeechWav,
  transcribeAudioBuffer,
} from './server/services/voiceService.ts';
import { UNIVERSAL_COMPONENT_CATEGORIES, UNIVERSAL_MACHINE_TYPES } from './server/db/universalRegistry.ts';
import { EXTENDED_SECTOR_MACHINE_TYPES, LAYER_DEFINITIONS } from './server/db/garmentMachines.ts';
import { DiagnosticFaultScenario, runMachineSpecificDiagnosis } from './server/services/faultDiagnosisEngine.ts';
import { Role, SensorProtocol, UniversalMachineType } from './server/types.ts';

const PORT = 3000;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 }, // 50 MB upload limit for ZIP/TAR/CAD archives
});

function saveUploadedArtifact(
  file: Express.Multer.File,
  modality: 'vision' | 'audio' | 'thermal' | 'vibration' | 'sensor' | 'document' | 'dataset' | 'ar_capture',
  userId: string,
  machineId?: string
) {
  const fileId = `FIL-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  const storedName = `${fileId}_${path.basename(file.originalname).replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  const destPath = safeUploadPath(storedName);
  fs.writeFileSync(destPath, file.buffer);
  const sha256 = crypto.createHash('sha256').update(file.buffer).digest('hex');

  const rec = {
    file_id: fileId,
    original_name: file.originalname,
    stored_name: storedName,
    mime_type: file.mimetype || 'application/octet-stream',
    size_bytes: file.size,
    modality,
    machine_id: machineId,
    uploaded_by: userId,
    sha256,
    created_at: new Date().toISOString(),
  };
  db.state.uploaded_files.unshift(rec);
  db.persist();
  return rec;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '15mb' }));
  app.use('/api', rateLimit(300, 60_000));
  app.use('/api', extractAuth);

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws/telemetry' });

  const broadcastWs = (event: string, payload: unknown) => {
    const msg = JSON.stringify({ event, payload, timestamp: new Date().toISOString() });
    wss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(msg);
      }
    });
  };

  const presenceMap = new Map<
    string,
    {
      client_id: string;
      user_id?: string;
      email: string;
      name: string;
      role: string;
      active_machine_id?: string;
      active_workspace?: string;
      connected_at: string;
    }
  >();

  const broadcastPresence = () => {
    broadcastWs('user:presence', { users: Array.from(presenceMap.values()) });
  };

  wss.on('connection', (socket) => {
    const clientId = `WS-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    presenceMap.set(clientId, {
      client_id: clientId,
      email: 'guest@local-viewer',
      name: 'Observer Session',
      role: 'viewer',
      active_machine_id: 'M001',
      active_workspace: 'dashboard',
      connected_at: new Date().toISOString(),
    });

    socket.send(
      JSON.stringify({
        event: 'telemetry:init',
        payload: {
          machines: db.state.machines,
          recent_readings: db.state.sensor_readings.slice(-60),
          simulation_flag: true,
          client_id: clientId,
          presence_users: Array.from(presenceMap.values()),
        },
        timestamp: new Date().toISOString(),
      })
    );
    broadcastPresence();

    socket.on('message', (raw) => {
      try {
        const msg = JSON.parse(String(raw)) as {
          type?: string;
          user_id?: string;
          email?: string;
          name?: string;
          role?: string;
          active_machine_id?: string;
          active_workspace?: string;
        };
        if (msg.type === 'presence:update') {
          const cur = presenceMap.get(clientId);
          if (cur) {
            if (msg.email) cur.email = String(msg.email).slice(0, 120);
            if (msg.name) cur.name = String(msg.name).slice(0, 80);
            if (msg.role) cur.role = String(msg.role).slice(0, 40);
            if (msg.user_id) cur.user_id = String(msg.user_id).slice(0, 64);
            if (msg.active_machine_id) cur.active_machine_id = String(msg.active_machine_id).slice(0, 32);
            if (msg.active_workspace) cur.active_workspace = String(msg.active_workspace).slice(0, 48);
            broadcastPresence();
          }
        }
      } catch {
        // Ignore malformed client message
      }
    });

    socket.on('close', () => {
      presenceMap.delete(clientId);
      broadcastPresence();
    });
  });

  // Real server-authoritative WebSocket telemetry loop (every 3s)
  setInterval(() => {
    const readings = stepSimulatedTelemetry();
    if (readings.length > 0) {
      broadcastWs('telemetry:tick', {
        machines: db.state.machines,
        readings,
      });
    }
  }, 3000);

  // =========================================================================
  // AUTHENTICATION & RBAC ROUTES
  // =========================================================================
  const isValidGoogleClientId = (id?: string | null): boolean =>
    Boolean(id && /^[^\s]+\.apps\.googleusercontent\.com$/i.test(id.trim()));

  app.get('/api/auth/status', (req: AuthenticatedRequest, res) => {
    const rawGoogleClientId = process.env.GOOGLE_CLIENT_ID?.trim() || null;
    const googleValid = isValidGoogleClientId(rawGoogleClientId);
    res.json({
      admin_configured: hasAdminConfigured(),
      env_passcode_configured: Boolean(process.env.ADMIN_PASSCODE?.trim()),
      authenticated: Boolean(req.user),
      user: req.user || null,
      gemini_configured: Boolean(process.env.GEMINI_API_KEY?.trim() && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'),
      google_oauth_configured: googleValid,
      google_client_id: googleValid ? rawGoogleClientId : null,
      persistence_mode: process.env.MONGODB_URI ? 'MongoDB + Local Store' : 'Indexed Local Document Store (industrial_guard_x.json)',
    });
  });

  app.post('/api/auth/bootstrap-admin', (req, res) => {
    const envPass = process.env.ADMIN_PASSCODE?.trim();
    const { email, name, password, admin_passcode } = req.body as {
      email?: string;
      name?: string;
      password?: string;
      admin_passcode?: string;
    };

    if (hasAdminConfigured() && !envPass) {
      res.status(409).json({ error: 'Initial admin has already been claimed. Please sign in.' });
      return;
    }

    if (envPass && admin_passcode !== envPass) {
      res.status(403).json({ error: 'Invalid ADMIN_PASSCODE configured in environment secrets.' });
      return;
    }

    if (!email || !password || password.length < 6) {
      res.status(400).json({ error: 'Valid email and password (min 6 characters) are required.' });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = db.state.users.find((u) => u.email === normalizedEmail);
    if (existing) {
      existing.role = 'admin';
      existing.password_hash = hashPassword(password);
      existing.last_login_at = new Date().toISOString();
      const token = signToken(existing);
      db.persist();
      res.json({ token, user: { user_id: existing.user_id, email: existing.email, name: existing.name, role: existing.role } });
      return;
    }

    const user = {
      user_id: `USR-${Date.now().toString(36).toUpperCase()}`,
      email: normalizedEmail,
      name: (name || 'Lead Reliability Admin').trim(),
      role: 'admin' as Role,
      password_hash: hashPassword(password),
      created_at: new Date().toISOString(),
      last_login_at: new Date().toISOString(),
    };
    db.state.users.push(user);
    db.appendAudit({
      user_id: user.user_id,
      user_email: user.email,
      action: 'BOOTSTRAP_ADMIN',
      resource_type: 'user',
      resource_id: user.user_id,
      details: 'First-run admin account claimed.',
    });
    db.persist();

    const token = signToken(user);
    res.status(201).json({
      token,
      user: { user_id: user.user_id, email: user.email, name: user.name, role: user.role },
    });
  });

  app.post('/api/auth/register', (req, res) => {
    const { email, name, password, role } = req.body as {
      email?: string;
      name?: string;
      password?: string;
      role?: Role;
    };
    if (!email || !password || password.length < 6) {
      res.status(400).json({ error: 'Email and password (min 6 chars) are required.' });
      return;
    }
    const normalizedEmail = email.trim().toLowerCase();
    if (db.state.users.some((u) => u.email === normalizedEmail)) {
      res.status(409).json({ error: 'Account already exists with that email.' });
      return;
    }
    const safeRole: Role = role === 'engineer' || role === 'operator' || role === 'viewer' ? role : 'engineer';
    const user = {
      user_id: `USR-${Date.now().toString(36).toUpperCase()}`,
      email: normalizedEmail,
      name: (name || normalizedEmail.split('@')[0]).trim(),
      role: safeRole,
      password_hash: hashPassword(password),
      created_at: new Date().toISOString(),
    };
    db.state.users.push(user);
    db.appendAudit({
      user_id: user.user_id,
      user_email: user.email,
      action: 'REGISTER',
      resource_type: 'user',
      resource_id: user.user_id,
      details: `Registered role=${safeRole}`,
    });
    db.persist();
    const token = signToken(user);
    res.status(201).json({
      token,
      user: { user_id: user.user_id, email: user.email, name: user.name, role: user.role },
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body as { email?: string; password?: string };
    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }
    const normalizedEmail = email.trim().toLowerCase();
    const user = db.state.users.find((u) => u.email === normalizedEmail);
    if (!user || !verifyPassword(password, user.password_hash)) {
      res.status(401).json({ error: 'Invalid credentials.' });
      return;
    }
    user.last_login_at = new Date().toISOString();
    db.appendAudit({
      user_id: user.user_id,
      user_email: user.email,
      action: 'LOGIN',
      resource_type: 'user',
      resource_id: user.user_id,
      details: 'User authenticated',
    });
    db.persist();
    const token = signToken(user);
    res.json({
      token,
      user: { user_id: user.user_id, email: user.email, name: user.name, role: user.role },
    });
  });

  app.post('/api/auth/gmail-login', (req, res) => {
    const { email, name } = req.body as { email?: string; name?: string };
    const normalizedEmail = String(email || '').trim().toLowerCase();
    if (!normalizedEmail || !/^[a-z0-9._%+-]+@(gmail|googlemail)\.com$/i.test(normalizedEmail)) {
      res.status(400).json({
        error: 'Please enter a valid @gmail.com address to sign in with Gmail.',
      });
      return;
    }

    let user = db.state.users.find((u) => u.email === normalizedEmail);
    const now = new Date().toISOString();
    if (!user) {
      user = {
        user_id: `USR-GM-${Date.now().toString(36).toUpperCase()}`,
        email: normalizedEmail,
        name: (name || normalizedEmail.split('@')[0]).trim(),
        role: 'engineer',
        extended_role: 'industrial_engineer',
        auth_provider: 'gmail',
        password_hash: hashPassword(crypto.randomBytes(24).toString('hex')),
        created_at: now,
        last_login_at: now,
      };
      db.state.users.push(user);
      db.appendAudit({
        user_id: user.user_id,
        user_email: user.email,
        action: 'GMAIL_REGISTER_LOGIN',
        resource_type: 'user',
        resource_id: user.user_id,
        details: 'New @gmail.com reliability engineer account provisioned & authenticated.',
      });
    } else {
      user.auth_provider = 'gmail';
      if (!user.extended_role) user.extended_role = user.role === 'admin' ? 'admin' : 'industrial_engineer';
      if (name && name.trim()) user.name = name.trim();
      user.last_login_at = now;
      db.appendAudit({
        user_id: user.user_id,
        user_email: user.email,
        action: 'GMAIL_LOGIN',
        resource_type: 'user',
        resource_id: user.user_id,
        details: 'Gmail user authenticated.',
      });
    }

    db.persist();
    const token = signToken(user);
    res.json({
      token,
      user: {
        user_id: user.user_id,
        email: user.email,
        name: user.name,
        role: user.role,
        extended_role: user.extended_role,
        auth_provider: user.auth_provider,
      },
    });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: req.user });
  });

  // Real Google OAuth 2.0 ID-token verification (requires GOOGLE_CLIENT_ID env var)
  app.post('/api/auth/google-oauth', async (req, res) => {
    const googleClientId = process.env.GOOGLE_CLIENT_ID?.trim();
    if (!isValidGoogleClientId(googleClientId)) {
      res.status(503).json({
        error: 'GOOGLE_CLIENT_ID is missing or not a valid Google Cloud Web Client ID (must end with .apps.googleusercontent.com). Use Continue With Gmail below to sign in right now.',
        code: 'OAUTH_NOT_CONFIGURED',
      });
      return;
    }
    const { credential } = req.body as { credential?: string };
    if (!credential || typeof credential !== 'string') {
      res.status(400).json({ error: 'Missing Google OAuth ID token credential.' });
      return;
    }
    try {
      const verifyResp = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
      if (!verifyResp.ok) {
        res.status(401).json({ error: 'Google ID token verification rejected by Google.' });
        return;
      }
      const claims = (await verifyResp.json()) as {
        aud?: string;
        sub?: string;
        email?: string;
        email_verified?: string | boolean;
        name?: string;
        picture?: string;
      };
      if (claims.aud !== googleClientId) {
        res.status(401).json({ error: 'Token audience mismatch for configured GOOGLE_CLIENT_ID.' });
        return;
      }
      if (!claims.email || (claims.email_verified !== true && claims.email_verified !== 'true')) {
        res.status(401).json({ error: 'Google account email is not verified.' });
        return;
      }
      const email = claims.email.toLowerCase();
      let user = db.state.users.find((u) => u.email.toLowerCase() === email);
      if (!user) {
        user = {
          user_id: `USR-GO-${Date.now().toString(36)}`,
          email,
          name: claims.name || email.split('@')[0],
          role: 'engineer',
          extended_role: 'industrial_engineer',
          auth_provider: 'google_oauth',
          google_sub: claims.sub,
          picture_url: claims.picture,
          password_hash: 'OAUTH_GOOGLE_NO_PASSWORD',
          created_at: new Date().toISOString(),
          last_login_at: new Date().toISOString(),
        };
        db.state.users.push(user);
      } else {
        user.auth_provider = 'google_oauth';
        user.google_sub = claims.sub;
        user.picture_url = claims.picture;
        user.last_login_at = new Date().toISOString();
      }
      db.appendAudit({
        user_id: user.user_id,
        user_email: user.email,
        action: 'GOOGLE_OAUTH_LOGIN',
        resource_type: 'auth',
        resource_id: user.user_id,
        details: `Verified Google OAuth 2.0 sign-in for ${user.email}`,
      });
      const token = signToken(user);
      res.json({
        token,
        user: {
          user_id: user.user_id,
          email: user.email,
          name: user.name,
          role: user.role,
          extended_role: user.extended_role,
          auth_provider: user.auth_provider,
          picture_url: user.picture_url,
        },
      });
    } catch (err) {
      res.status(502).json({ error: err instanceof Error ? err.message : 'Unable to reach Google token verification endpoint.' });
    }
  });

  app.post('/api/auth/logout', (req: AuthenticatedRequest, res) => {
    if (req.token) revokeToken(req.token);
    res.json({ success: true });
  });

  // =========================================================================
  // BOOTSTRAP DASHBOARD STATE
  // =========================================================================
  app.get('/api/bootstrap', (_req, res) => {
    res.json({
      factories: db.state.factories,
      machines: db.state.machines,
      sensor_readings: db.state.sensor_readings.slice(-450),
      dataset_sources: db.state.dataset_sources,
      datasets: db.state.datasets,
      dataset_imports: db.state.dataset_imports.slice(0, 40),
      dataset_files: db.state.dataset_files.slice(0, 120),
      dataset_extraction_jobs: db.state.dataset_extraction_jobs.slice(0, 30),
      dataset_samples: db.state.dataset_samples.slice(0, 120),
      dataset_provenance: db.state.dataset_provenance.slice(0, 50),
      model_registry: db.state.model_registry,
      model_training_jobs: db.state.model_training_jobs.slice(0, 40),
      model_evaluations: db.state.model_evaluations.slice(0, 40),
      model_predictions: db.state.model_predictions.slice(0, 30),
      cad_models: db.state.cad_models.slice(0, 40),
      incidents: db.state.incidents,
      investigations: db.state.investigations.slice(0, 20),
      agent_executions: db.state.agent_executions.slice(0, 80),
      agent_messages: db.state.agent_messages.slice(0, 60),
      evidence_records: db.state.evidence_records.slice(0, 60),
      maintenance_work_orders: db.state.maintenance_work_orders,
      maintenance_history: db.state.maintenance_history,
      notifications: db.state.notifications.slice(0, 40),
      reports: db.state.reports.slice(0, 25),
      simulations: db.state.simulations.slice(0, 20),
      machine_3d_models: db.state.machine_3d_models,
      machine_components: db.state.machine_components,
      spatial_fault_visualizations: db.state.spatial_fault_visualizations,
      vr_training_scenarios: VR_TRAINING_SCENARIOS,
      vr_training_sessions: db.state.vr_training_sessions,
      ar_inspection_sessions: db.state.ar_inspection_sessions,
      failure_simulations: db.state.failure_simulations.slice(0, 20),
      audit_logs: db.state.audit_logs.slice(0, 60),
      universal_machine_types: [...UNIVERSAL_MACHINE_TYPES, ...EXTENDED_SECTOR_MACHINE_TYPES],
      universal_component_categories: UNIVERSAL_COMPONENT_CATEGORIES,
      sensor_gateways: db.state.sensor_gateways || [],
      fault_diagnoses: (db.state.fault_diagnoses || []).slice(0, 40),
      layer_definitions: LAYER_DEFINITIONS,
      presence_users: Array.from(presenceMap.values()),
      registry_plugins: db.state.registry_plugins || [],
      fault_catalog: FAULT_SCENARIO_CATALOG,
      fault_injections: (db.state.fault_injections || []).slice(0, 25),
      machine_test_datasets: db.state.machine_test_datasets || {},
    });
  });

  // =========================================================================
  // MACHINE MANAGEMENT
  // =========================================================================
  app.get('/api/machines', (_req, res) => {
    res.json({ machines: db.state.machines });
  });

  app.get('/api/machines/:id', (req, res) => {
    const machine = db.getMachine(req.params.id);
    if (!machine) {
      res.status(404).json({ error: 'Machine not found' });
      return;
    }
    res.json({
      machine,
      readings: db.state.sensor_readings.filter((r) => r.machine_id === machine.machine_id).slice(-50),
      components: db.getComponentsByMachine(machine.machine_id),
      incidents: db.state.incidents.filter((i) => i.machine_id === machine.machine_id),
      maintenance_history: db.state.maintenance_history.filter((h) => h.machine_id === machine.machine_id),
    });
  });

  app.post('/api/machines', requireAuth, requireRole(['admin', 'engineer']), (req: AuthenticatedRequest, res) => {
    const body = req.body as Partial<{
      machine_id: string;
      factory_id: string;
      name: string;
      machine_type: UniversalMachineType;
      industry: string;
      manufacturer: string;
      model: string;
      installation_date: string;
      operating_hours: number;
      associated_datasets: string[];
      known_failure_modes: string[];
    }>;
    if (!body.name || !body.machine_type) {
      res.status(400).json({ error: 'Machine name and machine_type are required.' });
      return;
    }
    const machineId = (body.machine_id || `M${String(db.state.machines.length + 1).padStart(3, '0')}`).toUpperCase();
    if (db.getMachine(machineId)) {
      res.status(409).json({ error: `Machine ${machineId} already exists.` });
      return;
    }
    const now = new Date().toISOString();
    const modelId = `3D-${machineId}`;
    const created = {
      machine_id: machineId,
      factory_id: body.factory_id || 'FAC-01',
      name: body.name.trim(),
      machine_type: body.machine_type,
      industry: body.industry || 'Universal Manufacturing',
      manufacturer: body.manufacturer || 'Siemens Industrial',
      model: body.model || 'IGX-Universal-Twin',
      installation_date: body.installation_date || now.slice(0, 10),
      operating_hours: Number(body.operating_hours || 0),
      health_score: 96.2,
      operational_state: 'running' as const,
      risk_level: 'low' as const,
      temperature: 49.5,
      vibration: 1.4,
      rpm: body.machine_type === 'conveyor_system' ? 60 : body.machine_type === 'turbine' ? 3000 : 1485,
      current: 52.0,
      pressure: body.machine_type === 'hydraulic_system' ? 185 : body.machine_type === 'compressor' ? 8.4 : body.machine_type === 'industrial_pump' || body.machine_type === 'centrifugal_pump' ? 5.8 : 0,
      energy_kw: 29.0,
      simulation_scenario: 'normal_operation',
      simulation_flag: true,
      data_origin: 'simulated' as const,
      provenance: 'SIMULATED' as const,
      associated_datasets: body.associated_datasets || [],
      known_failure_modes: body.known_failure_modes || ['Bearing raceway fatigue', 'Thermal overload', 'Shaft misalignment'],
      model_3d_id: modelId,
      last_updated: now,
      sensors: [
        {
          sensor_id: `SEN-${machineId}-VIB`,
          machine_id: machineId,
          component_id: `CMP-${machineId}-BEARING`,
          name: `${body.name} Accelerometer`,
          type: 'vibration' as const,
          unit: 'mm/s',
          min_normal: 0.5,
          max_normal: 3.0,
          warning_threshold: 4.5,
          critical_threshold: 7.1,
          sampling_hz: 1000,
        },
        {
          sensor_id: `SEN-${machineId}-TEMP`,
          machine_id: machineId,
          component_id: `CMP-${machineId}-ROTOR`,
          name: `${body.name} Thermal Probe`,
          type: 'temperature' as const,
          unit: '°C',
          min_normal: 35,
          max_normal: 68,
          warning_threshold: 78,
          critical_threshold: 92,
          sampling_hz: 2,
        },
      ],
    };
    db.state.machines.push(created);

    // Auto-create 3D Digital Twin model and selectable components for the new machine
    const compIds = [`CMP-${machineId}-HOUSING`, `CMP-${machineId}-ROTOR`, `CMP-${machineId}-BEARING`, `CMP-${machineId}-COUPLING`];
    db.state.machine_3d_models.push({
      model_id: modelId,
      machine_id: machineId,
      model_name: `${created.name} Digital Twin`,
      model_format: 'procedural_threejs_mesh',
      asset_url: `procedural://${machineId.toLowerCase()}-${created.machine_type}`,
      component_registry: compIds,
      model_version: '1.0.0',
      asset_source: 'INDUSTRIAL-GUARD X Procedural Assembly',
      licence: 'Apache-2.0',
      model_status: 'active',
      created_at: now,
    });
    db.state.machine_components.push(
      {
        component_id: compIds[0], machine_id: machineId, model_id: modelId,
        component_name: 'Primary Structural Housing', component_type: 'enclosure',
        parent_component_id: null, mesh_identifier: 'housing_frame',
        spatial_coordinates: { x: 0, y: 1.0, z: 0 }, explode_vector: { x: 0, y: 1.2, z: 0 },
        health_status: 'healthy', associated_sensor_ids: [`SEN-${machineId}-TEMP`],
        metadata: { material_spec: 'Cast Iron / Steel Alloy', service_interval_hours: 25000, criticality: 'medium' },
      },
      {
        component_id: compIds[1], machine_id: machineId, model_id: modelId,
        component_name: 'Rotating Core / Rotor Shaft', component_type: 'Rotors',
        parent_component_id: compIds[0], mesh_identifier: 'rotor_assembly',
        spatial_coordinates: { x: 0, y: 1.0, z: 0 }, explode_vector: { x: 0.65, y: 0.15, z: 0 },
        health_status: 'healthy', associated_sensor_ids: [`SEN-${machineId}-TEMP`],
        metadata: { material_spec: '42CrMo4 Hardened Alloy', service_interval_hours: 20000, criticality: 'high' },
      },
      {
        component_id: compIds[2], machine_id: machineId, model_id: modelId,
        component_name: 'Primary Load Bearing', component_type: 'Bearings',
        parent_component_id: compIds[1], mesh_identifier: 'de_bearing',
        spatial_coordinates: { x: 0.85, y: 1.0, z: 0 }, explode_vector: { x: 1.2, y: 0.35, z: 0.45 },
        health_status: 'healthy', associated_sensor_ids: [`SEN-${machineId}-VIB`],
        metadata: { material_spec: '100Cr6 Bearing Steel', service_interval_hours: 9000, criticality: 'high' },
      },
      {
        component_id: compIds[3], machine_id: machineId, model_id: modelId,
        component_name: 'Drive Output Coupling', component_type: 'Couplings',
        parent_component_id: compIds[1], mesh_identifier: 'shaft_coupling',
        spatial_coordinates: { x: 1.35, y: 1.0, z: 0 }, explode_vector: { x: 1.85, y: 0, z: 0 },
        health_status: 'healthy', associated_sensor_ids: [],
        metadata: { material_spec: 'Balanced Steel Coupling', service_interval_hours: 12000, criticality: 'medium' },
      }
    );

    db.appendAudit({
      user_id: req.user!.user_id,
      user_email: req.user!.email,
      action: 'CREATE_MACHINE',
      resource_type: 'machine',
      resource_id: machineId,
      details: `Registered universal machine ${created.name} (${created.machine_type})`,
    });
    db.persist();
    void syncWorkbookToDisk();
    broadcastWs('machines:updated', { machines: db.state.machines });
    res.status(201).json({ machine: created });
  });

  app.put('/api/machines/:id', requireAuth, requireRole(['admin', 'engineer', 'operator']), (req: AuthenticatedRequest, res) => {
    const machine = db.getMachine(req.params.id);
    if (!machine) {
      res.status(404).json({ error: 'Machine not found' });
      return;
    }
    const { name, manufacturer, model, operating_hours, factory_id, sensors } = req.body;
    if (typeof name === 'string' && name.trim()) machine.name = name.trim();
    if (typeof manufacturer === 'string') machine.manufacturer = manufacturer;
    if (typeof model === 'string') machine.model = model;
    if (typeof operating_hours === 'number') machine.operating_hours = operating_hours;
    if (typeof factory_id === 'string') machine.factory_id = factory_id;
    if (Array.isArray(sensors)) machine.sensors = sensors;
    machine.last_updated = new Date().toISOString();
    db.appendAudit({
      user_id: req.user!.user_id,
      user_email: req.user!.email,
      action: 'UPDATE_MACHINE',
      resource_type: 'machine',
      resource_id: machine.machine_id,
      details: `Updated configuration for ${machine.machine_id}`,
    });
    db.persist();
    broadcastWs('machines:updated', { machines: db.state.machines });
    res.json({ machine });
  });

  app.delete('/api/machines/:id', requireAuth, requireRole(['admin']), (req: AuthenticatedRequest, res) => {
    const idx = db.state.machines.findIndex((m) => m.machine_id === req.params.id);
    if (idx < 0) {
      res.status(404).json({ error: 'Machine not found' });
      return;
    }
    const [removed] = db.state.machines.splice(idx, 1);
    db.appendAudit({
      user_id: req.user!.user_id,
      user_email: req.user!.email,
      action: 'DELETE_MACHINE',
      resource_type: 'machine',
      resource_id: removed.machine_id,
      details: `Deleted ${removed.name}`,
    });
    db.persist();
    broadcastWs('machines:updated', { machines: db.state.machines });
    res.json({ success: true, removed });
  });

  app.post('/api/machines/:id/scenario', requireAuth, (req: AuthenticatedRequest, res) => {
    const { scenario } = req.body as { scenario?: SimulationScenarioType };
    if (!scenario) {
      res.status(400).json({ error: 'scenario is required' });
      return;
    }
    try {
      const updated = applyScenarioToMachine(req.params.id, scenario);
      const readings = stepSimulatedTelemetry();
      db.appendAudit({
        user_id: req.user!.user_id,
        user_email: req.user!.email,
        action: 'APPLY_SIMULATION_SCENARIO',
        resource_type: 'machine',
        resource_id: updated.machine_id,
        details: `Applied deterministic scenario '${scenario}' (simulation_flag=true)`,
      });
      broadcastWs('telemetry:tick', { machines: db.state.machines, readings });
      res.json({ machine: updated, simulation_flag: true });
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'Failed to apply scenario' });
    }
  });

  // Bind a dataset (and optionally switch active failure sample state) to any machine
  app.post('/api/machines/:id/bind-dataset', requireAuth, (req: AuthenticatedRequest, res) => {
    const machine = db.getMachine(req.params.id);
    if (!machine) {
      res.status(404).json({ error: 'Machine not found' });
      return;
    }
    const { dataset_id, sample_mode } = req.body as {
      dataset_id?: string;
      sample_mode?: 'fault' | 'normal' | 'dataset_driven';
    };
    if (!dataset_id) {
      res.status(400).json({ error: 'dataset_id is required' });
      return;
    }
    const ds = db.state.datasets.find((d) => d.dataset_id === dataset_id);
    if (!ds) {
      res.status(404).json({ error: `Dataset ${dataset_id} not found` });
      return;
    }

    const associated = new Set(machine.associated_datasets || []);
    associated.add(ds.dataset_id);
    machine.associated_datasets = Array.from(associated);

    const rows = datasetRowsCache.get(ds.dataset_id) || [];
    const mode = sample_mode || 'dataset_driven';

    // Derive deterministic telemetry/health from bound dataset rows or realistic batch
    const targetRow =
      mode === 'normal'
        ? rows.find((r) => r.machine_failure === '0') || rows[0]
        : rows.find((r) => r.machine_failure === '1') || rows[rows.length - 1];

    const isFault = mode === 'normal' ? false : mode === 'fault' ? true : targetRow ? targetRow.machine_failure === '1' : true;
    const baseTemp = Number(targetRow?.max_temp_c || targetRow?.temperature_c || targetRow?.surface_temp_est_c || (isFault ? 82.4 : 54.8));
    const baseVib = Number(targetRow?.vibration_rms_mms || targetRow?.vibration_mms || (isFault ? 6.85 : 1.72));
    const baseRpm = Number(targetRow?.rpm || machine.rpm || 1480);

    machine.temperature = Number(Math.max(35, Math.min(115, baseTemp)).toFixed(1));
    machine.vibration = Number(Math.max(0.4, Math.min(12, baseVib)).toFixed(2));
    machine.rpm = Math.round(baseRpm);
    machine.health_score = isFault ? Number(Math.max(38, 66 - machine.vibration * 1.8).toFixed(1)) : 93.8;
    machine.operational_state = machine.health_score < 55 ? 'critical' : machine.health_score < 78 ? 'warning' : 'running';
    machine.risk_level = machine.health_score < 55 ? 'critical' : machine.health_score < 75 ? 'high' : 'low';
    machine.simulation_scenario = isFault ? `dataset_${ds.short_name.toLowerCase().replace(/[^a-z0-9]/g, '_')}` : 'normal_operation';
    machine.provenance = ds.provenance || (ds.download_status === 'user_uploaded' || ds.download_status === 'archive_extracted' ? 'USER_UPLOADED' : 'DERIVED');
    machine.last_updated = new Date().toISOString();

    if (isFault) {
      const hasOpenIncident = db.state.incidents.some(
        (i) => i.machine_id === machine.machine_id && i.status !== 'resolved'
      );
      if (!hasOpenIncident) {
        db.state.incidents.unshift({
          incident_id: `INC-DS-${Date.now().toString(36).toUpperCase()}`,
          machine_id: machine.machine_id,
          factory_id: machine.factory_id,
          title: `${ds.short_name} Anomaly Detected on ${machine.name}`,
          severity: machine.risk_level === 'critical' ? 'critical' : 'high',
          status: 'open',
          detection_timestamp: new Date().toISOString(),
          modalities_involved: [ds.modality_category || ds.modality],
          risk_score: Math.round(100 - machine.health_score + 18),
          notes: [],
          simulation_flag: machine.provenance === 'SIMULATED',
          data_origin: 'dataset_sample',
          provenance: machine.provenance,
          updated_at: new Date().toISOString(),
        });
      }
      db.state.notifications.unshift({
        notification_id: `NTF-${Date.now().toString(36)}`,
        severity: machine.risk_level === 'critical' ? 'critical' : 'warning',
        title: `Dataset Binding Alert: ${machine.machine_id}`,
        message: `${ds.short_name} applied to ${machine.name}: Health ${machine.health_score}%, Vib ${machine.vibration} mm/s (${machine.provenance}).`,
        machine_id: machine.machine_id,
        read: false,
        created_at: new Date().toISOString(),
      });
    }

    db.appendAudit({
      user_id: req.user!.user_id,
      user_email: req.user!.email,
      action: 'BIND_DATASET_TO_MACHINE',
      resource_type: 'machine',
      resource_id: machine.machine_id,
      details: `Bound ${ds.dataset_id} (${ds.short_name}) to ${machine.machine_id}; Health=${machine.health_score}%`,
    });
    db.persist();
    void syncWorkbookToDisk();
    broadcastWs('machines:updated', { machines: db.state.machines });
    res.json({ machine, dataset: ds, incidents: db.state.incidents, notifications: db.state.notifications.slice(0, 20) });
  });

  // =========================================================================
  // DATASET MANAGEMENT CENTER, 28 SOURCES & EXTRACTION PIPELINE
  // =========================================================================
  app.get('/api/dataset-sources', (_req, res) => {
    res.json({
      sources: db.state.dataset_sources,
      datasets: db.state.datasets,
      extraction_jobs: db.state.dataset_extraction_jobs.slice(0, 30),
    });
  });

  app.get('/api/datasets', (_req, res) => {
    res.json({
      sources: db.state.dataset_sources,
      datasets: db.state.datasets,
      models: db.state.model_registry,
      imports: db.state.dataset_imports,
      files: db.state.dataset_files.slice(0, 120),
      extraction_jobs: db.state.dataset_extraction_jobs.slice(0, 30),
      samples: db.state.dataset_samples.slice(0, 100),
      provenance: db.state.dataset_provenance.slice(0, 50),
    });
  });

  app.get('/api/datasets/:id/files', (req, res) => {
    const files = db.state.dataset_files.filter((f) => f.dataset_id === req.params.id);
    const samples = db.state.dataset_samples.filter((s) => s.dataset_id === req.params.id);
    const jobs = db.state.dataset_extraction_jobs.filter((j) => j.dataset_id === req.params.id);
    res.json({ files, samples, jobs });
  });

  const datasetRowsCache = new Map<string, Array<Record<string, string>>>();

  app.post('/api/datasets/:id/extract-archive', requireAuth, upload.single('file'), async (req: AuthenticatedRequest, res) => {
    try {
      if (!req.file) {
        res.status(400).json({ error: 'Upload a ZIP, TAR, TGZ, CSV, WAV, MAT, PDF, image, or CAD file.' });
        return;
      }
      const result = await processUploadedArchiveOrFile({
        datasetId: req.params.id,
        file: req.file,
        uploadedBy: req.user!.email,
        rowsCache: datasetRowsCache,
      });
      const ds = db.state.datasets.find((d) => d.dataset_id === req.params.id);
      db.appendAudit({
        user_id: req.user!.user_id,
        user_email: req.user!.email,
        action: 'EXTRACT_DATASET_ARCHIVE',
        resource_type: 'dataset',
        resource_id: req.params.id,
        details: `Extracted ${result.job.files_extracted} files (${result.job.duplicates_skipped} duplicates skipped) from ${req.file.originalname}`,
      });
      void syncWorkbookToDisk();
      res.json({ dataset: ds, ...result });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Archive extraction failed.' });
    }
  });

  app.post('/api/datasets/:id/extract-realistic', requireAuth, (req: AuthenticatedRequest, res) => {
    try {
      const sampleCount = Number(req.body?.sample_count || 240);
      const result = extractRealisticDatasetDemoBatch({
        datasetId: req.params.id,
        userEmail: req.user!.email,
        rowsCache: datasetRowsCache,
        sampleCount,
      });
      const ds = db.state.datasets.find((d) => d.dataset_id === req.params.id);
      const source = db.state.dataset_sources.find((s) => s.dataset_id === req.params.id);
      db.appendAudit({
        user_id: req.user!.user_id,
        user_email: req.user!.email,
        action: 'EXTRACT_REALISTIC_SCHEMA_BATCH',
        resource_type: 'dataset',
        resource_id: req.params.id,
        details: `Extracted ${result.samples_count} realistic schema-compliant demo rows (provenance=SIMULATED).`,
      });
      void syncWorkbookToDisk();
      res.json({ dataset: ds, source, ...result });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Realistic batch extraction failed.' });
    }
  });

  app.post('/api/datasets/:id/import', requireAuth, upload.single('file'), async (req: AuthenticatedRequest, res) => {
    const ds = db.state.datasets.find((d) => d.dataset_id === req.params.id);
    if (!ds) {
      res.status(404).json({ error: 'Dataset not found' });
      return;
    }
    if (!req.file) {
      res.status(400).json({ error: 'Upload a CSV, WAV, MAT, ZIP, TAR, PDF, or image file.' });
      return;
    }
    try {
      const ext = path.extname(req.file.originalname).toUpperCase().replace('.', '');
      if (ext === 'ZIP' || ext === 'TAR' || ext === 'TGZ' || ext === 'GZ') {
        const extracted = await processUploadedArchiveOrFile({
          datasetId: ds.dataset_id,
          file: req.file,
          uploadedBy: req.user!.email,
          rowsCache: datasetRowsCache,
        });
        void syncWorkbookToDisk();
        res.json({ dataset: ds, ...extracted });
        return;
      }

      const fileRec = saveUploadedArtifact(req.file, 'dataset', req.user!.user_id);
      const extracted = await processUploadedArchiveOrFile({
        datasetId: ds.dataset_id,
        file: req.file,
        uploadedBy: req.user!.email,
        rowsCache: datasetRowsCache,
      });

      const imp = {
        import_id: `IMP-${Date.now().toString(36).toUpperCase()}`,
        dataset_id: ds.dataset_id,
        filename: req.file.originalname,
        file_format: ext || 'BIN',
        file_size_bytes: req.file.size,
        record_count: extracted.samples_added,
        validation_passed: true,
        validation_notes: `Extracted & SHA-256 hashed (${extracted.job.duplicates_skipped} duplicates detected).`,
        duplicate_detected: extracted.job.duplicates_skipped > 0,
        sha256: fileRec.sha256,
        provenance: 'USER_UPLOADED' as const,
        uploaded_by: req.user!.email,
        created_at: new Date().toISOString(),
      };
      db.state.dataset_imports.unshift(imp);
      db.appendAudit({
        user_id: req.user!.user_id,
        user_email: req.user!.email,
        action: 'IMPORT_DATASET_BATCH',
        resource_type: 'dataset',
        resource_id: ds.dataset_id,
        details: imp.validation_notes,
      });
      db.persist();
      void syncWorkbookToDisk();
      res.json({ dataset: ds, import_record: imp, file: fileRec, extraction_job: extracted.job });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Import failed.' });
    }
  });

  app.post('/api/datasets/:id/import-sample', requireAuth, (req: AuthenticatedRequest, res) => {
    const ds = db.state.datasets.find((d) => d.dataset_id === req.params.id);
    if (!ds) {
      res.status(404).json({ error: 'Dataset not found' });
      return;
    }
    if (ds.dataset_id === 'DS-AI4I') {
      const csv = generateSyntheticAI4ISampleCsv(350);
      const parsed = parseCsvTable(csv);
      datasetRowsCache.set(ds.dataset_id, parsed.rows);
      ds.ingested_samples = parsed.rows.length;
      ds.download_status = 'sample_loaded';
      ds.dataset_status = 'imported';
      ds.provenance = 'SIMULATED';
      const src = db.state.dataset_sources.find((s) => s.dataset_id === ds.dataset_id);
      if (src) src.import_status = 'demo_batch_extracted';
      db.persist();
      void syncWorkbookToDisk();
      res.json({ dataset: ds, sample_rows: parsed.rows.length });
      return;
    }
    const result = extractRealisticDatasetDemoBatch({
      datasetId: ds.dataset_id,
      userEmail: req.user!.email,
      rowsCache: datasetRowsCache,
      sampleCount: 240,
    });
    void syncWorkbookToDisk();
    res.json({ dataset: ds, sample_rows: result.samples_count, job: result.job });
  });

  app.post('/api/datasets/:id/validate', requireAuth, (req, res) => {
    const ds = db.state.datasets.find((d) => d.dataset_id === req.params.id);
    if (!ds) {
      res.status(404).json({ error: 'Dataset not found' });
      return;
    }
    const rows = datasetRowsCache.get(ds.dataset_id);
    const files = db.state.dataset_files.filter((f) => f.dataset_id === ds.dataset_id);
    if ((!rows || rows.length === 0) && files.length === 0) {
      res.status(400).json({ error: 'No dataset files imported yet. Upload an archive/file or extract a realistic demo batch first.' });
      return;
    }
    ds.dataset_status = 'validated';
    db.persist();
    res.json({
      dataset: ds,
      valid: true,
      row_count: rows?.length || ds.ingested_samples,
      columns: rows?.[0] ? Object.keys(rows[0]) : files[0] ? Object.keys(files[0].metadata) : [],
    });
  });

  app.post('/api/datasets/:id/preprocess', requireAuth, (req, res) => {
    const ds = db.state.datasets.find((d) => d.dataset_id === req.params.id);
    if (!ds) {
      res.status(404).json({ error: 'Dataset not found' });
      return;
    }
    const rows = datasetRowsCache.get(ds.dataset_id);
    if (!rows || rows.length === 0) {
      res.status(400).json({ error: 'Import and validate numeric/schema data before preprocessing.' });
      return;
    }
    ds.preprocessing_status = 'completed';
    ds.dataset_status = 'preprocessed';
    db.persist();
    res.json({ dataset: ds, preprocessed_records: rows.length, config: ds.preprocessing_config });
  });

  app.post('/api/datasets/:id/train', requireAuth, (req: AuthenticatedRequest, res) => {
    const ds = db.state.datasets.find((d) => d.dataset_id === req.params.id);
    if (!ds) {
      res.status(404).json({ error: 'Dataset not found' });
      return;
    }
    let rows = datasetRowsCache.get(ds.dataset_id);
    if (!rows || rows.length < 20) {
      res.status(400).json({ error: 'At least 20 imported rows are required to train and evaluate a model.' });
      return;
    }
    const algorithm = (req.body?.algorithm as string) || 'Random Forest';
    const splitStrategy = req.body?.split_strategy === 'stratified_80_20' ? 'stratified_80_20' : 'machine_experiment_holdout';
    const result = trainAndEvaluateDatasetModel(ds.dataset_id, algorithm, rows, splitStrategy, req.user!.email);
    db.appendAudit({
      user_id: req.user!.user_id,
      user_email: req.user!.email,
      action: 'TRAIN_EVALUATE_MODEL',
      resource_type: 'model',
      resource_id: result.model.model_id,
      details: `Trained ${algorithm} on ${rows.length} rows (${ds.short_name}); F1=${result.metrics.f1_score}, ROC-AUC=${result.metrics.roc_auc}`,
    });
    void syncWorkbookToDisk();
    res.json(result);
  });

  app.get('/api/training/jobs', (_req, res) => {
    res.json({
      jobs: db.state.model_training_jobs,
      evaluations: db.state.model_evaluations,
      models: db.state.model_registry,
    });
  });

  // =========================================================================
  // CAD & 3D ASSET INGESTION + SERVING
  // =========================================================================
  app.post('/api/cad/upload', requireAuth, upload.single('file'), (req: AuthenticatedRequest, res) => {
    try {
      if (!req.file) {
        res.status(400).json({ error: 'CAD file (GLB, GLTF, STL, OBJ, STEP, IGES) is required.' });
        return;
      }
      const machineId = String(req.body.machine_id || 'M001');
      const record = registerUploadedCadFile({
        machineId,
        file: req.file,
        uploadedBy: req.user!.email,
      });
      db.appendAudit({
        user_id: req.user!.user_id,
        user_email: req.user!.email,
        action: 'UPLOAD_CAD_MODEL',
        resource_type: 'machine',
        resource_id: machineId,
        details: `Uploaded ${record.original_format} CAD asset ${record.filename}`,
      });
      broadcastWs('machines:updated', { machines: db.state.machines });
      res.status(201).json({ cad_model: record });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'CAD upload failed.' });
    }
  });

  app.get('/api/cad/:cad_id/file', (req, res) => {
    const resolved = resolveCadFileDiskPath(req.params.cad_id);
    if (!resolved) {
      res.status(404).json({ error: 'CAD asset not found' });
      return;
    }
    res.sendFile(resolved.path);
  });

  // =========================================================================
  // LIVE EXCEL SHEET BACKEND EXPORT (.xlsx)
  // =========================================================================
  app.get('/api/export/excel', async (_req, res) => {
    try {
      await syncWorkbookToDisk();
      const buffer = await buildExcelBuffer();
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', 'attachment; filename="industrial_guard_x_live_export.xlsx"');
      res.send(buffer);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Excel export failed' });
    }
  });

  // =========================================================================
  // MULTIMODAL INTELLIGENCE LAB ENDPOINTS
  // =========================================================================
  app.post('/api/multimodal/vision', requireAuth, upload.single('file'), async (req: AuthenticatedRequest, res) => {
    try {
      if (!req.file) {
        res.status(400).json({ error: 'Image file (PNG/JPG) is required.' });
        return;
      }
      const machineId = (req.body.machine_id as string) || 'M001';
      const machine = db.getMachine(machineId);
      const fileRec = saveUploadedArtifact(req.file, 'vision', req.user!.user_id, machineId);
      const result = await analyzeVisionWithGemini(
        req.file.buffer.toString('base64'),
        req.file.mimetype || 'image/jpeg',
        machine ? `${machine.name} (${machine.machine_type})` : machineId
      );
      res.json({ file: fileRec, analysis: result });
    } catch (err) {
      res.status(502).json({ error: err instanceof Error ? err.message : 'Vision inspection failed.' });
    }
  });

  app.post('/api/multimodal/audio', requireAuth, upload.single('file'), (req: AuthenticatedRequest, res) => {
    try {
      let samples: number[];
      let sampleRate = 16000;
      let filename = 'simulated_audio_sample.wav';
      if (req.file) {
        saveUploadedArtifact(req.file, 'audio', req.user!.user_id, req.body.machine_id);
        const wav = parseWavBuffer(req.file.buffer);
        samples = wav.samples;
        sampleRate = wav.sampleRate;
        filename = req.file.originalname;
      } else {
        const machineId = (req.body.machine_id as string) || 'M001';
        const machine = db.getMachine(machineId) || db.state.machines[0];
        const det = generateDeterministicAudioSample(machine, machine.simulation_scenario);
        samples = det.samples;
        sampleRate = det.sampleRate;
      }
      const analysis = analyzeAudioSamples(samples, sampleRate);
      res.json({ filename, simulation_flag: !req.file, analysis });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Audio analysis failed.' });
    }
  });

  app.post('/api/multimodal/thermal', requireAuth, upload.single('file'), (req: AuthenticatedRequest, res) => {
    try {
      if (!req.file) {
        res.status(400).json({ error: 'Upload a thermal CSV temperature matrix or infrared image.' });
        return;
      }
      saveUploadedArtifact(req.file, 'thermal', req.user!.user_id, req.body.machine_id);
      const isCsv = req.file.originalname.toLowerCase().endsWith('.csv');
      if (isCsv) {
        const lines = req.file.buffer
          .toString('utf-8')
          .split(/\r?\n/)
          .filter((l) => l.trim().length > 0);
        const grid = lines.map((l) => l.split(',').map((v) => Number(v.trim())).filter((n) => !Number.isNaN(n)));
        const analysis = analyzeThermalInput({ thermalCsvGrid: grid, filename: req.file.originalname });
        res.json({ analysis });
      } else {
        const analysis = analyzeThermalInput({ isRgbImageOnly: true, filename: req.file.originalname });
        res.json({ analysis });
      }
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Thermal analysis failed.' });
    }
  });

  app.post('/api/multimodal/vibration', requireAuth, upload.single('file'), (req: AuthenticatedRequest, res) => {
    try {
      const sampleRate = Number(req.body.sample_rate_hz || 1000);
      const colName = (req.body.column as string) || '';
      const machineId = (req.body.machine_id as string) || 'M001';
      const machine = db.getMachine(machineId) || db.state.machines[0];
      let samples: number[];
      let columns: string[] = [];

      if (req.file) {
        saveUploadedArtifact(req.file, 'vibration', req.user!.user_id, machineId);
        const table = parseCsvTable(req.file.buffer.toString('utf-8'));
        columns = table.headers;
        const chosenCol =
          colName && table.headers.includes(colName)
            ? colName
            : table.headers.find((h) => /vib|accel|de|signal|amplitude/i.test(h)) || table.headers[table.headers.length - 1];
        samples = table.rows.map((r) => Number(r[chosenCol])).filter((n) => Number.isFinite(n));
      } else {
        const det = generateDeterministicVibrationSample(machine, machine.simulation_scenario);
        samples = det.samples;
      }

      const analysis = analyzeVibrationSignal(samples, sampleRate, machine.rpm || 1480);
      res.json({ columns, simulation_flag: !req.file, analysis });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Vibration analysis failed.' });
    }
  });

  app.post('/api/multimodal/sensor', requireAuth, upload.single('file'), (req: AuthenticatedRequest, res) => {
    try {
      const machineId = (req.body.machine_id as string) || 'M001';
      if (req.file) {
        saveUploadedArtifact(req.file, 'sensor', req.user!.user_id, machineId);
        const table = parseCsvTable(req.file.buffer.toString('utf-8'));
        const numericHeaders = table.headers.filter((h) => !Number.isNaN(Number(table.rows[0]?.[h])));
        const stats = numericHeaders.map((h) => {
          const vals = table.rows.map((r) => Number(r[h])).filter((n) => Number.isFinite(n));
          const mean = vals.reduce((a, b) => a + b, 0) / Math.max(1, vals.length);
          const max = Math.max(...vals);
          const min = Math.min(...vals);
          return { column: h, mean: Number(mean.toFixed(2)), min, max, count: vals.length };
        });
        res.json({ headers: table.headers, row_count: table.rows.length, stats, preview: table.rows.slice(0, 25), simulation_flag: false });
      } else {
        const readings = db.state.sensor_readings.filter((r) => r.machine_id === machineId).slice(-30);
        res.json({ headers: ['timestamp', 'temperature', 'vibration', 'rpm', 'current'], row_count: readings.length, readings, simulation_flag: true });
      }
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Sensor CSV analysis failed.' });
    }
  });

  app.post('/api/multimodal/document', requireAuth, upload.single('file'), (req: AuthenticatedRequest, res) => {
    try {
      if (!req.file) {
        res.status(400).json({ error: 'Upload a maintenance PDF or TXT report.' });
        return;
      }
      saveUploadedArtifact(req.file, 'document', req.user!.user_id, req.body.machine_id);
      const extraction = extractDocumentPassages(req.file.buffer, req.file.originalname, req.body.query as string);
      res.json({ filename: req.file.originalname, ...extraction });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Document extraction failed.' });
    }
  });

  // =========================================================================
  // 10-AGENT ORCHESTRATION & UNIFIED MULTIMODAL INVESTIGATION
  // =========================================================================
  app.get('/api/agents', (_req, res) => {
    res.json({
      agents: AGENT_DEFINITIONS,
      recent_executions: db.state.agent_executions.slice(0, 60),
      recent_messages: db.state.agent_messages.slice(0, 40),
    });
  });

  app.post('/api/agents/investigate', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const {
        machine_id,
        trigger_reason,
        include_vibration,
        include_audio,
        include_sensor,
        thermal_matrix_csv,
        vision_base64,
        vision_mime,
        vision_filename,
      } = req.body as {
        machine_id?: string;
        trigger_reason?: string;
        include_vibration?: boolean;
        include_audio?: boolean;
        include_sensor?: boolean;
        thermal_matrix_csv?: string;
        vision_base64?: string;
        vision_mime?: string;
        vision_filename?: string;
      };

      const machine = db.getMachine(machine_id || 'M001');
      if (!machine) {
        res.status(404).json({ error: 'Machine not found' });
        return;
      }

      const vibSample = include_vibration !== false ? generateDeterministicVibrationSample(machine, machine.simulation_scenario) : undefined;
      const audSample = include_audio !== false ? generateDeterministicAudioSample(machine, machine.simulation_scenario) : undefined;

      let thermalInput: { thermalCsvGrid?: number[][]; isRgbImageOnly?: boolean; filename?: string } | undefined;
      if (thermal_matrix_csv) {
        const grid = thermal_matrix_csv
          .split(/\r?\n/)
          .filter((l) => l.trim().length > 0)
          .map((l) => l.split(',').map((n) => Number(n.trim())).filter((x) => !Number.isNaN(x)));
        thermalInput = { thermalCsvGrid: grid, filename: 'uploaded_thermal_matrix.csv' };
      }

      const result = await runTenAgentInvestigation({
        machine_id: machine.machine_id,
        trigger_reason: trigger_reason || `Triggered by ${req.user!.email}`,
        simulation_flag: machine.simulation_flag,
        data_origin: vision_base64 ? 'uploaded_evidence' : machine.data_origin,
        vision_image: vision_base64 ? { base64: vision_base64, mimeType: vision_mime || 'image/jpeg', filename: vision_filename || 'uploaded_image.jpg' } : undefined,
        audio_samples: audSample ? { ...audSample, filename: `${machine.machine_id}_${machine.simulation_scenario}_audio.wav (Simulated)` } : undefined,
        vibration_samples: vibSample ? { ...vibSample, filename: `${machine.machine_id}_${machine.simulation_scenario}_vib.csv (Simulated)` } : undefined,
        thermal_input: thermalInput,
        include_sensor_telemetry: include_sensor !== false,
      });

      db.appendAudit({
        user_id: req.user!.user_id,
        user_email: req.user!.email,
        action: 'RUN_10_AGENT_INVESTIGATION',
        resource_type: 'investigation',
        resource_id: result.investigation.investigation_id,
        details: `Completed 10-agent workflow on ${machine.machine_id}; Incident=${result.incident.incident_id}`,
      });

      broadcastWs('investigation:completed', result);
      res.status(201).json(result);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Investigation execution failed' });
    }
  });

  // =========================================================================
  // INCIDENT INVESTIGATION CENTER
  // =========================================================================
  app.get('/api/incidents', (_req, res) => {
    res.json({ incidents: db.state.incidents, investigations: db.state.investigations });
  });

  app.post('/api/incidents/:id/notes', requireAuth, (req: AuthenticatedRequest, res) => {
    const inc = db.state.incidents.find((i) => i.incident_id === req.params.id);
    if (!inc) {
      res.status(404).json({ error: 'Incident not found' });
      return;
    }
    const text = String(req.body.text || '').trim();
    if (!text) {
      res.status(400).json({ error: 'Note text is required' });
      return;
    }
    inc.notes.push({
      note_id: `NOTE-${Date.now().toString(36)}`,
      author: req.user!.name,
      text,
      created_at: new Date().toISOString(),
    });
    inc.updated_at = new Date().toISOString();
    db.persist();
    res.json({ incident: inc });
  });

  app.post('/api/incidents/:id/assign', requireAuth, (req: AuthenticatedRequest, res) => {
    const inc = db.state.incidents.find((i) => i.incident_id === req.params.id);
    if (!inc) {
      res.status(404).json({ error: 'Incident not found' });
      return;
    }
    inc.assigned_to = String(req.body.assignee || req.user!.name);
    inc.updated_at = new Date().toISOString();
    db.persist();
    res.json({ incident: inc });
  });

  app.post('/api/incidents/:id/approve', requireAuth, requireRole(['admin', 'engineer', 'operator']), (req: AuthenticatedRequest, res) => {
    const inc = db.state.incidents.find((i) => i.incident_id === req.params.id);
    if (!inc) {
      res.status(404).json({ error: 'Incident not found' });
      return;
    }
    const now = new Date().toISOString();
    inc.status = 'maintenance_scheduled';
    inc.updated_at = now;
    const inv = db.state.investigations.find((v) => v.incident_id === inc.incident_id);
    if (inv) {
      inv.human_approval_status = 'approved';
      inv.approved_by = req.user!.email;
      inv.status = 'approved';
      inv.updated_at = now;
    }
    const wo = db.state.maintenance_work_orders.find((w) => w.incident_id === inc.incident_id);
    if (wo) {
      wo.approval_status = 'approved';
      wo.approved_by = req.user!.email;
      wo.assigned_technician = String(req.body.technician || 'R. Vance (Senior Millwright)');
    }
    db.appendAudit({
      user_id: req.user!.user_id,
      user_email: req.user!.email,
      action: 'APPROVE_RECOMMENDATION',
      resource_type: 'incident',
      resource_id: inc.incident_id,
      details: `Approved maintenance recommendation & work order ${wo?.work_order_id || ''}`,
    });
    db.persist();
    broadcastWs('incident:updated', { incident: inc, work_order: wo });
    res.json({ incident: inc, investigation: inv, work_order: wo });
  });

  app.post('/api/incidents/:id/reject', requireAuth, (req: AuthenticatedRequest, res) => {
    const inc = db.state.incidents.find((i) => i.incident_id === req.params.id);
    if (!inc) {
      res.status(404).json({ error: 'Incident not found' });
      return;
    }
    inc.status = 'investigating';
    inc.updated_at = new Date().toISOString();
    const inv = db.state.investigations.find((v) => v.incident_id === inc.incident_id);
    if (inv) {
      inv.human_approval_status = 'rejected';
      inv.status = 'rejected';
    }
    const wo = db.state.maintenance_work_orders.find((w) => w.incident_id === inc.incident_id);
    if (wo) wo.approval_status = 'rejected';
    db.persist();
    res.json({ incident: inc, work_order: wo });
  });

  app.post('/api/incidents/:id/escalate', requireAuth, (req: AuthenticatedRequest, res) => {
    const inc = db.state.incidents.find((i) => i.incident_id === req.params.id);
    if (!inc) {
      res.status(404).json({ error: 'Incident not found' });
      return;
    }
    inc.status = 'escalated';
    inc.severity = 'critical';
    inc.updated_at = new Date().toISOString();
    db.appendAudit({
      user_id: req.user!.user_id,
      user_email: req.user!.email,
      action: 'ESCALATE_INCIDENT',
      resource_type: 'incident',
      resource_id: inc.incident_id,
      details: 'Escalated to plant reliability engineering lead.',
    });
    db.persist();
    res.json({ incident: inc });
  });

  // =========================================================================
  // PREDICTIVE MAINTENANCE
  // =========================================================================
  app.post('/api/prediction/run', requireAuth, (req, res) => {
    try {
      const machineId = String(req.body.machine_id || 'M001');
      const algorithm = String(req.body.algorithm || 'Random Forest');
      const prediction = predictMachineFailure(machineId, algorithm);
      res.json({ prediction });
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'Prediction failed' });
    }
  });

  // =========================================================================
  // MAINTENANCE MANAGEMENT & VERIFICATION AGENT (AGT-10)
  // =========================================================================
  app.post('/api/maintenance/work-orders', requireAuth, (req: AuthenticatedRequest, res) => {
    const { machine_id, component_id, title, description, priority, scheduled_date, assigned_technician } = req.body;
    if (!machine_id || !title) {
      res.status(400).json({ error: 'machine_id and title are required' });
      return;
    }
    const wo = {
      work_order_id: `WO-${Date.now().toString(36).toUpperCase()}`,
      machine_id,
      component_id,
      title,
      description: description || 'Scheduled preventive inspection under LOTO.',
      priority: priority || 'medium',
      approval_status: 'pending' as const,
      status: 'scheduled' as const,
      assigned_technician: assigned_technician || 'Unassigned',
      scheduled_date: scheduled_date || new Date(Date.now() + 86400_000).toISOString().slice(0, 10),
      post_maintenance_evidence_ids: [],
      safety_loto_acknowledged: false,
      simulation_flag: true,
      created_at: new Date().toISOString(),
    };
    db.state.maintenance_work_orders.unshift(wo);
    db.persist();
    res.status(201).json({ work_order: wo });
  });

  app.post('/api/maintenance/work-orders/:id/approve', requireAuth, requireRole(['admin', 'engineer', 'operator']), (req: AuthenticatedRequest, res) => {
    const wo = db.state.maintenance_work_orders.find((w) => w.work_order_id === req.params.id);
    if (!wo) {
      res.status(404).json({ error: 'Work order not found' });
      return;
    }
    wo.approval_status = 'approved';
    wo.approved_by = req.user!.email;
    wo.safety_loto_acknowledged = Boolean(req.body.loto_acknowledged ?? true);
    if (req.body.assigned_technician) wo.assigned_technician = String(req.body.assigned_technician);
    db.persist();
    res.json({ work_order: wo });
  });

  app.post('/api/maintenance/work-orders/:id/verify', requireAuth, (req: AuthenticatedRequest, res) => {
    try {
      const { notes, post_vibration_mms, post_temp_c } = req.body as {
        notes?: string;
        post_vibration_mms?: number;
        post_temp_c?: number;
      };
      const result = executeVerificationAgent(
        req.params.id,
        notes || 'Bearing lubricated/replaced and laser shaft alignment verified under LOTO.',
        post_vibration_mms,
        post_temp_c
      );
      db.appendAudit({
        user_id: req.user!.user_id,
        user_email: req.user!.email,
        action: 'VERIFY_MAINTENANCE',
        resource_type: 'work_order',
        resource_id: req.params.id,
        details: result.work_order.verification_result?.summary || 'Verified',
      });
      broadcastWs('maintenance:verified', result);
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Verification failed' });
    }
  });

  // =========================================================================
  // SCENARIO SIMULATOR & REPEATABLE END-TO-END DEMO
  // =========================================================================
  app.post('/api/simulation/run', requireAuth, (req, res) => {
    try {
      const { machine_id, scenario_type, severity_multiplier } = req.body;
      const simulation = runScenarioComparisonSimulation(machine_id || 'M001', scenario_type || 'bearing_abnormality', {
        severity_multiplier: Number(severity_multiplier || 1.4),
      });
      res.json({ simulation });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Simulation failed' });
    }
  });

  app.post('/api/demo/run-bearing-fault', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const m = applyScenarioToMachine('M001', 'bearing_abnormality');
      const readings = stepSimulatedTelemetry();
      const vib = generateDeterministicVibrationSample(m, 'bearing_abnormality');
      const aud = generateDeterministicAudioSample(m, 'bearing_abnormality');
      const result = await runTenAgentInvestigation({
        machine_id: 'M001',
        trigger_reason: 'Repeatable Bearing Abnormality Demonstration (simulation_flag=true)',
        simulation_flag: true,
        data_origin: 'simulated',
        audio_samples: { ...aud, filename: 'M001_bearing_fault_demo_audio.wav (Simulated)' },
        vibration_samples: { ...vib, filename: 'M001_bearing_fault_demo_vib.csv (Simulated)' },
        include_sensor_telemetry: true,
      });
      void syncWorkbookToDisk();
      broadcastWs('telemetry:tick', { machines: db.state.machines, readings });
      broadcastWs('investigation:completed', result);
      res.json({ machine: m, ...result });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Demo trigger failed' });
    }
  });

  app.post('/api/demo/run-universal-workflow', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const datasetId = String(req.body?.dataset_id || 'DS-CWRU');
      const machineId = String(req.body?.machine_id || 'M001');
      const machine = db.getMachine(machineId) || db.state.machines[0];
      const stepsLog: string[] = [];

      // 1-4: Extract realistic schema batch for chosen dataset
      const extracted = extractRealisticDatasetDemoBatch({
        datasetId,
        userEmail: req.user!.email,
        rowsCache: datasetRowsCache,
        sampleCount: 160,
      });
      stepsLog.push(`Extracted ${extracted.samples_count} ${datasetId} schema samples (provenance=SIMULATED)`);

      // 5-6: Validate & Train model with real evaluation
      const trained = trainAndEvaluateDatasetModel(
        datasetId,
        'Random Forest',
        extracted.rows,
        'machine_experiment_holdout',
        req.user!.email
      );
      stepsLog.push(`Trained ${trained.model.model_name}: F1=${trained.metrics.f1_score}, ROC-AUC=${trained.metrics.roc_auc}`);

      // 7-8: Bind dataset + switch target machine telemetry
      applyScenarioToMachine(machine.machine_id, 'bearing_abnormality');
      const associated = new Set(machine.associated_datasets || []);
      associated.add(datasetId);
      machine.associated_datasets = Array.from(associated);
      machine.provenance = 'DERIVED';

      // 9-14: Run 10-Agent Investigation & 3D spatial localization
      const vib = generateDeterministicVibrationSample(machine, 'bearing_abnormality');
      const aud = generateDeterministicAudioSample(machine, 'bearing_abnormality');
      const investigationResult = await runTenAgentInvestigation({
        machine_id: machine.machine_id,
        trigger_reason: `Universal 16-Step Workflow (${datasetId} -> ${machine.machine_id})`,
        simulation_flag: true,
        data_origin: 'dataset_sample',
        audio_samples: { ...aud, filename: `${machine.machine_id}_${datasetId}_audio.wav (Simulated)` },
        vibration_samples: { ...vib, filename: `${machine.machine_id}_${datasetId}_vib.csv (Simulated)` },
        include_sensor_telemetry: true,
      });
      stepsLog.push(`Executed 10-Agent Investigation ${investigationResult.investigation.investigation_id} & mapped 3D fault overlays`);

      // 15-16: Predictive risk + Excel workbook persistence
      const prediction = predictMachineFailure(machine.machine_id, 'Random Forest');
      await syncWorkbookToDisk();
      stepsLog.push(`Generated failure risk prediction (${Math.round(prediction.predicted_failure_prob * 100)}%) & synced Excel sheet`);

      broadcastWs('machines:updated', { machines: db.state.machines });
      broadcastWs('investigation:completed', investigationResult);

      res.json({
        success: true,
        machine,
        dataset: trained.dataset,
        model: trained.model,
        metrics: trained.metrics,
        prediction,
        ...investigationResult,
        steps_completed: stepsLog,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Universal workflow failed' });
    }
  });

  app.post('/api/demo/reset', requireAuth, (req: AuthenticatedRequest, res) => {
    db.resetDemoState();
    db.appendAudit({
      user_id: req.user!.user_id,
      user_email: req.user!.email,
      action: 'RESET_DEMO',
      resource_type: 'system',
      resource_id: 'all',
      details: 'Reset simulated factory state to clean baseline.',
    });
    void syncWorkbookToDisk();
    broadcastWs('machines:updated', { machines: db.state.machines });
    res.json({ success: true, machines: db.state.machines });
  });

  // =========================================================================
  // EXPLAINABLE AI COPILOT & REPORTS
  // =========================================================================
  app.post('/api/copilot/ask', async (req, res) => {
    try {
      const { question, machine_id } = req.body as { question?: string; machine_id?: string };
      if (!question || !question.trim()) {
        res.status(400).json({ error: 'Question is required' });
        return;
      }
      const reply = await answerCopilotQuery(question.trim(), machine_id);
      res.json(reply);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Copilot query failed' });
    }
  });

  // =========================================================================
  // AI VOICE ASSISTANCE (GEMINI TRANSCRIPTION + TTS + HANDS-FREE COMMANDS)
  // =========================================================================
  app.post('/api/voice/transcribe', upload.single('audio'), async (req, res) => {
    try {
      if (!req.file) {
        res.status(400).json({ error: 'Audio recording file is required.' });
        return;
      }
      const result = await transcribeAudioBuffer(req.file.buffer, req.file.mimetype || 'audio/webm');
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Audio transcription failed.' });
    }
  });

  app.post('/api/voice/ask', async (req, res) => {
    try {
      const { transcript, machine_id, voice_name, speak } = req.body as {
        transcript?: string;
        machine_id?: string;
        voice_name?: GeminiVoiceName;
        speak?: boolean;
      };
      if (!transcript || !transcript.trim()) {
        res.status(400).json({ error: 'Spoken transcript or question is required.' });
        return;
      }
      const reply = await handleVoiceAssistantQuery({
        transcript: transcript.trim(),
        machineId: machine_id,
        voiceName: voice_name,
        speak,
      });
      res.json(reply);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Voice assistant query failed.' });
    }
  });

  app.post('/api/voice/speak', async (req, res) => {
    try {
      const { text, voice_name } = req.body as { text?: string; voice_name?: GeminiVoiceName };
      if (!text || !text.trim()) {
        res.status(400).json({ error: 'Text to speak is required.' });
        return;
      }
      const tts = await synthesizeSpeechWav(text.trim(), voice_name || 'Kore');
      res.json(tts);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Speech synthesis unavailable.' });
    }
  });

  app.post('/api/reports/generate', requireAuth, (req: AuthenticatedRequest, res) => {
    const { report_type, machine_id, incident_id } = req.body;
    const type = report_type || 'machine_health';
    const machine = machine_id ? db.getMachine(machine_id) : undefined;
    const incident = incident_id ? db.state.incidents.find((i) => i.incident_id === incident_id) : db.state.incidents[0];

    const report = {
      report_id: `RPT-${Date.now().toString(36).toUpperCase()}`,
      report_type: type,
      title: `${type.replace(/_/g, ' ').toUpperCase()} — ${machine?.machine_id || incident?.incident_id || 'FACTORY LINE A'}`,
      machine_id: machine?.machine_id,
      incident_id: incident?.incident_id,
      generated_by: req.user!.email,
      summary: `Generated from live INDUSTRIAL-GUARD X store (${db.state.machines.length} machines, ${db.state.incidents.length} incidents, ${db.state.evidence_records.length} evidence records).`,
      payload: {
        machines: machine ? [machine] : db.state.machines,
        incidents: incident ? [incident] : db.state.incidents.slice(0, 10),
        work_orders: db.state.maintenance_work_orders.slice(0, 10),
        datasets: db.state.datasets.map((d) => ({ id: d.dataset_id, name: d.short_name, status: d.dataset_status, metrics: d.evaluation_metrics })),
      },
      created_at: new Date().toISOString(),
    };
    db.state.reports.unshift(report);
    db.persist();
    res.status(201).json({ report });
  });

  // =========================================================================
  // PART 16.10: DIGITAL TWIN / 3D / SPATIAL / AR / VR / TRAINING / 3D SIM
  // =========================================================================
  app.get('/api/digital-twin/models', (_req, res) => {
    res.json({ models: db.state.machine_3d_models });
  });

  app.get('/api/digital-twin/models/:machine_id', (req, res) => {
    const model = db.state.machine_3d_models.find((m) => m.machine_id === req.params.machine_id);
    if (!model) {
      res.status(404).json({ error: '3D model not found for machine' });
      return;
    }
    const components = db.getComponentsByMachine(req.params.machine_id);
    res.json({ model, components });
  });

  app.get('/api/digital-twin/models/:machine_id/components', (req, res) => {
    res.json({ components: db.getComponentsByMachine(req.params.machine_id) });
  });

  app.get('/api/digital-twin/components/:component_id', (req, res) => {
    const comp = db.getComponent(req.params.component_id);
    if (!comp) {
      res.status(404).json({ error: 'Component not found' });
      return;
    }
    res.json({ component: comp });
  });

  app.get('/api/digital-twin/components/:component_id/health', (req, res) => {
    const comp = db.getComponent(req.params.component_id);
    if (!comp) {
      res.status(404).json({ error: 'Component not found' });
      return;
    }
    const machine = db.getMachine(comp.machine_id);
    const faults = db.state.spatial_fault_visualizations.filter((v) => v.component_id === comp.component_id);
    const evidence = db.state.evidence_records.filter((e) => e.component_id === comp.component_id).slice(0, 10);
    res.json({ component: comp, machine, faults, evidence });
  });

  app.post('/api/spatial/failure-visualization', requireAuth, (req, res) => {
    const { incident_id, machine_id } = req.body as { incident_id?: string; machine_id?: string };
    const inv = db.state.investigations.find((i) => i.incident_id === incident_id);
    if (!inv) {
      res.status(404).json({ error: 'Investigation for incident not found' });
      return;
    }
    const result = validateAndMaterializeSpatialVisualizations(inv.incident_id, machine_id || inv.machine_id, inv.agent_findings, inv.simulation_flag);
    res.json(result);
  });

  app.get('/api/spatial/failure-visualization/:incident_id', (req, res) => {
    const visualizations = db.state.spatial_fault_visualizations.filter((v) => v.incident_id === req.params.incident_id);
    res.json({ visualizations });
  });

  app.get('/api/spatial/components/:component_id/faults', (req, res) => {
    const faults = db.state.spatial_fault_visualizations.filter((v) => v.component_id === req.params.component_id);
    res.json({ faults });
  });

  // AR Inspection Sessions
  app.post('/api/ar/sessions', requireAuth, (req: AuthenticatedRequest, res) => {
    const { machine_id, device_type, capability_status } = req.body;
    const session = {
      session_id: `AR-${Date.now().toString(36).toUpperCase()}`,
      user_id: req.user!.user_id,
      machine_id: machine_id || 'M001',
      device_type: device_type || 'Desktop/Mobile Browser',
      capability_status: capability_status || {
        webxr_supported: false,
        immersive_ar_supported: false,
        hit_test_supported: false,
        camera_supported: false,
        fallback_mode: true,
        reason: 'Standard 3D fallback active.',
      },
      inspection_status: 'active' as const,
      selected_components: [],
      inspection_notes: [],
      evidence_references: [],
      created_at: new Date().toISOString(),
    };
    db.state.ar_inspection_sessions.unshift(session);
    db.persist();
    res.status(201).json({ session });
  });

  app.get('/api/ar/sessions/:session_id', (req, res) => {
    const session = db.state.ar_inspection_sessions.find((s) => s.session_id === req.params.session_id);
    if (!session) {
      res.status(404).json({ error: 'AR session not found' });
      return;
    }
    res.json({ session });
  });

  app.post('/api/ar/sessions/:session_id/inspection', requireAuth, (req, res) => {
    const session = db.state.ar_inspection_sessions.find((s) => s.session_id === req.params.session_id);
    if (!session) {
      res.status(404).json({ error: 'AR session not found' });
      return;
    }
    if (req.body.component_id && !session.selected_components.includes(req.body.component_id)) {
      session.selected_components.push(req.body.component_id);
    }
    if (req.body.note) {
      session.inspection_notes.push({
        note_id: `ARN-${Date.now().toString(36)}`,
        component_id: req.body.component_id,
        text: String(req.body.note),
        created_at: new Date().toISOString(),
      });
    }
    if (req.body.complete) {
      session.inspection_status = 'completed';
      session.completed_at = new Date().toISOString();
    }
    db.persist();
    res.json({ session });
  });

  app.post('/api/ar/sessions/:session_id/evidence', requireAuth, (req: AuthenticatedRequest, res) => {
    const session = db.state.ar_inspection_sessions.find((s) => s.session_id === req.params.session_id);
    if (!session) {
      res.status(404).json({ error: 'AR session not found' });
      return;
    }
    const evId = `EVD-AR-${Date.now().toString(36).toUpperCase()}`;
    const now = new Date().toISOString();
    db.state.evidence_records.unshift({
      evidence_id: evId,
      machine_id: session.machine_id,
      component_id: req.body.component_id,
      modality: 'vision',
      source_agent_id: 'AR-INSPECTOR',
      summary: req.body.summary || `AR inspection snapshot captured by ${req.user!.name}`,
      metrics: { ar_session_id: session.session_id, fallback_mode: session.capability_status.fallback_mode },
      anomaly_detected: Boolean(req.body.anomaly_detected),
      severity: 'warning',
      confidence: 0.85,
      uncertainty: 0.15,
      observed_or_predicted: 'observed',
      simulation_flag: false,
      data_origin: 'uploaded_evidence',
      timestamp_range: { start: now, end: now },
      created_at: now,
    });
    session.evidence_references.push(evId);
    db.persist();
    res.json({ session, evidence_id: evId });
  });

  // VR & Training Sessions
  app.get('/api/training/scenarios', (_req, res) => {
    res.json({ scenarios: VR_TRAINING_SCENARIOS });
  });

  app.post('/api/training/sessions', requireAuth, (req: AuthenticatedRequest, res) => {
    const scenario = VR_TRAINING_SCENARIOS.find((s) => s.scenario_id === req.body.scenario_id);
    if (!scenario) {
      res.status(404).json({ error: 'Training scenario not found' });
      return;
    }
    const session = {
      session_id: `TRN-${Date.now().toString(36).toUpperCase()}`,
      user_id: req.user!.user_id,
      scenario_id: scenario.scenario_id,
      machine_id: scenario.machine_id,
      progress: 0,
      completed_steps: [],
      evaluation_score: null,
      completion_status: 'in_progress' as const,
      created_at: new Date().toISOString(),
    };
    db.state.vr_training_sessions.unshift(session);
    db.persist();
    res.status(201).json({ session, scenario });
  });

  app.post('/api/training/sessions/:session_id/step', requireAuth, (req, res) => {
    const session = db.state.vr_training_sessions.find((s) => s.session_id === req.params.session_id);
    if (!session) {
      res.status(404).json({ error: 'Training session not found' });
      return;
    }
    const scenario = VR_TRAINING_SCENARIOS.find((s) => s.scenario_id === session.scenario_id);
    if (!scenario) {
      res.status(404).json({ error: 'Scenario missing' });
      return;
    }
    const { step_id, decision_id } = req.body as { step_id?: string; decision_id?: string };
    if (step_id && !session.completed_steps.includes(step_id)) {
      session.completed_steps.push(step_id);
    }
    if (decision_id) {
      session.selected_decision_id = decision_id;
    }
    session.progress = Math.round((session.completed_steps.length / scenario.steps.length) * 100);
    if (session.completed_steps.length >= scenario.steps.length) {
      const chosen = scenario.decision_options.find((d) => d.id === session.selected_decision_id);
      const score = chosen?.is_correct ? 100 : 60;
      session.evaluation_score = score;
      session.completion_status = 'completed';
      session.feedback = chosen?.feedback || 'Checklist completed. Remember LOTO isolation before physical contact.';
      session.completed_at = new Date().toISOString();
    }
    db.persist();
    res.json({ session });
  });

  app.get('/api/training/sessions/:session_id/results', (req, res) => {
    const session = db.state.vr_training_sessions.find((s) => s.session_id === req.params.session_id);
    if (!session) {
      res.status(404).json({ error: 'Training session not found' });
      return;
    }
    res.json({ session });
  });

  // 3D Failure Simulation
  app.post('/api/3d-simulation/run', requireAuth, (req, res) => {
    try {
      const { machine_id, component_id, scenario_type, parameters } = req.body;
      const simulation = run3DFailureProgressionSimulation(
        machine_id || 'M001',
        component_id || 'CMP-M001-DE-BEARING',
        scenario_type || 'bearing_degradation',
        {
          severity_multiplier: Number(parameters?.severity_multiplier ?? 1.25),
          rpm_factor: Number(parameters?.rpm_factor ?? 1.0),
          ambient_temp_c: Number(parameters?.ambient_temp_c ?? 26),
          load_percent: Number(parameters?.load_percent ?? 85),
        }
      );
      res.status(201).json({ simulation });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : '3D simulation failed' });
    }
  });

  app.get('/api/3d-simulation/:simulation_id', (req, res) => {
    const sim = db.state.failure_simulations.find((s) => s.simulation_id === req.params.simulation_id);
    if (!sim) {
      res.status(404).json({ error: '3D simulation not found' });
      return;
    }
    res.json({ simulation: sim });
  });

  app.get('/api/3d-simulation/:simulation_id/results', (req, res) => {
    const sim = db.state.failure_simulations.find((s) => s.simulation_id === req.params.simulation_id);
    if (!sim) {
      res.status(404).json({ error: '3D simulation not found' });
      return;
    }
    res.json({ results: sim.simulation_results, assumptions: sim.assumptions, simulation_flag: sim.simulation_flag });
  });

  // =========================================================================
  // UNIVERSAL ECOSYSTEM ADDITIONS: COMPONENT SYNC, IOT INGEST, DIAGNOSIS, USERS
  // =========================================================================
  app.get('/api/users', requireAuth, requireRole(['admin', 'engineer']), (_req, res) => {
    res.json({
      users: db.state.users.map((u) => ({
        user_id: u.user_id,
        email: u.email,
        name: u.name,
        role: u.role,
        extended_role: u.extended_role || u.role,
        auth_provider: u.auth_provider || 'local',
        created_at: u.created_at,
        last_login_at: u.last_login_at,
      })),
      presence_users: Array.from(presenceMap.values()),
    });
  });

  app.patch('/api/users/:id/role', requireAuth, requireRole(['admin']), (req: AuthenticatedRequest, res) => {
    const user = db.state.users.find((u) => u.user_id === req.params.id);
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    const { role, extended_role } = req.body as { role?: Role; extended_role?: string };
    const allowed: Role[] = ['admin', 'engineer', 'operator', 'viewer'];
    if (role && allowed.includes(role)) user.role = role;
    if (extended_role) user.extended_role = extended_role as typeof user.extended_role;
    db.appendAudit({
      user_id: req.user!.user_id,
      user_email: req.user!.email,
      action: 'USER_ROLE_UPDATED',
      resource_type: 'user',
      resource_id: user.user_id,
      details: `Updated ${user.email} to role=${user.role} (${user.extended_role || user.role})`,
    });
    res.json({
      user: {
        user_id: user.user_id,
        email: user.email,
        name: user.name,
        role: user.role,
        extended_role: user.extended_role,
      },
    });
  });

  app.patch('/api/digital-twin/components/:component_id', requireAuth, (req: AuthenticatedRequest, res) => {
    const comp = db.getComponent(req.params.component_id);
    if (!comp) {
      res.status(404).json({ error: 'Component not found' });
      return;
    }
    const { health_status, action_note, simulate_only } = req.body as {
      health_status?: 'healthy' | 'warning' | 'critical' | 'unknown' | 'predicted_risk';
      action_note?: string;
      simulate_only?: boolean;
    };
    const prev = comp.health_status;
    if (health_status) comp.health_status = health_status;

    const connectedIds = comp.connected_component_ids || [];
    const downstreamAffected: string[] = [];
    if (health_status === 'critical') {
      for (const cid of connectedIds) {
        const linked = db.getComponent(cid);
        if (linked && linked.health_status === 'healthy') {
          linked.health_status = 'predicted_risk';
          downstreamAffected.push(linked.component_id);
        }
      }
    }

    const notif = {
      notification_id: `NOTIF-CMP-${Date.now().toString(36)}`,
      severity: health_status === 'critical' ? ('critical' as const) : health_status === 'warning' ? ('warning' as const) : ('info' as const),
      title: `Digital Twin Component Updated: ${comp.component_name}`,
      message: `${comp.machine_id} · ${comp.component_id}: ${prev} → ${comp.health_status}${simulate_only ? ' (SIMULATED — physical machine unchanged)' : ''}. ${action_note || ''}`.trim(),
      machine_id: comp.machine_id,
      read: false,
      created_at: new Date().toISOString(),
    };
    db.state.notifications.unshift(notif);
    db.appendAudit({
      user_id: req.user!.user_id,
      user_email: req.user!.email,
      action: 'COMPONENT_STATE_UPDATED',
      resource_type: 'component',
      resource_id: comp.component_id,
      details: `${prev} -> ${comp.health_status}; downstream flagged: ${downstreamAffected.join(', ') || 'none'}`,
    });

    broadcastWs('component:updated', { component: comp, downstream_affected: downstreamAffected });
    broadcastWs('notification:alert', { notification: notif });
    res.json({ component: comp, downstream_affected: downstreamAffected, notification: notif });
  });

  app.get('/api/sensors/gateways', (_req, res) => {
    res.json({ gateways: db.state.sensor_gateways || [] });
  });

  app.post('/api/sensors/ingest', requireAuth, (req: AuthenticatedRequest, res) => {
    const {
      machine_id,
      sensor_id,
      sensor_type,
      value,
      protocol = 'HTTP_API',
      is_live_hardware = false,
    } = req.body as {
      machine_id?: string;
      sensor_id?: string;
      sensor_type?: string;
      value?: number;
      protocol?: SensorProtocol;
      is_live_hardware?: boolean;
    };
    if (!machine_id || typeof value !== 'number' || !Number.isFinite(value)) {
      res.status(400).json({ error: 'machine_id and numeric value are required.' });
      return;
    }
    const machine = db.getMachine(machine_id);
    if (!machine) {
      res.status(404).json({ error: `Machine ${machine_id} not found.` });
      return;
    }
    const now = new Date().toISOString();
    const sensor =
      (sensor_id ? machine.sensors.find((s) => s.sensor_id === sensor_id) : undefined) ||
      (sensor_type ? machine.sensors.find((s) => s.type === sensor_type) : undefined);
    if (sensor) {
      sensor.last_value = value;
      sensor.last_updated = now;
      sensor.protocol = protocol;
      sensor.source_mode = is_live_hardware ? 'connected_live' : 'simulated';
      sensor.sensor_health = 'healthy';
    }
    const resolvedType = sensor?.type || sensor_type;
    if (resolvedType === 'temperature') machine.temperature = value;
    else if (resolvedType === 'vibration') machine.vibration = value;
    else if (resolvedType === 'rpm' || resolvedType === 'speed') machine.rpm = Math.round(value);
    else if (resolvedType === 'current') machine.current = value;
    else if (resolvedType === 'pressure') machine.pressure = value;
    else if (resolvedType === 'oil_level') machine.oil_level_pct = value;
    else if (resolvedType === 'oil_pressure') machine.oil_pressure_bar = value;
    else if (resolvedType === 'voltage') machine.voltage_v = value;
    else if (resolvedType === 'humidity') machine.humidity_pct = value;

    machine.simulation_flag = !is_live_hardware;
    machine.data_origin = is_live_hardware ? 'live_telemetry' : 'simulated';
    machine.provenance = is_live_hardware ? 'CONNECTED_LIVE' : 'SIMULATED';
    machine.last_updated = now;

    // Update gateway heartbeat
    const gw = (db.state.sensor_gateways || []).find((g) => g.protocol === protocol);
    if (gw) {
      gw.last_heartbeat = now;
      if (is_live_hardware) gw.status = 'connected_live';
      if (!gw.mapped_machine_ids.includes(machine_id)) gw.mapped_machine_ids.push(machine_id);
    }

    // Push into sensor_readings time series
    db.state.sensor_readings.push({
      reading_id: `RD-ING-${Date.now().toString(36)}`,
      machine_id: machine.machine_id,
      factory_id: machine.factory_id,
      timestamp: now,
      temperature: machine.temperature,
      vibration: machine.vibration,
      rpm: machine.rpm,
      current: machine.current,
      pressure: machine.pressure,
      energy_kw: machine.energy_kw,
      health_score: machine.health_score,
      anomaly_score: resolvedType === 'oil_level' && value <= 40 ? 0.82 : machine.vibration > 4.5 ? 0.78 : 0.12,
      simulation_flag: !is_live_hardware,
      data_origin: machine.data_origin,
      provenance: machine.provenance,
    });

    const autoDx = runMachineSpecificDiagnosis(machine_id, 'auto_evaluate', {
      simulation_flag: !is_live_hardware,
    });
    const alertDx = autoDx.diagnoses.find((d) => d.severity !== 'info');
    if (alertDx) {
      const notif = {
        notification_id: `NOTIF-ING-${Date.now().toString(36)}`,
        severity: alertDx.severity === 'critical' ? ('critical' as const) : ('warning' as const),
        title: `${alertDx.fault_name} (${machine.machine_id})`,
        message: `${alertDx.recommended_action} [${is_live_hardware ? 'CONNECTED_LIVE' : 'SIMULATED'}]`,
        machine_id: machine.machine_id,
        read: false,
        created_at: now,
      };
      db.state.notifications.unshift(notif);
      broadcastWs('notification:alert', { notification: notif });
      broadcastWs('fault:detected', { diagnosis: alertDx, affected_component_ids: autoDx.affected_component_ids });
    }

    db.persist();
    broadcastWs('machine:updated', { machine });
    res.json({ machine, sensor: sensor || null, diagnoses: autoDx.diagnoses });
  });

  app.post('/api/diagnosis/analyze', requireAuth, (req: AuthenticatedRequest, res) => {
    const {
      machine_id,
      scenario = 'auto_evaluate',
      overrides,
      apply_to_twin = true,
    } = req.body as {
      machine_id?: string;
      scenario?: DiagnosticFaultScenario;
      overrides?: {
        oil_level_pct?: number;
        oil_pressure_bar?: number;
        temperature?: number;
        vibration?: number;
        current?: number;
        voltage_v?: number;
        rpm?: number;
        simulation_flag?: boolean;
      };
      apply_to_twin?: boolean;
    };
    if (!machine_id) {
      res.status(400).json({ error: 'machine_id is required.' });
      return;
    }
    try {
      const result = runMachineSpecificDiagnosis(machine_id, scenario, {
        ...overrides,
        simulation_flag: overrides?.simulation_flag ?? true,
      });

      const primaryFault = result.diagnoses.find((d) => d.severity !== 'info');
      if (apply_to_twin && primaryFault) {
        const targetStatus = primaryFault.severity === 'critical' ? 'critical' : 'warning';
        for (const cid of result.affected_component_ids) {
          const c = db.getComponent(cid);
          if (c) c.health_status = targetStatus;
        }
        if (scenario === 'low_oil_level' && typeof overrides?.oil_level_pct === 'number') {
          result.machine.oil_level_pct = overrides.oil_level_pct;
          const os = result.machine.sensors.find((s) => s.type === 'oil_level');
          if (os) os.last_value = overrides.oil_level_pct;
        }
        result.machine.operational_state = primaryFault.severity === 'critical' ? 'critical' : 'warning';
        result.machine.risk_level = primaryFault.severity === 'critical' ? 'critical' : 'high';
        result.machine.health_score = primaryFault.severity === 'critical' ? Math.min(result.machine.health_score, 48.5) : Math.min(result.machine.health_score, 68.4);

        const notif = {
          notification_id: `NOTIF-DX-${Date.now().toString(36)}`,
          severity: primaryFault.severity === 'critical' ? ('critical' as const) : ('warning' as const),
          title: `MACHINE: ${result.machine.name} — ${primaryFault.fault_name}`,
          message: `SOURCE: ${primaryFault.simulation_flag ? 'SIMULATED' : 'CONNECTED_LIVE'} · ACTION: ${primaryFault.recommended_action}`,
          machine_id: result.machine.machine_id,
          read: false,
          created_at: new Date().toISOString(),
        };
        db.state.notifications.unshift(notif);
        db.state.spatial_fault_visualizations.unshift({
          visualization_id: `VIZ-DX-${Date.now().toString(36)}`,
          incident_id: primaryFault.diagnosis_id,
          machine_id: result.machine.machine_id,
          component_id: primaryFault.component_id,
          mesh_identifier: db.getComponent(primaryFault.component_id)?.mesh_identifier || 'unresolved',
          fault_type: primaryFault.fault_name,
          overlay_type: 'xray_highlight',
          severity: primaryFault.severity === 'critical' ? 'critical' : 'warning',
          evidence_references: primaryFault.evidence,
          confidence: primaryFault.confidence_level,
          uncertainty: Number((1 - primaryFault.confidence_level).toFixed(2)),
          observed_or_predicted: primaryFault.status === 'confirmed' ? 'observed' : 'predicted',
          simulation_flag: primaryFault.simulation_flag,
          visualization_status: 'active',
          created_at: new Date().toISOString(),
        });

        broadcastWs('machine:updated', { machine: result.machine });
        broadcastWs('notification:alert', { notification: notif });
        broadcastWs('fault:detected', { diagnosis: primaryFault, affected_component_ids: result.affected_component_ids });
      }
      db.persist();
      res.json(result);
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'Diagnosis error' });
    }
  });

  app.post('/api/machines/:id/photo', requireAuth, upload.single('file'), (req: AuthenticatedRequest, res) => {
    const machine = db.getMachine(req.params.id);
    if (!machine) {
      res.status(404).json({ error: 'Machine not found' });
      return;
    }
    if (!req.file) {
      res.status(400).json({ error: 'Image file required' });
      return;
    }
    const stored = saveUploadedArtifact(req.file, 'vision', req.user!.user_id, machine.machine_id);
    machine.reference_photo_url = `/api/uploads/${encodeURIComponent(stored.stored_name)}`;
    machine.reference_photo_note = `Uploaded reference photo: ${req.file.originalname}`;
    db.persist();
    res.json({ machine, file: stored });
  });

  app.get('/api/uploads/:stored_name', (req, res) => {
    try {
      const fullPath = safeUploadPath(req.params.stored_name);
      if (!fs.existsSync(fullPath)) {
        res.status(404).json({ error: 'File not found' });
        return;
      }
      res.sendFile(fullPath);
    } catch {
      res.status(400).json({ error: 'Invalid file name' });
    }
  });

  // =========================================================================
  // GLOBAL PLUGIN REGISTRY & AUTHORIZED MACHINE REGISTRATION
  // =========================================================================
  app.get('/api/plugins', (_req, res) => {
    res.json({ plugins: db.state.registry_plugins || [] });
  });

  app.post('/api/plugins', requireAuth, requireRole(['admin', 'engineer']), (req: AuthenticatedRequest, res) => {
    const body = req.body as {
      plugin_type?: 'machine_class' | 'manufacturer' | 'sensor_type' | 'component_db' | 'cad_asset' | 'fault_model';
      name?: string;
      vendor?: string;
      version?: string;
      description?: string;
      schema_summary?: string;
    };
    if (!body.name?.trim() || !body.plugin_type) {
      res.status(400).json({ error: 'plugin_type and name are required.' });
      return;
    }
    const plugin = {
      plugin_id: `PLG-${Date.now().toString(36).toUpperCase()}`,
      plugin_type: body.plugin_type,
      name: body.name.trim(),
      vendor: (body.vendor || 'Community / Authorized Integrator').trim(),
      version: (body.version || '1.0.0').trim(),
      description: (body.description || '').trim(),
      schema_summary: (body.schema_summary || 'JSON schema registered dynamically').trim(),
      status: 'active' as const,
      created_by: req.user!.email,
      created_at: new Date().toISOString(),
    };
    if (!db.state.registry_plugins) db.state.registry_plugins = [];
    db.state.registry_plugins.unshift(plugin);
    db.appendAudit({
      user_id: req.user!.user_id,
      user_email: req.user!.email,
      action: 'REGISTER_PLUGIN',
      resource_type: 'plugin',
      resource_id: plugin.plugin_id,
      details: `Registered ${plugin.plugin_type} plugin: ${plugin.name} v${plugin.version}`,
    });
    db.persist();
    res.status(201).json({ plugin });
  });

  app.post('/api/machines/register-global', requireAuth, requireRole(['admin', 'engineer']), (req: AuthenticatedRequest, res) => {
    const body = req.body as {
      name?: string;
      manufacturer?: string;
      model?: string;
      serial_number?: string;
      machine_type?: UniversalMachineType;
      industry?: string;
      factory_id?: string;
      operating_environment?: string;
      technical_doc_url?: string;
      connection_state?: 'physically_connected' | 'registered_offline' | 'virtual_only' | 'simulated' | 'historical_dataset';
      components?: Array<{ name: string; type: string; layer_number?: number }>;
    };
    if (!body.name?.trim() || !body.manufacturer?.trim() || !body.model?.trim()) {
      res.status(400).json({ error: 'name, manufacturer, and model are required.' });
      return;
    }
    const nextIdx = db.state.machines.length + 1;
    const machineId = `M${String(nextIdx).padStart(3, '0')}`;
    const connState = body.connection_state || 'virtual_only';
    const isLive = connState === 'physically_connected';
    const now = new Date().toISOString();
    const machineType: UniversalMachineType = body.machine_type || 'electric_motor';
    const newMachine = {
      machine_id: machineId,
      factory_id: body.factory_id || db.state.factories[0]?.factory_id || 'FAC-01',
      name: body.name.trim(),
      machine_type: machineType,
      industry: body.industry || 'Global Registered Sector',
      manufacturer: body.manufacturer.trim(),
      model: body.model.trim(),
      serial_number: body.serial_number?.trim() || undefined,
      operating_environment: body.operating_environment?.trim() || 'Indoor industrial environment',
      technical_doc_url: body.technical_doc_url?.trim() || undefined,
      connection_state: connState,
      installation_date: now.slice(0, 10),
      operating_hours: 0,
      health_score: 96,
      operational_state: (connState === 'registered_offline' ? 'offline' : 'running') as 'running' | 'offline',
      risk_level: 'low' as const,
      temperature: 44,
      vibration: 1.5,
      rpm: 1480,
      current: 12,
      pressure: 2.0,
      energy_kw: 4.5,
      simulation_scenario: 'normal',
      simulation_flag: !isLive,
      data_origin: (isLive ? 'live_telemetry' : 'simulated') as 'live_telemetry' | 'simulated',
      provenance: (isLive ? 'CONNECTED_LIVE' : connState === 'historical_dataset' ? 'REAL_DATASET' : 'SIMULATED') as 'CONNECTED_LIVE' | 'REAL_DATASET' | 'SIMULATED',
      associated_datasets: [],
      known_failure_modes: ['bearing_damage', 'high_temperature', 'low_oil_level', 'electrical_short_circuit'],
      model_3d_id: `MDL-${machineId}`,
      last_updated: now,
      sensors: [
        { sensor_id: `SNS-${machineId}-TEMP`, machine_id: machineId, name: 'Core Temperature', type: 'temperature' as const, unit: '°C', min_normal: 20, max_normal: 75, warning_threshold: 78, critical_threshold: 92, sampling_hz: 2, protocol: (isLive ? 'HTTP_API' : 'SIMULATED') as SensorProtocol, source_mode: (isLive ? 'connected_live' : 'simulated') as 'connected_live' | 'simulated', last_value: 44, last_updated: now, sensor_health: 'healthy' as const },
        { sensor_id: `SNS-${machineId}-VIB`, machine_id: machineId, name: 'Triaxial Vibration', type: 'vibration' as const, unit: 'mm/s', min_normal: 0.2, max_normal: 4.0, warning_threshold: 4.5, critical_threshold: 7.1, sampling_hz: 100, protocol: (isLive ? 'HTTP_API' : 'SIMULATED') as SensorProtocol, source_mode: (isLive ? 'connected_live' : 'simulated') as 'connected_live' | 'simulated', last_value: 1.5, last_updated: now, sensor_health: 'healthy' as const },
      ],
    };
    db.state.machines.push(newMachine);
    db.state.machine_3d_models.push({
      model_id: `MDL-${machineId}`,
      machine_id: machineId,
      model_name: `${newMachine.manufacturer} ${newMachine.model}`,
      model_format: 'procedural_threejs_mesh',
      asset_url: `/models/${machineId.toLowerCase()}.procedural`,
      component_registry: [],
      model_version: '1.0',
      asset_source: 'Global Authorized Registry (Schematic Fallback)',
      licence: 'Internal Authorized Use',
      model_status: 'active',
      created_at: now,
    });

    const defaultParts = body.components?.length
      ? body.components
      : [
          { name: 'Outer Housing', type: 'enclosure', layer_number: 2 },
          { name: 'Drive Motor Assembly', type: 'motor', layer_number: 5 },
          { name: 'Main Shaft & Bearings', type: 'bearing', layer_number: 8 },
          { name: 'Control & Sensor Module', type: 'control_panel', layer_number: 4 },
        ];
    defaultParts.forEach((p, idx) => {
      const compId = `CMP-${machineId}-${idx + 1}`;
      db.state.machine_components.push({
        component_id: compId,
        machine_id: machineId,
        model_id: `MDL-${machineId}`,
        component_name: p.name,
        component_type: p.type,
        parent_component_id: idx === 0 ? null : `CMP-${machineId}-1`,
        mesh_identifier: `global_part_${idx + 1}`,
        layer_number: p.layer_number || 3,
        spatial_coordinates: { x: (idx - 1.5) * 0.6, y: 0.9, z: 0 },
        explode_vector: { x: (idx - 1.5) * 0.45, y: 0.25, z: 0 },
        health_status: 'healthy',
        associated_sensor_ids: idx === 1 ? [`SNS-${machineId}-TEMP`] : idx === 2 ? [`SNS-${machineId}-VIB`] : [],
        connected_component_ids: idx > 0 ? [`CMP-${machineId}-${idx}`] : [],
        metadata: {
          material_spec: 'Authorized registration schematic (verify OEM datasheet)',
          service_interval_hours: 2000,
          criticality: idx === 1 || idx === 2 ? 'high' : 'medium',
          geometry_provenance: 'procedural_schematic',
        },
      });
    });

    db.appendAudit({
      user_id: req.user!.user_id,
      user_email: req.user!.email,
      action: 'GLOBAL_MACHINE_REGISTERED',
      resource_type: 'machine',
      resource_id: machineId,
      details: `Registered ${newMachine.manufacturer} ${newMachine.model} (${connState})`,
    });
    db.persist();
    broadcastWs('machine:updated', { machine: newMachine });
    res.status(201).json({ machine: newMachine });
  });

  // =========================================================================
  // VIRTUAL COMPONENT REMOVE / REPLACE / RESTORE (Synced across 3D, AR, VR)
  // =========================================================================
  app.post('/api/digital-twin/components/:component_id/virtual-action', requireAuth, requireRole(['admin', 'engineer', 'operator']), (req: AuthenticatedRequest, res) => {
    const comp = db.state.machine_components.find((c) => c.component_id === req.params.component_id);
    if (!comp) {
      res.status(404).json({ error: 'Component not found' });
      return;
    }
    const { action } = req.body as { action?: 'remove' | 'replace' | 'restore' };
    const machine = db.getMachine(comp.machine_id);
    if (!machine) {
      res.status(404).json({ error: 'Machine not found' });
      return;
    }
    if (!machine.virtual_removed_components) machine.virtual_removed_components = [];

    if (action === 'remove') {
      if (!machine.virtual_removed_components.includes(comp.component_id)) {
        machine.virtual_removed_components.push(comp.component_id);
      }
      comp.health_status = 'unknown';
    } else if (action === 'replace') {
      machine.virtual_removed_components = machine.virtual_removed_components.filter((id) => id !== comp.component_id);
      comp.health_status = 'healthy';
      db.state.spatial_fault_visualizations = db.state.spatial_fault_visualizations.filter(
        (v) => v.component_id !== comp.component_id
      );
    } else {
      machine.virtual_removed_components = machine.virtual_removed_components.filter((id) => id !== comp.component_id);
      if (comp.health_status === 'unknown') comp.health_status = 'healthy';
    }

    db.appendAudit({
      user_id: req.user!.user_id,
      user_email: req.user!.email,
      action: `VIRTUAL_COMPONENT_${String(action || 'restore').toUpperCase()}`,
      resource_type: 'component',
      resource_id: comp.component_id,
      details: `Virtual twin action "${action}" on ${comp.component_name} (${machine.machine_id})`,
    });
    db.persist();
    broadcastWs('component:updated', { component: comp, machine_id: machine.machine_id });
    broadcastWs('machine:updated', { machine });
    res.json({ component: comp, machine });
  });

  // =========================================================================
  // MANUAL FAULT CREATION STUDIO & INDEPENDENT AI DETECTOR
  // =========================================================================
  app.post('/api/fault-studio/inject', requireAuth, requireRole(['admin', 'engineer', 'operator']), (req: AuthenticatedRequest, res) => {
    const body = req.body as {
      machine_id?: string;
      mode?: 'single' | 'multi';
      faults?: Array<{ fault_type: string; component_id: string; severity: 'low' | 'moderate' | 'high' | 'critical' }>;
      duration_minutes?: number;
      operating_conditions?: { load_pct?: number; ambient_temp_c?: number; rpm_pct?: number; duty_cycle?: string };
    };
    const machine = body.machine_id ? db.getMachine(body.machine_id) : undefined;
    if (!machine) {
      res.status(404).json({ error: 'Machine not found.' });
      return;
    }
    if (!body.faults || body.faults.length === 0) {
      res.status(400).json({ error: 'Select at least one fault to inject in virtual simulation.' });
      return;
    }
    const components = db.getComponentsByMachine(machine.machine_id);
    const operating = {
      load_pct: Number(body.operating_conditions?.load_pct ?? 85),
      ambient_temp_c: Number(body.operating_conditions?.ambient_temp_c ?? 26),
      rpm_pct: Number(body.operating_conditions?.rpm_pct ?? 100),
      duty_cycle: String(body.operating_conditions?.duty_cycle || 'continuous'),
    };
    const duration = Math.max(5, Math.min(240, Number(body.duration_minutes ?? 30)));
    const safeFaults = body.faults.map((f) => ({
      fault_type: f.fault_type as Exclude<import('./server/types.ts').FaultInjectionType, 'multiple_simultaneous'>,
      component_id: f.component_id || components[0]?.component_id || 'UNKNOWN',
      severity: f.severity || 'high',
    }));

    // 1. Forward physics/rule-based virtual simulation
    const { simulated_telemetry, simulated_series } = simulateFaultInjection({
      machine,
      faults: safeFaults,
      duration_minutes: duration,
      operating_conditions: operating,
    });

    // 2. STRICTLY BLINDED Independent AI Detection (never passed safeFaults!)
    const readings = db.state.sensor_readings.filter((r) => r.machine_id === machine.machine_id);
    const independentDetection = runIndependentFaultDetector({
      machine,
      components,
      telemetry: simulated_telemetry,
      readings,
      maintenanceHistory: db.state.maintenance_history,
      operating_conditions: operating,
    });

    // 3. Synchronize Virtual Twin, AR, VR, and Dashboard Notifications
    const now = new Date().toISOString();
    machine.temperature = simulated_telemetry.temperature;
    machine.vibration = simulated_telemetry.vibration;
    machine.rpm = simulated_telemetry.rpm;
    machine.current = simulated_telemetry.current;
    machine.pressure = simulated_telemetry.pressure;
    machine.oil_level_pct = simulated_telemetry.oil_level_pct;
    machine.oil_pressure_bar = simulated_telemetry.oil_pressure_bar;
    machine.voltage_v = simulated_telemetry.voltage_v;
    machine.simulation_flag = true;
    machine.data_origin = 'simulated';
    machine.provenance = 'SIMULATED';
    machine.simulation_scenario = safeFaults.map((f) => f.fault_type).join('+');
    machine.active_injected_faults = safeFaults.map((f) => ({ ...f, injected_at: now }));
    const worstSev = independentDetection.detected_faults.some((d) => d.severity === 'critical')
      ? 'critical'
      : independentDetection.detected_faults.some((d) => d.severity === 'high' || d.severity === 'warning')
        ? 'warning'
        : 'running';
    machine.operational_state = worstSev;
    machine.risk_level = worstSev === 'critical' ? 'critical' : worstSev === 'warning' ? 'high' : 'low';
    machine.health_score = Math.max(12, Math.round(100 - independentDetection.composite_anomaly_score * 72));
    machine.last_updated = now;

    // Highlight affected components in 3D, AR & VR
    const touchedComps = new Set<string>();
    for (const f of safeFaults) {
      const comp = components.find((c) => c.component_id === f.component_id);
      if (!comp) continue;
      touchedComps.add(comp.component_id);
      comp.health_status = f.severity === 'critical' || f.severity === 'high' ? 'critical' : 'warning';
      db.state.spatial_fault_visualizations.unshift({
        visualization_id: `VIS-SIM-${Date.now().toString(36)}-${comp.component_id.slice(-4)}`,
        incident_id: 'VIRTUAL-SIM',
        machine_id: machine.machine_id,
        component_id: comp.component_id,
        mesh_identifier: comp.mesh_identifier,
        fault_type: f.fault_type,
        overlay_type: 'fault_heatmap',
        severity: f.severity === 'critical' || f.severity === 'high' ? 'critical' : 'warning',
        evidence_references: [`SIM:${f.fault_type}`],
        confidence: independentDetection.detected_faults[0]?.confidence ?? 0.8,
        uncertainty: 0.14,
        observed_or_predicted: 'observed',
        simulation_flag: true,
        visualization_status: 'active',
        created_at: now,
      });
      broadcastWs('component:updated', { component: comp, machine_id: machine.machine_id });
    }
    // Also mark independently detected secondary components
    for (const det of independentDetection.detected_faults) {
      if (touchedComps.has(det.affected_component_id)) continue;
      const comp = components.find((c) => c.component_id === det.affected_component_id);
      if (comp) {
        comp.health_status = 'predicted_risk';
        broadcastWs('component:updated', { component: comp, machine_id: machine.machine_id });
      }
    }

    const resultRecord = {
      injection_id: `INJ-${Date.now().toString(36).toUpperCase()}`,
      machine_id: machine.machine_id,
      mode: (body.mode || (safeFaults.length > 1 ? 'multi' : 'single')) as 'single' | 'multi',
      faults: safeFaults,
      duration_minutes: duration,
      operating_conditions: operating,
      simulated_telemetry,
      simulated_series,
      independent_detection: independentDetection,
      safety_boundary: 'virtual_simulation_only' as const,
      simulation_flag: true as const,
      provenance: 'SIMULATED' as const,
      created_by: req.user!.email,
      created_at: now,
    };

    if (!db.state.fault_injections) db.state.fault_injections = [];
    db.state.fault_injections.unshift(resultRecord);
    db.state.fault_injections = db.state.fault_injections.slice(0, 60);

    const notif = {
      notification_id: `NOTIF-${Date.now().toString(36).toUpperCase()}`,
      severity: (worstSev === 'critical' ? 'critical' : 'warning') as 'critical' | 'warning',
      title: `[SIMULATED FAULT SYNC] ${machine.machine_id} — ${independentDetection.detected_faults.length} Issue(s) Detected`,
      message: `Independent AI detected: ${independentDetection.detected_faults.map((d) => d.fault_signature).join(', ') || 'None'} (${independentDetection.detection_latency_ms} ms). Synced to 3D, AR & VR.`,
      machine_id: machine.machine_id,
      read: false,
      created_at: now,
    };
    db.state.notifications.unshift(notif);
    db.persist();

    broadcastWs('machine:updated', { machine });
    broadcastWs('fault:detected', { machine_id: machine.machine_id, injection: resultRecord });
    broadcastWs('notification:alert', { notification: notif });
    res.json({ injection: resultRecord, machine });
  });

  app.post('/api/fault-studio/reset', requireAuth, requireRole(['admin', 'engineer', 'operator']), (req: AuthenticatedRequest, res) => {
    const { machine_id } = req.body as { machine_id?: string };
    const machine = machine_id ? db.getMachine(machine_id) : undefined;
    if (!machine) {
      res.status(404).json({ error: 'Machine not found.' });
      return;
    }
    const base = getHealthyBaseline(machine);
    machine.temperature = base.temperature;
    machine.vibration = base.vibration;
    machine.rpm = base.rpm;
    machine.current = base.current;
    machine.pressure = base.pressure;
    machine.oil_level_pct = base.oil_level_pct;
    machine.oil_pressure_bar = base.oil_pressure_bar;
    machine.voltage_v = base.voltage_v;
    machine.operational_state = 'running';
    machine.risk_level = 'low';
    machine.health_score = 96;
    machine.simulation_scenario = 'normal';
    machine.active_injected_faults = [];
    machine.virtual_removed_components = [];
    machine.last_updated = new Date().toISOString();

    for (const c of db.getComponentsByMachine(machine.machine_id)) {
      c.health_status = 'healthy';
      broadcastWs('component:updated', { component: c, machine_id: machine.machine_id });
    }
    db.state.spatial_fault_visualizations = db.state.spatial_fault_visualizations.filter(
      (v) => !(v.machine_id === machine.machine_id && v.incident_id === 'VIRTUAL-SIM')
    );
    db.persist();
    broadcastWs('machine:updated', { machine });
    res.json({ machine });
  });

  // =========================================================================
  // AUTOMATED MACHINE TEST RUNNER (Separate persisted dataset per model)
  // =========================================================================
  app.get('/api/test-runner/datasets', (_req, res) => {
    res.json({ datasets: db.state.machine_test_datasets || {} });
  });

  app.post('/api/test-runner/execute', requireAuth, requireRole(['admin', 'engineer', 'operator']), (req: AuthenticatedRequest, res) => {
    const body = req.body as {
      machine_id?: string;
      fault_types?: Array<Exclude<import('./server/types.ts').FaultInjectionType, 'multiple_simultaneous'>>;
    };
    const machine = body.machine_id ? db.getMachine(body.machine_id) : undefined;
    if (!machine) {
      res.status(404).json({ error: 'Machine not found.' });
      return;
    }
    const report = runAutomatedMachineTestSuite({
      machine,
      components: db.getComponentsByMachine(machine.machine_id),
      readings: db.state.sensor_readings.filter((r) => r.machine_id === machine.machine_id),
      maintenanceHistory: db.state.maintenance_history,
      selectedFaultTypes: body.fault_types,
      createdBy: req.user!.email,
    });
    if (!db.state.machine_test_datasets) db.state.machine_test_datasets = {};
    const list = db.state.machine_test_datasets[report.model_key] || [];
    list.unshift(report);
    db.state.machine_test_datasets[report.model_key] = list.slice(0, 15);
    db.appendAudit({
      user_id: req.user!.user_id,
      user_email: req.user!.email,
      action: 'TEST_RUNNER_EXECUTED',
      resource_type: 'machine',
      resource_id: machine.machine_id,
      details: `Automated test suite ${report.report_id}: F1=${report.f1_score}, LocAcc=${report.location_accuracy_pct}%`,
    });
    db.persist();
    res.json({ report });
  });

  // =========================================================================
  // PHASE 2 ADDITIVE MODULES (1–15) — Non-Destructive Integration
  // =========================================================================
  const mfaEnrolledEmails = new Set<string>();
  let savedFactoryLayouts: Array<{
    layout_id: string;
    name: string;
    line_nodes: Array<{ machine_id: string; x: number; y: number; stage_order: number }>;
    created_by: string;
    updated_at: string;
  }> = [
    {
      layout_id: 'LAY-DEFAULT-01',
      name: 'Apparel & Rotating Assembly Reference Line',
      line_nodes: [
        { machine_id: 'M001', x: 10, y: 30, stage_order: 1 },
        { machine_id: 'M002', x: 35, y: 30, stage_order: 2 },
        { machine_id: 'M019', x: 60, y: 30, stage_order: 3 },
        { machine_id: 'M020', x: 82, y: 30, stage_order: 4 },
      ],
      created_by: 'system@industrialguard.io',
      updated_at: new Date().toISOString(),
    },
  ];

  // Module 1: Autonomous Machine Intelligence
  app.get('/api/phase2/autonomous-intelligence', (_req, res) => {
    const insights = computeAutonomousIntelligence(
      db.state.machines,
      db.state.machine_components,
      db.state.sensor_readings,
      db.state.maintenance_history
    );
    res.json({ generated_at: new Date().toISOString(), insights });
  });

  // Module 3: AI Fault Creation Generator (up to 50 scenarios)
  app.post('/api/phase2/fault-generator', requireAuth, requireRole(['admin', 'engineer', 'operator']), (req: AuthenticatedRequest, res) => {
    const { machine_id, count = 50 } = req.body as { machine_id?: string; count?: number };
    const machine = machine_id ? db.getMachine(machine_id) : db.state.machines[0];
    if (!machine) {
      res.status(404).json({ error: 'Machine not found.' });
      return;
    }
    const result = generateFaultScenariosForMachine(
      machine,
      db.getComponentsByMachine(machine.machine_id),
      count
    );
    db.appendAudit({
      user_id: req.user!.user_id,
      user_email: req.user!.email,
      action: 'PHASE2_FAULT_SCENARIOS_GENERATED',
      resource_type: 'machine',
      resource_id: machine.machine_id,
      details: `Generated ${result.generated_count} structured virtual fault scenarios.`,
    });
    res.json(result);
  });

  // Module 4: AI Failure Prediction Timeline
  app.get('/api/phase2/prediction-timeline/:machine_id', (req, res) => {
    const machine = db.getMachine(req.params.machine_id);
    if (!machine) {
      res.status(404).json({ error: 'Machine not found.' });
      return;
    }
    res.json(
      buildPredictionTimeline(
        machine,
        db.getComponentsByMachine(machine.machine_id),
        db.state.sensor_readings
      )
    );
  });

  // Module 7: Digital Twin Physics Simulator
  app.post('/api/phase2/physics-simulate', (req, res) => {
    const body = req.body as {
      machine_id?: string;
      load_pct?: number;
      rpm_pct?: number;
      ambient_temp_c?: number;
      friction_coeff?: number;
      oil_viscosity_idx?: number;
    };
    const machine = body.machine_id ? db.getMachine(body.machine_id) : db.state.machines[0];
    if (!machine) {
      res.status(404).json({ error: 'Machine not found.' });
      return;
    }
    res.json(
      runPhysicsSimulation(machine, {
        load_pct: Number(body.load_pct ?? 85),
        rpm_pct: Number(body.rpm_pct ?? 100),
        ambient_temp_c: Number(body.ambient_temp_c ?? 26),
        friction_coeff: Number(body.friction_coeff ?? 0.06),
        oil_viscosity_idx: Number(body.oil_viscosity_idx ?? 1.0),
      })
    );
  });

  // Module 9: Virtual Factory Layouts
  app.get('/api/phase2/factory-layouts', (_req, res) => {
    res.json({ layouts: savedFactoryLayouts });
  });

  app.post('/api/phase2/factory-layouts', requireAuth, requireRole(['admin', 'engineer', 'operator']), (req: AuthenticatedRequest, res) => {
    const body = req.body as {
      name?: string;
      line_nodes?: Array<{ machine_id: string; x: number; y: number; stage_order: number }>;
    };
    if (!body.name?.trim() || !Array.isArray(body.line_nodes)) {
      res.status(400).json({ error: 'name and line_nodes array required.' });
      return;
    }
    const layout = {
      layout_id: `LAY-${Date.now().toString(36).toUpperCase()}`,
      name: body.name.trim(),
      line_nodes: body.line_nodes,
      created_by: req.user!.email,
      updated_at: new Date().toISOString(),
    };
    savedFactoryLayouts = [layout, ...savedFactoryLayouts.slice(0, 12)];
    db.appendAudit({
      user_id: req.user!.user_id,
      user_email: req.user!.email,
      action: 'FACTORY_LAYOUT_SAVED',
      resource_type: 'factory_layout',
      resource_id: layout.layout_id,
      details: `Saved virtual factory layout "${layout.name}" with ${layout.line_nodes.length} nodes.`,
    });
    res.status(201).json({ layout, layouts: savedFactoryLayouts });
  });

  // Module 10: Root-Cause Dependency Graph (Confirmed vs Inferred)
  app.get('/api/phase2/root-cause-graph/:machine_id', (req, res) => {
    const machine = db.getMachine(req.params.machine_id);
    if (!machine) {
      res.status(404).json({ error: 'Machine not found.' });
      return;
    }
    res.json(
      buildRootCauseDependencyGraph(
        machine,
        db.getComponentsByMachine(machine.machine_id),
        db.state.fault_injections || []
      )
    );
  });

  // Module 11: Machine Digital Passport
  app.get('/api/phase2/passport/:machine_id', (req, res) => {
    const machine = db.getMachine(req.params.machine_id);
    if (!machine) {
      res.status(404).json({ error: 'Machine not found.' });
      return;
    }
    res.json(
      buildMachineDigitalPassport({
        machine,
        components: db.getComponentsByMachine(machine.machine_id),
        maintenanceHistory: db.state.maintenance_history,
        workOrders: db.state.maintenance_work_orders,
        incidents: db.state.incidents,
        faultInjections: db.state.fault_injections || [],
      })
    );
  });

  // Module 12: Industrial Cybersecurity & Protection
  app.get('/api/phase2/security-status', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json(
      buildSecurityPosture({
        auditLogs: db.state.audit_logs,
        gateways: db.state.sensor_gateways || [],
        userCount: db.state.users.length,
        mfaEnabledEmails: Array.from(mfaEnrolledEmails),
        googleOAuthConfigured: isValidGoogleClientId(process.env.GOOGLE_CLIENT_ID),
      })
    );
  });

  app.post('/api/phase2/security/mfa-toggle', requireAuth, (req: AuthenticatedRequest, res) => {
    const email = req.user!.email;
    if (mfaEnrolledEmails.has(email)) mfaEnrolledEmails.delete(email);
    else mfaEnrolledEmails.add(email);
    db.appendAudit({
      user_id: req.user!.user_id,
      user_email: email,
      action: mfaEnrolledEmails.has(email) ? 'MFA_ENROLLED' : 'MFA_DISABLED',
      resource_type: 'security',
      resource_id: req.user!.user_id,
      details: `User toggled MFA status (demo enrollment flag).`,
    });
    res.json({ email, mfa_enabled: mfaEnrolledEmails.has(email), enrolled_count: mfaEnrolledEmails.size });
  });

  app.get('/api/phase2/security/backup', requireAuth, requireRole(['admin', 'engineer']), (req: AuthenticatedRequest, res) => {
    db.appendAudit({
      user_id: req.user!.user_id,
      user_email: req.user!.email,
      action: 'SECURITY_BACKUP_EXPORTED',
      resource_type: 'system',
      resource_id: 'backup',
      details: 'Redacted backup snapshot exported (credentials excluded).',
    });
    res.json({
      exported_at: new Date().toISOString(),
      exported_by: req.user!.email,
      redacted_credentials: true,
      factories: db.state.factories,
      machines: db.state.machines,
      machine_components: db.state.machine_components,
      maintenance_work_orders: db.state.maintenance_work_orders,
      maintenance_history: db.state.maintenance_history,
      fault_injections: db.state.fault_injections || [],
      machine_test_datasets: db.state.machine_test_datasets || {},
      registry_plugins: db.state.registry_plugins || [],
      users_redacted: db.state.users.map((u) => ({ user_id: u.user_id, email: u.email, name: u.name, role: u.role })),
    });
  });

  // Module 13: Spare Parts & Maintenance Cost Intelligence
  app.get('/api/phase2/spare-parts/:machine_id', (req, res) => {
    const machine = db.getMachine(req.params.machine_id);
    if (!machine) {
      res.status(404).json({ error: 'Machine not found.' });
      return;
    }
    res.json(buildSparePartsPlan(machine, db.getComponentsByMachine(machine.machine_id)));
  });

  // Module 15: AI Industrial Knowledge Centre
  app.post('/api/phase2/knowledge-query', (req, res) => {
    const { question, machine_id } = req.body as { question?: string; machine_id?: string };
    const machine = machine_id ? db.getMachine(machine_id) : db.state.machines[0];
    if (!machine || !question?.trim()) {
      res.status(400).json({ error: 'question and valid machine_id are required.' });
      return;
    }
    res.json(
      queryIndustrialKnowledge({
        question: question.trim(),
        machine,
        components: db.getComponentsByMachine(machine.machine_id),
        datasets: db.state.dataset_sources,
        history: db.state.maintenance_history,
      })
    );
  });

  // =========================================================================
  // VITE MIDDLEWARE OR PRODUCTION STATIC SERVING
  // =========================================================================
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : undefined,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`INDUSTRIAL-GUARD X server listening on http://0.0.0.0:${PORT}`);
    void syncWorkbookToDisk();
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
