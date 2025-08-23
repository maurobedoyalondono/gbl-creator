'use client';

import React, { useState } from 'react';
import { ModelSettings } from '@/types';

interface QualitySelectProps {
  value: ModelSettings['quality'];
  onChange: (quality: ModelSettings['quality']) => void;
  className?: string;
  label?: string;
  disabled?: boolean;
  showDetails?: boolean;
}

interface QualityOption {
  id: ModelSettings['quality'];
  name: string;
  description: string;
  icon: string;
  processingTime: string;
  fileSize: string;
  detail: string;
  recommended?: string;
  pros: string[];
  cons: string[];
}

const QualitySelect: React.FC<QualitySelectProps> = ({
  value,
  onChange,
  className = '',
  label = 'Quality Settings',
  disabled = false,
  showDetails = true
}) => {
  const [expanded, setExpanded] = useState(false);

  const qualityOptions: QualityOption[] = [
    {
      id: 'low',
      name: 'Fast Processing',
      description: 'Quick results with basic detail',
      icon: '⚡',
      processingTime: '2-5 minutes',
      fileSize: '1-5 MB',
      detail: 'Basic geometry',
      recommended: 'Testing & previews',
      pros: [
        'Fast processing time',
        'Small file size',
        'Good for mobile devices',
        'Quick iteration'
      ],
      cons: [
        'Lower detail level',
        'Basic textures',
        'Simplified geometry'
      ]
    },
    {
      id: 'medium',
      name: 'Balanced Quality',
      description: 'Good balance of quality and speed',
      icon: '⚖️',
      processingTime: '5-15 minutes',
      fileSize: '5-15 MB',
      detail: 'Medium detail',
      recommended: 'Most use cases',
      pros: [
        'Good quality/speed balance',
        'Reasonable file size',
        'Suitable for most applications',
        'Good texture quality'
      ],
      cons: [
        'Moderate processing time',
        'May miss fine details'
      ]
    },
    {
      id: 'high',
      name: 'High Detail',
      description: 'Maximum quality with fine details',
      icon: '💎',
      processingTime: '15-45 minutes',
      fileSize: '15-50 MB',
      detail: 'High detail',
      recommended: 'Professional use',
      pros: [
        'Maximum detail capture',
        'High-resolution textures',
        'Professional quality',
        'Fine feature preservation'
      ],
      cons: [
        'Long processing time',
        'Large file size',
        'May require more memory',
        'Slower loading times'
      ]
    }
  ];

  const getCurrentOption = () => {
    return qualityOptions.find(option => option.id === value) || qualityOptions[1];
  };

  const handleQualityChange = (newQuality: ModelSettings['quality']) => {
    onChange(newQuality);
  };

  const getQualityColor = (qualityId: ModelSettings['quality']) => {
    switch (qualityId) {
      case 'low':
        return {
          bg: 'bg-orange-50',
          border: 'border-orange-200',
          text: 'text-orange-700',
          button: 'bg-orange-100 hover:bg-orange-200',
          selected: 'bg-orange-500 text-white'
        };
      case 'medium':
        return {
          bg: 'bg-blue-50',
          border: 'border-blue-200',
          text: 'text-blue-700',
          button: 'bg-blue-100 hover:bg-blue-200',
          selected: 'bg-blue-500 text-white'
        };
      case 'high':
        return {
          bg: 'bg-purple-50',
          border: 'border-purple-200',
          text: 'text-purple-700',
          button: 'bg-purple-100 hover:bg-purple-200',
          selected: 'bg-purple-500 text-white'
        };
      default:
        return {
          bg: 'bg-gray-50',
          border: 'border-gray-200',
          text: 'text-gray-700',
          button: 'bg-gray-100 hover:bg-gray-200',
          selected: 'bg-gray-500 text-white'
        };
    }
  };

  const currentOption = getCurrentOption();

  return (
    <div className={className}>
      <div className="flex items-center justify-between mb-3">
        <label className="text-sm font-medium text-gray-700">
          {label}
        </label>
        <button
          onClick={() => setExpanded(!expanded)}
          className="text-sm text-gray-500 hover:text-gray-700 transition-colors"
        >
          {expanded ? 'Less info' : 'More info'}
        </button>
      </div>

      {/* Quality Selection */}
      <div className="space-y-2 mb-4">
        {qualityOptions.map((option) => {
          const colors = getQualityColor(option.id);
          const isSelected = value === option.id;

          return (
            <div
              key={option.id}
              className={`relative border-2 rounded-lg transition-all cursor-pointer ${
                isSelected
                  ? `${colors.border} ${colors.bg} ring-2 ring-blue-200`
                  : `border-gray-200 bg-white hover:${colors.bg} hover:${colors.border}`
              } ${
                disabled ? 'opacity-50 cursor-not-allowed' : ''
              }`}
              onClick={() => !disabled && handleQualityChange(option.id)}
            >
              <div className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center text-xl ${
                      isSelected ? colors.selected : colors.button
                    }`}>
                      {isSelected ? '✓' : option.icon}
                    </div>
                    
                    <div className="flex-1">
                      <div className="flex items-center space-x-2">
                        <h3 className={`text-sm font-medium ${
                          isSelected ? colors.text : 'text-gray-900'
                        }`}>
                          {option.name}
                        </h3>
                        {option.recommended && (
                          <span className="text-xs px-2 py-1 bg-green-100 text-green-700 rounded-full font-medium">
                            Recommended
                          </span>
                        )}
                      </div>
                      <p className={`text-xs mt-1 ${
                        isSelected ? colors.text : 'text-gray-600'
                      }`}>
                        {option.description}
                      </p>
                    </div>
                  </div>

                  {/* Quick Stats */}
                  <div className="text-right">
                    <div className={`text-xs font-medium ${
                      isSelected ? colors.text : 'text-gray-700'
                    }`}>
                      {option.processingTime}
                    </div>
                    <div className={`text-xs ${
                      isSelected ? colors.text : 'text-gray-500'
                    }`}>
                      {option.fileSize}
                    </div>
                  </div>
                </div>

                {/* Expanded Details */}
                {expanded && (
                  <div className="mt-4 pt-4 border-t border-gray-200 grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Pros */}
                    <div>
                      <h4 className={`text-xs font-medium mb-2 ${colors.text}`}>
                        ✅ Advantages
                      </h4>
                      <ul className="space-y-1">
                        {option.pros.map((pro, index) => (
                          <li key={index} className={`text-xs ${colors.text} opacity-80`}>
                            • {pro}
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Cons */}
                    <div>
                      <h4 className={`text-xs font-medium mb-2 ${colors.text}`}>
                        ⚠️ Considerations
                      </h4>
                      <ul className="space-y-1">
                        {option.cons.map((con, index) => (
                          <li key={index} className={`text-xs ${colors.text} opacity-80`}>
                            • {con}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Current Selection Summary */}
      {showDetails && (
        <div className={`p-4 rounded-lg border ${getQualityColor(value).bg} ${getQualityColor(value).border}`}>
          <div className="flex items-center justify-between mb-3">
            <h4 className={`text-sm font-medium ${getQualityColor(value).text}`}>
              Selected: {currentOption.name}
            </h4>
            <span className={`text-lg ${getQualityColor(value).text}`}>
              {currentOption.icon}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-4 text-xs">
            <div>
              <span className={`block font-medium ${getQualityColor(value).text}`}>
                Processing Time
              </span>
              <span className={`${getQualityColor(value).text} opacity-80`}>
                {currentOption.processingTime}
              </span>
            </div>
            <div>
              <span className={`block font-medium ${getQualityColor(value).text}`}>
                File Size
              </span>
              <span className={`${getQualityColor(value).text} opacity-80`}>
                {currentOption.fileSize}
              </span>
            </div>
            <div>
              <span className={`block font-medium ${getQualityColor(value).text}`}>
                Detail Level
              </span>
              <span className={`${getQualityColor(value).text} opacity-80`}>
                {currentOption.detail}
              </span>
            </div>
          </div>

          {currentOption.recommended && (
            <div className="mt-3 pt-3 border-t border-current border-opacity-20">
              <p className={`text-xs ${getQualityColor(value).text} opacity-80`}>
                💡 Best for: {currentOption.recommended}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Usage Guidelines */}
      <div className="mt-4 p-3 bg-gray-50 border border-gray-200 rounded-lg">
        <h4 className="text-sm font-medium text-gray-900 mb-2">
          💡 Quality Guidelines
        </h4>
        <div className="space-y-1 text-xs text-gray-600">
          <div>• <strong>Fast:</strong> Great for testing and quick iterations</div>
          <div>• <strong>Balanced:</strong> Best choice for most projects</div>
          <div>• <strong>High Detail:</strong> Use when quality is critical</div>
          <div>• Higher quality = longer processing time and larger files</div>
          <div>• You can always reprocess with different quality settings</div>
        </div>
      </div>

      {/* Performance Impact Visualization */}
      <div className="mt-4">
        <h4 className="text-sm font-medium text-gray-700 mb-3">
          Impact Comparison
        </h4>
        <div className="space-y-2">
          {['Processing Speed', 'File Size', 'Detail Level'].map((metric) => (
            <div key={metric} className="flex items-center justify-between text-xs">
              <span className="text-gray-600 w-24">{metric}</span>
              <div className="flex-1 mx-3">
                <div className="flex space-x-1">
                  {qualityOptions.map((option) => {
                    let level = 0;
                    if (metric === 'Processing Speed') {
                      level = option.id === 'low' ? 3 : option.id === 'medium' ? 2 : 1;
                    } else if (metric === 'File Size') {
                      level = option.id === 'low' ? 1 : option.id === 'medium' ? 2 : 3;
                    } else if (metric === 'Detail Level') {
                      level = option.id === 'low' ? 1 : option.id === 'medium' ? 2 : 3;
                    }

                    return (
                      <div
                        key={option.id}
                        className={`flex-1 h-2 rounded ${
                          value === option.id ? 'bg-blue-500' : 'bg-gray-200'
                        }`}
                        style={{
                          opacity: value === option.id ? 1 : level / 3
                        }}
                      />
                    );
                  })}
                </div>
              </div>
              <div className="flex space-x-1 text-xs">
                <span className="w-8 text-orange-600">Low</span>
                <span className="w-8 text-blue-600">Med</span>
                <span className="w-8 text-purple-600">High</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default QualitySelect;