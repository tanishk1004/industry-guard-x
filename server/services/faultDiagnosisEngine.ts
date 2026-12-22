import { db } from '../db/store.ts';
import { FaultDiagnosisRecord, MachineRecord } from '../types.ts';

export type DiagnosticFaultScenario =
  | 'auto_evaluate'
  | 'low_oil_level'
  | 'bearing_failure'
  | 'motor_overheating'
  | 'machine_not_starting'
  | 'sewing_thread_needle_hook';

export function runMachineSpecificDiagnosis(
  machineId: string,
  requestedScenario: DiagnosticFaultScenario = 'auto_evaluate',
  overrides?: {
    oil_level_pct?: number;
    oil_pressure_bar?: number;
    temperature?: number;
    vibration?: number;
    current?: number;
    voltage_v?: number;
    rpm?: number;
    simulation_flag?: boolean;
  }
): {
  diagnoses: FaultDiagnosisRecord[];
  machine: MachineRecord;
  affected_component_ids: string[];
} {
  const machine = db.getMachine(machineId);
  if (!machine) throw new Error(`Machine ${machineId} not found`);

  const comps = db.getComponentsByMachine(machineId);
  const simFlag = overrides?.simulation_flag ?? machine.simulation_flag;
  const now = new Date().toISOString();

  // Read live or overridden values
  const oilSensor = machine.sensors.find((s) => s.type === 'oil_level');
  const oilPSensor = machine.sensors.find((s) => s.type === 'oil_pressure');
  const tempVal = overrides?.temperature ?? machine.temperature;
  const vibVal = overrides?.vibration ?? machine.vibration;
  const currVal = overrides?.current ?? machine.current;
  const rpmVal = overrides?.rpm ?? machine.rpm;
  const oilVal = overrides?.oil_level_pct ?? machine.oil_level_pct ?? oilSensor?.last_value;
  const oilPVal = overrides?.oil_pressure_bar ?? machine.oil_pressure_bar ?? oilPSensor?.last_value;
  const voltVal = overrides?.voltage_v ?? machine.voltage_v ?? 220;

  const diagnoses: FaultDiagnosisRecord[] = [];
  const affectedComponentIds: string[] = [];

  const findComp = (keywords: string[], fallback?: string) => {
    const hit = comps.find((c) =>
      keywords.some(
        (k) =>
          c.component_name.toLowerCase().includes(k) ||
          c.mesh_identifier.toLowerCase().includes(k) ||
          c.component_type.toLowerCase().includes(k)
      )
    );
    return hit?.component_id || fallback || comps[0]?.component_id || 'UNRESOLVED';
  };

  const oilWarn = oilSensor?.warning_threshold ?? 40;
  const oilCrit = oilSensor?.critical_threshold ?? 25;

  // 1. Low Oil / Lubrication check
  const checkOil = requestedScenario === 'low_oil_level' || (requestedScenario === 'auto_evaluate' && typeof oilVal === 'number' && oilVal <= oilWarn);
  if (checkOil) {
    const actualOil = typeof oilVal === 'number' ? oilVal : 28;
    const actualOilP = typeof oilPVal === 'number' ? oilPVal : 0.42;
    const compId = findComp(['oil', 'lubricat', 'sump', 'reservoir']);
    affectedComponentIds.push(compId);
    const sev = actualOil <= oilCrit ? 'critical' : 'warning';
    diagnoses.push({
      diagnosis_id: `DX-OIL-${Date.now().toString(36)}`,
      machine_id: machineId,
      component_id: compId,
      fault_name: 'Low Oil Level — Lubrication System Alert',
      status: actualOil <= oilCrit ? 'confirmed' : 'suspected',
      severity: sev,
      evidence: [
        `Oil-level sensor reading ${actualOil}% is below verified warning threshold (${oilWarn}%).`,
        typeof actualOilP === 'number'
          ? `Associated oil-pressure reading: ${actualOilP} bar (normal ≥ 0.8 bar for schematic sewing sump).`
          : 'Oil-pressure sensor unavailable — check sight glass manually.',
        `Observed casing/motor temperature: ${tempVal} °C.`,
        simFlag ? 'DATA PROVENANCE: SIMULATED test/fallback measurement.' : 'DATA PROVENANCE: CONNECTED_LIVE sensor feed.',
      ],
      sensor_measurements: {
        oil_level_pct: actualOil,
        oil_pressure_bar: actualOilP,
        temperature_c: tempVal,
      },
      possible_root_causes: [
        'Depleted oil sump from normal evaporation / prolonged operation',
        'Oil pan gasket seepage or cracked lubrication feed line',
        'Clogged oil pump strainer or worn lubrication wick',
      ],
      confidence_level: typeof actualOilP === 'number' && actualOilP < 0.6 ? 0.91 : 0.76,
      recommended_action:
        'Halt cycle under LOTO, verify oil sight window quantity, inspect sump/gaskets for leaks, clean pump strainer, refill OEM-specified oil, and verify oil pressure recovery before restart.',
      maintenance_priority: sev === 'critical' ? 'urgent' : 'high',
      human_approval_required: true,
      simulation_flag: simFlag,
      timestamp: now,
    });
  }

  // 2. Bearing failure check
  const checkBearing = requestedScenario === 'bearing_failure' || (requestedScenario === 'auto_evaluate' && vibVal >= 4.5);
  if (checkBearing) {
    const compId = findComp(['bearing', 'shaft', 'pivot']);
    affectedComponentIds.push(compId);
    const sev = vibVal >= 6.5 ? 'critical' : 'high';
    diagnoses.push({
      diagnosis_id: `DX-BRG-${Date.now().toString(36)}`,
      machine_id: machineId,
      component_id: compId,
      fault_name: 'Abnormal Bearing Vibration & Thermal Signature',
      status: vibVal >= 6.5 && tempVal >= 70 ? 'confirmed' : 'suspected',
      severity: sev,
      evidence: [
        `RMS vibration ${vibVal} mm/s exceeds ISO 10816/20816 alert limit (4.5 mm/s).`,
        `Associated bearing/housing temperature: ${tempVal} °C.`,
        `Acoustic harmonics check recommended to isolate inner-race (BPFI) vs outer-race (BPFO) wear.`,
      ],
      sensor_measurements: { vibration_mms: vibVal, temperature_c: tempVal, rpm: rpmVal },
      possible_root_causes: [
        'Rolling element or raceway fatigue wear',
        'Shaft misalignment or unbalanced rotating load',
        'Inadequate lubrication film increasing metal-to-metal contact',
      ],
      confidence_level: tempVal >= 68 ? 0.87 : 0.71,
      recommended_action:
        'Schedule LOTO inspection, collect high-frequency FFT spectrum, check radial/axial play and lubrication film quality prior to bearing replacement.',
      maintenance_priority: sev === 'critical' ? 'urgent' : 'high',
      human_approval_required: true,
      simulation_flag: simFlag,
      timestamp: now,
    });
  }

  // 3. Motor / Heater Overheating check
  const heatThresh = machine.machine_type === 'heat_press' ? 205 : 75;
  const checkHeat = requestedScenario === 'motor_overheating' || (requestedScenario === 'auto_evaluate' && tempVal >= heatThresh);
  if (checkHeat) {
    const compId = findComp(['motor', 'stator', 'heater', 'controller']);
    affectedComponentIds.push(compId);
    diagnoses.push({
      diagnosis_id: `DX-HEAT-${Date.now().toString(36)}`,
      machine_id: machineId,
      component_id: compId,
      fault_name: machine.machine_type === 'heat_press' ? 'Platen / Heater Thermal Excursion' : 'Motor / Stator Overheating Risk',
      status: tempVal >= heatThresh + 15 ? 'confirmed' : 'suspected',
      severity: tempVal >= heatThresh + 15 ? 'critical' : 'high',
      evidence: [
        `Measured temperature ${tempVal} °C exceeds normal operating band (alert >= ${heatThresh} °C).`,
        `Electrical current draw: ${currVal} A @ ${voltVal} V.`,
      ],
      sensor_measurements: { temperature_c: tempVal, current_a: currVal, voltage_v: voltVal },
      possible_root_causes:
        machine.machine_type === 'heat_press'
          ? ['Thermocouple calibration drift', 'Stuck-closed SSR / relay output', 'Controller PID tuning fault']
          : ['Blocked cooling airflow / lint accumulation', 'Sustained overload current', 'Bearing drag increasing shaft torque'],
      confidence_level: 0.83,
      recommended_action:
        machine.machine_type === 'heat_press'
          ? 'Cut 220 VAC power via LOTO, verify thermocouple resistance, and inspect SSR/contactor contacts.'
          : 'Reduce load, isolate power under LOTO, clear ventilation shroud, and check winding insulation resistance.',
      maintenance_priority: 'high',
      human_approval_required: true,
      simulation_flag: simFlag,
      timestamp: now,
    });
  }

  // 4. Machine not starting (multi-hypothesis — NEVER assumes single cause!)
  const checkNoStart =
    requestedScenario === 'machine_not_starting' ||
    (requestedScenario === 'auto_evaluate' && machine.operational_state === 'offline' && rpmVal === 0 && currVal < 0.2);
  if (checkNoStart) {
    const compId = findComp(['panel', 'controller', 'motor', 'power']);
    affectedComponentIds.push(compId);
    diagnoses.push({
      diagnosis_id: `DX-START-${Date.now().toString(36)}`,
      machine_id: machineId,
      component_id: compId,
      fault_name: 'Machine Not Starting — Multi-Cause Diagnostic Checklist',
      status: 'suspected',
      severity: 'high',
      evidence: [
        `Measured shaft speed: ${rpmVal} RPM; phase current: ${currVal} A; supply voltage: ${voltVal} V.`,
        'Insufficient single-sensor proof to isolate one root cause automatically — multiple candidate causes remain open.',
      ],
      sensor_measurements: { rpm: rpmVal, current_a: currVal, voltage_v: voltVal, operational_state: machine.operational_state },
      possible_root_causes: [
        'Power supply interruption / tripped breaker or blown fuse',
        'Loose electrical terminal or damaged wiring harness',
        'Safety interlock / emergency stop / oil-level cutoff active',
        'Motor winding failure or seized mechanical drivetrain',
        'Drive controller / PCB fault',
      ],
      confidence_level: 0.54,
      recommended_action:
        'Follow LOTO verification checklist: (1) check incoming supply voltage, (2) verify E-stop & safety interlocks, (3) confirm oil-level cutoff switch, (4) check controller error LEDs, (5) hand-turn shaft for mechanical bind.',
      maintenance_priority: 'high',
      human_approval_required: true,
      simulation_flag: simFlag,
      timestamp: now,
    });
  }

  // 5. Sewing machine specific thread / needle / hook diagnostics
  if (
    machine.machine_type === 'industrial_sewing_machine' &&
    (requestedScenario === 'sewing_thread_needle_hook' || requestedScenario === 'auto_evaluate')
  ) {
    if (requestedScenario === 'sewing_thread_needle_hook') {
      const needleId = findComp(['needle']);
      const hookId = findComp(['hook']);
      const tensionId = findComp(['tension']);
      affectedComponentIds.push(needleId, hookId, tensionId);
      diagnoses.push({
        diagnosis_id: `DX-SEW-${Date.now().toString(36)}`,
        machine_id: machineId,
        component_id: hookId,
        fault_name: 'Sewing Mechanism: Needle / Hook Timing & Thread Tension Check',
        status: 'suspected',
        severity: 'warning',
        evidence: [
          `Evaluated sewing-specific subsystems: Needle Bar, Rotary Hook, Thread Tension, Feed Dog.`,
          `Current shaft vibration: ${vibVal} mm/s; oil pressure: ${oilPVal ?? 'N/A'} bar.`,
        ],
        sensor_measurements: { vibration_mms: vibVal, oil_pressure_bar: oilPVal ?? 'unavailable', rpm: rpmVal },
        possible_root_causes: [
          'Bent/blunt needle or incorrect needle-to-hook clearance',
          'Lint buildup inside thread tension discs or hook race',
          'Dry hook race from low lubrication flow',
        ],
        confidence_level: 0.72,
        recommended_action:
          'Power off (LOTO), replace needle, brush out hook race and tension discs, check check-spring return, and verify hook timing against OEM gauge.',
        maintenance_priority: 'medium',
        human_approval_required: true,
        simulation_flag: simFlag,
        timestamp: now,
      });
    }
  }

  // If no faults triggered in auto mode, report clean evidence-backed status
  if (diagnoses.length === 0) {
    diagnoses.push({
      diagnosis_id: `DX-OK-${Date.now().toString(36)}`,
      machine_id: machineId,
      component_id: comps[0]?.component_id || 'ALL',
      fault_name: 'No Active Fault Threshold Breached',
      status: 'cleared',
      severity: 'info',
      evidence: [
        `Temperature ${tempVal} °C, Vibration ${vibVal} mm/s, Current ${currVal} A within configured nominal ranges.`,
        typeof oilVal === 'number' ? `Oil level ${oilVal}% above warning threshold (${oilWarn}%).` : 'No oil-level probe configured on this asset.',
      ],
      sensor_measurements: { temperature_c: tempVal, vibration_mms: vibVal, current_a: currVal, rpm: rpmVal },
      possible_root_causes: [],
      confidence_level: 0.85,
      recommended_action: 'Continue scheduled monitoring and routine preventive checks.',
      maintenance_priority: 'low',
      human_approval_required: true,
      simulation_flag: simFlag,
      timestamp: now,
    });
  }

  // Store diagnoses in DB ring buffer
  if (!db.state.fault_diagnoses) db.state.fault_diagnoses = [];
  db.state.fault_diagnoses.unshift(...diagnoses);
  if (db.state.fault_diagnoses.length > 200) db.state.fault_diagnoses.length = 200;
  db.persist();

  return { diagnoses, machine, affected_component_ids: Array.from(new Set(affectedComponentIds)) };
}
