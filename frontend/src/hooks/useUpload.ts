/**
 * Custom hook for file upload functionality
 */

import { useState, useCallback } from 'react'
import { useModelStore } from '../stores/modelStore'
import { validateFile, validateBatch, validateZipFile, FileValidationResult } from '../lib/validators'
import { apiClient } from '../lib/api'

export interface UseUploadOptions {
  maxFiles?: number
  maxFileSize?: number
  allowedTypes?: string[]
  onProgress?: (progress: number) => void
  onComplete?: (result: any) => void
  onError?: (error: string) => void
}

export interface UploadState {
  isUploading: boolean
  progress: number
  error: string | null
  validFiles: File[]
  invalidFiles: Array<{ file: File; error: string }>
}

export const useUpload = (options: UseUploadOptions = {}) => {
  const {
    maxFiles = 20,
    maxFileSize = 10 * 1024 * 1024, // 10MB
    allowedTypes = ['image/jpeg', 'image/png', 'image/webp'],
    onProgress,
    onComplete,
    onError,
  } = options

  const [uploadState, setUploadState] = useState<UploadState>({
    isUploading: false,
    progress: 0,
    error: null,
    validFiles: [],
    invalidFiles: [],
  })

  const { startUpload, clearUploadProgress } = useModelStore()

  // Validate files before upload
  const validateFiles = useCallback(async (files: File[]) => {
    const validationOptions = {
      maxSize: maxFileSize,
      allowedTypes,
    }

    const result = await validateBatch(files, {
      ...validationOptions,
      maxFiles,
    })

    setUploadState(prev => ({
      ...prev,
      validFiles: result.validFiles,
      invalidFiles: result.invalidFiles,
      error: result.isValid ? null : 'Some files failed validation',
    }))

    return result
  }, [maxFiles, maxFileSize, allowedTypes])

  // Upload files
  const upload = useCallback(async (files: File[], projectId?: string) => {
    try {
      setUploadState(prev => ({
        ...prev,
        isUploading: true,
        progress: 0,
        error: null,
      }))

      // Validate files first
      const validationResult = await validateFiles(files)
      
      if (!validationResult.isValid || validationResult.validFiles.length === 0) {
        const errorMsg = validationResult.invalidFiles.length > 0 
          ? `${validationResult.invalidFiles.length} files failed validation`
          : 'No valid files to upload'
        
        setUploadState(prev => ({
          ...prev,
          isUploading: false,
          error: errorMsg,
        }))
        
        onError?.(errorMsg)
        return null
      }

      // Start upload with store
      const resultProjectId = await startUpload(validationResult.validFiles, projectId)

      setUploadState(prev => ({
        ...prev,
        isUploading: false,
        progress: 100,
        validFiles: [],  // Clear valid files after successful upload
        invalidFiles: [],  // Clear invalid files too
      }))

      onComplete?.(resultProjectId)
      return resultProjectId

    } catch (error: any) {
      const errorMsg = error.message || 'Upload failed'
      
      setUploadState(prev => ({
        ...prev,
        isUploading: false,
        error: errorMsg,
      }))
      
      onError?.(errorMsg)
      return null
    }
  }, [validateFiles, startUpload, onComplete, onError])

  // Upload single file
  const uploadSingle = useCallback((file: File, projectId?: string) => {
    return upload([file], projectId)
  }, [upload])

  // Upload ZIP file
  const uploadZip = useCallback(async (file: File, projectId?: string) => {
    try {
      setUploadState(prev => ({
        ...prev,
        isUploading: true,
        progress: 0,
        error: null,
      }))

      // Validate ZIP file
      const validationResult = await validateZipFile(file)
      if (!validationResult.isValid) {
        setUploadState(prev => ({
          ...prev,
          isUploading: false,
          error: validationResult.error || 'Invalid ZIP file',
        }))
        return null
      }

      // Upload ZIP
      const result = await apiClient.uploadZip(
        file,
        projectId,
        (progress) => {
          setUploadState(prev => ({
            ...prev,
            progress,
          }))
          onProgress?.(progress)
        }
      )

      setUploadState(prev => ({
        ...prev,
        isUploading: false,
        progress: 100,
      }))

      onComplete?.(result)
      return result

    } catch (error: any) {
      const errorMsg = error.message || 'ZIP upload failed'
      
      setUploadState(prev => ({
        ...prev,
        isUploading: false,
        error: errorMsg,
      }))
      
      onError?.(errorMsg)
      return null
    }
  }, [onProgress, onComplete, onError])

  // Reset upload state
  const resetUpload = useCallback(() => {
    setUploadState({
      isUploading: false,
      progress: 0,
      error: null,
      validFiles: [],
      invalidFiles: [],
    })
    clearUploadProgress()
  }, [clearUploadProgress])

  // Check if files can be uploaded
  const canUpload = useCallback((files: File[]) => {
    return files.length > 0 && files.length <= maxFiles && !uploadState.isUploading
  }, [maxFiles, uploadState.isUploading])

  return {
    // State
    ...uploadState,
    
    // Actions
    upload,
    uploadSingle,
    uploadZip,
    validateFiles,
    resetUpload,
    canUpload,
    
    // Configuration
    maxFiles,
    maxFileSize,
    allowedTypes,
  }
}