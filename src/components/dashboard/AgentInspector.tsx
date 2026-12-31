import React, { memo } from 'react';
import { useDashboardStore } from '../../store/useDashboardStore';

/**
 * AgentInspector
 * 
 * Shows detailed status of the selected agent.
 * Migrated from EpsilonSystems.
 */
const AgentInspector: React.FC = () => {
  const selectedAgentId = useDashboardStore((state) => state.selectedAgentId);
  const agents = useDashboardStore((state) => state.agents);
  
  const selectedAgent = agents.find(a => a.id === selectedAgentId);
  
  return (
    <div className="border p-4 rounded shadow-sm bg-white">
      <h3 className="font-bold text-sm uppercase text-gray-500 mb-3">Agent Inspector</h3>
      
      {!selectedAgent ? (
        <div className="text-sm text-gray-400 italic py-4 text-center border-2 border-dashed border-gray-100 rounded">
          Select an agent from the canvas or list to inspect its internal state.
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <span className="text-xs font-mono bg-gray-100 px-2 py-1 rounded">{selectedAgent.id}</span>
            <span className={`h-2 w-2 rounded-full ${selectedAgent.status === 'running' ? 'bg-green-500' : 'bg-gray-300'}`} />
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-gray-50 p-2 rounded">
              <div className="text-[10px] text-gray-400 uppercase">Position</div>
              <div className="text-sm font-mono">[{selectedAgent.position.join(', ')}]</div>
            </div>
            <div className="bg-gray-50 p-2 rounded">
              <div className="text-[10px] text-gray-400 uppercase">Value</div>
              <div className="text-sm font-mono">{selectedAgent.value.toFixed(4)}</div>
            </div>
          </div>

          <div>
            <div className="text-[10px] text-gray-400 uppercase mb-1">Policy Distribution</div>
            <div className="flex items-end h-12 gap-1 bg-gray-50 p-1 rounded">
              {selectedAgent.policy.map((prob, i) => (
                <div 
                  key={i} 
                  className="flex-1 bg-blue-500 rounded-t-sm" 
                  style={{ height: `${prob * 100}%` }}
                  title={`Action ${i}: ${prob}`}
                />
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default memo(AgentInspector);
