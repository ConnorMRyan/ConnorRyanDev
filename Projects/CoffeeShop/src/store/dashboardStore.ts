import { create } from 'zustand';
import { DashboardState, AgentID } from '../types/dashboard';

interface DashboardStore extends DashboardState {
  handleStepForward: () => void;
  handleTogglePause: () => void;
  handleHyperparameterChange: (paramId: string, value: number) => void;
  onAgentSelect: (agentId: AgentID | null) => void;
}

export const useDashboardStore = create<DashboardStore>((set) => ({
  currentStep: 0,
  isPlaying: false,
  selectedAgentId: null,
  hyperparameters: {
    'gossipFactor': 0.5,
    'learningRate': 0.0003,
  },
  metrics: {
    globalReward: 0,
    stepCount: 0,
    wallTime: 0,
  },
  history: [],

  handleStepForward: () => set((state) => ({ currentStep: state.currentStep + 1 })),
  handleTogglePause: () => set((state) => ({ isPlaying: !state.isPlaying })),
  handleHyperparameterChange: (paramId, value) => set((state) => ({
    hyperparameters: { ...state.hyperparameters, [paramId]: value }
  })),
  onAgentSelect: (agentId) => set({ selectedAgentId: agentId }),
}));
