import React, { memo } from 'react';
import { useDashboardStore } from '../store/dashboardStore';

const EnvironmentViewport = () => {
  const step = useDashboardStore((state) => state.step);
  
  return (
    <div className="border p-4 rounded bg-gray-900 text-white min-h-[300px] flex items-center justify-center">
      <div className="text-center">
        <h2 className="text-lg font-bold">Environment Viewport</h2>
        <p>Current Step: {step}</p>
        {/* Canvas for environment visualization goes here */}
      </div>
    </div>
  );
};

export default memo(EnvironmentViewport);
