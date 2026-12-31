import React, { useCallback, useEffect } from 'react';
import Header from '../components/layout/Header';
import ErrorBoundary from '../components/layout/ErrorBoundary';
import Sidebar from '../components/dashboard/Sidebar';
import MainCanvas from '../components/dashboard/MainCanvas';
import DetailsPane from '../components/dashboard/DetailsPane';
import { useAgents } from '../hooks/useAgents';
import { useDashboardStore } from '../store/useDashboardStore';
import { updateAgent } from '../api/agents';
import { Agent } from '../types/dashboard';

/**
 * DashboardPage (Parent Container)
 * 
 * Orchestrates the overall layout and data flow.
 * Migrated simulation logic from EpsilonSystems.
 */
const DashboardPage: React.FC = () => {
  const { agents: fetchedAgents, loading, error, rawAgents } = useAgents();
  const { selectedAgentId, setSelectedAgent, setAgents, agents: storeAgents } = useDashboardStore();

  // Sync fetched agents with the global store for simulation components
  useEffect(() => {
    if (rawAgents.length > 0) {
      setAgents(rawAgents);
    }
  }, [rawAgents, setAgents]);

  // Find the currently selected agent object from the store list
  const selectedAgent = storeAgents.find(a => a.id === selectedAgentId) || null;

  /**
   * Mocked handler for data mutation
   */
  const handleSaveData = useCallback(async (data: Partial<Agent>) => {
    if (!data.id) return;
    
    try {
      console.log(`[Dashboard] Saving data for agent ${data.id}...`);
      await updateAgent(data.id, data);
    } catch (err) {
      console.error("Failed to save agent data", err);
    }
  }, []);

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <Header />
      
      <div className="flex flex-1 overflow-hidden">
        {/* Column 1: Navigation & Filters */}
        <Sidebar />

        {/* Column 2: Main Content Area */}
        <main className="flex-1 overflow-y-auto bg-gray-100">
          <ErrorBoundary>
            {error ? (
              <div className="p-8 text-center text-red-600 font-medium">{error}</div>
            ) : (
              <MainCanvas agents={storeAgents.length > 0 ? storeAgents : (fetchedAgents as any)} isLoading={loading} />
            )}
          </ErrorBoundary>
        </main>

        {/* Column 3: Contextual Details Pane */}
        <ErrorBoundary>
          <DetailsPane 
            agent={selectedAgent} 
            onSave={handleSaveData} 
          />
        </ErrorBoundary>
      </div>

      {/* Footer / Status Bar */}
      <footer className="h-8 bg-white border-t px-4 flex items-center justify-between text-[10px] text-gray-400 uppercase tracking-widest font-bold">
        <div className="flex items-center gap-4">
          <span>&copy; 2026 Connor Ryan</span>
          <span className="text-gray-200">|</span>
          <span>Project: CoffeeShop MARL Showcase</span>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 bg-green-500 rounded-full"></span>
            <span>Production Ready</span>
          </div>
          <span>v1.0.4-stable</span>
        </div>
      </footer>
    </div>
  );
};

export default DashboardPage;
