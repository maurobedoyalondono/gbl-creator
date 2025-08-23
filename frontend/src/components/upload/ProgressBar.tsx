'use client';

import React from 'react';
import { ProgressBarProps } from '@/types';

const ProgressBar: React.FC<ProgressBarProps> = ({
  progress,
  status,
  showPercentage = true,
  animated = true,
  className = ''
}) => {
  // Ensure progress is between 0 and 100
  const normalizedProgress = Math.min(Math.max(progress, 0), 100);
  
  const getProgressColor = () => {
    if (normalizedProgress === 100) {
      return 'bg-green-500';
    } else if (normalizedProgress >= 75) {
      return 'bg-blue-500';
    } else if (normalizedProgress >= 50) {
      return 'bg-yellow-500';
    } else if (normalizedProgress >= 25) {
      return 'bg-orange-500';
    } else {
      return 'bg-red-500';
    }
  };

  const getProgressGradient = () => {
    if (normalizedProgress === 100) {
      return 'from-green-400 to-green-600';
    } else if (normalizedProgress >= 75) {
      return 'from-blue-400 to-blue-600';
    } else if (normalizedProgress >= 50) {
      return 'from-yellow-400 to-yellow-600';
    } else if (normalizedProgress >= 25) {
      return 'from-orange-400 to-orange-600';
    } else {
      return 'from-red-400 to-red-600';
    }
  };

  const getStatusIcon = () => {
    if (normalizedProgress === 100) {
      return (
        <svg className="h-5 w-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
        </svg>
      );
    } else if (animated && normalizedProgress > 0 && normalizedProgress < 100) {
      return (
        <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
      );
    } else {
      return (
        <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      );
    }
  };

  return (
    <div className={`bg-white rounded-lg border border-gray-200 shadow-sm ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between p-4 pb-2">
        <div className="flex items-center space-x-3">
          {getStatusIcon()}
          <div>
            <h3 className="text-sm font-medium text-gray-900">
              {normalizedProgress === 100 ? 'Complete' : 'Processing'}
            </h3>
            <p className="text-xs text-gray-500">
              {status || 'Working...'}
            </p>
          </div>
        </div>
        
        {showPercentage && (
          <div className="text-right">
            <div className="text-lg font-semibold text-gray-900">
              {normalizedProgress.toFixed(0)}%
            </div>
            <div className="text-xs text-gray-500">
              {normalizedProgress < 100 ? 'In Progress' : 'Done'}
            </div>
          </div>
        )}
      </div>

      {/* Progress Bar */}
      <div className="px-4 pb-4">
        <div className="relative">
          <div className="flex mb-2 items-center justify-between">
            <div className="text-xs font-medium text-gray-700">
              Progress
            </div>
            <div className="text-xs text-gray-500">
              {normalizedProgress}/100
            </div>
          </div>
          
          <div className="overflow-hidden h-3 mb-2 text-xs flex rounded-full bg-gray-200">
            <div
              className={`flex flex-col text-center whitespace-nowrap text-white justify-center bg-gradient-to-r ${getProgressGradient()} transition-all duration-500 ease-out relative overflow-hidden`}
              style={{ width: `${normalizedProgress}%` }}
            >
              {/* Animated shine effect */}
              {animated && normalizedProgress > 0 && normalizedProgress < 100 && (
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white to-transparent opacity-30 animate-pulse" 
                     style={{ 
                       animation: 'shine 2s ease-in-out infinite',
                       background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.4), transparent)'
                     }} 
                />
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Additional Progress Details */}
      {normalizedProgress > 0 && (
        <div className="px-4 pb-3 border-t border-gray-100">
          <div className="flex items-center justify-between text-xs text-gray-500 mt-2">
            <div className="flex items-center space-x-4">
              {normalizedProgress < 100 && (
                <>
                  <div className="flex items-center">
                    <div className="w-2 h-2 bg-blue-500 rounded-full mr-1 animate-pulse"></div>
                    Active
                  </div>
                  <div>
                    ETA: {normalizedProgress > 10 ? 
                      Math.ceil((100 - normalizedProgress) / 10) + ' min' : 
                      'Calculating...'
                    }
                  </div>
                </>
              )}
              
              {normalizedProgress === 100 && (
                <div className="flex items-center text-green-600">
                  <svg className="h-3 w-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  Task completed successfully
                </div>
              )}
            </div>
            
            <div className="text-right">
              {normalizedProgress < 100 && animated && (
                <div className="text-blue-600">
                  Processing...
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* CSS for shine animation */}
      <style jsx>{`
        @keyframes shine {
          0% {
            transform: translateX(-100%);
          }
          50% {
            transform: translateX(100%);
          }
          100% {
            transform: translateX(100%);
          }
        }
      `}</style>
    </div>
  );
};

export default ProgressBar;