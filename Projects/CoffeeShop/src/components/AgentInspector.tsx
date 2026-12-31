import React, { memo } from 'react';
import { useDashboardStore } from '../store/dashboardStore';

export const AgentInspector: React.FC = memo(() => {
  const { selectedAgentId, onAgentSelect } = useDashboardStore();

  return (
    <div className="agent-inspector" style={{ border: '1px solid #ccc', padding: '1rem' }}>
      <h2>Agent Inspector</h2>
      {selectedAgentId ? (
        <p>Selected Agent: {selectedAgentId}</p>
      ) : (
        <p>No agent selected. Select an agent to view policy analytics.</p>
      )}
      <button onClick={() => onAgentSelect('agent_0')}>Select Agent 0</button>
    </div>
  );
});
