'use client';

import React, { useState } from 'react';
import UploadZone from '@/components/upload/UploadZone';
import FileList from '@/components/upload/FileList';
import ProgressBar from '@/components/upload/ProgressBar';
import Controls from '@/components/viewer/Controls';
import Stats from '@/components/viewer/Stats';
import CoverageMap from '@/components/guidance/CoverageMap';
import Recommendations from '@/components/guidance/Recommendations';
import ColorPicker from '@/components/customization/ColorPicker';
import ScaleSlider from '@/components/customization/ScaleSlider';
import QualitySelect from '@/components/customization/QualitySelect';
import ModelViewer from '@/components/viewer/ModelViewer';
import ProjectManager from '@/components/projects/ProjectManager';
import { useModelStore } from '@/stores/modelStore';
import { useWebSocket, useModelProcessing } from '@/hooks/useWebSocket';
import { useToast } from '@/hooks/useToast';

export default function Home() {
  const [activeTab, setActiveTab] = useState<'upload' | 'customize' | 'guidance'>('upload');
  const { showSuccess, showError, showWarning } = useToast();
  const { 
    currentProject, 
    uploadProgress,
    isLoading,
    error,
    selectedModel,
    viewerSettings,
    updateViewerSettings,
    modelStats
  } = useModelStore();
  
  // Derive state from currentProject
  const uploadedImages = currentProject?.images || [];
  const currentModel = currentProject?.models?.find(m => m.id === selectedModel);
  const isProcessing = isLoading;
  const processingProgress = uploadProgress[0]?.progress || 0;
  
  // Convert ImageMetadata to ImageFile format for FileList component
  const uploadedFiles = uploadedImages.map(img => {
    // Extract relative path from thumbnail_path if it exists
    let thumbnailUrl = '';
    if (img.thumbnail_path) {
      // thumbnail_path is like "/path/to/uploads/project_id/thumbnails/thumb_xxx.jpg"
      // We need to extract the relative path after uploads/
      const pathParts = img.thumbnail_path.split('/uploads/');
      if (pathParts.length > 1) {
        // Remove /api from the URL since uploads are mounted at root
        const baseUrl = process.env.NEXT_PUBLIC_API_URL?.replace('/api', '') || 'http://localhost:8000';
        thumbnailUrl = `${baseUrl}/uploads/${pathParts[1]}`;
      } else {
        // Fallback: try to construct from project ID and file ID
        const projectId = currentProject?.id;
        if (projectId) {
          thumbnailUrl = `${process.env.NEXT_PUBLIC_API_URL}/uploads/${projectId}/thumbnails/thumb_${img.id}.jpg`;
        }
      }
    }
    
    return {
      id: img.id,
      file: new File([], img.filename), // Placeholder file object
      preview: thumbnailUrl,
      status: 'uploaded' as const,
      progress: 100,
      error: undefined
    };
  });
  
  // Initialize WebSocket connection
  useWebSocket();
  
  // Use model processing hook to listen for updates
  const { processingStatus } = useModelProcessing();
  
  // Update model status when we receive WebSocket events
  React.useEffect(() => {
    if (processingStatus?.model_id && (processingStatus?.status === 'completed' || processingStatus?.model_url || processingStatus?.glb_url)) {
      // Update the model status in the store
      const store = useModelStore.getState();
      // The URL from WebSocket is like "/api/model/{id}/download"
      // We need to store just "/model/{id}/download" without the /api prefix
      let glbUrl = processingStatus.model_url || processingStatus.glb_url;
      if (glbUrl && glbUrl.startsWith('/api/')) {
        glbUrl = glbUrl.substring(4); // Remove '/api' prefix
      }
      store.updateModelStatus(processingStatus.model_id, {
        status: 'completed',
        progress: 1.0,
        message: 'Model ready',
        glb_url: glbUrl
      });
      
      // Auto-select the completed model
      store.setSelectedModel(processingStatus.model_id);
    }
  }, [processingStatus]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800">
      {/* Header */}
      <header className="bg-white dark:bg-gray-800 shadow-sm border-b border-gray-200 dark:border-gray-700">
        <div className="px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center">
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
                GLB Creator
              </h1>
              <span className="ml-3 text-sm text-gray-500 dark:text-gray-400">
                Convert images to 3D models
              </span>
            </div>
            <div className="flex items-center space-x-4">
              {currentModel && (
                <button
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center space-x-2"
                  onClick={() => {
                    // Download GLB file
                    if (currentModel.glbUrl) {
                      const a = document.createElement('a');
                      a.href = currentModel.glbUrl;
                      a.download = `model-${currentModel.id}.glb`;
                      a.click();
                    }
                  }}
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                  </svg>
                  <span>Export GLB</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Left Panel - Controls */}
          <div className="lg:col-span-1 space-y-6">
            
            {/* Project Manager - Always visible */}
            <ProjectManager />
            
            {/* Tab Navigation */}
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-1">
              <div className="flex space-x-1">
                {(['upload', 'customize', 'guidance'] as const).map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={`flex-1 px-4 py-2 rounded-md font-medium transition-colors ${
                      activeTab === tab
                        ? 'bg-blue-600 text-white'
                        : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700'
                    }`}
                  >
                    {tab.charAt(0).toUpperCase() + tab.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            {/* Tab Content */}
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6">
              {activeTab === 'upload' && (
                <div className="space-y-6">
                  {!currentProject ? (
                    <div className="text-center py-8">
                      <svg className="w-12 h-12 mx-auto mb-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                      <p className="text-gray-600 dark:text-gray-400 mb-2">No project selected</p>
                      <p className="text-sm text-gray-500 dark:text-gray-500">Create or select a project to start uploading images</p>
                    </div>
                  ) : (
                    <>
                      <UploadZone />
                      {uploadedFiles.length > 0 && (
                    <>
                      <FileList 
                        images={uploadedFiles} 
                        onRemove={(id) => {
                          // Remove file from current project
                          const store = useModelStore.getState();
                          if (store.currentProject) {
                            const updatedImages = store.currentProject.images.filter(img => img.id !== id);
                            store.updateProject(store.currentProject.id, { images: updatedImages });
                          }
                        }}
                        onClear={() => {
                          // Clear all files from current project
                          const store = useModelStore.getState();
                          if (store.currentProject) {
                            store.updateProject(store.currentProject.id, { images: [] });
                          }
                        }}
                      />
                      
                      {/* Generate Model Button */}
                      {!isProcessing && uploadedFiles.length > 0 && currentProject && (
                        <button
                          onClick={async () => {
                            // Generate 3D model from uploaded images
                            const store = useModelStore.getState();
                            const projectId = store.currentProject?.id;
                            
                            if (!projectId) {
                              showWarning('No Project Selected', 'Please create or select a project first');
                              return;
                            }
                            
                            try {
                              console.log('Generating model for project:', projectId);
                              showSuccess('Model Generation Started', 'Your 3D model is being generated...');
                              await store.generateModel(projectId);
                            } catch (error) {
                              console.error('Failed to generate model:', error);
                              showError('Generation Failed', (error as any).message || 'Failed to generate model');
                            }
                          }}
                          className="w-full px-4 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white font-semibold rounded-lg hover:from-blue-700 hover:to-purple-700 transition-all transform hover:scale-105 shadow-lg"
                        >
                          <div className="flex items-center justify-center space-x-2">
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z" />
                            </svg>
                            <span>Generate 3D Model</span>
                          </div>
                        </button>
                      )}
                      
                      {isProcessing && <ProgressBar progress={processingProgress} />}
                    </>
                  )}
                    </>
                  )}
                </div>
              )}

              {activeTab === 'customize' && (
                <div className="space-y-6">
                  <ColorPicker />
                  <ScaleSlider />
                  <QualitySelect />
                </div>
              )}

              {activeTab === 'guidance' && (
                <div className="space-y-6">
                  <CoverageMap />
                  <Recommendations />
                </div>
              )}
            </div>

            {/* Error Display */}
            {error && (
              <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4">
                <div className="flex items-start">
                  <svg className="w-5 h-5 text-red-600 dark:text-red-400 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <div className="ml-3 flex-1">
                    <p className="text-sm text-red-700 dark:text-red-300">{error}</p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right Panel - 3D Viewer and Stats */}
          <div className="lg:col-span-2 space-y-6">
            
            {/* 3D Viewer */}
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">3D Preview</h2>
                <Controls 
                  settings={viewerSettings}
                  onChange={updateViewerSettings}
                />
              </div>
              <div className="aspect-[4/3] rounded-lg overflow-hidden">
                <ModelViewer />
              </div>
            </div>

            {/* Model Stats */}
            {currentModel && (
              <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6">
                <Stats metadata={modelStats} />
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Processing Overlay */}
      {isProcessing && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-800 rounded-lg p-8 shadow-2xl max-w-md w-full mx-4">
            <div className="text-center">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-100 dark:bg-blue-900/30 rounded-full mb-4">
                <svg className="w-8 h-8 text-blue-600 dark:text-blue-400 animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                Generating 3D Model
              </h3>
              <p className="text-gray-600 dark:text-gray-400 mb-4">
                Processing your images...
              </p>
              <ProgressBar progress={processingProgress} />
              <p className="text-sm text-gray-500 dark:text-gray-500 mt-4">
                {processingProgress}% complete
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}