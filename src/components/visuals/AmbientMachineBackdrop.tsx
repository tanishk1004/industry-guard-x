import React, { useMemo } from 'react';
import { WorkspaceId } from '../../types/app';
import heroIndustrialImg from '../../assets/images/hero_industrial_command_1798186518338.jpg';
import gearboxCutawayImg from '../../assets/images/part_industrial_gearbox_1798186520380.jpg';
import hydraulicPumpImg from '../../assets/images/part_hydraulic_pump_1798186518789.jpg';
import silkReelingImg from '../../assets/images/sector_silk_reeling_1798186519711.jpg';
import soapChemicalImg from '../../assets/images/sector_soap_chemical_1798186521477.jpg';
import locomotiveBrakeImg from '../../assets/images/transport_locomotive_brake_1798186521567.jpg';

const FULL_3D_WORKSPACES = new Set<WorkspaceId>([
  'digital_twin',
  'explorer_3d',
  'failure_xray',
  'ar_inspection',
  'vr_factory',
  'training',
]);

function pickBackdropImage(workspace: WorkspaceId): string {
  switch (workspace) {
    case 'universal_industries':
    case 'india_factory_3d':
      return silkReelingImg;
    case 'energy_carbon':
    case 'materials_lifecycle':
    case 'production_opt':
    case 'disaster_sim':
      return soapChemicalImg;
    case 'universal_transport_3d':
    case 'global_xr_catalog':
    case 'control_tower':
    case 'supply_chain_risk':
      return locomotiveBrakeImg;
    case 'sensor_monitoring':
    case 'sensor_fault_sim':
    case 'fault_studio':
    case 'incidents':
    case 'predictive':
    case 'scada_plc':
    case 'cybersecurity':
    case 'testing_lab':
    case 'dt_simulator':
    case 'simulation_lab':
      return hydraulicPumpImg;
    case 'component_library':
    case 'spare_parts':
    case 'universal_parts_3d':
    case 'machine_catalogue':
    case 'machines':
    case 'maintenance':
    case 'knowledge_graph':
    case 'knowledge_graph_uni':
    case 'visual_library':
      return gearboxCutawayImg;
    default:
      return heroIndustrialImg;
  }
}

interface AmbientMachineBackdropProps {
  workspace: WorkspaceId;
}

/**
 * Subtle, non-destructive ambient machine-parts visual background rendered behind
 * every page of INDUSTRIAL-GUARD X. Uses a measured dark graphite scrim so all
 * existing text, tables, charts, and controls keep crisp contrast and zero layout shift.
 */
export const AmbientMachineBackdrop: React.FC<AmbientMachineBackdropProps> = ({ workspace }) => {
  const imageUrl = useMemo(() => pickBackdropImage(workspace), [workspace]);
  const isSpatial = FULL_3D_WORKSPACES.has(workspace);

  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#070D18]"
      aria-hidden="true"
    >
      {/* Context-matched industrial machine photograph at low atmospheric opacity */}
      <img
        key={imageUrl}
        src={imageUrl}
        alt=""
        referrerPolicy="no-referrer"
        className={`absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-700 ${
          isSpatial ? 'opacity-[0.06]' : 'opacity-[0.16]'
        } saturate-[0.65] contrast-[1.08]`}
      />

      {/* Measured dark graphite contrast scrim guaranteeing crisp foreground legibility */}
      <div className="absolute inset-0 bg-gradient-to-br from-[#060C18]/92 via-[#091221]/84 to-[#050A14]/94" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(0,163,255,0.11),transparent_55%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_left,rgba(0,200,232,0.06),transparent_50%)]" />

      {/* Precision CAD engineering coordinate grid */}
      <svg className="absolute inset-0 h-full w-full opacity-[0.22]" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern id="igx-ambient-grid" width="48" height="48" patternUnits="userSpaceOnUse">
            <path d="M 48 0 L 0 0 0 48" fill="none" stroke="rgba(148,163,184,0.11)" strokeWidth="0.7" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#igx-ambient-grid)" />
      </svg>

      {/* Ultra-subtle rotating wireframe gear & bearing schematic silhouettes */}
      <svg
        viewBox="0 0 400 400"
        className="absolute -right-28 -bottom-28 h-[480px] w-[480px] text-[#00A3FF] opacity-[0.065] igx-slow-spin"
      >
        <circle cx="200" cy="200" r="146" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="16 10" />
        <circle cx="200" cy="200" r="118" fill="none" stroke="currentColor" strokeWidth="1.2" />
        <circle cx="200" cy="200" r="76" fill="none" stroke="currentColor" strokeWidth="1.4" strokeDasharray="6 6" />
        {Array.from({ length: 12 }).map((_, i) => {
          const deg = i * 30;
          return (
            <rect
              key={deg}
              x="192"
              y="32"
              width="16"
              height="24"
              rx="2"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.4"
              transform={`rotate(${deg} 200 200)`}
            />
          );
        })}
      </svg>

      <svg
        viewBox="0 0 280 280"
        className="absolute -left-20 top-20 h-[300px] w-[300px] text-[#00C8E8] opacity-[0.045] igx-slow-spin-rev"
      >
        <circle cx="140" cy="140" r="102" fill="none" stroke="currentColor" strokeWidth="1.4" />
        <circle cx="140" cy="140" r="72" fill="none" stroke="currentColor" strokeWidth="1.1" strokeDasharray="8 6" />
        <circle cx="140" cy="140" r="38" fill="none" stroke="currentColor" strokeWidth="1.3" />
        {Array.from({ length: 8 }).map((_, i) => {
          const rad = (i * Math.PI) / 4;
          return (
            <circle
              key={i}
              cx={140 + Math.cos(rad) * 72}
              cy={140 + Math.sin(rad) * 72}
              r="11"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.2"
            />
          );
        })}
      </svg>
    </div>
  );
};
