import React from 'react';
import { useDashboardStore } from '../../store/useDashboardStore';

/**
 * Header Component
 * 
 * Displays the page title, simulation controls, and the sidebar toggle button.
 */
const Header: React.FC = () => {
  const { toggleSidebar, handleStepForward, handleTogglePause, isRunning } = useDashboardStore();

  return (
    <header className="h-16 border-b bg-white flex items-center justify-between px-4 sticky top-0 z-30">
      <div className="flex items-center gap-4">
        <button 
          onClick={toggleSidebar}
          className="p-2 hover:bg-gray-100 rounded-md lg:hidden"
          aria-label="Toggle Menu"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16m-7 6h7" />
          </svg>
        </button>
        <div className="flex flex-col">
          <span className="text-[10px] font-bold text-blue-600 uppercase tracking-[0.2em] leading-none mb-1">Project Showcase</span>
          <h1 className="text-xl font-bold text-gray-800 leading-none">CoffeeShop MARL</h1>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <div className="flex items-center bg-gray-100 rounded-lg p-1 mr-4">
          <button 
            onClick={handleTogglePause}
            className={`px-4 py-1 rounded-md text-sm font-medium transition-colors ${
              isRunning ? 'bg-yellow-500 text-white shadow-sm' : 'hover:bg-gray-200 text-gray-600'
            }`}
          >
            {isRunning ? 'Pause' : 'Resume'}
          </button>
          <button 
            onClick={handleStepForward}
            className="px-4 py-1 rounded-md text-sm font-medium text-gray-600 hover:bg-gray-200 transition-colors"
          >
            Step
          </button>
        </div>
        
        <div className="flex items-center gap-3 border-l pl-4">
          <div className="text-sm text-gray-500 hidden sm:block">
            System Status: <span className="text-green-500 font-medium">Healthy</span>
          </div>
          <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center text-white font-bold">
            JD
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;
