'use client';

import React from 'react';

interface ViewerSettings {
  backgroundColor: string;
  showGrid: boolean;
  showStats: boolean;
  autoRotate: boolean;
  modelScale: number;
  environmentPreset: string;
}

interface ControlsProps {
  settings: ViewerSettings;
  onChange: (settings: Partial<ViewerSettings>) => void;
  className?: string;
}

const Controls: React.FC<ControlsProps> = ({
  settings,
  onChange,
  className = ''
}) => {
  const handleToggle = (key: keyof ViewerSettings, value: boolean) => {
    onChange({ [key]: value });
  };

  const handleScaleChange = (scale: number) => {
    onChange({ modelScale: scale });
  };

  const handleEnvironmentChange = (preset: string) => {
    onChange({ environmentPreset: preset });
  };

  const resetSettings = () => {
    onChange({
      backgroundColor: '#f0f0f0',
      showGrid: true,
      showStats: false,
      autoRotate: false,
      modelScale: 1,
      environmentPreset: 'studio'
    });
  };

  return (
    <div className={`flex items-center space-x-4 ${className}`}>
      {/* Auto Rotate Toggle */}
      <button
        onClick={() => handleToggle('autoRotate', !settings.autoRotate)}
        className={`p-2 rounded-lg transition-colors ${
          settings.autoRotate 
            ? 'bg-blue-600 text-white' 
            : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
        }`}
        title="Toggle auto-rotation"
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} 
            d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" 
          />
        </svg>
      </button>

      {/* Show Grid Toggle */}
      <button
        onClick={() => handleToggle('showGrid', !settings.showGrid)}
        className={`p-2 rounded-lg transition-colors ${
          settings.showGrid 
            ? 'bg-blue-600 text-white' 
            : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
        }`}
        title="Toggle grid"
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} 
            d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" 
          />
        </svg>
      </button>

      {/* Show Stats Toggle */}
      <button
        onClick={() => handleToggle('showStats', !settings.showStats)}
        className={`p-2 rounded-lg transition-colors ${
          settings.showStats 
            ? 'bg-blue-600 text-white' 
            : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
        }`}
        title="Toggle statistics"
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} 
            d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" 
          />
        </svg>
      </button>

      {/* Environment Preset Selector */}
      <select
        value={settings.environmentPreset}
        onChange={(e) => handleEnvironmentChange(e.target.value)}
        className="px-3 py-2 rounded-lg bg-gray-200 text-gray-700 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        title="Environment preset"
      >
        <option value="studio">Studio</option>
        <option value="sunset">Sunset</option>
        <option value="dawn">Dawn</option>
        <option value="night">Night</option>
        <option value="warehouse">Warehouse</option>
        <option value="forest">Forest</option>
        <option value="apartment">Apartment</option>
        <option value="city">City</option>
      </select>

      {/* Scale Slider */}
      <div className="flex items-center space-x-2">
        <label className="text-sm text-gray-600">Scale:</label>
        <input
          type="range"
          min="0.1"
          max="3"
          step="0.1"
          value={settings.modelScale}
          onChange={(e) => handleScaleChange(parseFloat(e.target.value))}
          className="w-24"
          title={`Scale: ${settings.modelScale.toFixed(1)}x`}
        />
        <span className="text-sm text-gray-700 w-10">
          {settings.modelScale.toFixed(1)}x
        </span>
      </div>

      {/* Reset Button */}
      <button
        onClick={resetSettings}
        className="p-2 rounded-lg bg-gray-200 text-gray-700 hover:bg-gray-300 transition-colors"
        title="Reset to defaults"
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} 
            d="M12.066 11.2a1 1 0 000 1.6l5.334 4A1 1 0 0019 16V8a1 1 0 00-1.6-.8l-5.333 4zM4.066 11.2a1 1 0 000 1.6l5.334 4A1 1 0 0011 16V8a1 1 0 00-1.6-.8l-5.334 4z" 
          />
        </svg>
      </button>
    </div>
  );
};

export default Controls;