import React from 'react';
import { Agent } from '../../types/dashboard';
import { useDashboardStore } from '../../store/useDashboardStore';
import EnvironmentViewport from './EnvironmentViewport';

interface MainCanvasProps {
  agents: Agent[];
  isLoading: boolean;
}

/**
 * MainCanvas Component
 * 
 * The central viewport. Now features the EnvironmentViewport from EpsilonSystems
 * followed by the agent grid.
 */
const MainCanvas: React.FC<MainCanvasProps> = ({ agents, isLoading }) => {
  const { setSelectedAgent, selectedAgentId } = useDashboardStore();

  return (
    <div className="p-6 space-y-6">
      {/* Hero / Showcase Header */}
      <section className="bg-white border rounded-xl p-8 shadow-sm overflow-hidden relative">
        <div className="relative z-10 max-w-2xl">
          <h2 className="text-3xl font-extrabold text-gray-900 mb-2">Multi-Agent Simulation</h2>
          <p className="text-gray-600 mb-6">
            Exploring emergence and coordination in multi-agent systems. This showcase demonstrates 
            real-time policy visualization and performance metrics for agents trained using 
            Proximal Policy Optimization (PPO) in a constrained environment.
          </p>
          <div className="flex gap-4">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse"></div>
              <span className="text-sm font-semibold text-gray-700">Live Simulation</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
              <span className="text-sm font-semibold text-gray-700">{agents.length} Active Agents</span>
            </div>
          </div>
        </div>
        {/* Abstract background element */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-blue-50 rounded-full -mr-20 -mt-20 blur-3xl opacity-50"></div>
      </section>

      {/* Simulation Viewport Section */}
      <section>
        <h2 className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-3">Environment Visualization</h2>
        <EnvironmentViewport />
      </section>

      {/* Agents Grid Section */}
      <section>
        <h2 className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-3">Active Agents</h2>
        
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-32 bg-gray-100 animate-pulse rounded-lg border border-gray-200"></div>
            ))}
          </div>
        ) : agents.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-gray-400 border border-dashed rounded-lg bg-white">
            <svg className="w-12 h-12 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
            </svg>
            <p>No agents found matching the current filters.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {agents.map((agent) => (
              <div 
                key={agent.id}
                onClick={() => setSelectedAgent(agent.id)}
                className={`p-4 rounded-lg border cursor-pointer transition-all shadow-sm
                  ${selectedAgentId === agent.id ? 'border-blue-500 bg-blue-50 ring-1 ring-blue-500' : 'border-gray-200 bg-white hover:border-gray-300'}
                `}
              >
                <div className="flex justify-between items-start mb-2">
                  <h3 className="font-bold text-gray-800">{agent.name}</h3>
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium uppercase 
                    ${agent.status === 'running' ? 'bg-green-100 text-green-700' : 
                      agent.status === 'error' ? 'bg-red-100 text-red-700' : 
                      'bg-gray-100 text-gray-600'}
                  `}>
                    {agent.status}
                  </span>
                </div>
                <div className="text-xs text-gray-500 space-y-1">
                  <p>Last seen: {new Date(agent.lastSeen).toLocaleTimeString()}</p>
                  <div className="w-full bg-gray-200 h-1.5 rounded-full mt-2">
                    <div 
                      className="bg-blue-600 h-1.5 rounded-full" 
                      style={{ width: `${agent.performance}%` }}
                    ></div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

export default MainCanvas;
