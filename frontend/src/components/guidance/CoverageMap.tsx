'use client';

import React, { useMemo } from 'react';
import { ImageFile } from '@/types';

interface CoverageMapProps {
  images: ImageFile[];
  className?: string;
}

interface CoverageAngle {
  id: string;
  name: string;
  description: string;
  position: { x: number; y: number };
  covered: boolean;
  priority: 'high' | 'medium' | 'low';
  angle: number; // 0-360 degrees
}

const CoverageMap: React.FC<CoverageMapProps> = ({ images, className = '' }) => {
  // Define standard photogrammetry angles
  const coverageAngles: CoverageAngle[] = useMemo(() => [
    { id: 'front', name: 'Front', description: 'Direct front view', position: { x: 50, y: 50 }, covered: false, priority: 'high', angle: 0 },
    { id: 'back', name: 'Back', description: 'Direct back view', position: { x: 50, y: 10 }, covered: false, priority: 'high', angle: 180 },
    { id: 'left', name: 'Left', description: 'Left side view', position: { x: 15, y: 50 }, covered: false, priority: 'high', angle: 270 },
    { id: 'right', name: 'Right', description: 'Right side view', position: { x: 85, y: 50 }, covered: false, priority: 'high', angle: 90 },
    { id: 'front-left', name: 'Front-Left', description: 'Front-left angle', position: { x: 25, y: 65 }, covered: false, priority: 'medium', angle: 315 },
    { id: 'front-right', name: 'Front-Right', description: 'Front-right angle', position: { x: 75, y: 65 }, covered: false, priority: 'medium', angle: 45 },
    { id: 'back-left', name: 'Back-Left', description: 'Back-left angle', position: { x: 25, y: 25 }, covered: false, priority: 'medium', angle: 225 },
    { id: 'back-right', name: 'Back-Right', description: 'Back-right angle', position: { x: 75, y: 25 }, covered: false, priority: 'medium', angle: 135 },
    { id: 'top', name: 'Top', description: 'Top-down view', position: { x: 50, y: 30 }, covered: false, priority: 'medium', angle: -90 },
    { id: 'bottom', name: 'Bottom', description: 'Bottom-up view', position: { x: 50, y: 80 }, covered: false, priority: 'low', angle: 90 },
    { id: 'top-front', name: 'Top-Front', description: 'Elevated front view', position: { x: 50, y: 40 }, covered: false, priority: 'medium', angle: 30 },
    { id: 'top-back', name: 'Top-Back', description: 'Elevated back view', position: { x: 50, y: 20 }, covered: false, priority: 'low', angle: 150 }
  ], []);

  // Simulate coverage analysis based on uploaded images
  // In a real implementation, this would analyze image EXIF data, 
  // or use computer vision to determine camera angles
  const analyzedAngles = useMemo(() => {
    if (!images || images.length === 0) return coverageAngles;

    // Simple simulation: mark some angles as covered based on number of images
    return coverageAngles.map((angle, index) => ({
      ...angle,
      covered: index < images.length * 0.6 // Simulate 60% coverage
    }));
  }, [images, coverageAngles]);

  const getCoverageStats = () => {
    const total = analyzedAngles.length;
    const covered = analyzedAngles.filter(angle => angle.covered).length;
    const highPriorityCovered = analyzedAngles.filter(angle => angle.priority === 'high' && angle.covered).length;
    const highPriorityTotal = analyzedAngles.filter(angle => angle.priority === 'high').length;

    return {
      total,
      covered,
      percentage: Math.round((covered / total) * 100),
      highPriorityCovered,
      highPriorityTotal,
      highPriorityPercentage: Math.round((highPriorityCovered / highPriorityTotal) * 100)
    };
  };

  const stats = getCoverageStats();

  const getAngleColor = (angle: CoverageAngle) => {
    if (angle.covered) {
      return 'bg-green-500 border-green-600 text-white';
    } else {
      switch (angle.priority) {
        case 'high':
          return 'bg-red-100 border-red-300 text-red-700';
        case 'medium':
          return 'bg-yellow-100 border-yellow-300 text-yellow-700';
        case 'low':
          return 'bg-gray-100 border-gray-300 text-gray-600';
        default:
          return 'bg-gray-100 border-gray-300 text-gray-600';
      }
    }
  };

  const getPriorityIcon = (priority: string) => {
    switch (priority) {
      case 'high':
        return '🔴';
      case 'medium':
        return '🟡';
      case 'low':
        return '⚪';
      default:
        return '⚪';
    }
  };

  return (
    <div className={`p-6 ${className}`}>
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-lg font-medium text-gray-900">
          Coverage Map
        </h3>
        <div className="text-sm text-gray-500">
          {stats.covered}/{stats.total} angles
        </div>
      </div>

      {/* Coverage Statistics */}
      <div className="mb-6 grid grid-cols-2 gap-4">
        <div className="bg-gray-50 rounded-lg p-3">
          <div className="text-sm text-gray-600">Overall Coverage</div>
          <div className="text-xl font-semibold text-gray-900">
            {stats.percentage}%
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2 mt-1">
            <div
              className="bg-blue-500 h-2 rounded-full transition-all duration-500"
              style={{ width: `${stats.percentage}%` }}
            />
          </div>
        </div>

        <div className="bg-gray-50 rounded-lg p-3">
          <div className="text-sm text-gray-600">Key Angles</div>
          <div className="text-xl font-semibold text-gray-900">
            {stats.highPriorityPercentage}%
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2 mt-1">
            <div
              className="bg-red-500 h-2 rounded-full transition-all duration-500"
              style={{ width: `${stats.highPriorityPercentage}%` }}
            />
          </div>
        </div>
      </div>

      {/* 3D Coverage Visualization */}
      <div className="mb-6">
        <h4 className="text-sm font-medium text-gray-900 mb-3">
          Angle Coverage Map
        </h4>
        
        {/* Top-down view representation */}
        <div className="relative bg-gray-100 rounded-lg h-64 border-2 border-dashed border-gray-300 overflow-hidden">
          {/* Center object representation */}
          <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-12 h-12 bg-blue-200 border-2 border-blue-400 rounded-lg flex items-center justify-center">
            <span className="text-xs font-medium text-blue-700">Object</span>
          </div>

          {/* Coverage angle indicators */}
          {analyzedAngles.map((angle) => (
            <div
              key={angle.id}
              className={`absolute w-8 h-8 rounded-full border-2 flex items-center justify-center text-xs font-medium transform -translate-x-1/2 -translate-y-1/2 cursor-pointer transition-all hover:scale-110 ${getAngleColor(angle)}`}
              style={{
                left: `${angle.position.x}%`,
                top: `${angle.position.y}%`
              }}
              title={`${angle.name} - ${angle.description} ${angle.covered ? '(Covered)' : '(Missing)'}`}
            >
              {angle.covered ? '✓' : getPriorityIcon(angle.priority)}
            </div>
          ))}

          {/* Directional labels */}
          <div className="absolute top-2 left-1/2 transform -translate-x-1/2 text-xs font-medium text-gray-600">
            Back
          </div>
          <div className="absolute bottom-2 left-1/2 transform -translate-x-1/2 text-xs font-medium text-gray-600">
            Front
          </div>
          <div className="absolute top-1/2 left-2 transform -translate-y-1/2 text-xs font-medium text-gray-600">
            Left
          </div>
          <div className="absolute top-1/2 right-2 transform -translate-y-1/2 text-xs font-medium text-gray-600">
            Right
          </div>
        </div>
      </div>

      {/* Missing Angles List */}
      <div className="mb-6">
        <h4 className="text-sm font-medium text-gray-900 mb-3">
          Missing Key Angles
        </h4>
        
        <div className="space-y-2 max-h-32 overflow-y-auto">
          {analyzedAngles
            .filter(angle => !angle.covered && angle.priority === 'high')
            .map((angle) => (
              <div key={angle.id} className="flex items-center justify-between bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                <div className="flex items-center">
                  <span className="text-red-600 mr-2">🔴</span>
                  <div>
                    <div className="text-sm font-medium text-red-900">
                      {angle.name}
                    </div>
                    <div className="text-xs text-red-600">
                      {angle.description}
                    </div>
                  </div>
                </div>
                <div className="text-xs font-medium text-red-700 bg-red-200 px-2 py-1 rounded">
                  Required
                </div>
              </div>
            ))}

          {analyzedAngles
            .filter(angle => !angle.covered && angle.priority === 'medium')
            .slice(0, 3) // Show only first 3 medium priority
            .map((angle) => (
              <div key={angle.id} className="flex items-center justify-between bg-yellow-50 border border-yellow-200 rounded-lg px-3 py-2">
                <div className="flex items-center">
                  <span className="text-yellow-600 mr-2">🟡</span>
                  <div>
                    <div className="text-sm font-medium text-yellow-900">
                      {angle.name}
                    </div>
                    <div className="text-xs text-yellow-600">
                      {angle.description}
                    </div>
                  </div>
                </div>
                <div className="text-xs font-medium text-yellow-700 bg-yellow-200 px-2 py-1 rounded">
                  Recommended
                </div>
              </div>
            ))}

          {analyzedAngles.filter(angle => !angle.covered && angle.priority === 'high').length === 0 && (
            <div className="text-center py-4 text-green-600">
              <div className="text-2xl mb-2">✅</div>
              <div className="text-sm font-medium">All key angles covered!</div>
              <div className="text-xs">Your model should reconstruct well</div>
            </div>
          )}
        </div>
      </div>

      {/* Legend */}
      <div>
        <h4 className="text-sm font-medium text-gray-900 mb-3">
          Legend
        </h4>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="flex items-center">
            <div className="w-4 h-4 bg-green-500 rounded-full mr-2 border border-green-600"></div>
            <span>Covered</span>
          </div>
          <div className="flex items-center">
            <span className="mr-2">🔴</span>
            <span>High Priority</span>
          </div>
          <div className="flex items-center">
            <span className="mr-2">🟡</span>
            <span>Medium Priority</span>
          </div>
          <div className="flex items-center">
            <span className="mr-2">⚪</span>
            <span>Low Priority</span>
          </div>
        </div>
      </div>

      {/* Tips */}
      {stats.percentage < 80 && (
        <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
          <div className="text-sm font-medium text-blue-900 mb-1">
            💡 Coverage Tips
          </div>
          <ul className="text-xs text-blue-700 space-y-1">
            <li>• Focus on high-priority angles (red indicators) first</li>
            <li>• Ensure good lighting for all angles</li>
            <li>• Take multiple shots from slightly different positions</li>
            <li>• Include top and bottom views for complete coverage</li>
          </ul>
        </div>
      )}
    </div>
  );
};

export default CoverageMap;