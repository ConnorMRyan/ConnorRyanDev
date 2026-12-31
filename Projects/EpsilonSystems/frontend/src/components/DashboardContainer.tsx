import React from 'react';
import { useDashboardStore } from '../store/dashboardStore';
import EnvironmentViewport from './EnvironmentViewport';
import MetricsPanel from './MetricsPanel';
import AgentInspector from './AgentInspector';

const DashboardContainer: React.FC = () => {
  const { handleStepForward, handleTogglePause } = useDashboardStore();

  return (
    <div className="p-6 grid grid-cols-1 md:grid-cols-4 gap-6">
      <header className="md:col-span-4 bg-gray-800 text-white p-4 rounded flex justify-between items-center">
        <h1 className="text-xl font-bold">CoffeeShop MARL Dashboard</h1>
        <div className="space-x-4">
          <button onClick={handleStepForward} className="bg-blue-600 px-4 py-2 rounded">Step Forward</button>
          <button onClick={handleTogglePause} className="bg-yellow-600 px-4 py-2 rounded">Toggle Pause</button>
        </div>
      </header>

      <main className="md:col-span-3">
        <EnvironmentViewport />
      </main>

      <aside className="md:col-span-1 space-y-6">
        <MetricsPanel />
        <AgentInspector />
      </aside>
    </div>
  );
};

export default DashboardContainer;
