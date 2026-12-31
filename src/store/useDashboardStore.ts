/**
 * Dashboard Store
 * 
 * Uses Zustand for state management. This handles global layout states
 * and selection states that multiple components need to access.
 */

// Note: In a real project, you would install zustand: npm install zustand
// For scaffolding, I'm providing the implementation structure.

import { create } from 'zustand';
import { DashboardState, Agent } from '../types/dashboard';

interface DashboardStore extends DashboardState {
  toggleSidebar: () => void;
  setSelectedAgent: (id: string | null) => void;
  setSearchFilter: (search: string) => void;
  setStatusFilter: (statuses: string[]) => void;
  // Simulation Actions
  handleStepForward: () => void;
  handleTogglePause: () => void;
  handleHyperparameterChange: (paramId: string, value: number | string) => void;
  setAgents: (agents: Agent[]) => void;
}

export const useDashboardStore = create<DashboardStore>((set) => ({
  isSidebarOpen: true,
  selectedAgentId: null,
  filters: {
    status: [],
    search: '',
  },
  // Simulation Initial State
  step: 0,
  isRunning: false,
  agents: [],
  hyperparameters: { learningRate: 0.001, batchSize: 32 },

  toggleSidebar: () => set((state) => ({ isSidebarOpen: !state.isSidebarOpen })),
  setSelectedAgent: (id) => set({ selectedAgentId: id }),
  setSearchFilter: (search) => 
    set((state) => ({ filters: { ...state.filters, search } })),
  setStatusFilter: (statuses) => 
    set((state) => ({ filters: { ...state.filters, status: statuses } })),

  // Simulation Handlers
  handleStepForward: () => set((state) => ({ step: state.step + 1 })),
  handleTogglePause: () => set((state) => ({ isRunning: !state.isRunning })),
  handleHyperparameterChange: (paramId, value) =>
    set((state) => ({
      hyperparameters: { ...state.hyperparameters, [paramId]: value },
    })),
  setAgents: (agents) => set({ agents }),
}));
