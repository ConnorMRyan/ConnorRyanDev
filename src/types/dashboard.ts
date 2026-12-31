/**
 * Core domain types for the Agent Simulation Dashboard
 */

export interface AgentState {
  id: string;
  position: [number, number];
  value: number;
  policy: number[];
}

export interface Agent extends AgentState {
  name: string;
  status: 'idle' | 'running' | 'error' | 'success';
  lastSeen: string;
  performance: number;
  tags: string[];
}

export interface SimulationStats {
  totalAgents: number;
  activeAgents: number;
  errorRate: number;
  uptime: string;
}

export interface DashboardState {
  isSidebarOpen: boolean;
  selectedAgentId: string | null;
  filters: {
    status: string[];
    search: string;
  };
  // Simulation specific state
  step: number;
  isRunning: boolean;
  agents: Agent[];
  hyperparameters: Record<string, number | string>;
}

export interface ApiResponse<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
}
