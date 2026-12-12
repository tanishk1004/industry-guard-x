# INDUSTRIAL-GUARD X

**Detect. Understand. Visualize. Prevent.**  
Multimodal Collaborative AI for Industrial Failure Investigation, Predictive Maintenance, Human-Approved Automation, and 3D/AR/VR Digital Twin X-Ray Diagnostics.

## Key Platform Capabilities
- **19 Specialized Workspaces**: Executive Command Center, Interactive SCADA Factory Monitor, Machine Management CRUD, 6-Modality Multimodal Lab, 10-Agent Orchestration Graph (`AGT-01`..`AGT-10`), Incident Investigation Center, Predictive Maintenance, Industrial Digital Twin, 3D Machine Explorer, AI Failure X-Ray Mode, AR Inspection, VR Factory Walkthrough, Failure Simulation Lab, 6 LOTO Maintenance Training Scenarios, Maintenance Management w/ Verification Agent, Dataset Management Center, Reports & CSV/PDF Export, Explainable AI Copilot, and Security/Audit Settings.
- **10-Agent LangGraph-Style Workflow**: Concurrent perception across Vision (Gemini Vision defect bounding boxes), Acoustic (WAV spectrogram & centroid), Thermal (radiometric CSV matrix with strict RGB non-fabrication guardrail), Vibration (Cooley-Tukey Radix-2 FFT + Hann windowing + BPFI/BPFO), and Sensor Telemetry, feeding Multimodal Fusion (`AGT-06`), Competing Hypotheses Root-Cause Reasoning (`AGT-07`), Risk Assessment (`AGT-08`), LOTO-Gated Planning (`AGT-09`), and Post-Maintenance Verification (`AGT-10`). Missing modalities are explicitly skipped (`skipped_missing_modality`) and never fabricated.
- **3D Digital Twin & AI Failure X-Ray**: Built with Three.js procedural assembly graphs for `M001` (Drive Motor, 11 meshes), `M002` (Centrifugal Pump, 10 meshes), and `M003` (Conveyor System, 7 meshes) with raycast component selection, X-Ray wireframe transparency, exploded assemblies, section cutaway clipping, AI fault overlays validated against the component registry, and WebXR `immersive-ar` / `immersive-vr` capability detection with desktop fallbacks.
- **Dataset ML Integrity**: Supports MIMII/MIMII DUE, CWRU, Paderborn, MVTec AD/AD2 (`CC BY-NC-SA 4.0` non-commercial notice), AI4I 2020 (explicit synthetic notice), and NASA PCoE. Evaluation metrics stay `not_evaluated` until actual holdout evaluation runs; RUL prediction unlocks strictly when NASA PCoE is trained.

## Environment Variables
Configure in `.env` or runtime secrets:
- `GEMINI_API_KEY`: Enables Gemini Vision bounding-box defect inspection, root-cause synthesis, and Explainable Copilot natural-language reasoning (falls back cleanly to deterministic rule/signal analysis when unset).
- `ADMIN_PASSCODE` *(optional)*: Protects first-run administrator account claim (`POST /api/auth/bootstrap-admin`).
- `MONGODB_URI` *(optional)*: External MongoDB connection URI when running outside the local indexed document store (`./data/industrial_guard_x.json`).

## Local Development & Build
```bash
npm install
npm run dev     # Starts Express + WebSocket (/ws/telemetry) + Vite on port 3000
npm run build   # Compiles production Vite frontend into dist/
npm start       # Serves production Express + dist/
```

## Architecture & Honest Runtime Notes
- **Persistence**: Runs a persistent indexed JSON document store (`./data/industrial_guard_x.json`) with uploaded artifacts saved under `./data/uploads`, avoiding external `mongod` dependency failures in container environments.
- **Simulation Integrity**: Live WebSocket telemetry ticks (`simulation_flag=true`) and scenario injections are clearly marked as simulated across tables, charts, incidents, and reports.
