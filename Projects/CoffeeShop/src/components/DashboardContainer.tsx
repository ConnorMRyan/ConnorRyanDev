import React, { memo } from 'react';
import { useDashboardStore } from '../store/dashboardStore';
import { EnvironmentViewport } from './EnvironmentViewport';
import { MetricsPanel } from './MetricsPanel';
import { AgentInspector } from './AgentInspector';

export const DashboardContainer: React.FC = memo(() => {
  const { metrics, hyperparameters, handleStepForward, handleTogglePause } = useDashboardStore();

  return (
    <div className="dashboard-container" style={{ display: 'grid', gridTemplateColumns: '1fr 300px', height: '100vh', gap: '1rem', padding: '1rem' }}>
      <header style={{ gridColumn: '1 / -1' }}>
        <h1>CoffeeShop MARL Dashboard</h1>
        <div className="telemetry-banner">
          <span>Steps: {metrics.stepCount}</span>
          <span>Reward: {metrics.globalReward.toFixed(2)}</span>
          <button onClick={handleTogglePause}>Toggle Play/Pause</button>
          <button onClick={handleStepForward}>Step Forward</button>
        </div>
      </header>

      <main style={{ gridColumn: '1 / 2' }}>
        <EnvironmentViewport />
      </main>

      <aside style={{ gridColumn: '2 / 3', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <section className="config-panel">
          <h2>Hyperparameters</h2>
          {Object.entries(hyperparameters).map(([key, val]) => (
            <div key={key}>
              <label>{key}: {val}</label>
            </div>
          ))}
        </section>
        
        <MetricsPanel />
        <AgentInspector />
      </aside>
    </div>
  );
});
