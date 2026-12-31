import { useState, useEffect, useMemo } from 'react';
import { Agent } from '../types/dashboard';
import { fetchAgents } from '../api/agents';
import { useDashboardStore } from '../store/useDashboardStore';

/**
 * useAgents Hook
 * 
 * Handles the data fetching logic, filtering, and local state management for agents.
 */
export const useAgents = () => {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  
  const { filters } = useDashboardStore();

  useEffect(() => {
    const loadAgents = async () => {
      try {
        setLoading(true);
        const data = await fetchAgents();
        setAgents(data);
        setError(null);
      } catch (err) {
        setError('Failed to load agents.');
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    loadAgents();
  }, []);

  const filteredAgents = useMemo(() => {
    return agents.filter(agent => {
      const matchesSearch = agent.name.toLowerCase().includes(filters.search.toLowerCase());
      const matchesStatus = filters.status.length === 0 || filters.status.includes(agent.status);
      return matchesSearch && matchesStatus;
    });
  }, [agents, filters]);

  return { agents: filteredAgents, loading, error, rawAgents: agents };
};
