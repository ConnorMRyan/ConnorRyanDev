import React from 'react';
import { Agent } from '../../types/dashboard';
import MetricsPanel from './MetricsPanel';
import AgentInspector from './AgentInspector';

interface DetailsPaneProps {
  agent: Agent | null;
  onSave: (data: Partial<Agent>) => void;
}

/**
 * DetailsPane Component
 * 
 * Shows contextual information for the selected agent.
 * Now incorporates MetricsPanel and AgentInspector from EpsilonSystems.
 */
const DetailsPane: React.FC<DetailsPaneProps> = ({ agent, onSave }) => {
  return (
    <aside className="w-80 bg-white border-l h-[calc(100vh-64px)] overflow-y-auto hidden xl:block sticky top-16">
      <div className="p-6 space-y-6">
        {/* Project Technical Details */}
        <div>
          <h2 className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-3">Analysis Console</h2>
          <div className="bg-gray-900 rounded-lg p-4 font-mono text-[10px] text-green-400 space-y-2">
            <p>&gt; initializing_simulation...</p>
            <p>&gt; loading_marl_policies... OK</p>
            <p>&gt; environment_state: active</p>
            <div className="h-1 w-full bg-gray-800 rounded-full overflow-hidden">
              <div className="h-full bg-green-500 animate-[loading_2s_ease-in-out_infinite]" style={{ width: '65%' }}></div>
            </div>
          </div>
        </div>

        {/* Global Simulation Metrics */}
        <MetricsPanel />

        {/* Selected Agent Inspector */}
        <AgentInspector />

        {/* Original Agent Metadata (if selected) */}
        {agent && (
          <div className="pt-6 border-t space-y-6">
            <div className="flex justify-between items-center">
              <h2 className="text-lg font-bold text-gray-800">Agent Metadata</h2>
              <button 
                onClick={() => onSave({ id: agent.id, status: 'idle' })}
                className="text-xs font-medium text-blue-600 hover:underline"
              >
                Reset
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-gray-400 uppercase">Name</label>
                <p className="text-sm text-gray-800">{agent.name}</p>
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-400 uppercase">Tags</label>
                <div className="flex flex-wrap gap-2 mt-1">
                  {agent.tags.map(tag => (
                    <span key={tag} className="px-2 py-1 bg-gray-100 text-gray-600 rounded text-xs">
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-6 border-t">
              <button 
                onClick={() => onSave({ id: agent.id, status: 'running' })}
                className="w-full py-2 border border-gray-300 rounded-md text-sm font-medium hover:bg-gray-50 transition"
              >
                Sync with Backend
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};

export default DetailsPane;
