import { Agent } from '../types/dashboard';

/**
 * Mock API Service
 * 
 * Simulates network requests and provides seed data.
 */

const MOCK_AGENTS: Agent[] = [
  { 
    id: '1', name: 'Alpha-01', status: 'running', lastSeen: new Date().toISOString(), performance: 85, tags: ['core', 'high-priority'],
    position: [0, 0], value: 0, policy: [0.2, 0.2, 0.2, 0.2, 0.2]
  },
  { 
    id: '2', name: 'Beta-Scan', status: 'idle', lastSeen: new Date(Date.now() - 1000 * 60 * 5).toISOString(), performance: 0, tags: ['scanner'],
    position: [1, 1], value: 0, policy: [0.2, 0.2, 0.2, 0.2, 0.2]
  },
  { 
    id: '3', name: 'Gamma-Nexus', status: 'error', lastSeen: new Date(Date.now() - 1000 * 60 * 12).toISOString(), performance: 20, tags: ['nexus', 'legacy'],
    position: [2, 2], value: 0, policy: [0.2, 0.2, 0.2, 0.2, 0.2]
  },
  { 
    id: '4', name: 'Delta-Data', status: 'running', lastSeen: new Date().toISOString(), performance: 92, tags: ['storage'],
    position: [3, 3], value: 0, policy: [0.2, 0.2, 0.2, 0.2, 0.2]
  },
  { 
    id: '5', name: 'Epsilon-AI', status: 'success', lastSeen: new Date().toISOString(), performance: 100, tags: ['ml', 'v2'],
    position: [4, 4], value: 0, policy: [0.2, 0.2, 0.2, 0.2, 0.2]
  },
  { 
    id: '6', name: 'Zeta-Node', status: 'running', lastSeen: new Date().toISOString(), performance: 78, tags: ['node', 'v1'],
    position: [5, 5], value: 0, policy: [0.2, 0.2, 0.2, 0.2, 0.2]
  },
];

export const fetchAgents = async (): Promise<Agent[]> => {
  // Simulate network delay
  await new Promise(resolve => setTimeout(resolve, 800));
  return MOCK_AGENTS;
};

export const updateAgent = async (id: string, updates: Partial<Agent>): Promise<void> => {
  await new Promise(resolve => setTimeout(resolve, 400));
  console.log(`[Mock API] Updated Agent ${id}:`, updates);
};
