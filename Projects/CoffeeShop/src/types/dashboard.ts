export type AgentID = string;

export interface AgentObservation {
  [key: AgentID]: any;
}

export interface AgentAction {
  [key: AgentID]: any;
}

export interface AgentReward {
  [key: AgentID]: number;
}

export interface StepData {
  timestamp: number;
  observations: AgentObservation;
  actions: AgentAction;
  rewards: AgentReward;
  terminated: Record<AgentID, boolean>;
  truncated: Record<AgentID, boolean>;
}

export interface DashboardState {
  currentStep: number;
  isPlaying: boolean;
  selectedAgentId: AgentID | null;
  hyperparameters: Record<string, number>;
  metrics: {
    globalReward: number;
    stepCount: number;
    wallTime: number;
  };
  // History of steps for analytics
  history: StepData[];
}
