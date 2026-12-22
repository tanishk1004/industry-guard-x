import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { AppShell } from './components/AppShell';
import { AuthModal } from './components/AuthModal';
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
    default:
      return <CommandCenterWorkspace />;
  }
};

export default function App() {
  return (
    <AppProvider>
      <AppShell>
        <WorkspaceRouter />
      </AppShell>
      <AuthModal />
    </AppProvider>
  );
}
