import React, { memo } from 'react';
import { useDashboardStore } from '../store/dashboardStore';

const MetricsPanel = () => {
  const step = useDashboardStore((state) => state.step);
  
  return (
    <div className="border p-4 rounded shadow-sm bg-white">
      <h3 className="font-bold mb-2">Metrics</h3>
      <p>Global Step: {step}</p>
      {/* Line charts component placeholder */}
    </div>
  );
};

export default memo(MetricsPanel);
