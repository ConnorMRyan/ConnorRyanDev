import { create } from 'zustand';
import { DashboardState, DashboardActions } from '../types';

export const useDashboardStore = create<DashboardState & DashboardActions>((set) => ({
  step: 0,
  isRunning: false,
  agents: [],
  hyperparameters: { learningRate: 0.001, batchSize: 32 },
  selectedAgentId: null,

  handleStepForward: () => set((state) => ({ step: state.step + 1 })),
  handleTogglePause: () => set((state) => ({ isRunning: !state.isRunning })),
  handleHyperparameterChange: (paramId, value) =>
    set((state) => ({
      hyperparameters: { ...state.hyperparameters, [paramId]: value },
    })),
  onAgentSelect: (agentId) => set({ selectedAgentId: agentId }),
}));
