/**
 * Zustand store for model state management
 */

import { create } from 'zustand'
import { subscribeWithSelector } from 'zustand/middleware'
import { immer } from 'zustand/middleware/immer'
import { persist } from 'zustand/middleware'
import { apiClient, ImageMetadata, ModelStatus, GuidanceResponse } from '../lib/api'

// Types
export interface ModelSettings {
  quality: 'low' | 'medium' | 'high' | 'ultra'
  backgroundColor: string
  scaleFactor: number
  enableDracoCompression: boolean
  textureSize: number
}

export interface UploadProgress {
  fileId: string
  filename: string
  progress: number
  status: 'pending' | 'uploading' | 'completed' | 'failed'
  error?: string
}

export interface Project {
  id: string
  name: string
  description?: string
  images: ImageMetadata[]
  models: ModelStatus[]
  guidance?: GuidanceResponse
  settings: ModelSettings
  createdAt: string
  updatedAt: string
}

interface ModelStore {
  // Current state
  currentProject: Project | null
  projects: Project[]
  uploadProgress: UploadProgress[]
  isLoading: boolean
  error: string | null
  
  // WebSocket connection
  isConnected: boolean
  
  // UI state
  selectedModel: string | null
  viewMode: '2d' | '3d'
  sidebarOpen: boolean
  
  // 3D Viewer settings
  viewerSettings: {
    backgroundColor: string
    showGrid: boolean
    showStats: boolean
    autoRotate: boolean
    modelScale: number
    environmentPreset: string
  }
  
  // Model stats
  modelStats: {
    vertices: number
    triangles: number
    boundingBox: { x: number; y: number; z: number }
  } | null
  
  // Actions
  // Project management
  createProject: (name: string, description?: string) => string
  selectProject: (projectId: string) => void
  updateProject: (projectId: string, updates: Partial<Project>) => void
  deleteProject: (projectId: string) => void
  
  // File upload
  startUpload: (files: File[], projectId?: string) => Promise<string>
  updateUploadProgress: (fileId: string, progress: number) => void
  completeUpload: (fileId: string, result: ImageMetadata) => void
  failUpload: (fileId: string, error: string) => void
  clearUploadProgress: () => void
  
  // Model generation
  generateModel: (projectId: string, settings?: Partial<ModelSettings>) => Promise<string>
  updateModelStatus: (modelId: string, status: Partial<ModelStatus>) => void
  deleteModel: (modelId: string) => Promise<void>
  
  // Model customization
  updateModelSettings: (settings: Partial<ModelSettings>) => void
  customizeModel: (modelId: string, customization: any) => Promise<void>
  
  // Viewer
  setModelStats: (stats: ModelStore['modelStats']) => void
  updateViewerSettings: (settings: Partial<ModelStore['viewerSettings']>) => void
  
  // Guidance
  fetchGuidance: (projectId: string) => Promise<void>
  
  // WebSocket
  setConnectionStatus: (connected: boolean) => void
  handleWebSocketMessage: (message: any) => void
  
  // UI actions
  setSelectedModel: (modelId: string | null) => void
  setViewMode: (mode: '2d' | '3d') => void
  toggleSidebar: () => void
  setSidebarOpen: (open: boolean) => void
  
  // Utility actions
  setLoading: (loading: boolean) => void
  setError: (error: string | null) => void
  clearError: () => void
  reset: () => void
}

const defaultSettings: ModelSettings = {
  quality: 'medium',
  backgroundColor: '#ffffff',
  scaleFactor: 1.0,
  enableDracoCompression: true,
  textureSize: 1024,
}

export const useModelStore = create<ModelStore>()(
  persist(
    subscribeWithSelector(
      immer((set, get) => ({
        // Initial state
        currentProject: null,
        projects: [],
        uploadProgress: [],
        isLoading: false,
        error: null,
        isConnected: false,
        selectedModel: null,
        viewMode: '3d',
        sidebarOpen: true,
        
        // Viewer settings
        viewerSettings: {
          backgroundColor: '#f0f0f0',
          showGrid: true,
          showStats: false,
          autoRotate: false,
          modelScale: 1,
          environmentPreset: 'studio'
        },
        
        // Model stats
        modelStats: null,

        // Project management
        createProject: (name: string, description?: string) => {
          const id = `project_${Date.now()}_${Math.random().toString(36).substring(7)}`
          const project: Project = {
            id,
            name,
            description,
            images: [],
            models: [],
            settings: { ...defaultSettings },
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          }

          set((state) => {
            state.projects.push(project)
            state.currentProject = project
          })

          return id
        },

        selectProject: async (projectId: string) => {
          set((state) => {
            const project = state.projects.find(p => p.id === projectId)
            if (project) {
              state.currentProject = project
              state.selectedModel = null // Reset selected model when switching projects
            }
          })
          
          // Load existing models for this project
          try {
            const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/project/${projectId}/models`)
            if (response.ok) {
              const models = await response.json()
              if (models.length > 0) {
                set((state) => {
                  if (state.currentProject && state.currentProject.id === projectId) {
                    state.currentProject.models = models
                    // Auto-select the first model if available
                    if (models.length > 0) {
                      state.selectedModel = models[0].id
                    }
                  }
                })
              }
            }
          } catch (error) {
            console.error('Failed to load project models:', error)
          }
        },

        updateProject: (projectId: string, updates: Partial<Project>) => {
          set((state) => {
            const projectIndex = state.projects.findIndex(p => p.id === projectId)
            if (projectIndex >= 0) {
              Object.assign(state.projects[projectIndex], updates, {
                updatedAt: new Date().toISOString()
              })
              
              if (state.currentProject?.id === projectId) {
                Object.assign(state.currentProject, updates, {
                  updatedAt: new Date().toISOString()
                })
              }
            }
          })
        },

        deleteProject: (projectId: string) => {
          set((state) => {
            state.projects = state.projects.filter(p => p.id !== projectId)
            if (state.currentProject?.id === projectId) {
              state.currentProject = null
              state.selectedModel = null
            }
          })
        },

        // File upload
        startUpload: async (files: File[], projectId?: string) => {
          set((state) => {
            state.isLoading = true
            state.error = null
            
            // Initialize upload progress for each file
            files.forEach((file, index) => {
              const fileId = `${Date.now()}_${index}`
              state.uploadProgress.push({
                fileId,
                filename: file.name,
                progress: 0,
                status: 'pending'
              })
            })
          })

          try {
            let targetProjectId = projectId || get().currentProject?.id
            
            if (!targetProjectId) {
              // Don't create a project automatically - require user to create one first
              get().setError('Please create a project first')
              throw new Error('No project selected')
            }

            let result
            if (files.length === 1) {
              result = await apiClient.uploadSingle(files[0], targetProjectId, (progress) => {
                get().updateUploadProgress(`${Date.now()}_0`, progress)
              })
              
              get().completeUpload(`${Date.now()}_0`, result.file)
              
              // Add image to project
              get().updateProject(targetProjectId, {
                images: [...(get().projects.find(p => p.id === targetProjectId)?.images || []), result.file]
              })
            } else {
              result = await apiClient.uploadBatch(files, targetProjectId, (progress) => {
                // Update progress for all files (simplified)
                files.forEach((_, index) => {
                  get().updateUploadProgress(`${Date.now()}_${index}`, progress)
                })
              })
              
              // Complete uploads
              result.uploaded_files.forEach((file, index) => {
                get().completeUpload(`${Date.now()}_${index}`, file)
              })
              
              // Handle failed uploads
              result.failed_files.forEach((failed, index) => {
                get().failUpload(`${Date.now()}_${files.length - result.failed_files.length + index}`, failed.error)
              })
              
              // Add images to project
              if (result.uploaded_files.length > 0) {
                const project = get().projects.find(p => p.id === targetProjectId)
                if (project) {
                  get().updateProject(targetProjectId, {
                    images: [...project.images, ...result.uploaded_files]
                  })
                }
              }
            }

            return targetProjectId
          } catch (error: any) {
            get().setError(error.message || 'Upload failed')
            
            // Mark all uploads as failed
            get().uploadProgress.forEach(upload => {
              if (upload.status === 'pending' || upload.status === 'uploading') {
                get().failUpload(upload.fileId, error.message || 'Upload failed')
              }
            })
            
            throw error
          } finally {
            set((state) => {
              state.isLoading = false
            })
          }
        },

        updateUploadProgress: (fileId: string, progress: number) => {
          set((state) => {
            const upload = state.uploadProgress.find(u => u.fileId === fileId)
            if (upload) {
              upload.progress = progress
              upload.status = progress < 100 ? 'uploading' : 'completed'
            }
          })
        },

        completeUpload: (fileId: string, result: ImageMetadata) => {
          set((state) => {
            const upload = state.uploadProgress.find(u => u.fileId === fileId)
            if (upload) {
              upload.progress = 100
              upload.status = 'completed'
            }
          })
        },

        failUpload: (fileId: string, error: string) => {
          set((state) => {
            const upload = state.uploadProgress.find(u => u.fileId === fileId)
            if (upload) {
              upload.status = 'failed'
              upload.error = error
            }
          })
        },

        clearUploadProgress: () => {
          set((state) => {
            state.uploadProgress = []
          })
        },

        // Model generation
        generateModel: async (projectId: string, settings?: Partial<ModelSettings>) => {
          set((state) => {
            state.isLoading = true
            state.error = null
          })

          try {
            const project = get().projects.find(p => p.id === projectId)
            if (!project) {
              throw new Error('Project not found')
            }

            const modelSettings = { ...project.settings, ...settings }
            
            // Get current image IDs from the project
            const imageIds = project.images?.map(img => img.id) || []
            
            const result = await apiClient.generateModel({
              project_id: projectId,
              quality: modelSettings.quality,
              background_color: modelSettings.backgroundColor,
              scale_factor: modelSettings.scaleFactor,
              image_ids: imageIds,  // Send current image IDs
            })

            // Add model to project
            get().updateProject(projectId, {
              models: [...project.models, result]
            })

            return result.id
          } catch (error: any) {
            get().setError(error.message || 'Model generation failed')
            throw error
          } finally {
            set((state) => {
              state.isLoading = false
            })
          }
        },

        updateModelStatus: (modelId: string, status: Partial<ModelStatus>) => {
          set((state) => {
            const project = state.currentProject
            if (project) {
              const modelIndex = project.models.findIndex(m => m.id === modelId)
              if (modelIndex >= 0) {
                Object.assign(project.models[modelIndex], status)
                
                // Also update in projects array
                const projectIndex = state.projects.findIndex(p => p.id === project.id)
                if (projectIndex >= 0) {
                  const projectModelIndex = state.projects[projectIndex].models.findIndex(m => m.id === modelId)
                  if (projectModelIndex >= 0) {
                    Object.assign(state.projects[projectIndex].models[projectModelIndex], status)
                  }
                }
              }
            }
          })
        },

        deleteModel: async (modelId: string) => {
          try {
            await apiClient.deleteModel(modelId)
            
            set((state) => {
              // Remove from current project
              if (state.currentProject) {
                state.currentProject.models = state.currentProject.models.filter(m => m.id !== modelId)
                
                // Also remove from projects array
                const projectIndex = state.projects.findIndex(p => p.id === state.currentProject!.id)
                if (projectIndex >= 0) {
                  state.projects[projectIndex].models = state.projects[projectIndex].models.filter(m => m.id !== modelId)
                }
              }
              
              // Clear selection if this model was selected
              if (state.selectedModel === modelId) {
                state.selectedModel = null
              }
            })
          } catch (error: any) {
            get().setError(error.message || 'Failed to delete model')
            throw error
          }
        },

        // Model customization
        updateModelSettings: (settings: Partial<ModelSettings>) => {
          set((state) => {
            if (state.currentProject) {
              Object.assign(state.currentProject.settings, settings)
              
              // Also update in projects array
              const projectIndex = state.projects.findIndex(p => p.id === state.currentProject!.id)
              if (projectIndex >= 0) {
                Object.assign(state.projects[projectIndex].settings, settings)
              }
            }
          })
        },

        customizeModel: async (modelId: string, customization: any) => {
          try {
            const result = await apiClient.customizeModel(modelId, customization)
            get().updateModelStatus(modelId, result)
          } catch (error: any) {
            get().setError(error.message || 'Customization failed')
            throw error
          }
        },
        
        // Viewer
        setModelStats: (stats: ModelStore['modelStats']) => {
          set((state) => {
            state.modelStats = stats
          })
        },
        
        updateViewerSettings: (settings: Partial<ModelStore['viewerSettings']>) => {
          set((state) => {
            Object.assign(state.viewerSettings, settings)
          })
        },

        // Guidance
        fetchGuidance: async (projectId: string) => {
          try {
            const guidance = await apiClient.getGuidance(projectId)
            get().updateProject(projectId, { guidance })
          } catch (error: any) {
            console.warn('Failed to fetch guidance:', error)
            // Don't throw error for guidance as it's not critical
          }
        },

        // WebSocket
        setConnectionStatus: (connected: boolean) => {
          set((state) => {
            state.isConnected = connected
          })
        },

        handleWebSocketMessage: (message: any) => {
          switch (message.type) {
            case 'processing_progress':
              get().updateModelStatus(message.model_id, {
                progress: message.progress,
                message: message.message,
                status: 'processing'
              })
              break
              
            case 'model_ready':
              get().updateModelStatus(message.model_id, {
                status: 'completed',
                progress: 1.0,
                message: 'Model ready',
                glb_url: message.glb_url
              })
              break
              
            case 'processing_error':
              get().updateModelStatus(message.model_id, {
                status: 'failed',
                error_message: message.error,
                message: 'Processing failed'
              })
              break
          }
        },

        // UI actions
        setSelectedModel: (modelId: string | null) => {
          set((state) => {
            state.selectedModel = modelId
          })
        },

        setViewMode: (mode: '2d' | '3d') => {
          set((state) => {
            state.viewMode = mode
          })
        },

        toggleSidebar: () => {
          set((state) => {
            state.sidebarOpen = !state.sidebarOpen
          })
        },

        setSidebarOpen: (open: boolean) => {
          set((state) => {
            state.sidebarOpen = open
          })
        },

        // Utility actions
        setLoading: (loading: boolean) => {
          set((state) => {
            state.isLoading = loading
          })
        },

        setError: (error: string | null) => {
          set((state) => {
            state.error = error
          })
        },

        clearError: () => {
          set((state) => {
            state.error = null
          })
        },

        reset: () => {
          set(() => ({
            currentProject: null,
            projects: [],
            uploadProgress: [],
            isLoading: false,
            error: null,
            isConnected: false,
            selectedModel: null,
            viewMode: '3d',
            sidebarOpen: true,
          }))
        },
      }))
    ),
    {
      name: 'model-store',
      partialize: (state) => ({
        projects: state.projects,
        currentProject: state.currentProject,
        viewMode: state.viewMode,
        sidebarOpen: state.sidebarOpen,
      }),
    }
  )
)

// Selectors for better performance
export const useCurrentProject = () => useModelStore(state => state.currentProject)
export const useProjects = () => useModelStore(state => state.projects)
export const useUploadProgress = () => useModelStore(state => state.uploadProgress)
export const useIsLoading = () => useModelStore(state => state.isLoading)
export const useError = () => useModelStore(state => state.error)
export const useSelectedModel = () => useModelStore(state => state.selectedModel)
export const useModelSettings = () => useModelStore(state => state.currentProject?.settings || defaultSettings)