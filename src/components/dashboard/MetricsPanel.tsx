import React, { memo } from 'react';
import { useDashboardStore } from '../../store/useDashboardStore';

/**
 * MetricsPanel
 * 
 * Displays simulation metrics and hyperparameters.
 * Migrated from EpsilonSystems.
 */
const MetricsPanel: React.FC = () => {
  const step = useDashboardStore((state) => state.step);
  const hyperparameters = useDashboardStore((state) => state.hyperparameters);
  const handleHyperparameterChange = useDashboardStore((state) => state.handleHyperparameterChange);
  
  return (
    <div className="border p-4 rounded shadow-sm bg-white space-y-4">
      <div>
        <h3 className="font-bold text-sm uppercase text-gray-500 mb-2">Metrics</h3>
        <div className="flex justify-between items-center text-sm">
          <span>Global Step</span>
          <span className="font-mono font-bold">{step}</span>
        </div>
      </div>

      <div className="border-t pt-4">
        <h3 className="font-bold text-sm uppercase text-gray-500 mb-2">Hyperparameters</h3>
        <div className="space-y-3">
          {Object.entries(hyperparameters).map(([key, value]) => (
            <div key={key} className="flex flex-col space-y-1">
              <label className="text-xs text-gray-400 capitalize">{key.replace(/([A-Z])/g, ' $1')}</label>
              <input 
                type="number" 
                value={value} 
                onChange={(e) => handleHyperparameterChange(key, parseFloat(e.target.value))}
                className="text-sm border rounded px-2 py-1 bg-gray-50 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default memo(MetricsPanel);
