export interface AgentState {
  id: string;
  position: [number, number];
  value: number;
  policy: number[];
}

export interface DashboardState {
  step: number;
  isRunning: boolean;
  agents: AgentState[];
  hyperparameters: Record<string, number | string>;
  selectedAgentId: string | null;
}

export interface DashboardActions {
  handleStepForward: () => void;
  handleTogglePause: () => void;
  handleHyperparameterChange: (paramId: string, value: number | string) => void;
  onAgentSelect: (agentId: string | null) => void;
}
