import React, { memo } from 'react';
import { useDashboardStore } from '../../store/useDashboardStore';

/**
 * EnvironmentViewport
 * 
 * Visualizes the simulation environment.
 * Migrated from EpsilonSystems.
 */
const EnvironmentViewport: React.FC = () => {
  const step = useDashboardStore((state) => state.step);
  
  return (
    <div className="border p-4 rounded bg-gray-900 text-white min-h-[400px] flex items-center justify-center relative overflow-hidden">
      <div className="absolute top-4 left-4 bg-black/50 px-2 py-1 rounded text-xs font-mono">
        STEP: {step.toString().padStart(6, '0')}
      </div>
      <div className="text-center">
        <div className="mb-4 opacity-50 italic">
          [ 2D Grid Environment Canvas ]
        </div>
        <div className="grid grid-cols-8 gap-1 opacity-20">
          {Array.from({ length: 64 }).map((_, i) => (
            <div key={i} className="w-4 h-4 bg-blue-500 rounded-sm" />
          ))}
        </div>
      </div>
    </div>
  );
};

export default memo(EnvironmentViewport);
