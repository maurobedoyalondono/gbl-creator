'use client';

import React, { useMemo } from 'react';
import { ImageFile, CoverageRecommendation } from '@/types';

interface RecommendationsProps {
  images: ImageFile[];
  className?: string;
}

const Recommendations: React.FC<RecommendationsProps> = ({ images, className = '' }) => {
  // Generate smart recommendations based on current images
  const recommendations = useMemo(() => {
    const recs: Array<CoverageRecommendation & { id: string; icon: string; actionable: boolean }> = [];

    // Analyze current state
    const uploadedCount = images.filter(img => img.status === 'uploaded').length;
    const totalCount = images.length;
    const hasErrors = images.some(img => img.status === 'error');

    // Basic count recommendations
    if (totalCount === 0) {
      recs.push({
        id: 'start-upload',
        priority: 'high',
        angle: 'general',
        description: 'Start by uploading your first photos of the subject',
        icon: '📸',
        actionable: true
      });
    } else if (totalCount < 8) {
      recs.push({
        id: 'more-photos',
        priority: 'high',
        angle: 'general',
        description: `Upload ${8 - totalCount} more photos (minimum 8 required for 3D reconstruction)`,
        icon: '📊',
        actionable: true
      });
    } else if (totalCount < 12) {
      recs.push({
        id: 'more-detail',
        priority: 'medium',
        angle: 'general',
        description: 'Add 4-8 more photos for higher quality reconstruction',
        icon: '✨',
        actionable: true
      });
    }

    // Error handling recommendations
    if (hasErrors) {
      recs.push({
        id: 'fix-errors',
        priority: 'high',
        angle: 'technical',
        description: 'Fix upload errors before generating your 3D model',
        icon: '⚠️',
        actionable: true
      });
    }

    // Coverage-based recommendations (simulated analysis)
    if (totalCount >= 2 && totalCount < 8) {
      const missingAngles = [
        'Take photos from the back and sides',
        'Include top-down and bottom-up views', 
        'Capture diagonal angles for better coverage'
      ];
      
      missingAngles.forEach((desc, index) => {
        recs.push({
          id: `coverage-${index}`,
          priority: 'high',
          angle: 'coverage',
          description: desc,
          icon: '🎯',
          actionable: true
        });
      });
    }

    // Quality recommendations
    if (totalCount >= 8) {
      recs.push({
        id: 'lighting-check',
        priority: 'medium',
        angle: 'quality',
        description: 'Ensure consistent lighting across all photos',
        icon: '💡',
        actionable: false
      });

      recs.push({
        id: 'focus-check',
        priority: 'medium',
        angle: 'quality',
        description: 'Verify all photos are sharp and in focus',
        icon: '🔍',
        actionable: false
      });
    }

    // Advanced recommendations for experienced users
    if (totalCount >= 12) {
      recs.push({
        id: 'overlap-check',
        priority: 'low',
        angle: 'advanced',
        description: 'Ensure 60-80% overlap between adjacent photos',
        icon: '🔗',
        actionable: false
      });

      recs.push({
        id: 'background-consistency',
        priority: 'low',
        angle: 'advanced',
        description: 'Use consistent background for better segmentation',
        icon: '🖼️',
        actionable: false
      });
    }

    // Processing readiness
    if (uploadedCount >= 8 && !hasErrors) {
      recs.push({
        id: 'ready-to-process',
        priority: 'high',
        angle: 'next-step',
        description: 'Your photos are ready for 3D model generation!',
        icon: '🚀',
        actionable: true
      });
    }

    return recs.slice(0, 6); // Limit to 6 most relevant recommendations
  }, [images]);

  const getPriorityConfig = (priority: string) => {
    switch (priority) {
      case 'high':
        return {
          bgColor: 'bg-red-50',
          borderColor: 'border-red-200',
          textColor: 'text-red-700',
          badgeColor: 'bg-red-100 text-red-800'
        };
      case 'medium':
        return {
          bgColor: 'bg-yellow-50',
          borderColor: 'border-yellow-200',
          textColor: 'text-yellow-700',
          badgeColor: 'bg-yellow-100 text-yellow-800'
        };
      case 'low':
        return {
          bgColor: 'bg-blue-50',
          borderColor: 'border-blue-200',
          textColor: 'text-blue-700',
          badgeColor: 'bg-blue-100 text-blue-800'
        };
      default:
        return {
          bgColor: 'bg-gray-50',
          borderColor: 'border-gray-200',
          textColor: 'text-gray-700',
          badgeColor: 'bg-gray-100 text-gray-800'
        };
    }
  };

  const getAngleCategory = (angle: string) => {
    switch (angle) {
      case 'general':
        return 'General';
      case 'coverage':
        return 'Coverage';
      case 'quality':
        return 'Quality';
      case 'technical':
        return 'Technical';
      case 'advanced':
        return 'Advanced';
      case 'next-step':
        return 'Ready';
      default:
        return 'Tip';
    }
  };

  // Group recommendations by priority
  const groupedRecs = useMemo(() => {
    return {
      high: recommendations.filter(r => r.priority === 'high'),
      medium: recommendations.filter(r => r.priority === 'medium'),
      low: recommendations.filter(r => r.priority === 'low')
    };
  }, [recommendations]);

  const overallScore = useMemo(() => {
    let score = 0;
    const maxScore = 100;

    // Base score from image count
    if (images.length >= 12) score += 40;
    else if (images.length >= 8) score += 30;
    else score += (images.length / 8) * 20;

    // Upload success rate
    const uploadedRatio = images.length > 0 ? images.filter(img => img.status === 'uploaded').length / images.length : 0;
    score += uploadedRatio * 30;

    // Quality factors (simulated)
    if (images.length >= 8) {
      score += 20; // Assume good coverage if 8+ images
    }

    // Bonus for optimal range
    if (images.length >= 10 && images.length <= 16) {
      score += 10;
    }

    return Math.min(Math.round(score), maxScore);
  }, [images]);

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-green-600';
    if (score >= 60) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getScoreBg = (score: number) => {
    if (score >= 80) return 'bg-green-100';
    if (score >= 60) return 'bg-yellow-100';
    return 'bg-red-100';
  };

  return (
    <div className={`p-6 ${className}`}>
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-lg font-medium text-gray-900">
          Smart Recommendations
        </h3>
        <div className={`px-3 py-1 rounded-full text-sm font-medium ${getScoreBg(overallScore)}`}>
          <span className={getScoreColor(overallScore)}>
            {overallScore}% Ready
          </span>
        </div>
      </div>

      {/* Overall Progress */}
      <div className="mb-6 p-4 bg-gray-50 rounded-lg">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium text-gray-700">
            Reconstruction Readiness
          </span>
          <span className={`text-lg font-bold ${getScoreColor(overallScore)}`}>
            {overallScore}%
          </span>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-3">
          <div
            className={`h-3 rounded-full transition-all duration-500 ${
              overallScore >= 80 ? 'bg-green-500' : 
              overallScore >= 60 ? 'bg-yellow-500' : 'bg-red-500'
            }`}
            style={{ width: `${overallScore}%` }}
          />
        </div>
        <div className="mt-2 text-xs text-gray-600">
          {overallScore >= 80 && "Excellent! Ready for high-quality reconstruction"}
          {overallScore >= 60 && overallScore < 80 && "Good foundation, follow recommendations for better results"}
          {overallScore < 60 && "Follow the recommendations below to improve reconstruction quality"}
        </div>
      </div>

      {/* High Priority Recommendations */}
      {groupedRecs.high.length > 0 && (
        <div className="mb-6">
          <h4 className="text-sm font-semibold text-red-700 mb-3 flex items-center">
            <span className="mr-2">🚨</span>
            Action Required ({groupedRecs.high.length})
          </h4>
          <div className="space-y-3">
            {groupedRecs.high.map((rec) => {
              const config = getPriorityConfig(rec.priority);
              return (
                <div
                  key={rec.id}
                  className={`p-4 rounded-lg border ${config.bgColor} ${config.borderColor}`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-start flex-1">
                      <span className="text-lg mr-3">{rec.icon}</span>
                      <div className="flex-1">
                        <div className="flex items-center mb-1">
                          <span className={`text-xs px-2 py-1 rounded-full font-medium mr-2 ${config.badgeColor}`}>
                            {getAngleCategory(rec.angle)}
                          </span>
                        </div>
                        <p className={`text-sm font-medium ${config.textColor}`}>
                          {rec.description}
                        </p>
                      </div>
                    </div>
                    {rec.actionable && (
                      <div className="ml-2">
                        <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Medium Priority Recommendations */}
      {groupedRecs.medium.length > 0 && (
        <div className="mb-6">
          <h4 className="text-sm font-semibold text-yellow-700 mb-3 flex items-center">
            <span className="mr-2">💡</span>
            Improvements ({groupedRecs.medium.length})
          </h4>
          <div className="space-y-3">
            {groupedRecs.medium.map((rec) => {
              const config = getPriorityConfig(rec.priority);
              return (
                <div
                  key={rec.id}
                  className={`p-3 rounded-lg border ${config.bgColor} ${config.borderColor}`}
                >
                  <div className="flex items-start">
                    <span className="text-lg mr-3">{rec.icon}</span>
                    <div className="flex-1">
                      <div className="flex items-center mb-1">
                        <span className={`text-xs px-2 py-1 rounded-full font-medium mr-2 ${config.badgeColor}`}>
                          {getAngleCategory(rec.angle)}
                        </span>
                      </div>
                      <p className={`text-sm ${config.textColor}`}>
                        {rec.description}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Low Priority Recommendations */}
      {groupedRecs.low.length > 0 && (
        <div className="mb-6">
          <h4 className="text-sm font-semibold text-blue-700 mb-3 flex items-center">
            <span className="mr-2">🎯</span>
            Advanced Tips ({groupedRecs.low.length})
          </h4>
          <div className="space-y-2">
            {groupedRecs.low.map((rec) => {
              const config = getPriorityConfig(rec.priority);
              return (
                <div
                  key={rec.id}
                  className={`p-3 rounded-lg border ${config.bgColor} ${config.borderColor}`}
                >
                  <div className="flex items-start">
                    <span className="text-base mr-3">{rec.icon}</span>
                    <div className="flex-1">
                      <p className={`text-sm ${config.textColor}`}>
                        {rec.description}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* No Recommendations State */}
      {recommendations.length === 0 && (
        <div className="text-center py-8">
          <div className="text-4xl mb-3">🎉</div>
          <h4 className="text-lg font-medium text-gray-900 mb-2">
            Perfect Setup!
          </h4>
          <p className="text-sm text-gray-600">
            Your photos are optimally configured for 3D reconstruction.
          </p>
        </div>
      )}

      {/* General Tips */}
      {images.length > 0 && (
        <div className="mt-6 pt-4 border-t border-gray-200">
          <h4 className="text-xs font-semibold text-gray-700 mb-3 uppercase tracking-wide">
            💡 Pro Tips for Better Results
          </h4>
          <div className="grid grid-cols-1 gap-2 text-xs text-gray-600">
            <div className="flex items-start">
              <span className="mr-2">•</span>
              <span>Move around the subject systematically, not randomly</span>
            </div>
            <div className="flex items-start">
              <span className="mr-2">•</span>
              <span>Keep the subject centered in each photo</span>
            </div>
            <div className="flex items-start">
              <span className="mr-2">•</span>
              <span>Avoid reflective surfaces and transparent materials</span>
            </div>
            <div className="flex items-start">
              <span className="mr-2">•</span>
              <span>Use consistent camera settings across all photos</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Recommendations;