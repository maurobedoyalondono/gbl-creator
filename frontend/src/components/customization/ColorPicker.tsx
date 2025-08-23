'use client';

import React, { useState, useRef, useEffect } from 'react';

interface ColorPickerProps {
  value: string;
  onChange: (color: string) => void;
  className?: string;
  label?: string;
  disabled?: boolean;
}

const ColorPicker: React.FC<ColorPickerProps> = ({
  value,
  onChange,
  className = '',
  label = 'Background Color',
  disabled = false
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [inputValue, setInputValue] = useState(value);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Predefined color palette
  const colorPresets = [
    { name: 'White', value: '#ffffff', category: 'Light' },
    { name: 'Light Gray', value: '#f8fafc', category: 'Light' },
    { name: 'Warm White', value: '#fefbf7', category: 'Light' },
    { name: 'Cool White', value: '#f0f9ff', category: 'Light' },
    { name: 'Medium Gray', value: '#6b7280', category: 'Neutral' },
    { name: 'Blue Gray', value: '#64748b', category: 'Neutral' },
    { name: 'Warm Gray', value: '#78716c', category: 'Neutral' },
    { name: 'Cool Gray', value: '#6b7280', category: 'Neutral' },
    { name: 'Dark Gray', value: '#374151', category: 'Dark' },
    { name: 'Black', value: '#1f2937', category: 'Dark' },
    { name: 'Pure Black', value: '#000000', category: 'Dark' },
    { name: 'Navy', value: '#1e293b', category: 'Dark' },
    { name: 'Sky Blue', value: '#0ea5e9', category: 'Color' },
    { name: 'Emerald', value: '#10b981', category: 'Color' },
    { name: 'Purple', value: '#8b5cf6', category: 'Color' },
    { name: 'Pink', value: '#ec4899', category: 'Color' },
    { name: 'Orange', value: '#f97316', category: 'Color' },
    { name: 'Red', value: '#ef4444', category: 'Color' }
  ];

  const groupedPresets = colorPresets.reduce((acc, preset) => {
    if (!acc[preset.category]) {
      acc[preset.category] = [];
    }
    acc[preset.category].push(preset);
    return acc;
  }, {} as Record<string, typeof colorPresets>);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Update input value when prop value changes
  useEffect(() => {
    setInputValue(value);
  }, [value]);

  const handleColorSelect = (color: string) => {
    onChange(color);
    setInputValue(color);
    setIsOpen(false);
  };

  const handleInputChange = (newValue: string) => {
    setInputValue(newValue);
    
    // Validate hex color
    if (/^#[0-9A-F]{6}$/i.test(newValue) || /^#[0-9A-F]{3}$/i.test(newValue)) {
      onChange(newValue);
    }
  };

  const handleInputBlur = () => {
    // If invalid, revert to current value
    if (!/^#[0-9A-F]{6}$/i.test(inputValue) && !/^#[0-9A-F]{3}$/i.test(inputValue)) {
      setInputValue(value);
    }
  };

  const isValidColor = (color: string) => {
    return /^#[0-9A-F]{6}$/i.test(color) || /^#[0-9A-F]{3}$/i.test(color);
  };

  const getContrastColor = (hexColor: string) => {
    const r = parseInt(hexColor.substr(1, 2), 16);
    const g = parseInt(hexColor.substr(3, 2), 16);
    const b = parseInt(hexColor.substr(5, 2), 16);
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luminance > 0.5 ? '#000000' : '#ffffff';
  };

  return (
    <div className={`relative ${className}`} ref={dropdownRef}>
      <label className="block text-sm font-medium text-gray-700 mb-2">
        {label}
      </label>

      {/* Color Input */}
      <div className="flex items-center space-x-3">
        {/* Color Preview Button */}
        <button
          type="button"
          onClick={() => !disabled && setIsOpen(!isOpen)}
          disabled={disabled}
          className={`w-12 h-12 rounded-lg border-2 border-gray-300 shadow-sm transition-all hover:scale-105 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 ${
            disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
          }`}
          style={{
            backgroundColor: isValidColor(value) ? value : '#ffffff'
          }}
          title={`Current color: ${value}`}
        >
          {!isValidColor(value) && (
            <div className="flex items-center justify-center w-full h-full text-xs font-medium text-gray-500">
              ?
            </div>
          )}
        </button>

        {/* Text Input */}
        <div className="flex-1">
          <input
            type="text"
            value={inputValue}
            onChange={(e) => handleInputChange(e.target.value)}
            onBlur={handleInputBlur}
            disabled={disabled}
            placeholder="#ffffff"
            className={`w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
              disabled ? 'bg-gray-100 cursor-not-allowed' : ''
            } ${
              !isValidColor(inputValue) && inputValue !== '' ? 'border-red-300 focus:ring-red-500' : ''
            }`}
          />
          {!isValidColor(inputValue) && inputValue !== '' && (
            <p className="text-xs text-red-500 mt-1">
              Please enter a valid hex color (e.g., #ffffff)
            </p>
          )}
        </div>

        {/* Native Color Input (Hidden) */}
        <input
          type="color"
          value={isValidColor(value) ? value : '#ffffff'}
          onChange={(e) => handleColorSelect(e.target.value)}
          disabled={disabled}
          className="sr-only"
        />
      </div>

      {/* Color Palette Dropdown */}
      {isOpen && (
        <div className="absolute z-50 mt-2 w-80 bg-white rounded-lg shadow-xl border border-gray-200">
          <div className="p-4">
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-sm font-medium text-gray-900">
                Choose Color
              </h4>
              <button
                onClick={() => setIsOpen(false)}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Current Color Display */}
            <div className="mb-4 p-3 border border-gray-200 rounded-lg">
              <div className="flex items-center space-x-3">
                <div
                  className="w-8 h-8 rounded border border-gray-300"
                  style={{ backgroundColor: isValidColor(value) ? value : '#ffffff' }}
                />
                <div className="flex-1">
                  <div className="text-sm font-medium text-gray-900">Current Color</div>
                  <div className="text-xs text-gray-500 font-mono">{value}</div>
                </div>
              </div>
            </div>

            {/* Color Categories */}
            {Object.entries(groupedPresets).map(([category, colors]) => (
              <div key={category} className="mb-4">
                <h5 className="text-xs font-medium text-gray-700 mb-2 uppercase tracking-wide">
                  {category}
                </h5>
                <div className="grid grid-cols-6 gap-2">
                  {colors.map((preset) => (
                    <button
                      key={preset.value}
                      onClick={() => handleColorSelect(preset.value)}
                      className={`group relative w-10 h-10 rounded border-2 transition-all hover:scale-110 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-1 ${
                        value === preset.value ? 'border-blue-500 ring-2 ring-blue-200' : 'border-gray-300'
                      }`}
                      style={{ backgroundColor: preset.value }}
                      title={`${preset.name} (${preset.value})`}
                    >
                      {value === preset.value && (
                        <div
                          className="absolute inset-0 flex items-center justify-center text-sm"
                          style={{ color: getContrastColor(preset.value) }}
                        >
                          ✓
                        </div>
                      )}
                      
                      {/* Tooltip */}
                      <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-2 py-1 bg-gray-900 text-white text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-10">
                        {preset.name}
                        <div className="absolute top-full left-1/2 transform -translate-x-1/2 border-4 border-transparent border-t-gray-900"></div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ))}

            {/* Custom Color Section */}
            <div className="mt-4 pt-4 border-t border-gray-200">
              <h5 className="text-xs font-medium text-gray-700 mb-2 uppercase tracking-wide">
                Custom Color
              </h5>
              <div className="flex items-center space-x-2">
                <input
                  type="color"
                  value={isValidColor(value) ? value : '#ffffff'}
                  onChange={(e) => handleColorSelect(e.target.value)}
                  className="w-8 h-8 rounded border border-gray-300 cursor-pointer"
                />
                <span className="text-xs text-gray-500">
                  Use system color picker
                </span>
              </div>
            </div>

            {/* Usage Tips */}
            <div className="mt-4 pt-4 border-t border-gray-200">
              <h5 className="text-xs font-medium text-gray-700 mb-2">
                💡 Background Tips
              </h5>
              <div className="text-xs text-gray-600 space-y-1">
                <div>• Light colors highlight dark objects</div>
                <div>• Dark colors make light objects pop</div>
                <div>• Neutral grays work well universally</div>
                <div>• Avoid colors similar to your 3D model</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ColorPicker;