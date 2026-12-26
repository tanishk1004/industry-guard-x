import React, { useEffect, useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { AppShell } from './components/AppShell';
import { AuthModal } from './components/AuthModal';
import { CinematicIntroScreen } from './components/CinematicIntroScreen';
import { CommandCenterWorkspace } from './components/workspaces/CommandCenterWorkspace';
import { FactoryMonitorWorkspace } from './components/workspaces/FactoryMonitorWorkspace';
import { MachineManagementWorkspace } from './components/workspaces/MachineManagementWorkspace';
import { MultimodalLabWorkspace } from './components/workspaces/MultimodalLabWorkspace';
import { AgentCommandWorkspace } from './components/workspaces/AgentCommandWorkspace';
import { IncidentCenterWorkspace } from './components/workspaces/IncidentCenterWorkspace';
import { PredictiveMaintenanceWorkspace } from './components/workspaces/PredictiveMaintenanceWorkspace';
import { DigitalTwinExplorerWorkspace } from './components/workspaces/DigitalTwinExplorerWorkspace';
import { ARInspectionWorkspace } from './components/workspaces/ARInspectionWorkspace';
import { VRFactoryWorkspace } from './components/workspaces/VRFactoryWorkspace';
import { ScenarioSimulatorWorkspace } from './components/workspaces/ScenarioSimulatorWorkspace';
import { MaintenanceTrainingWorkspace } from './components/workspaces/MaintenanceTrainingWorkspace';
import { MaintenanceManagementWorkspace } from './components/workspaces/MaintenanceManagementWorkspace';
import { DatasetManagementWorkspace } from './components/workspaces/DatasetManagementWorkspace';
import { MachineCatalogueWorkspace } from './components/workspaces/MachineCatalogueWorkspace';
import { ModelTrainingWorkspace } from './components/workspaces/ModelTrainingWorkspace';
import { ReportsWorkspace } from './components/workspaces/ReportsWorkspace';
import { CopilotWorkspace } from './components/workspaces/CopilotWorkspace';
import { SettingsWorkspace } from './components/workspaces/SettingsWorkspace';
import { UniversalTestingLabWorkspace } from './components/workspaces/UniversalTestingLabWorkspace';
import { ComponentKnowledgeGraphWorkspace } from './components/workspaces/ComponentKnowledgeGraphWorkspace';
import { LiveSensorMonitoringWorkspace } from './components/workspaces/LiveSensorMonitoringWorkspace';
import { AccessManagementWorkspace } from './components/workspaces/AccessManagementWorkspace';
import { FaultStudioWorkspace } from './components/workspaces/FaultStudioWorkspace';
import { Phase2IntelligenceWorkspace } from './components/workspaces/Phase2IntelligenceWorkspace';
import { Phase2OperationsWorkspace } from './components/workspaces/Phase2OperationsWorkspace';
import { OperationsUpgradeWorkspace } from './components/workspaces/OperationsUpgradeWorkspace';
import { Industry5CommandWorkspace } from './components/workspaces/Industry5CommandWorkspace';
import { FinalFourWorkspace } from './components/workspaces/FinalFourWorkspace';
import { GlobalTransportXRWorkspace } from './components/workspaces/GlobalTransportXRWorkspace';
import { AdvancedSevenWorkspace } from './components/workspaces/AdvancedSevenWorkspace';
import { FactoryTwin3DWorkspace } from './components/workspaces/FactoryTwin3DWorkspace';
import { UniversalIndustryWorkspace } from './components/workspaces/UniversalIndustryWorkspace';
import { UniversalParts3DWorkspace } from './components/workspaces/UniversalParts3DWorkspace';
import { IndiaFactory3DWorkspace } from './components/workspaces/IndiaFactory3DWorkspace';
import { UniversalTransport3DWorkspace } from './components/workspaces/UniversalTransport3DWorkspace';
import { SensorFaultSimWorkspace } from './components/workspaces/SensorFaultSimWorkspace';
import { UniversalSearchWorkspace } from './components/workspaces/UniversalSearchWorkspace';
import { VisualLibraryWorkspace } from './components/workspaces/VisualLibraryWorkspace';
import { EnterpriseIntelligenceWorkspace } from './components/workspaces/EnterpriseIntelligenceWorkspace';
import { HardwareConnectivityWorkspace } from './components/workspaces/HardwareConnectivityWorkspace';

const WorkspaceRouter: React.FC = () => {
  const { workspace, loading } = useApp();

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center text-xs font-mono text-[#00C8E8]">
        Synchronizing INDUSTRIAL-GUARD X Telemetry & Agent Store...
      </div>
    );
  }

  switch (workspace) {
    case 'dashboard':
      return <CommandCenterWorkspace />;
    case 'factory_monitor':
      return <FactoryMonitorWorkspace />;
    case 'machines':
      return <MachineManagementWorkspace />;
    case 'machine_catalogue':
      return <MachineCatalogueWorkspace key="machines-cat" initialTab="machines" />;
    case 'component_library':
      return <MachineCatalogueWorkspace key="components-cat" initialTab="components" />;
    case 'multimodal_lab':
      return <MultimodalLabWorkspace />;
    case 'agents':
      return <AgentCommandWorkspace />;
    case 'incidents':
      return <IncidentCenterWorkspace />;
    case 'predictive':
      return <PredictiveMaintenanceWorkspace />;
    case 'model_training':
      return <ModelTrainingWorkspace />;
    case 'digital_twin':
      return <DigitalTwinExplorerWorkspace key="twin" initialMode="normal" />;
    case 'explorer_3d':
      return <DigitalTwinExplorerWorkspace key="explorer" initialMode="exploded" />;
    case 'failure_xray':
      return <DigitalTwinExplorerWorkspace key="xray" initialMode="xray" />;
    case 'ar_inspection':
      return <ARInspectionWorkspace />;
    case 'vr_factory':
      return <VRFactoryWorkspace />;
    case 'simulation_lab':
      return <ScenarioSimulatorWorkspace />;
    case 'training':
      return <MaintenanceTrainingWorkspace />;
    case 'maintenance':
      return <MaintenanceManagementWorkspace />;
    case 'datasets':
      return <DatasetManagementWorkspace key="ds-cat" initialTab="catalogue" />;
    case 'dataset_sources':
      return <DatasetManagementWorkspace key="ds-src" initialTab="sources" />;
    case 'dataset_extraction':
      return <DatasetManagementWorkspace key="ds-ext" initialTab="extraction" />;
    case 'reports':
      return <ReportsWorkspace />;
    case 'copilot':
      return <CopilotWorkspace />;
    case 'settings':
      return <SettingsWorkspace />;
    case 'testing_lab':
      return <UniversalTestingLabWorkspace />;
    case 'knowledge_graph':
      return <ComponentKnowledgeGraphWorkspace />;
    case 'sensor_monitoring':
      return <LiveSensorMonitoringWorkspace />;
    case 'access_management':
      return <AccessManagementWorkspace />;
    case 'fault_studio':
      return <FaultStudioWorkspace />;
    case 'phase2_ai':
      return <Phase2IntelligenceWorkspace />;
    case 'phase2_ops':
      return <Phase2OperationsWorkspace />;
    case 'operations_hub':
      return <OperationsUpgradeWorkspace />;
    case 'industry5_command':
      return <Industry5CommandWorkspace key="i5-cmd" initialModule="overview" />;
    case 'scada_plc':
      return <Industry5CommandWorkspace key="i5-scada" initialModule="scada_plc" />;
    case 'dt_simulator':
      return <Industry5CommandWorkspace key="i5-dt" initialModule="dt_simulator" />;
    case 'cybersecurity':
      return <Industry5CommandWorkspace key="i5-sec" initialModule="cybersecurity" />;
    case 'control_tower':
      return <Industry5CommandWorkspace key="i5-tower" initialModule="control_tower" />;
    case 'ar_remote':
      return <Industry5CommandWorkspace key="i5-rex" initialModule="ar_remote" />;
    case 'energy_carbon':
      return <Industry5CommandWorkspace key="i5-energy" initialModule="energy_carbon" />;
    case 'spare_parts':
      return <FinalFourWorkspace key="f4-spares" initialModule="spare_parts" />;
    case 'production_opt':
      return <FinalFourWorkspace key="f4-prod" initialModule="production_opt" />;
    case 'compliance_safety':
      return <FinalFourWorkspace key="f4-comp" initialModule="compliance_safety" />;
    case 'zero_manual':
      return <FinalFourWorkspace key="f4-zm" initialModule="zero_manual" />;
    case 'global_xr_catalog':
      return <GlobalTransportXRWorkspace />;
    case 'supply_chain_risk':
      return <AdvancedSevenWorkspace key="adv7-sc" initialModule="supply_chain_risk" />;
    case 'human_safety':
      return <AdvancedSevenWorkspace key="adv7-hs" initialModule="human_safety" />;
    case 'factory_twin_3d':
      return <FactoryTwin3DWorkspace />;
    case 'materials_lifecycle':
      return <AdvancedSevenWorkspace key="adv7-mat" initialModule="materials_lifecycle" />;
    case 'disaster_sim':
      return <AdvancedSevenWorkspace key="adv7-dis" initialModule="disaster_sim" />;
    case 'financial_intel':
      return <AdvancedSevenWorkspace key="adv7-fin" initialModule="financial_intel" />;
    case 'knowledge_graph_uni':
      return <AdvancedSevenWorkspace key="adv7-kg" initialModule="knowledge_graph_uni" />;
    case 'universal_industries':
      return <UniversalIndustryWorkspace />;
    case 'universal_parts_3d':
      return <UniversalParts3DWorkspace />;
    case 'india_factory_3d':
      return <IndiaFactory3DWorkspace />;
    case 'universal_transport_3d':
      return <UniversalTransport3DWorkspace />;
    case 'sensor_fault_sim':
      return <SensorFaultSimWorkspace />;
    case 'universal_search':
      return <UniversalSearchWorkspace />;
    case 'visual_library':
      return <VisualLibraryWorkspace />;
    case 'enterprise_intelligence':
      return <EnterpriseIntelligenceWorkspace />;
    case 'hardware_connectivity':
      return <HardwareConnectivityWorkspace />;
    default:
      return <CommandCenterWorkspace />;
  }
};

export default function App() {
  const [showIntro, setShowIntro] = useState<boolean>(true);

  useEffect(() => {
    const handleReplay = () => {
      setShowIntro(true);
    };
    window.addEventListener('igx_replay_intro', handleReplay);
    return () => window.removeEventListener('igx_replay_intro', handleReplay);
  }, []);

  return (
    <>
      <AppProvider>
        <AppShell>
          <WorkspaceRouter />
        </AppShell>
        <AuthModal />
      </AppProvider>
      {showIntro && (
        <CinematicIntroScreen onEnter={() => setShowIntro(false)} />
      )}
    </>
  );
}
