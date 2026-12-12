import { GoogleGenAI } from '@google/genai';
import { db } from '../db/store.ts';

export interface CopilotResponse {
  answer: string;
  facts: string[];
  predictions: string[];
  recommendations: string[];
  citations: Array<{ id: string; type: string; label: string }>;
  powered_by: 'gemini-4-hydrogen' | 'evidence_grounded_fallback';
}

export async function answerCopilotQuery(question: string, machineId?: string): Promise<CopilotResponse> {
  const targetMachine = machineId ? db.getMachine(machineId) : db.state.machines[0];
  const machineIncidents = db.state.incidents.filter((i) => !targetMachine || i.machine_id === targetMachine.machine_id).slice(0, 3);
  const machineInvestigations = db.state.investigations.filter((inv) => !targetMachine || inv.machine_id === targetMachine.machine_id).slice(0, 2);
  const machineWorkOrders = db.state.maintenance_work_orders.filter((w) => !targetMachine || w.machine_id === targetMachine.machine_id).slice(0, 3);
  const recentEvidence = db.state.evidence_records.filter((e) => !targetMachine || e.machine_id === targetMachine.machine_id).slice(0, 8);
  const predictions = db.state.model_predictions.filter((p) => !targetMachine || p.machine_id === targetMachine.machine_id).slice(0, 2);
  const history = db.state.maintenance_history.filter((h) => !targetMachine || h.machine_id === targetMachine.machine_id).slice(0, 3);

  const facts: string[] = [];
  if (targetMachine) {
    facts.push(
      `${targetMachine.machine_id} (${targetMachine.name}) is currently '${targetMachine.operational_state}' with health ${targetMachine.health_score}%, temperature ${targetMachine.temperature}°C, vibration ${targetMachine.vibration} mm/s, ${targetMachine.rpm} RPM [origin: ${targetMachine.data_origin}, simulation_flag=${targetMachine.simulation_flag}].`
    );
  }
  for (const ev of recentEvidence.slice(0, 4)) {
    facts.push(`[${ev.evidence_id}] (${ev.modality}, ${ev.observed_or_predicted}): ${ev.summary}`);
  }
  for (const h of history.slice(0, 2)) {
    facts.push(`[${h.history_id}] Past maintenance (${h.performed_at.slice(0, 10)}): ${h.action_taken} — outcome: ${h.outcome} (health ${h.pre_health}% -> ${h.post_health}%).`);
  }

  const predList: string[] = [];
  for (const p of predictions) {
    predList.push(
      `[${p.prediction_id}] (${p.algorithm}): Failure probability ${(p.predicted_failure_prob * 100).toFixed(1)}%, projected health ${p.health_forecast}%, fault mode '${p.predicted_fault_mode}'. ${p.rul_limitation_reason}`
    );
  }
  const latestInv = machineInvestigations[0];
  if (latestInv) {
    for (const h of latestInv.hypotheses) {
      predList.push(`[${h.hypothesis_id}] Rank #${h.rank}: ${h.fault_title} (confidence ${(h.confidence * 100).toFixed(0)}%, uncertainty ${(h.uncertainty * 100).toFixed(0)}%).`);
    }
  }

  const recommendations: string[] = latestInv?.recommended_actions.length
    ? latestInv.recommended_actions
    : ['Run the 10-Agent Multimodal Investigation if new sensor/audio/vibration anomalies appear.', 'Maintain scheduled inspection cadence under site LOTO controls.'];

  const citations: Array<{ id: string; type: string; label: string }> = [
    ...recentEvidence.slice(0, 5).map((e) => ({ id: e.evidence_id, type: 'Evidence', label: `${e.modality}: ${e.summary.slice(0, 64)}` })),
    ...machineIncidents.slice(0, 2).map((i) => ({ id: i.incident_id, type: 'Incident', label: i.title })),
    ...machineWorkOrders.slice(0, 2).map((w) => ({ id: w.work_order_id, type: 'WorkOrder', label: `${w.title} (${w.status})` })),
  ];

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (apiKey && apiKey !== 'MY_GEMINI_API_KEY') {
    try {
      const ai = new GoogleGenAI({ apiKey, httpOptions: { headers: { 'User-Agent': 'aistudio-build' } } });
      const contextPayload = JSON.stringify({
        machines: db.state.machines.map((m) => ({
          id: m.machine_id, name: m.name, state: m.operational_state, health: m.health_score,
          temp_c: m.temperature, vib_mms: m.vibration, rpm: m.rpm, risk: m.risk_level, simulation_flag: m.simulation_flag,
        })),
        facts,
        predictions: predList,
        recommendations,
        incidents: machineIncidents.map((i) => ({ id: i.incident_id, title: i.title, status: i.status, severity: i.severity, risk_score: i.risk_score })),
        work_orders: machineWorkOrders.map((w) => ({ id: w.work_order_id, status: w.status, approval: w.approval_status, verification: w.verification_result })),
      });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Question from reliability engineer: "${question}"\n\nLive Application State JSON:\n${contextPayload}`,
        config: {
          systemInstruction:
            'You are the INDUSTRIAL-GUARD X Explainable AI Copilot. Answer concisely using ONLY the provided Live Application State JSON. Cite evidence IDs (e.g. [EVD-...], [INC-...], [WO-...]). Clearly distinguish observed facts, model predictions/hypotheses, and human-approved maintenance recommendations. Never fabricate sensor values or model accuracies.',
        },
      });
      const text = (response.text || '').trim();
      if (text) {
        return {
          answer: text,
          facts,
          predictions: predList,
          recommendations,
          citations,
          powered_by: 'gemini-4-hydrogen',
        };
      }
    } catch (err) {
      console.warn('Copilot Gemini fallback:', err instanceof Error ? err.message : err);
    }
  }

  // Honest deterministic evidence-grounded summary when Gemini key is absent
  const summaryParts = [
    facts[0] || 'No active machine telemetry found.',
    latestInv
      ? `Latest investigation [${latestInv.investigation_id}] status is '${latestInv.status}'. Leading hypothesis: ${latestInv.hypotheses[0]?.fault_title || 'None'}.`
      : 'No active multi-agent investigation has been executed for this machine yet.',
    machineWorkOrders[0]
      ? `Latest work order [${machineWorkOrders[0].work_order_id}] is '${machineWorkOrders[0].status}' (approval: ${machineWorkOrders[0].approval_status}).`
      : 'No pending maintenance work orders.',
  ];

  return {
    answer: summaryParts.join(' '),
    facts,
    predictions: predList,
    recommendations,
    citations,
    powered_by: 'evidence_grounded_fallback',
  };
}
