'use client';

import React from 'react';
import { ModelMetadata, ProcessingStatus } from '@/types';

interface StatsProps {
  metadata?: ModelMetadata;
  processing?: ProcessingStatus | null;
  className?: string;
}

const Stats: React.FC<StatsProps> = ({
  metadata,
  processing,
  className = ''
}) => {
  const formatNumber = (num: number): string => {
    if (num >= 1000000) {
      return (num / 1000000).toFixed(1) + 'M';
    } else if (num >= 1000) {
      return (num / 1000).toFixed(1) + 'K';
    }
    return num.toString();
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const getComplexityLevel = (triangles: number): { level: string; color: string; description: string } => {
    if (triangles < 1000) {
      return {
        level: 'Low',
        color: 'text-green-600 bg-green-100',
        description: 'Simple geometry, fast loading'
      };
    } else if (triangles < 10000) {
      return {
        level: 'Medium',
        color: 'text-yellow-600 bg-yellow-100',
        description: 'Balanced detail and performance'
      };
    } else if (triangles < 50000) {
      return {
        level: 'High',
        color: 'text-orange-600 bg-orange-100',
        description: 'Detailed geometry, slower loading'
      };
    } else {
      return {
        level: 'Very High',
        color: 'text-red-600 bg-red-100',
        description: 'Very detailed, may impact performance'
      };
    }
  };

  const getProcessingStats = () => {
    if (!processing) return null;

    const stats = [];
    
    if (processing.status === 'processing') {
      stats.push({
        label: 'Current Step',
        value: processing.step || 'Processing...',
        icon: '⚡'
      });
      
      if (processing.progress) {
        stats.push({
          label: 'Progress',
          value: `${processing.progress}%`,
          icon: '📊'
        });
      }
    }

    if (processing.status === 'ready') {
      stats.push({
        label: 'Status',
        value: 'Ready',
        icon: '✅'
      });
    }

    if (processing.status === 'failed') {
      stats.push({
        label: 'Status',
        value: 'Failed',
        icon: '❌'
      });
    }

    const createdAt = new Date(processing.created_at);
    const now = new Date();
    const diffMs = now.getTime() - createdAt.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    
    stats.push({
      label: 'Started',
      value: diffMins < 1 ? 'Just now' : `${diffMins} min ago`,
      icon: '⏰'
    });

    return stats;
  };

  return (
    <div className={`p-6 ${className}`}>
      <h3 className="text-lg font-medium text-gray-900 mb-6">
        Model Statistics
      </h3>

      {/* Processing Status */}
      {processing && (
        <div className="mb-6">
          <h4 className="text-sm font-medium text-gray-900 mb-3">
            Processing Status
          </h4>
          <div className="bg-gray-50 rounded-lg p-4">
            <div className="grid grid-cols-1 gap-3">
              {getProcessingStats()?.map((stat, index) => (
                <div key={index} className="flex items-center justify-between">
                  <span className="text-sm text-gray-600 flex items-center">
                    <span className="mr-2">{stat.icon}</span>
                    {stat.label}
                  </span>
                  <span className="text-sm font-medium text-gray-900">
                    {stat.value}
                  </span>
                </div>
              ))}
            </div>
            
            {processing.message && (
              <div className="mt-3 pt-3 border-t border-gray-200">
                <p className="text-xs text-gray-500">
                  {processing.message}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Model Metadata */}
      {metadata ? (
        <div className="space-y-6">
          {/* Geometry Statistics */}
          <div>
            <h4 className="text-sm font-medium text-gray-900 mb-3">
              Geometry
            </h4>
            <div className="bg-gray-50 rounded-lg p-4">
              <div className="grid grid-cols-1 gap-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600 flex items-center">
                    <span className="mr-2">🔸</span>
                    Vertices
                  </span>
                  <span className="text-sm font-medium text-gray-900">
                    {formatNumber(metadata.vertices)}
                  </span>
                </div>
                
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600 flex items-center">
                    <span className="mr-2">📐</span>
                    Triangles
                  </span>
                  <span className="text-sm font-medium text-gray-900">
                    {formatNumber(metadata.triangles)}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600 flex items-center">
                    <span className="mr-2">⚡</span>
                    Complexity
                  </span>
                  <span className={`text-xs font-medium px-2 py-1 rounded-full ${getComplexityLevel(metadata.triangles).color}`}>
                    {getComplexityLevel(metadata.triangles).level}
                  </span>
                </div>
              </div>
              
              <div className="mt-3 pt-3 border-t border-gray-200">
                <p className="text-xs text-gray-500">
                  {getComplexityLevel(metadata.triangles).description}
                </p>
              </div>
            </div>
          </div>

          {/* File Information */}
          <div>
            <h4 className="text-sm font-medium text-gray-900 mb-3">
              File Information
            </h4>
            <div className="bg-gray-50 rounded-lg p-4">
              <div className="grid grid-cols-1 gap-3">
                {metadata.file_size !== undefined && (
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-600 flex items-center">
                      <span className="mr-2">💾</span>
                      File Size
                    </span>
                    <span className="text-sm font-medium text-gray-900">
                      {formatFileSize(metadata.file_size)}
                    </span>
                  </div>
                )}
                
                {metadata.texture_size && (
                  <>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-600 flex items-center">
                        <span className="mr-2">🖼️</span>
                        Texture Size
                      </span>
                      <span className="text-sm font-medium text-gray-900">
                        {metadata.texture_size[0]} × {metadata.texture_size[1]}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-600 flex items-center">
                        <span className="mr-2">📊</span>
                        Texture Memory
                      </span>
                      <span className="text-sm font-medium text-gray-900">
                        {formatFileSize(metadata.texture_size[0] * metadata.texture_size[1] * 4)}
                      </span>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Quality Assessment */}
          <div>
            <h4 className="text-sm font-medium text-gray-900 mb-3">
              Quality Assessment
            </h4>
            <div className="bg-gray-50 rounded-lg p-4">
              <div className="space-y-3">
                {/* Geometry Quality */}
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-xs text-gray-600">Geometry Detail</span>
                    <span className="text-xs font-medium text-gray-900">
                      {metadata.triangles > 10000 ? 'High' : metadata.triangles > 1000 ? 'Medium' : 'Basic'}
                    </span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-1.5">
                    <div
                      className="bg-blue-500 h-1.5 rounded-full"
                      style={{
                        width: `${Math.min((metadata.triangles / 50000) * 100, 100)}%`
                      }}
                    />
                  </div>
                </div>

                {/* Texture Quality */}
                {metadata.texture_size && (
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <span className="text-xs text-gray-600">Texture Resolution</span>
                      <span className="text-xs font-medium text-gray-900">
                        {Math.max(metadata.texture_size[0], metadata.texture_size[1]) >= 2048 ? 'High' : 
                         Math.max(metadata.texture_size[0], metadata.texture_size[1]) >= 1024 ? 'Medium' : 'Basic'}
                      </span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-1.5">
                      <div
                        className="bg-green-500 h-1.5 rounded-full"
                        style={{
                          width: `${Math.min((Math.max(metadata.texture_size[0], metadata.texture_size[1]) / 4096) * 100, 100)}%`
                        }}
                      />
                    </div>
                  </div>
                )}

                {/* File Optimization */}
                {metadata.file_size !== undefined && (
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <span className="text-xs text-gray-600">File Optimization</span>
                      <span className="text-xs font-medium text-gray-900">
                        {metadata.file_size < 5 * 1024 * 1024 ? 'Optimized' : 
                         metadata.file_size < 20 * 1024 * 1024 ? 'Good' : 'Large'}
                      </span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-1.5">
                      <div
                        className={`h-1.5 rounded-full ${
                          metadata.file_size < 5 * 1024 * 1024 ? 'bg-green-500' :
                          metadata.file_size < 20 * 1024 * 1024 ? 'bg-yellow-500' : 'bg-red-500'
                        }`}
                        style={{
                          width: `${100 - Math.min((metadata.file_size / (50 * 1024 * 1024)) * 100, 90)}%`
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Performance Recommendations */}
          <div>
            <h4 className="text-sm font-medium text-gray-900 mb-3">
              Performance Tips
            </h4>
            <div className="bg-blue-50 rounded-lg p-4">
              <div className="space-y-2">
                {metadata.triangles > 50000 && (
                  <div className="flex items-start">
                    <span className="text-blue-600 mr-2">⚠️</span>
                    <p className="text-xs text-blue-700">
                      High polygon count may impact performance on mobile devices
                    </p>
                  </div>
                )}
                
                {metadata.file_size && metadata.file_size > 20 * 1024 * 1024 && (
                  <div className="flex items-start">
                    <span className="text-blue-600 mr-2">📊</span>
                    <p className="text-xs text-blue-700">
                      Large file size may increase loading times
                    </p>
                  </div>
                )}
                
                {metadata.texture_size && Math.max(metadata.texture_size[0], metadata.texture_size[1]) > 2048 && (
                  <div className="flex items-start">
                    <span className="text-blue-600 mr-2">🖼️</span>
                    <p className="text-xs text-blue-700">
                      High-res textures may use more GPU memory
                    </p>
                  </div>
                )}
                
                {metadata.triangles < 1000 && (
                  <div className="flex items-start">
                    <span className="text-blue-600 mr-2">✨</span>
                    <p className="text-xs text-blue-700">
                      Optimized for fast loading and smooth performance
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* No Model Loaded State */
        <div className="text-center py-12">
          <div className="text-4xl mb-4">📊</div>
          <h4 className="text-lg font-medium text-gray-900 mb-2">
            No Model Statistics
          </h4>
          <p className="text-sm text-gray-500">
            {processing?.status === 'processing' 
              ? 'Model is being processed. Statistics will appear once ready.'
              : 'Load a 3D model to view detailed statistics and performance metrics.'
            }
          </p>
        </div>
      )}
    </div>
  );
};

export default Stats;