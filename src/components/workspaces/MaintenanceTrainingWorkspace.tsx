import React, { useState } from 'react';
import { Award, CheckCircle2, ShieldAlert } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Machine3DViewer, TwinViewMode } from '../three/Machine3DViewer';
import { VRTrainingSessionRecord } from '../../types/app';

export const MaintenanceTrainingWorkspace: React.FC = () => {
  const { data, apiFetch, refreshData, pushToast } = useApp();
  const scenarios = data?.vr_training_scenarios || [];
  const [activeScenarioId, setActiveScenarioId] = useState<string>(scenarios[0]?.scenario_id || 'TRN-BRG-01');
  const [session, setSession] = useState<VRTrainingSessionRecord | null>(null);
  const [selectedCompId, setSelectedCompId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<TwinViewMode>('normal');
  const [explodeFactor, setExplodeFactor] = useState(0);
  const [selectedDecision, setSelectedDecision] = useState<string>('');

  const scenario = scenarios.find((s) => s.scenario_id === activeScenarioId) || scenarios[0];
  const machine = data?.machines.find((m) => m.machine_id === scenario?.machine_id) || data?.machines[0];
  const components = (data?.machine_components || []).filter((c) => c.machine_id === machine?.machine_id);

  const startTraining = async () => {
    if (!scenario) return;
    try {
      const res = await apiFetch<{ session: VRTrainingSessionRecord }>('/api/training/sessions', {
        method: 'POST',
        body: JSON.stringify({ scenario_id: scenario.scenario_id }),
      });
      setSession(res.session);
      setSelectedCompId(null);
      setViewMode('normal');
      setExplodeFactor(0);
      setSelectedDecision('');
      await refreshData();
      pushToast('info', 'Training Started', `Scenario ${scenario.scenario_id} ready.`);
    } catch (err) {
      pushToast('error', 'Failed to Start', err instanceof Error ? err.message : 'Unable to start training');
    }
  };

  const completeStep = async (stepId: string, decisionId?: string) => {
    if (!session) {
      pushToast('warning', 'Start Training First', 'Click Start Scenario to begin tracking your assessment.');
      return;
    }
    try {
      const res = await apiFetch<{ session: VRTrainingSessionRecord }>(`/api/training/sessions/${session.session_id}/step`, {
        method: 'POST',
        body: JSON.stringify({ step_id: stepId, decision_id: decisionId || selectedDecision }),
      });
      setSession(res.session);
      await refreshData();
      if (res.session.completion_status === 'completed') {
        pushToast('success', 'Assessment Scored', `Score: ${res.session.evaluation_score}/100`);
      }
    } catch (err) {
      pushToast('error', 'Step Error', err instanceof Error ? err.message : 'Failed to log step');
    }
  };

  if (!scenario || !machine) return null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#F8FAFC]">Immersive Maintenance Training</h1>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            Educational 3D simulation modules · LOTO & safety governance required · Persisted scoring
          </p>
        </div>

        <button
          onClick={startTraining}
          className="px-4 py-2 rounded bg-[#00C8E8] text-[#0B1220] text-xs font-semibold whitespace-nowrap"
        >
          {session ? 'Restart Scenario' : 'Start Training Scenario'}
        </button>
      </div>

      {/* Safety Notice */}
      <div className="bg-[#F59E0B]/10 border border-[#F59E0B]/40 rounded-lg p-3 text-xs text-[#F8FAFC] flex items-start gap-2.5">
        <ShieldAlert className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold">Educational Simulation Disclaimer:</span> Never perform physical maintenance without site-approved procedures, qualified personnel, Lockout/Tagout (LOTO) energy isolation, and applicable safety controls.
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Scenario Picker + Checklist */}
        <div className="xl:col-span-5 bg-[#172437] border border-slate-800 rounded-lg p-4 space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">Select Training Module</label>
            <select
              value={scenario.scenario_id}
              onChange={(e) => {
                setActiveScenarioId(e.target.value);
                setSession(null);
              }}
              className="w-full bg-[#0B1220] border border-slate-800 rounded px-3 py-2 text-xs text-[#F8FAFC]"
            >
              {scenarios.map((s) => (
                <option key={s.scenario_id} value={s.scenario_id}>
                  {s.scenario_id} — {s.title} ({s.machine_id})
                </option>
              ))}
            </select>
          </div>

          <div className="bg-[#0B1220] border border-slate-800 rounded p-3 text-xs space-y-1.5">
            <div className="font-semibold text-[#F8FAFC]">{scenario.title}</div>
            <p className="text-[#94A3B8]">{scenario.learning_objective}</p>
            <p className="text-[#F59E0B]">Condition: {scenario.starting_condition}</p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#F8FAFC]">Inspection Steps</span>
              <span className="font-mono tabular-nums text-[#00C8E8]">{session?.progress || 0}% Complete</span>
            </div>

            {scenario.steps.map((st, idx) => {
              const done = session?.completed_steps.includes(st.step_id);
              const isDecision = st.required_action === 'choose_decision';
              return (
                <div key={st.step_id} className="bg-[#111C2D] border border-slate-800 rounded p-2.5 text-xs space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[#F8FAFC]">
                      {idx + 1}. {st.instruction}
                    </span>
                    {done ? (
                      <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0" />
                    ) : (
                      <button
                        disabled={!session || (isDecision && !selectedDecision)}
                        onClick={() => {
                          if (st.required_action === 'toggle_exploded') {
                            setViewMode('exploded');
                            setExplodeFactor(0.75);
                          } else if (st.required_action === 'select_component' && st.expected_value) {
                            setSelectedCompId(st.expected_value);
                          }
                          completeStep(st.step_id);
                        }}
                        className="px-2.5 py-1 rounded bg-[#3478F6] text-white text-[11px] font-medium shrink-0 disabled:opacity-40"
                      >
                        Complete
                      </button>
                    )}
                  </div>

                  {isDecision && (
                    <div className="space-y-1 pt-1">
                      {scenario.decision_options.map((opt) => (
                        <label key={opt.id} className="flex items-start gap-2 text-[11px] text-[#94A3B8] cursor-pointer">
                          <input
                            type="radio"
                            name={`decision_${scenario.scenario_id}`}
                            value={opt.id}
                            checked={selectedDecision === opt.id}
                            onChange={() => setSelectedDecision(opt.id)}
                            className="mt-0.5 accent-[#00C8E8]"
                          />
                          <span>{opt.label}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {session?.completion_status === 'completed' && (
            <div className="bg-[#22C55E]/10 border border-[#22C55E]/40 rounded p-3 text-xs space-y-1">
              <div className="flex items-center gap-2 font-semibold text-[#22C55E]">
                <Award className="w-4 h-4" />
                Assessment Score: {session.evaluation_score}/100
              </div>
              <p className="text-[#F8FAFC]">{session.feedback}</p>
            </div>
          )}
        </div>

        {/* 3D Training Viewport */}
        <div className="xl:col-span-7">
          <Machine3DViewer
            machine={machine}
            components={components}
            selectedComponentId={selectedCompId}
            onSelectComponent={(id) => setSelectedCompId(id)}
            visualizations={[]}
            viewMode={viewMode}
            onChangeViewMode={setViewMode}
            explodeFactor={explodeFactor}
            onChangeExplodeFactor={setExplodeFactor}
            heightClass="h-[520px] lg:h-[620px]"
          />
        </div>
      </div>
    </div>
  );
};
