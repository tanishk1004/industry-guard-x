import { db } from '../db/store.ts';
import { AgentFinding, SpatialFaultVisualizationRecord } from '../types.ts';

export function validateAndMaterializeSpatialVisualizations(
  incidentId: string,
  machineId: string,
  findings: AgentFinding[],
  simulationFlag: boolean
): {
  validated: SpatialFaultVisualizationRecord[];
  unresolved: string[];
} {
  const machineComponents = db.getComponentsByMachine(machineId);
  const componentById = new Map(machineComponents.map((c) => [c.component_id, c]));
  const componentByMesh = new Map(machineComponents.map((c) => [c.mesh_identifier, c]));

  const validated: SpatialFaultVisualizationRecord[] = [];
  const unresolved: string[] = [];

  for (const f of findings) {
    if (f.status !== 'completed') continue;
    if (f.severity === 'normal' && !f.component_id) continue;

    // Validate against component registry & actual mesh_identifier
    const comp =
      (f.component_id ? componentById.get(f.component_id) : undefined) ||
      (f.mesh_identifier ? componentByMesh.get(f.mesh_identifier) : undefined);

    if (!comp) {
      if (f.severity !== 'normal') {
        unresolved.push(
          `${f.agent_name} reported '${f.fault_type}' with unmapped target (${f.component_id || f.mesh_identifier || 'none'}) — not attached to arbitrary mesh.`
        );
      }
      continue;
    }

    if (f.mesh_identifier && comp.mesh_identifier !== f.mesh_identifier) {
      unresolved.push(
        `Mesh mismatch for ${comp.component_id}: agent reported '${f.mesh_identifier}', registry holds '${comp.mesh_identifier}'.`
      );
      continue;
    }

    // Avoid duplicating component entry in same incident; escalate severity if multiple agents agree
    const existing = validated.find((v) => v.component_id === comp.component_id);
    if (existing) {
      existing.evidence_references = Array.from(new Set([...existing.evidence_references, ...f.evidence_ids]));
      if (f.severity === 'critical') existing.severity = 'critical';
      else if (f.severity === 'warning' && existing.severity === 'normal') existing.severity = 'warning';
      existing.confidence = Number(Math.max(existing.confidence, f.confidence).toFixed(2));
      continue;
    }

    const overlayType: SpatialFaultVisualizationRecord['overlay_type'] =
      f.observed_or_predicted === 'predicted'
        ? 'predicted_risk'
        : f.severity === 'critical'
          ? 'fault_heatmap'
          : 'xray_highlight';

    const viz: SpatialFaultVisualizationRecord = {
      visualization_id: `VIS-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      incident_id: incidentId,
      machine_id: machineId,
      component_id: comp.component_id,
      mesh_identifier: comp.mesh_identifier,
      fault_type: f.fault_type,
      overlay_type: overlayType,
      severity: f.severity,
      evidence_references: f.evidence_ids,
      confidence: f.confidence,
      uncertainty: f.uncertainty,
      observed_or_predicted: f.observed_or_predicted,
      simulation_flag: simulationFlag,
      visualization_status: 'active',
      created_at: new Date().toISOString(),
    };
    validated.push(viz);

    // Sync component health_status in registry
    if (f.observed_or_predicted === 'predicted') {
      comp.health_status = 'predicted_risk';
    } else if (f.severity === 'critical') {
      comp.health_status = 'critical';
    } else if (f.severity === 'warning' && comp.health_status !== 'critical') {
      comp.health_status = 'warning';
    }
  }

  // Persist validated visualizations
  db.state.spatial_fault_visualizations = db.state.spatial_fault_visualizations.filter(
    (v) => v.incident_id !== incidentId
  );
  db.state.spatial_fault_visualizations.unshift(...validated);
  db.persist();

  return { validated, unresolved };
}

export function markSpatialVerificationResolved(machineId: string, incidentId?: string): void {
  const comps = db.getComponentsByMachine(machineId);
  for (const c of comps) {
    c.health_status = 'healthy';
  }
  for (const v of db.state.spatial_fault_visualizations) {
    if (v.machine_id === machineId && (!incidentId || v.incident_id === incidentId)) {
      v.visualization_status = 'resolved';
      v.overlay_type = 'post_maintenance_verified';
      v.severity = 'normal';
    }
  }
  db.persist();
}
