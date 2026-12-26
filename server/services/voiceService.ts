import { GoogleGenAI } from '@google/genai';

export type GeminiVoiceName = 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';

export interface VoiceUIAction {
  type: 'navigate' | 'replay_intro';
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
  citations: Array<{ id: string; type: string; label: string }>;
  powered_by: 'gemini-3.5-flash-lite' | 'gemini-4-hydrogen' | 'evidence_grounded_fallback';
  ui_actions: VoiceUIAction[];
  audio_base64: string | null;
  mime_type: string | null;
  tts_engine: 'gemini-3.8-flash-lite-tts' | 'browser_speech_synthesis' | 'disabled';
  tts_error?: string;
  requires_confirmation?: boolean;
  confirmation_action?: string;
  lang?: string;
  page_title?: string;
}

export const SUPPORTED_LANGUAGES: Record<string, { name: string; native: string }> = {
  'en-US': { name: 'English', native: 'English' },
  'kn-IN': { name: 'Kannada', native: 'ಕನ್ನಡ' },
  'hi-IN': { name: 'Hindi', native: 'हिन्दी' },
  'ta-IN': { name: 'Tamil', native: 'தமிழ்' },
  'te-IN': { name: 'Telugu', native: 'తెలుగు' },
  'ml-IN': { name: 'Malayalam', native: 'മലയാളം' },
  'bn-IN': { name: 'Bengali', native: 'বাংলা' },
  'mr-IN': { name: 'Marathi', native: 'मराठी' },
  'gu-IN': { name: 'Gujarati', native: 'ગુજરાતી' },
  'pa-IN': { name: 'Punjabi', native: 'ਪੰਜਾਬੀ' },
  'es-ES': { name: 'Spanish', native: 'Español' },
  'fr-FR': { name: 'French', native: 'Français' },
  'de-DE': { name: 'German', native: 'Deutsch' },
  'ja-JP': { name: 'Japanese', native: '日本語' },
  'zh-CN': { name: 'Chinese', native: '中文' },
  'ar-SA': { name: 'Arabic', native: 'العربية' },
};

export interface WorkspaceMeta {
  title: string;
  summary: string;
  howItWorks: string;
}

export const WORKSPACE_GUIDE: Record<string, WorkspaceMeta> = {
  dashboard: {
    title: 'Executive Dashboard',
    summary: 'Shows fleet health, active alerts, risk distribution, and live plant telemetry KPIs with a featured 3D machine-parts strip.',
    howItWorks: 'Use the factory or status filters to inspect machines, click any featured spare-part card to open its interactive 3D cutaway, or click Visual Library to browse all parts.',
  },
  factory_monitor: {
    title: 'Factory Monitor',
    summary: 'Monitors factory floors, production lines, and live operational status across registered industrial sites.',
    howItWorks: 'Select a facility to inspect machine health, temperature, vibration, and line-level alerts in real time.',
  },
  machines: {
    title: 'Machine Management',
    summary: 'Manages your registered fleet of industrial machines, specifications, operating status, and maintenance links.',
    howItWorks: 'Browse or filter machines by ID or type, inspect individual parameters, and jump straight into their 3D Digital Twin.',
  },
  machine_catalogue: {
    title: 'Universal Machine Library (25)',
    summary: 'Provides a searchable catalog of 25 industrial machine categories with technical metadata and fault patterns.',
    howItWorks: 'Pick any machine category to inspect its internal component breakdown, typical sensors, and recommended maintenance routines.',
  },
  component_library: {
    title: 'Component Library',
    summary: 'Documents precision mechanical, electrical, hydraulic, and pneumatic components across industrial machines.',
    howItWorks: 'Filter by component family to review specs, common failure modes, and connected machine assemblies.',
  },
  sensor_monitoring: {
    title: 'Live Sensor Monitoring',
    summary: 'Streams temperature, vibration, pressure, current, and oil telemetry from connected or simulated industrial sensors.',
    howItWorks: 'Switch between machines to watch live telemetry curves, compare thresholds, and spot early anomalies.',
  },
  operations_hub: {
    title: 'Operations & Fleet Hub',
    summary: 'Unifies daily factory productivity, transportation fleets, integration status, and operational reports.',
    howItWorks: 'Review throughput, active transport assets, and connected data sources from one consolidated hub.',
  },
  multimodal_lab: {
    title: 'Multimodal Lab',
    summary: 'Analyzes uploaded images, vibration waveforms, audio clips, and sensor logs together for richer fault insight.',
    howItWorks: 'Upload evidence files or select a sample capture to inspect multimodal diagnostic findings side by side.',
  },
  agents: {
    title: 'AI Agent Center',
    summary: 'Coordinates specialized industrial AI agents for detection, root-cause reasoning, forecasting, and verification.',
    howItWorks: 'View each agent’s role, recent execution status, and step-by-step investigation pipeline.',
  },
  incidents: {
    title: 'Incident Center',
    summary: 'Manages the full incident lifecycle from detection through investigation, assignment, repair, and closure.',
    howItWorks: 'Open any incident to examine evidence, ranked causes, severity, and human-approval gates before repair.',
  },
  predictive: {
    title: 'Predictive Maintenance',
    summary: 'Forecasts potential equipment wear and failure windows before unplanned downtime happens.',
    howItWorks: 'Review risk rankings, remaining useful life estimates, and prioritized preventive service tasks.',
  },
  model_training: {
    title: 'Model Training Centre',
    summary: 'Tracks diagnostic model configurations, training datasets, evaluation metrics, and version status.',
    howItWorks: 'Inspect trained models and compare accuracy across vibration, thermal, audio, and vision modalities.',
  },
  copilot: {
    title: 'Explainable AI Copilot',
    summary: 'Answers engineering questions grounded in live platform records, separating facts, predictions, and recommendations.',
    howItWorks: 'Type a machine question to inspect evidence-backed answers and play back spoken audio summaries.',
  },
  phase2_ai: {
    title: 'Phase 2 AI Suite',
    summary: 'Houses advanced diagnostic intelligence, cross-asset pattern analysis, and automated reasoning tools.',
    howItWorks: 'Switch between intelligence modules to compare anomalies and run guided diagnostic checks.',
  },
  digital_twin: {
    title: 'Industrial Digital Twin',
    summary: 'Renders interactive multi-layer 3D machine models with cover removal, system filters, and live fault overlays.',
    howItWorks: 'Drag to orbit 360 degrees, zoom in, adjust the exploded-view slider, and click components to inspect specs.',
  },
  explorer_3d: {
    title: '3D Machine Explorer',
    summary: 'Opens machines in exploded assembly view so every internal shaft, bearing, gear, and housing layer is visible.',
    howItWorks: 'Use the explode slider and layer toggles to isolate internal subassemblies and study how parts connect.',
  },
  failure_xray: {
    title: 'AI Failure X-Ray Mode',
    summary: 'Turns machine enclosures translucent to highlight suspected faulty components with telemetry overlays.',
    howItWorks: 'Select a machine to see highlighted failure zones and read the linked sensor indicators clearly.',
  },
  knowledge_graph: {
    title: 'Component Knowledge Graph',
    summary: 'Visualizes how machines, components, sensors, and failure modes depend on one another.',
    howItWorks: 'Click connected nodes to trace how a single part fault can cascade into wider system issues.',
  },
  testing_lab: {
    title: 'Universal Testing Lab',
    summary: 'Provides safe virtual stress testing and diagnostic verification across machine archetypes.',
    howItWorks: 'Choose a test scenario, run the simulation safely without affecting real hardware, and review outcomes.',
  },
  fault_studio: {
    title: 'Fault Studio & Test Runner',
    summary: 'Injects controlled simulated faults to verify detection sensitivity and incident workflows.',
    howItWorks: 'Pick a fault signature, run the test safely, and check how the platform detects and ranks it.',
  },
  ar_inspection: {
    title: 'AR Machine Inspection',
    summary: 'Projects interactive 3D inspection overlays onto your camera view with a full 3D fallback mode.',
    howItWorks: 'Enable your camera for field inspection or inspect the 3D overlay directly on screen with layer controls.',
  },
  vr_factory: {
    title: 'VR Factory Experience',
    summary: 'Places your connected factory assets onto an interactive 3D floor with status beacons and navigation.',
    howItWorks: 'Orbit the virtual plant floor and select stations to jump straight into detailed machine inspections.',
  },
  simulation_lab: {
    title: 'Failure Simulation Lab',
    summary: 'Simulates what-if degradation scenarios so teams can plan maintenance and spare parts in advance.',
    howItWorks: 'Adjust fault severity and compare baseline versus degraded telemetry trends safely.',
  },
  training: {
    title: 'Maintenance Training',
    summary: 'Guides engineers and technicians through interactive 3D disassembly, inspection, and repair walkthroughs.',
    howItWorks: 'Follow each step inside the 3D assembly to practice safe service procedures before working on hardware.',
  },
  phase2_ops: {
    title: 'Factory, Physics & Passport',
    summary: 'Combines factory simulation controls, physics parameters, and digital machine passport records.',
    howItWorks: 'Explore equipment history, passport metadata, and operational performance metrics in one place.',
  },
  dataset_sources: {
    title: '28 Dataset Sources',
    summary: 'Catalogs connected and reference industrial datasets across vibration, thermal, audio, vision, and CAD.',
    howItWorks: 'Browse each dataset source to check coverage, modality type, and compatibility with diagnostic models.',
  },
  dataset_extraction: {
    title: 'Extraction Centre',
    summary: 'Handles uploading, unpacking, and indexing technical archives and machine datasets.',
    howItWorks: 'Select an archive or dataset batch to review extracted files and prepare them for inspection.',
  },
  datasets: {
    title: 'Dataset Catalogue',
    summary: 'Displays indexed industrial datasets available for filtering dashboards and powering diagnostics.',
    howItWorks: 'Filter datasets by modality or machine class to inspect records and cross-filter the platform.',
  },
  maintenance: {
    title: 'Maintenance Management',
    summary: 'Tracks work orders, Lockout/Tagout safety steps, spare parts, and post-repair verification.',
    howItWorks: 'Open any work order to review assigned tasks, safety checklists, and approval status.',
  },
  reports: {
    title: 'Reports & Analytics',
    summary: 'Generates structured operational reports, CSV exports, and downloadable Excel workbooks.',
    howItWorks: 'Choose a report format to export fleet health, incident histories, and maintenance summaries.',
  },
  access_management: {
    title: 'User & Access Management',
    summary: 'Controls role-based access permissions for admins, engineers, operators, and viewers.',
    howItWorks: 'Review active roles and permissions to keep factory data and approvals properly governed.',
  },
  settings: {
    title: 'Settings & Audit',
    summary: 'Configures workspace preferences, audio alerts, system settings, and immutable audit logs.',
    howItWorks: 'Adjust alert preferences or inspect audit records to trace recent platform activity.',
  },
  industry5_command: {
    title: 'Industry 5.0 Command',
    summary: 'Unifies SCADA/PLC monitoring, failure simulation, OT cybersecurity, control tower, AR remote expert, and energy tracking.',
    howItWorks: 'Use the module tabs to jump seamlessly across all six Industry 5.0 intelligence capabilities.',
  },
  scada_plc: {
    title: 'SCADA / PLC / OT Hub',
    summary: 'Monitors industrial gateways, OPC UA, MQTT, and Modbus TCP devices safely in read-only mode.',
    howItWorks: 'Inspect gateway connectivity, tag health, and correlated device alarms across your lines.',
  },
  dt_simulator: {
    title: 'Digital Twin Failure Simulator',
    summary: 'Runs realistic degradation scenarios comparing healthy baselines with predicted fault curves.',
    howItWorks: 'Select a failure scenario to preview telemetry shifts, downtime estimates, and mitigation steps.',
  },
  cybersecurity: {
    title: 'OT Cybersecurity',
    summary: 'Tracks operational technology device trust, access anomalies, and containment guidance.',
    howItWorks: 'Review flagged endpoints, security alerts, and recommended hardening actions.',
  },
  control_tower: {
    title: 'Global Control Tower',
    summary: 'Maps registered facilities globally to compare uptime, downtime, and regional health.',
    howItWorks: 'Select any site on the map to view KPIs, active risks, and drill-down links.',
  },
  ar_remote: {
    title: 'AR Remote Expert',
    summary: 'Supports remote engineering collaboration with camera overlays and pinned inspection annotations.',
    howItWorks: 'Launch a visual inspection view to pin notes and share guided findings with technicians.',
  },
  energy_carbon: {
    title: 'Energy & Carbon',
    summary: 'Tracks electricity usage, idle waste, peak demand, renewables, and estimated carbon footprint.',
    howItWorks: 'Review energy breakdowns and identify high-consumption assets for efficiency improvements.',
  },
  zero_manual: {
    title: 'Zero-Manual Command',
    summary: 'Orchestrates the automated flow from fault detection and explanation to repair verification with human safety gates.',
    howItWorks: 'Review active automation policies and inspect every stage awaiting authorised human approval.',
  },
  spare_parts: {
    title: 'Spare Parts & Supply',
    summary: 'Tracks universal spare parts compatibility, stock availability, lead times, and procurement requests.',
    howItWorks: 'Search by part or machine to check inventory levels, suppliers, and replacement details.',
  },
  production_opt: {
    title: 'Production Optimisation',
    summary: 'Monitors machine utilisation, bottlenecks, idle losses, and planned versus actual output.',
    howItWorks: 'Review bottleneck highlights and evaluate optimized scheduling suggestions.',
  },
  compliance_safety: {
    title: 'Compliance & Safety',
    summary: 'Centralizes inspections, expiring certificates, safety checklists, and standard operating procedures.',
    howItWorks: 'Check upcoming renewals, verify SOP items, and export audit-ready compliance summaries.',
  },
  global_xr_catalog: {
    title: '3D AR/VR Transport & Parts',
    summary: 'Offers interactive 3D inspection across road, rail, air, marine vehicles, and precision spare parts.',
    howItWorks: 'Pick any vehicle or component to rotate, explode internal layers, and inspect spare-part details.',
  },
  supply_chain_risk: {
    title: 'Supply Chain Risk (M11)',
    summary: 'Evaluates supplier reliability, single-source dependencies, delivery delays, and shortage risks.',
    howItWorks: 'Filter suppliers by risk level to plan backup sourcing and buffer inventory early.',
  },
  human_safety: {
    title: 'Human Safety & Staff (M12)',
    summary: 'Tracks workforce certifications, PPE compliance assistance, and safety incident records.',
    howItWorks: 'Review active safety checks, training readiness, and incident mitigation steps.',
  },
  factory_twin_3d: {
    title: '3D Factory Twin (M13)',
    summary: 'Renders full 3D factory buildings, production lines, utilities, and transport lanes.',
    howItWorks: 'Orbit the plant twin to spot bottlenecks and compare alternative layout options.',
  },
  materials_lifecycle: {
    title: 'Materials Lifecycle (M14)',
    summary: 'Tracks alloy grades, fatigue, corrosion risk, operating-hour wear, and modelled useful life.',
    howItWorks: 'Select a component material profile to review degradation factors and replacement guidance.',
  },
  disaster_sim: {
    title: 'Disaster Simulator (M15)',
    summary: 'Runs strictly simulated fire, chemical, electrical, flood, and outage response drills.',
    howItWorks: 'Choose an emergency scenario to walk through evacuation, containment, and recovery steps safely.',
  },
  financial_intel: {
    title: 'Financial Intel (M16)',
    summary: 'Compares budgets versus actual spend, maintenance costs, downtime losses, and repair-vs-replace value.',
    howItWorks: 'Review cost trends to prioritize high-ROI reliability investments.',
  },
  knowledge_graph_uni: {
    title: 'Knowledge Graph (M17)',
    summary: 'Connects factories, machines, SCADA, incidents, parts, suppliers, materials, and AI agents.',
    howItWorks: 'Query relationships to trace upstream causes and downstream operational impacts.',
  },
  universal_search: {
    title: 'Universal Search',
    summary: 'Searches simultaneously across industries, factories, machines, spare parts, vehicles, sensors, and faults with matched visuals.',
    howItWorks: 'Type any machine or part name like Silk reeling machine or Industrial gearbox to view matching images, 3D models, and module links.',
  },
  visual_library: {
    title: 'Visual Library (3D/2D)',
    summary: 'Showcases studio photography, CAD blueprints, and genuine interactive 3D cutaways for machine parts, 18 industry sectors, and 5 transport modes.',
    howItWorks: 'Filter by Machine Parts, Industries, or Transport, search any component, and click any card to rotate, zoom, explode, and inspect it in 3D.',
  },
  universal_industries: {
    title: '17 Industry Sectors',
    summary: 'Covers Textile & Silk, Soap & Chemical, Food, Automotive, Steel, Pharma, Cement, Electronics, Energy, and more with equipment visuals.',
    howItWorks: 'Filter by sector group, pick any industry to see its photo or blueprint, process flow, sensors, common faults, and open its 3D model.',
  },
  universal_parts_3d: {
    title: '10-Layer 3D Parts AR',
    summary: 'Inspects industrial machines layer by layer from outer enclosure down to bearings, shafts, seals, and electronics.',
    howItWorks: 'Select a machine, drag the explode slider, toggle layers or AR camera view, and inspect wear-highlighted spare parts.',
  },
  india_factory_3d: {
    title: 'India 3D Factory Map',
    summary: 'Maps manufacturing clusters across Indian states and union territories with an interactive 3D factory floor simulator.',
    howItWorks: 'Pick a state and industry category to inspect regional factory lines, conveyors, robotics, and simulated faults.',
  },
  universal_transport_3d: {
    title: 'Transport 3D Twin',
    summary: 'Inspects road, rail, aviation, marine, and industrial vehicles with braking, powertrain, and spare-part visuals.',
    howItWorks: 'Choose a transport mode and vehicle, explore subsystem layers, or click Open Full Cutaway 3D for detailed inspection.',
  },
  sensor_fault_sim: {
    title: 'Sensor & Fault Sim',
    summary: 'Simulates 14 sensor types and 16 fault signatures with an 8-stage workflow and sensor-linked 3D fault highlighting.',
    howItWorks: 'Select a machine, component, and fault scenario, run the simulation, and click Inspect Highlighted Fault in 3D to see the affected assembly.',
  },
  enterprise_intelligence: {
    title: 'Enterprise Oil-Pressure E2E & RUL',
    summary: 'Demonstrates a full 10-stage closed-loop oil-pressure fault workflow with Global Machine Intelligence, Weibull RUL forecasting, Fault Simulation Lab, Explainable Root Cause Evidence, and Fleet Benchmarking.',
    howItWorks: 'Trigger the oil-pressure fault, inspect the 4-agent evidence trace and interactive 3D pump cutaway, approve the LOTO work order, record repair, and verify recovery.',
  },
  hardware_connectivity: {
    title: 'Real-World Machine Connectivity & IoT Center',
    summary: 'Pairs physical industrial machines via authenticated ESP32, Raspberry Pi, PLC, MQTT, OPC UA, and Modbus edge gateways, separating REAL_HARDWARE, SIMULATION, and HISTORICAL streams for the 16-step multimodal lab.',
    howItWorks: 'Register a physical machine to get a one-time SHA-256 device token and copy-ready gateway scripts, monitor 12 live sensor modalities, run the 16-step diagnostic lab, sync to Digital Twin/AR/VR, and verify repairs.',
  },
};

const QUICK_NAV_LABELS: Record<string, Record<string, string>> = {
  'en-US': { opening: 'Opening', intro: 'Here is how this page works:', help: 'I am your automated INDUSTRIAL-GUARD X voice guide. I can open any page of the website and explain its features and how it works in 16 languages. Try saying: Open Visual Library, Open Digital Twin, Open 17 Industries, Open Transport 3D, Open Sensor Fault Sim, or Explain this page.' },
  'kn-IN': { opening: 'ತೆರೆಯಲಾಗುತ್ತಿದೆ:', intro: 'ಈ ಪುಟದ ವೈಶಿಷ್ಟ್ಯಗಳು ಮತ್ತು ಕಾರ್ಯವಿಧಾನ:', help: 'ನಾನು INDUSTRIAL-GUARD X ಧ್ವನಿ ಸಹಾಯಕ. ನಾನು ವೆಬ್‌ಸೈಟ್‌ನ ಯಾವುದೇ ಪುಟವನ್ನು ತೆರೆಯಬಹುದು ಮತ್ತು ಅದರ ವೈಶಿಷ್ಟ್ಯಗಳನ್ನು ವಿವರಿಸಬಹುದು. "Open Visual Library", "Open Digital Twin", ಅಥವಾ "ಈ ಪುಟವನ್ನು ವಿವರಿಸಿ" ಎಂದು ಹೇಳಿ.' },
  'hi-IN': { opening: 'खोल रहा हूँ:', intro: 'इस पेज की विशेषताएं और कार्यप्रणाली:', help: 'मैं INDUSTRIAL-GUARD X का स्वचालित वॉइस गाइड हूँ। मैं वेबसाइट का कोई भी पेज खोल सकता हूँ और उसकी कार्यप्रणाली समझा सकता हूँ। बोलें: "Open Visual Library", "Open 17 Industries", "Open Digital Twin", या "इस पेज को समझाएं"।' },
  'ta-IN': { opening: 'திறக்கிறது:', intro: 'இந்த பக்கத்தின் அம்சங்கள் மற்றும் செயல்பாடு:', help: 'நான் INDUSTRIAL-GUARD X குரல் வழிகாட்டி. இந்த இணையதளத்தின் எந்த பக்கத்தையும் திறந்து அதன் அம்சங்களை விளக்க முடியும். "Open Visual Library", "Open Digital Twin", அல்லது "இந்த பக்கத்தை விளக்கவும்" என்று சொல்லுங்கள்.' },
  'te-IN': { opening: 'తెరుస్తోంది:', intro: 'ఈ పేజీ ఫీచర్లు మరియు పనితీరు:', help: 'నేను INDUSTRIAL-GUARD X వాయిస్ గైడ్‌ని. వెబ్‌సైట్‌లోని ఏ పేజీనైనా తెరిచి దాని వివరాలను వివరించగలను. "Open Visual Library", "Open Digital Twin", లేదా "ఈ పేజీని వివరించండి" అని చెప్పండి.' },
  'ml-IN': { opening: 'തുറക്കുന്നു:', intro: 'ഈ പേജിന്റെ സവിശേഷതകളും പ്രവർത്തനവും:', help: 'ഞാൻ INDUSTRIAL-GUARD X വോയ്‌സ് ഗൈഡാണ്. ഏത് പേജും തുറന്ന് അതിന്റെ പ്രവർത്തനങ്ങൾ വിശദീകരിക്കാം. "Open Visual Library" അല്ലെങ്കിൽ "ഈ പേജ് വിശദീകരിക്കുക" എന്ന് പറയുക.' },
  'bn-IN': { opening: 'খোলা হচ্ছে:', intro: 'এই পৃষ্ঠার বৈশিষ্ট্য এবং কার্যকারিতা:', help: 'আমি INDUSTRIAL-GUARD X ভয়েস গাইড। আমি ওয়েবসাইটের যেকোনো পেজ খুলে তার ফিচার ব্যাখ্যা করতে পারি। বলুন: "Open Visual Library" বা "এই পৃষ্ঠা ব্যাখ্যা করুন"।' },
  'mr-IN': { opening: 'उघडत आहे:', intro: 'या पृष्ठाची वैशिष्ट्ये आणि कार्यपद्धती:', help: 'मी INDUSTRIAL-GUARD X व्हॉइस गाईड आहे. मी कोणतेही पान उघडून त्याची माहिती समजावून सांगू शकतो. "Open Visual Library" किंवा "हे पान समजावून सांगा" असे बोला.' },
  'gu-IN': { opening: 'ખોલી રહ્યો છું:', intro: 'આ પેજની સુવિધાઓ અને કામગીરી:', help: 'હું INDUSTRIAL-GUARD X વૉઇસ ગાઇડ છું. હું કોઈપણ પેજ ખોલીને તેની સુવિધાઓ સમજાવી શકું છું. બોલો: "Open Visual Library" અથવા "આ પેજ સમજાવો".' },
  'pa-IN': { opening: 'ਖੋਲ੍ਹਿਆ ਜਾ ਰਿਹਾ ਹੈ:', intro: 'ਇਸ ਪੰਨੇ ਦੀਆਂ ਵਿਸ਼ੇਸ਼ਤਾਵਾਂ ਅਤੇ ਕੰਮਕਾਜ:', help: 'ਮੈਂ INDUSTRIAL-GUARD X ਵੌਇਸ ਗਾਈਡ ਹਾਂ। ਮੈਂ ਵੈੱਬਸਾਈਟ ਦਾ ਕੋਈ ਵੀ ਪੰਨਾ ਖੋਲ੍ਹ ਕੇ ਸਮਝਾ ਸਕਦਾ ਹਾਂ। ਕਹੋ: "Open Visual Library" ਜਾਂ "ਇਸ ਪੰਨੇ ਨੂੰ ਸਮਝਾਓ"।' },
  'es-ES': { opening: 'Abriendo', intro: 'Así funciona esta página:', help: 'Soy tu guía de voz automático de INDUSTRIAL-GUARD X. Solo abro las páginas del sitio y explico sus funciones. Di: "Open Visual Library", "Open Digital Twin" o "Explica esta página".' },
  'fr-FR': { opening: 'Ouverture de', intro: 'Voici comment fonctionne cette page :', help: 'Je suis votre guide vocal INDUSTRIAL-GUARD X. J’ouvre les pages du site et j’explique leurs fonctionnalités. Dites : « Open Visual Library » ou « Explique cette page ».' },
  'de-DE': { opening: 'Öffne', intro: 'So funktioniert diese Seite:', help: 'Ich bin Ihr automatischer Sprachassistent von INDUSTRIAL-GUARD X. Ich öffne Seiten und erkläre die Funktionen. Sagen Sie: „Open Visual Library“ oder „Erkläre diese Seite“.' },
  'ja-JP': { opening: '開いています:', intro: 'このページの機能と使い方:', help: '私は INDUSTRIAL-GUARD X の自動音声ガイドです。ウェブサイトの各ページを開いて機能と仕組みを説明します。「Open Visual Library」や「このページを説明」と話してください。' },
  'zh-CN': { opening: '正在打开', intro: '本页面功能与使用方法：', help: '我是 INDUSTRIAL-GUARD X 自动语音导览助手。我可以打开网站上的任何页面并讲解其功能。请说：“Open Visual Library”或“解释这个页面”。' },
  'ar-SA': { opening: 'جارٍ فتح', intro: 'إليك ميزات هذه الصفحة وطريقة عملها:', help: 'أنا الدليل الصوتي الآلي لمنصة INDUSTRIAL-GUARD X. أفتح صفحات الموقع وأشرح ميزاتها فقط. قل: "Open Visual Library" أو "اشرح هذه الصفحة".' },
};

// Lightweight cache so repeated page explanations in the same language respond instantly
const translationCache = new Map<string, string>();

function getValidGeminiKey(): string | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === 'MY_GEMINI_API_KEY') return null;
  return key;
}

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
        { inlineData: { mimeType: normalizedMime, data: buffer.toString('base64') } },
        { text: 'Transcribe the spoken command accurately in plain text in the spoken language without commentary.' },
      ],
    },
  });
  const transcript = (response.text || '').trim();
  if (!transcript) throw new Error('No speech could be transcribed from the audio recording.');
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
  const normalized = text.replace(/\[([A-Z0-9-]+)\]/g, '$1').replace(/[*_`#]/g, '').replace(/\s+/g, ' ').trim();
  const sentences = normalized.match(/[^.!?।。]+[.!?।。]?/g) || [normalized];
  const cleanText = sentences.slice(0, 3).join(' ').slice(0, 320).trim();

  const response = await clients.ttsAi.models.generateContent({
    model: 'gemini-3.8-flash-lite-tts',
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: cleanText,
            speechMetadata: { style: 'Clear, friendly, calm website guide explaining features clearly' },
          },
        ],
      },
    ],
    config: {
      responseModalities: ['AUDIO'],
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName } } },
    },
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64Audio) throw new Error('Gemini TTS returned no audio payload.');
  return { audio_base64: base64Audio, mime_type: 'audio/wav', tts_engine: 'gemini-3.8-flash-lite-tts' };
}

const NAV_RULES: Array<{ workspace: string; isReplayIntro?: boolean; keywords: string[] }> = [
  { workspace: 'replay_intro', isReplayIntro: true, keywords: ['replay intro', '3d intro', 'opening scene', 'welcome screen', 'show intro', 'इंट्रो', 'ಇಂಟ್ರೊ', 'イントロ', '介绍动画'] },
  { workspace: 'hardware_connectivity', keywords: ['hardware', 'real hardware', 'iot center', 'device pairing', 'esp32', 'raspberry pi', '16-step', '16 step', 'live gateway', 'connectivity center'] },
  { workspace: 'enterprise_intelligence', keywords: ['enterprise', 'oil pressure', 'oil-pressure', 'rul', 'remaining useful life', 'benchmark', 'closed loop', 'e2e'] },
  { workspace: 'visual_library', keywords: ['visual library', 'parts library', '3d/2d', 'image library', 'photos', 'spare parts visual', 'machine parts gallery', 'cutaway library', 'विजुअल लाइब्रेरी', 'ವಿಷುವಲ್ ಲೈಬ್ರರಿ', '갤러리', 'ビジュアルライブラリ', '视觉库', 'مكتبة الصور'] },
  { workspace: 'universal_search', keywords: ['universal search', 'global search', 'search page', 'find machine', 'discovery', 'खोज', 'ಹುಡುಕಾಟ'] },
  { workspace: 'universal_industries', keywords: ['17 industr', 'universal industr', 'silk', 'reeling', 'soap', 'plodder', 'textile', 'manufacturing database', 'sectors', 'industries', 'उद्योग', 'ಕೈಗಾರಿಕೆ', 'தொழில்', 'పరిశ్రమ', 'শিল্প', 'ઉદ્યોગ', 'ਉਦਯੋਗ', 'industrie', '産業', '行业', 'صناعات'] },
  { workspace: 'universal_parts_3d', keywords: ['10 layer', '10-layer', 'layer inspection', 'parts ar', 'universal parts', 'machine parts 3d', 'spare parts 3d'] },
  { workspace: 'india_factory_3d', keywords: ['india factory', 'india 3d', 'indian factory', 'india map', 'state factory', 'karnataka', 'gujarat', 'maharashtra', 'भारत फैक्ट्री'] },
  { workspace: 'universal_transport_3d', keywords: ['transport 3d', '3d transport', 'transport twin', 'universal transport', 'transportation', 'railway', 'locomotive', 'metro', 'aviation', 'helicopter', 'marine', 'ship', 'forklift', 'crane', 'elevator', 'vehicle', 'bus', 'truck', 'car', 'परिवहन', 'ಸಾರಿಗೆ'] },
  { workspace: 'sensor_fault_sim', keywords: ['sensor & fault', 'sensor fault', 'fault sim', 'simulate fault', '14 sensor', 'automated workflow'] },
  { workspace: 'supply_chain_risk', keywords: ['supply chain risk', 'm11', 'supplier risk', 'shortage'] },
  { workspace: 'human_safety', keywords: ['human safety', 'm12', 'workforce', 'ppe', 'staff'] },
  { workspace: 'factory_twin_3d', keywords: ['factory twin', 'm13', '3d factory twin', 'plant layout'] },
  { workspace: 'materials_lifecycle', keywords: ['materials lifecycle', 'm14', 'alloy', 'corrosion', 'material'] },
  { workspace: 'disaster_sim', keywords: ['disaster', 'm15', 'emergency sim', 'evacuation'] },
  { workspace: 'financial_intel', keywords: ['financial', 'm16', 'cost opt', 'budget', 'roi'] },
  { workspace: 'knowledge_graph_uni', keywords: ['universal knowledge', 'm17', 'reasoning engine'] },
  { workspace: 'zero_manual', keywords: ['zero manual', 'zero-manual', 'detect to verify', 'autonomy'] },
  { workspace: 'spare_parts', keywords: ['spare parts', 'spare part', 'procurement', 'inventory', 'supply chain', 'पुर्जे', 'ಬಿಡಿಭಾಗ'] },
  { workspace: 'production_opt', keywords: ['production opt', 'smart schedul', 'bottleneck', 'production command'] },
  { workspace: 'compliance_safety', keywords: ['compliance', 'safety centre', 'safety center', 'certificate', 'audit', 'sop'] },
  { workspace: 'global_xr_catalog', keywords: ['xr transport', 'ar/vr transport', 'tempo', 'boat', 'flight', 'airplane', 'bike'] },
  { workspace: 'industry5_command', keywords: ['industry 5', 'industry5', 'command centre'] },
  { workspace: 'scada_plc', keywords: ['scada', 'plc', 'opc ua', 'modbus', 'ot hub'] },
  { workspace: 'dt_simulator', keywords: ['dt simulator', 'twin simulator', 'degradation scenario'] },
  { workspace: 'cybersecurity', keywords: ['cybersecurity', 'cyber security', 'ot security'] },
  { workspace: 'control_tower', keywords: ['control tower', 'global map', 'world map'] },
  { workspace: 'ar_remote', keywords: ['ar remote', 'remote expert'] },
  { workspace: 'energy_carbon', keywords: ['energy', 'carbon', 'co2', 'sustainability', 'ऊर्जा', 'ಶಕ್ತಿ'] },
  { workspace: 'failure_xray', keywords: ['x-ray', 'xray', 'failure x-ray', 'एक्स-रे'] },
  { workspace: 'explorer_3d', keywords: ['3d explorer', 'machine explorer', 'exploded', 'internal layers'] },
  { workspace: 'digital_twin', keywords: ['digital twin', '3d twin', 'डिजिटल ट्विन', 'ಡಿಜಿಟಲ್ ಟ್ವಿನ್'] },
  { workspace: 'ar_inspection', keywords: ['ar inspection', 'ar machine', 'augmented reality'] },
  { workspace: 'vr_factory', keywords: ['vr factory', 'virtual reality'] },
  { workspace: 'simulation_lab', keywords: ['simulation lab', 'failure simulation lab'] },
  { workspace: 'training', keywords: ['training', 'walkthrough', 'प्रशिक्षण'] },
  { workspace: 'phase2_ops', keywords: ['physics', 'passport', 'phase 2 ops'] },
  { workspace: 'phase2_ai', keywords: ['phase 2 ai', 'ai suite'] },
  { workspace: 'knowledge_graph', keywords: ['knowledge graph', 'relationship'] },
  { workspace: 'testing_lab', keywords: ['testing lab', 'universal testing'] },
  { workspace: 'fault_studio', keywords: ['fault studio', 'test runner'] },
  { workspace: 'sensor_monitoring', keywords: ['live sensor', 'sensor monitoring', 'telemetry', 'सेंसर', 'ಸೆನ್ಸರ್'] },
  { workspace: 'factory_monitor', keywords: ['factory monitor', 'floor monitor'] },
  { workspace: 'machine_catalogue', keywords: ['universal machines', 'machine catalogue', '25 machines', 'machine library'] },
  { workspace: 'component_library', keywords: ['component library', 'components'] },
  { workspace: 'machines', keywords: ['machine management', 'machines page', 'fleet list', 'मशीन'] },
  { workspace: 'multimodal_lab', keywords: ['multimodal', 'upload evidence'] },
  { workspace: 'agents', keywords: ['ai agent', 'agent center', 'agents', 'एजेंट', 'ಏಜೆಂಟ್'] },
  { workspace: 'incidents', keywords: ['incident', 'alerts', 'घटना', 'ಘಟನೆ'] },
  { workspace: 'predictive', keywords: ['predictive', 'forecast', 'maintenance forecast'] },
  { workspace: 'model_training', keywords: ['model training', 'train model'] },
  { workspace: 'copilot', keywords: ['copilot', 'explainable copilot'] },
  { workspace: 'dataset_sources', keywords: ['28 dataset', 'dataset source', 'sources'] },
  { workspace: 'dataset_extraction', keywords: ['extraction', 'extract archive'] },
  { workspace: 'datasets', keywords: ['dataset catalogue', 'datasets', 'dataset'] },
  { workspace: 'maintenance', keywords: ['maintenance', 'work order', 'loto', 'रखरखाव', 'ನಿರ್ವಹಣೆ'] },
  { workspace: 'reports', keywords: ['report', 'reports', 'analytics', 'excel', 'रिपोर्ट', 'ವರದಿ'] },
  { workspace: 'access_management', keywords: ['access', 'users', 'roles', 'permissions'] },
  { workspace: 'settings', keywords: ['settings', 'audit log', 'preferences', 'सेटिंग'] },
  { workspace: 'operations_hub', keywords: ['operations hub', 'fleet hub', 'productivity'] },
  { workspace: 'dashboard', keywords: ['dashboard', 'home', 'overview', 'executive', 'डैशबोर्ड', 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್', 'ダッシュボード', '仪表盘', 'لوحة'] },
];

export function detectVoiceUIActions(transcript: string): { actions: VoiceUIAction[] } {
  const q = transcript.toLowerCase();
  const actions: VoiceUIAction[] = [];

  for (const rule of NAV_RULES) {
    const matched = rule.keywords.some((kw) => {
      if (kw.length <= 4 && /^[a-z0-9-]+$/i.test(kw)) {
        return new RegExp(`\\b${kw}\\b`, 'i').test(q);
      }
      return q.includes(kw.toLowerCase());
    });
    if (matched) {
      if (rule.isReplayIntro) {
        actions.push({ type: 'replay_intro', value: 'replay', label: 'Replay 3D Cinematic Intro' });
      } else {
        const meta = WORKSPACE_GUIDE[rule.workspace];
        actions.push({
          type: 'navigate',
          value: rule.workspace,
          label: `Open ${meta?.title || rule.workspace}`,
        });
      }
      break;
    }
  }
  return { actions };
}

function resolveWorkspaceKey(raw?: string): string {
  if (!raw) return 'dashboard';
  const k = raw.trim().toLowerCase();
  if (WORKSPACE_GUIDE[k]) return k;
  if (k === 'command' || k === 'home' || k === 'overview' || k === 'executive') return 'dashboard';
  return 'dashboard';
}

async function translateGuide(englishText: string, lang: string, cacheKey: string): Promise<{ text: string; poweredBy: 'gemini-3.5-flash-lite' | 'evidence_grounded_fallback' }> {
  if (lang.startsWith('en')) {
    return { text: englishText, poweredBy: 'evidence_grounded_fallback' };
  }
  const hit = translationCache.get(cacheKey);
  if (hit) return { text: hit, poweredBy: 'gemini-3.5-flash-lite' };

  const langInfo = SUPPORTED_LANGUAGES[lang] || { name: lang, native: lang };
  const clients = getClients();
  if (clients) {
    try {
      const resp = await Promise.race([
        clients.ai.models.generateContent({
          model: 'gemini-3.5-flash-lite',
          contents: `Translate this website feature explanation into clear, natural ${langInfo.name} (${langInfo.native}). Keep product name "INDUSTRIAL-GUARD X" in Latin letters. Return plain text only (2-3 concise spoken sentences): "${englishText}"`,
        }),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), 6000)),
      ]);
      const out = resp.text?.trim();
      if (out) {
        translationCache.set(cacheKey, out);
        return { text: out, poweredBy: 'gemini-3.5-flash-lite' };
      }
    } catch {
      // fall through cleanly to instant localized fallback
    }
  }

  const locale = QUICK_NAV_LABELS[lang] || QUICK_NAV_LABELS['en-US'];
  return { text: `${locale.intro} ${englishText}`, poweredBy: 'evidence_grounded_fallback' };
}

/**
 * Focused Voice AI: Strictly opens website pages and explains each page's
 * features and how it works in all 16 supported languages. Never performs
 * destructive/mutating operations or dumps unrelated telemetry.
 */
export async function handleVoiceAssistantQuery(params: {
  transcript: string;
  machineId?: string;
  voiceName?: GeminiVoiceName;
  speak?: boolean;
  workspace?: string;
  lang?: string;
}): Promise<VoiceAssistantReply> {
  const cleanTranscript = params.transcript.trim();
  const q = cleanTranscript.toLowerCase();
  const lang = params.lang && SUPPORTED_LANGUAGES[params.lang] ? params.lang : 'en-US';
  const langInfo = SUPPORTED_LANGUAGES[lang] || SUPPORTED_LANGUAGES['en-US'];
  const locale = QUICK_NAV_LABELS[lang] || QUICK_NAV_LABELS['en-US'];

  const { actions } = detectVoiceUIActions(cleanTranscript);
  const navAction = actions.find((a) => a.type === 'navigate');
  const replayAction = actions.find((a) => a.type === 'replay_intro');

  // If user asks to replay the 3D opening scene
  if (replayAction) {
    const enMsg = 'Opening the Cinematic 3D Intro Experience. Explore the rotating gear core, click any of the 8 floating spare parts, and click Enter INDUSTRIAL-GUARD X when ready.';
    const localized = await translateGuide(enMsg, lang, `replay:${lang}`);
    return {
      transcript: cleanTranscript,
      reply_text: localized.text,
      spoken_text: localized.text,
      facts: ['Action: Replay 3D Cinematic Intro', `Language: ${langInfo.name}`],
      predictions: [],
      recommendations: [],
      citations: [{ id: 'intro', type: 'workspace', label: '3D Cinematic Intro' }],
      powered_by: localized.poweredBy,
      ui_actions: actions,
      audio_base64: null,
      mime_type: null,
      tts_engine: params.speak === false ? 'disabled' : 'browser_speech_synthesis',
      lang,
      page_title: '3D Cinematic Intro',
    };
  }

  // If user asked to open/navigate to a specific page
  if (navAction) {
    const meta = WORKSPACE_GUIDE[navAction.value] || WORKSPACE_GUIDE.dashboard;
    const enReply = `${locale.opening} ${meta.title}. ${meta.summary} ${meta.howItWorks}`;
    const cacheText = `Opening ${meta.title}. ${meta.summary} ${meta.howItWorks}`;
    const localized = lang.startsWith('en')
      ? { text: enReply, poweredBy: 'evidence_grounded_fallback' as const }
      : await translateGuide(cacheText, lang, `nav:${navAction.value}:${lang}`);

    return {
      transcript: cleanTranscript,
      reply_text: localized.text,
      spoken_text: localized.text,
      facts: [`Opened page: ${meta.title}`, `Language: ${langInfo.native}`],
      predictions: [],
      recommendations: [],
      citations: [{ id: navAction.value, type: 'workspace', label: meta.title }],
      powered_by: localized.poweredBy,
      ui_actions: actions,
      audio_base64: null,
      mime_type: null,
      tts_engine: params.speak === false ? 'disabled' : 'browser_speech_synthesis',
      lang,
      page_title: meta.title,
    };
  }

  // If user asks "explain this page/feature", "how does this work", etc.
  const isExplain = /\b(explain|feature|features|how does|how it works|what is this page|what does this|guide|tell me about|ವಿರಿಸಿ|ವಿವರಿಸಿ|समझाएं|बताएं|कैसे काम|விளக்க|వివరించండి|വിവരിക്കൂ|ব্যাখ্যা|समजावून|સમજાવો|ਸਮਝਾਓ|explica|explique|erkläre|説明|解释|اشرح)\b/i.test(q);
  const wsKey = resolveWorkspaceKey(params.workspace);
  const currentMeta = WORKSPACE_GUIDE[wsKey];

  if (isExplain) {
    const enText = `${currentMeta.title}: ${currentMeta.summary} ${currentMeta.howItWorks}`;
    const localized = await translateGuide(enText, lang, `exp:${wsKey}:${lang}`);
    return {
      transcript: cleanTranscript,
      reply_text: localized.text,
      spoken_text: localized.text,
      facts: [`Active page: ${currentMeta.title}`, `Language: ${langInfo.native}`],
      predictions: [],
      recommendations: [],
      citations: [{ id: wsKey, type: 'workspace', label: currentMeta.title }],
      powered_by: localized.poweredBy,
      ui_actions: [],
      audio_base64: null,
      mime_type: null,
      tts_engine: params.speak === false ? 'disabled' : 'browser_speech_synthesis',
      lang,
      page_title: currentMeta.title,
    };
  }

  // Any other request (e.g. "what is this website", "help", greetings, non-navigation commands):
  // Politely explain the voice guide's role and offer page navigation + feature explanation.
  const isGreetingOrWebsite = /\b(hi|hello|hey|help|website|platform|pages|menu|guide|tour|what can you do|namaste|vanakkam|hola|bonjour|hallo)\b/i.test(q);
  const enFallback = isGreetingOrWebsite
    ? 'I am your automated INDUSTRIAL-GUARD X voice guide. I only open website pages and explain each feature and how it works in 16 languages. Try saying: Open Visual Library, Open Digital Twin, Open 17 Industries, Open Transport 3D, Open Sensor & Fault Sim, or Explain this page.'
    : `I only open website pages and explain how features work. For the current page (${currentMeta.title}): ${currentMeta.summary} ${currentMeta.howItWorks}`;

  const localizedHelp = lang.startsWith('en')
    ? { text: enFallback, poweredBy: 'evidence_grounded_fallback' as const }
    : isGreetingOrWebsite
      ? { text: locale.help, poweredBy: 'evidence_grounded_fallback' as const }
      : await translateGuide(enFallback, lang, `help:${wsKey}:f:${lang}`);

  return {
    transcript: cleanTranscript,
    reply_text: localizedHelp.text,
    spoken_text: localizedHelp.text,
    facts: [`Guide mode: Page navigation & feature explanation only`, `Language: ${langInfo.native}`],
    predictions: [],
    recommendations: [],
    citations: [{ id: wsKey, type: 'workspace', label: currentMeta.title }],
    powered_by: localizedHelp.poweredBy,
    ui_actions: [],
    audio_base64: null,
    mime_type: null,
    tts_engine: params.speak === false ? 'disabled' : 'browser_speech_synthesis',
    lang,
    page_title: currentMeta.title,
  };
}
