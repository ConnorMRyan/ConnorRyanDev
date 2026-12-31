import React, { memo } from 'react';

export const MetricsPanel: React.FC = memo(() => {
  return (
    <div className="metrics-panel" style={{ border: '1px solid #ccc', padding: '1rem' }}>
      <h2>Training Metrics</h2>
      <p>Line chart placeholders (Reward/Loss over time)</p>
    </div>
  );
});
