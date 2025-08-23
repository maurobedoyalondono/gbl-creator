'use client';

import React, { useState, useCallback } from 'react';

interface ScaleSliderProps {
  value: number;
  onChange: (scale: number) => void;
  min?: number;
  max?: number;
  step?: number;
  className?: string;
  label?: string;
  disabled?: boolean;
  showPresets?: boolean;
}

const ScaleSlider: React.FC<ScaleSliderProps> = ({
  value,
  onChange,
  min = 0.1,
  max = 3.0,
  step = 0.1,
  className = '',
  label = 'Model Scale',
  disabled = false,
  showPresets = true
}) => {
  const [inputValue, setInputValue] = useState((value || 1).toString());

  // Scale presets for common use cases
  const scalePresets = [
    { name: 'Tiny', value: 0.25, icon: '🔍', description: 'Very small model' },
    { name: 'Small', value: 0.5, icon: '📱', description: 'Small, detailed view' },
    { name: 'Normal', value: 1.0, icon: '📐', description: 'Original size' },
    { name: 'Large', value: 1.5, icon: '🔍', description: 'Larger for detail' },
    { name: 'Huge', value: 2.0, icon: '🎯', description: 'Maximum detail view' }
  ];

  const handleSliderChange = (newValue: number) => {
    const clampedValue = Math.min(Math.max(newValue, min), max);
    onChange(clampedValue);
    setInputValue(clampedValue.toFixed(1));
  };

  const handleInputChange = (newValue: string) => {
    setInputValue(newValue);
    
    const numValue = parseFloat(newValue);
    if (!isNaN(numValue) && numValue >= min && numValue <= max) {
      onChange(numValue);
    }
  };

  const handleInputBlur = () => {
    const numValue = parseFloat(inputValue);
    if (isNaN(numValue) || numValue < min || numValue > max) {
      setInputValue(value.toFixed(1));
    } else {
      const clampedValue = Math.min(Math.max(numValue, min), max);
      onChange(clampedValue);
      setInputValue(clampedValue.toFixed(1));
    }
  };

  const handlePresetClick = (presetValue: number) => {
    onChange(presetValue);
    setInputValue(presetValue.toFixed(1));
  };

  const getScaleDescription = (scale: number) => {
    if (scale < 0.5) return 'Very small - good for overview';
    if (scale < 0.8) return 'Small - compact view';
    if (scale < 1.2) return 'Normal - original size';
    if (scale < 1.8) return 'Large - detailed view';
    return 'Very large - maximum detail';
  };

  const getScaleImpact = (scale: number) => {
    if (scale < 0.5) return { performance: 'Excellent', loading: 'Fast', detail: 'Low' };
    if (scale < 1.0) return { performance: 'Good', loading: 'Fast', detail: 'Medium' };
    if (scale < 1.5) return { performance: 'Good', loading: 'Medium', detail: 'High' };
    if (scale < 2.0) return { performance: 'Fair', loading: 'Slow', detail: 'High' };
    return { performance: 'Slow', loading: 'Slow', detail: 'Maximum' };
  };

  const formatPercentage = (scale: number) => {
    return Math.round(scale * 100);
  };

  const impact = getScaleImpact(value);

  return (
    <div className={className}>
      <div className="flex items-center justify-between mb-2">
        <label className="text-sm font-medium text-gray-700">
          {label}
        </label>
        <div className="flex items-center space-x-2">
          <span className="text-sm text-gray-500">
            {formatPercentage(value)}%
          </span>
          <div className="text-xs px-2 py-1 bg-gray-100 text-gray-600 rounded">
            {value.toFixed(1)}x
          </div>
        </div>
      </div>

      {/* Slider */}
      <div className="mb-4">
        <div className="relative">
          <input
            type="range"
            min={min}
            max={max}
            step={step}
            value={value}
            onChange={(e) => handleSliderChange(parseFloat(e.target.value))}
            disabled={disabled}
            className={`w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer slider ${
              disabled ? 'opacity-50 cursor-not-allowed' : ''
            }`}
          />
          
          {/* Scale markers */}
          <div className="flex justify-between text-xs text-gray-400 mt-1">
            <span>{min}x</span>
            <span>1.0x</span>
            <span>{max}x</span>
          </div>
        </div>
      </div>

      {/* Numeric Input */}
      <div className="mb-4">
        <div className="flex items-center space-x-2">
          <div className="flex-1">
            <input
              type="number"
              min={min}
              max={max}
              step={step}
              value={inputValue}
              onChange={(e) => handleInputChange(e.target.value)}
              onBlur={handleInputBlur}
              disabled={disabled}
              className={`w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
                disabled ? 'bg-gray-100 cursor-not-allowed' : ''
              }`}
              placeholder="1.0"
            />
          </div>
          <div className="text-sm text-gray-500 w-8">
            x
          </div>
        </div>
        
        {parseFloat(inputValue) !== value && (
          <p className="text-xs text-gray-500 mt-1">
            Press Enter or click outside to apply
          </p>
        )}
      </div>

      {/* Scale Description */}
      <div className="mb-4 p-3 bg-gray-50 rounded-lg">
        <div className="text-sm font-medium text-gray-900 mb-1">
          Current Scale: {getScaleDescription(value)}
        </div>
        <div className="grid grid-cols-3 gap-2 text-xs">
          <div>
            <span className="text-gray-600">Performance:</span>
            <span className={`ml-1 font-medium ${
              impact.performance === 'Excellent' ? 'text-green-600' :
              impact.performance === 'Good' ? 'text-blue-600' :
              impact.performance === 'Fair' ? 'text-yellow-600' : 'text-red-600'
            }`}>
              {impact.performance}
            </span>
          </div>
          <div>
            <span className="text-gray-600">Loading:</span>
            <span className={`ml-1 font-medium ${
              impact.loading === 'Fast' ? 'text-green-600' :
              impact.loading === 'Medium' ? 'text-yellow-600' : 'text-red-600'
            }`}>
              {impact.loading}
            </span>
          </div>
          <div>
            <span className="text-gray-600">Detail:</span>
            <span className={`ml-1 font-medium ${
              impact.detail === 'Maximum' || impact.detail === 'High' ? 'text-green-600' :
              impact.detail === 'Medium' ? 'text-yellow-600' : 'text-gray-600'
            }`}>
              {impact.detail}
            </span>
          </div>
        </div>
      </div>

      {/* Scale Presets */}
      {showPresets && (
        <div className="mb-4">
          <h4 className="text-sm font-medium text-gray-700 mb-2">
            Quick Presets
          </h4>
          <div className="grid grid-cols-5 gap-2">
            {scalePresets.map((preset) => (
              <button
                key={preset.name}
                onClick={() => handlePresetClick(preset.value)}
                disabled={disabled}
                className={`p-2 text-xs rounded-md border transition-colors ${
                  Math.abs(value - preset.value) < 0.05
                    ? 'border-blue-500 bg-blue-50 text-blue-700'
                    : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
                } ${
                  disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
                }`}
                title={preset.description}
              >
                <div className="text-base mb-1">{preset.icon}</div>
                <div className="font-medium">{preset.name}</div>
                <div className="text-gray-500">{preset.value}x</div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Scale Visualization */}
      <div className="mb-4">
        <h4 className="text-sm font-medium text-gray-700 mb-2">
          Size Preview
        </h4>
        <div className="flex items-end justify-center space-x-4 bg-gray-100 rounded-lg p-4 h-20">
          {/* Reference size */}
          <div className="text-center">
            <div className="w-8 h-8 bg-gray-400 rounded border-2 border-gray-500 mb-1"></div>
            <div className="text-xs text-gray-600">Original</div>
          </div>
          
          {/* Scaled size */}
          <div className="text-center">
            <div
              className="bg-blue-500 rounded border-2 border-blue-600 mb-1 transition-all duration-300"
              style={{
                width: `${Math.max(8 * value, 4)}px`,
                height: `${Math.max(8 * value, 4)}px`,
                maxWidth: '48px',
                maxHeight: '48px'
              }}
            ></div>
            <div className="text-xs text-blue-600 font-medium">Scaled</div>
          </div>
        </div>
      </div>

      {/* Usage Tips */}
      <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
        <div className="text-sm font-medium text-blue-900 mb-1">
          💡 Scale Tips
        </div>
        <ul className="text-xs text-blue-700 space-y-1">
          <li>• Smaller scales improve performance on mobile devices</li>
          <li>• Larger scales show more detail but may load slower</li>
          <li>• Use 1.0x for realistic size representation</li>
          <li>• Scale doesn't affect the final GLB file size</li>
        </ul>
      </div>

      <style jsx>{`
        .slider::-webkit-slider-thumb {
          appearance: none;
          height: 20px;
          width: 20px;
          border-radius: 50%;
          background: #3b82f6;
          cursor: pointer;
          border: 3px solid white;
          box-shadow: 0 2px 6px rgba(0, 0, 0, 0.2);
          transition: all 0.2s ease;
        }

        .slider::-webkit-slider-thumb:hover {
          transform: scale(1.1);
          background: #2563eb;
        }
        
        .slider::-moz-range-thumb {
          height: 20px;
          width: 20px;
          border-radius: 50%;
          background: #3b82f6;
          cursor: pointer;
          border: 3px solid white;
          box-shadow: 0 2px 6px rgba(0, 0, 0, 0.2);
          transition: all 0.2s ease;
        }

        .slider::-moz-range-thumb:hover {
          transform: scale(1.1);
          background: #2563eb;
        }

        .slider::-webkit-slider-track {
          background: linear-gradient(to right, 
            #ef4444 0%, 
            #f97316 25%, 
            #eab308 50%, 
            #22c55e 75%, 
            #3b82f6 100%
          );
          height: 8px;
          border-radius: 4px;
        }
      `}</style>
    </div>
  );
};

export default ScaleSlider;