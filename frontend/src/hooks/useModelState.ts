/**
 * Custom hook for 3D model state management
 */

import { useState, useEffect, useCallback, useRef } from 'react'
import * as THREE from 'three'
import { useModelStore } from '../stores/modelStore'
import { ModelLoader, SceneManager, analyzeModel, ModelInfo } from '../lib/three-utils'
import { apiClient } from '../lib/api'

export interface ModelState {
  model: THREE.Group | null
  isLoading: boolean
  error: string | null
  progress: number
  metadata: ModelInfo | null
}

export interface UseModelStateOptions {
  autoLoad?: boolean
  onLoad?: (model: THREE.Group) => void
  onProgress?: (progress: number) => void
  onError?: (error: string) => void
  sceneConfig?: any
}

export const useModelState = (
  modelId: string | null,
  options: UseModelStateOptions = {}
) => {
  const {
    autoLoad = true,
    onLoad,
    onProgress,
    onError,
    sceneConfig = {},
  } = options

  const [modelState, setModelState] = useState<ModelState>({
    model: null,
    isLoading: false,
    error: null,
    progress: 0,
    metadata: null,
  })

  const [sceneManager, setSceneManager] = useState<SceneManager | null>(null)
  const modelLoaderRef = useRef<ModelLoader | null>(null)
  const currentModelRef = useRef<THREE.Group | null>(null)

  const { currentProject, updateModelStatus } = useModelStore()

  // Initialize model loader
  useEffect(() => {
    modelLoaderRef.current = new ModelLoader()
    
    return () => {
      modelLoaderRef.current?.dispose()
    }
  }, [])

  // Initialize scene manager
  const initializeScene = useCallback((canvas: HTMLCanvasElement) => {
    if (sceneManager) {
      sceneManager.dispose()
    }

    const manager = new SceneManager(canvas, sceneConfig)
    setSceneManager(manager)
    
    return manager
  }, [sceneConfig, sceneManager])

  // Load model
  const loadModel = useCallback(async (modelId: string, forceReload = false) => {
    if (!modelLoaderRef.current) return null

    // Don't reload if same model and not forcing
    if (currentModelRef.current && !forceReload && modelState.model) {
      return modelState.model
    }

    try {
      setModelState(prev => ({
        ...prev,
        isLoading: true,
        error: null,
        progress: 0,
      }))

      // Get model URL
      const modelUrl = apiClient.getDownloadUrl(modelId)

      // Load model
      const model = await modelLoaderRef.current.loadModel(
        modelUrl,
        (progress) => {
          setModelState(prev => ({
            ...prev,
            progress,
          }))
          onProgress?.(progress)
        }
      )

      // Analyze model
      const metadata = analyzeModel(model)

      // Update state
      setModelState(prev => ({
        ...prev,
        model,
        metadata,
        isLoading: false,
        progress: 100,
      }))

      // Store reference
      currentModelRef.current = model

      // Add to scene if scene manager exists
      if (sceneManager) {
        // Remove previous model
        if (currentModelRef.current) {
          sceneManager.removeModel(currentModelRef.current)
        }
        
        sceneManager.addModel(model)
        sceneManager.fitModelToView(model)
      }

      onLoad?.(model)
      return model

    } catch (error: any) {
      const errorMsg = error.message || 'Failed to load model'
      
      setModelState(prev => ({
        ...prev,
        isLoading: false,
        error: errorMsg,
      }))
      
      onError?.(errorMsg)
      return null
    }
  }, [modelState.model, sceneManager, onProgress, onLoad, onError])

  // Auto-load model when modelId changes
  useEffect(() => {
    if (modelId && autoLoad) {
      loadModel(modelId)
    }
  }, [modelId, autoLoad, loadModel])

  // Fit model to view
  const fitToView = useCallback(() => {
    if (sceneManager && currentModelRef.current) {
      sceneManager.fitModelToView(currentModelRef.current)
    }
  }, [sceneManager])

  // Update model position
  const setModelPosition = useCallback((position: THREE.Vector3) => {
    if (currentModelRef.current) {
      currentModelRef.current.position.copy(position)
    }
  }, [])

  // Update model rotation
  const setModelRotation = useCallback((rotation: THREE.Euler) => {
    if (currentModelRef.current) {
      currentModelRef.current.rotation.copy(rotation)
    }
  }, [])

  // Update model scale
  const setModelScale = useCallback((scale: number | THREE.Vector3) => {
    if (currentModelRef.current) {
      if (typeof scale === 'number') {
        currentModelRef.current.scale.setScalar(scale)
      } else {
        currentModelRef.current.scale.copy(scale)
      }
    }
  }, [])

  // Reset model transform
  const resetTransform = useCallback(() => {
    if (currentModelRef.current) {
      currentModelRef.current.position.set(0, 0, 0)
      currentModelRef.current.rotation.set(0, 0, 0)
      currentModelRef.current.scale.set(1, 1, 1)
    }
  }, [])

  // Get model bounds
  const getModelBounds = useCallback(() => {
    if (!currentModelRef.current) return null

    const box = new THREE.Box3().setFromObject(currentModelRef.current)
    const size = box.getSize(new THREE.Vector3())
    const center = box.getCenter(new THREE.Vector3())

    return {
      min: box.min,
      max: box.max,
      size,
      center,
    }
  }, [])

  // Take screenshot
  const takeScreenshot = useCallback((width?: number, height?: number) => {
    if (!sceneManager) return null

    // Render frame
    sceneManager.render()
    
    // Get canvas
    const canvas = sceneManager.renderer.domElement
    
    if (width && height) {
      // Create temporary canvas for resizing
      const tempCanvas = document.createElement('canvas')
      tempCanvas.width = width
      tempCanvas.height = height
      
      const ctx = tempCanvas.getContext('2d')
      if (ctx) {
        ctx.drawImage(canvas, 0, 0, width, height)
        return tempCanvas.toDataURL('image/png')
      }
    }
    
    return canvas.toDataURL('image/png')
  }, [sceneManager])

  // Download model
  const downloadModel = useCallback(async (filename?: string) => {
    if (!modelId) return

    try {
      const blob = await apiClient.downloadModel(modelId)
      
      // Create download link
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = filename || `model_${modelId}.glb`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      
      // Clean up
      URL.revokeObjectURL(url)
    } catch (error: any) {
      onError?.(error.message || 'Download failed')
    }
  }, [modelId, onError])

  // Cleanup
  useEffect(() => {
    return () => {
      if (sceneManager) {
        sceneManager.dispose()
      }
      if (modelLoaderRef.current) {
        modelLoaderRef.current.dispose()
      }
    }
  }, [sceneManager])

  return {
    // State
    ...modelState,
    sceneManager,
    
    // Actions
    initializeScene,
    loadModel,
    fitToView,
    setModelPosition,
    setModelRotation,
    setModelScale,
    resetTransform,
    getModelBounds,
    takeScreenshot,
    downloadModel,
    
    // Utilities
    isReady: !modelState.isLoading && modelState.model !== null,
    hasError: modelState.error !== null,
  }
}