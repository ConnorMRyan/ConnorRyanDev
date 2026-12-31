import React, { memo } from 'react';
import { useDashboardStore } from '../store/dashboardStore';

const AgentInspector = () => {
  const selectedAgentId = useDashboardStore((state) => state.selectedAgentId);
  
  return (
    <div className="border p-4 rounded shadow-sm bg-white">
      <h3 className="font-bold mb-2">Agent Inspector</h3>
      {selectedAgentId ? (
        <p>Inspecting Agent: {selectedAgentId}</p>
      ) : (
        <p>Select an agent to view details.</p>
      )}
    </div>
  );
};

export default memo(AgentInspector);
