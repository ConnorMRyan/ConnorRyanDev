import React from 'react';
import { useDashboardStore } from '../../store/useDashboardStore';

/**
 * Sidebar Component
 * 
 * Handles navigation, filtering, and configuration controls.
 * Collapsible on smaller screens.
 */
const Sidebar: React.FC = () => {
  const { isSidebarOpen, filters, setSearchFilter, setStatusFilter } = useDashboardStore();

  if (!isSidebarOpen) return null;

  return (
    <aside className="w-64 bg-gray-50 border-r h-[calc(100vh-64px)] overflow-y-auto sticky top-16 hidden lg:block">
      <div className="p-4 space-y-6">
        <div>
          <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
            Project Overview
          </label>
          <p className="text-xs text-gray-600 leading-relaxed">
            A Multi-Agent Reinforcement Learning (MARL) environment simulating a busy coffee shop. 
            Agents learn optimal service policies through interaction and shared rewards.
          </p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
            Tech Stack
          </label>
          <div className="flex flex-wrap gap-1">
            {['React', 'TypeScript', 'Zustand', 'Tailwind', 'Python/RL'].map(tech => (
              <span key={tech} className="px-1.5 py-0.5 bg-blue-50 text-blue-700 rounded text-[10px] font-medium border border-blue-100">
                {tech}
              </span>
            ))}
          </div>
        </div>

        <div className="pt-6 border-t">
          <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
            Search Agents
          </label>
          <input 
            type="text" 
            placeholder="Agent name..."
            className="w-full px-3 py-2 border rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            value={filters.search}
            onChange={(e) => setSearchFilter(e.target.value)}
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
            Status Filter
          </label>
          <div className="space-y-2">
            {['idle', 'running', 'error', 'success'].map((status) => (
              <label key={status} className="flex items-center gap-2 text-sm text-gray-700 capitalize cursor-pointer">
                <input 
                  type="checkbox" 
                  checked={filters.status.includes(status)}
                  onChange={(e) => {
                    const newStatuses = e.target.checked 
                      ? [...filters.status, status]
                      : filters.status.filter(s => s !== status);
                    setStatusFilter(newStatuses);
                  }}
                  className="rounded text-blue-600 focus:ring-blue-500"
                />
                {status}
              </label>
            ))}
          </div>
        </div>

        <div className="pt-6 border-t">
          <button 
            onClick={() => console.log('Mock: Triggering Simulation Run')}
            className="w-full py-2 bg-blue-600 text-white rounded-md font-medium hover:bg-blue-700 transition shadow-sm"
          >
            Start Simulation
          </button>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
