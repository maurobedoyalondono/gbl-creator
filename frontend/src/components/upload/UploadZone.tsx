/**
 * Drag and drop upload zone component
 */

'use client'

import { useCallback, useState } from 'react'
import { useDropzone } from 'react-dropzone'
import { useUpload } from '../../hooks/useUpload'
import { useModelStore } from '../../stores/modelStore'
import { formatBytes } from '../../lib/validators'

interface UploadZoneProps {
  projectId?: string
  maxFiles?: number
  maxFileSize?: number
  allowedTypes?: string[]
  className?: string
  onUploadComplete?: (projectId: string) => void
}

export default function UploadZone({
  projectId,
  maxFiles = 20,
  maxFileSize = 10 * 1024 * 1024, // 10MB
  allowedTypes = ['image/jpeg', 'image/png', 'image/webp'],
  className = '',
  onUploadComplete,
}: UploadZoneProps) {
  const [dragOver, setDragOver] = useState(false)
  const { currentProject } = useModelStore()
  
  const {
    upload,
    uploadZip,
    isUploading,
    progress,
    error,
    validFiles,
    invalidFiles,
    resetUpload,
  } = useUpload({
    maxFiles,
    maxFileSize,
    allowedTypes,
    onComplete: (result) => {
      if (onUploadComplete) {
        onUploadComplete(result)
      }
    },
    onError: (error) => {
      console.error('Upload error:', error)
    },
  })

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    setDragOver(false)
    
    // Check if it's a single ZIP file
    if (acceptedFiles.length === 1 && acceptedFiles[0].type === 'application/zip') {
      await uploadZip(acceptedFiles[0], projectId || currentProject?.id)
    } else {
      await upload(acceptedFiles, projectId || currentProject?.id)
    }
  }, [upload, uploadZip, projectId, currentProject?.id])

  const {
    getRootProps,
    getInputProps,
    isDragActive,
    isDragAccept,
    isDragReject,
  } = useDropzone({
    onDrop,
    accept: {
      'image/jpeg': ['.jpg', '.jpeg'],
      'image/png': ['.png'],
      'image/webp': ['.webp'],
      'application/zip': ['.zip'],
    },
    maxFiles,
    maxSize: maxFileSize,
    onDragEnter: () => setDragOver(true),
    onDragLeave: () => setDragOver(false),
    disabled: isUploading,
  })

  const getDropzoneClassName = () => {
    const baseClasses = `
      relative border-2 border-dashed rounded-lg p-8 text-center cursor-pointer
      transition-all duration-200 ease-in-out min-h-[200px] flex flex-col items-center justify-center
      ${className}
    `

    if (isUploading) {
      return `${baseClasses} border-blue-300 bg-blue-50`
    }

    if (isDragReject) {
      return `${baseClasses} border-red-300 bg-red-50 text-red-600`
    }

    if (isDragAccept || dragOver) {
      return `${baseClasses} border-green-400 bg-green-50 text-green-700`
    }

    if (isDragActive) {
      return `${baseClasses} border-blue-400 bg-blue-50 text-blue-700`
    }

    return `${baseClasses} border-gray-300 hover:border-gray-400 text-gray-600 hover:text-gray-700 hover:bg-gray-50`
  }

  const renderContent = () => {
    if (isUploading) {
      return (
        <div className="space-y-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <div className="space-y-2">
            <p className="text-blue-700 font-medium">Uploading files...</p>
            <div className="w-full bg-blue-200 rounded-full h-2">
              <div
                className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                style={{ width: `${progress}%` }}
              ></div>
            </div>
            <p className="text-sm text-blue-600">{Math.round(progress)}% complete</p>
          </div>
        </div>
      )
    }

    if (error) {
      return (
        <div className="space-y-4">
          <div className="text-red-600">
            <svg className="mx-auto h-12 w-12" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
          </div>
          <div>
            <p className="text-red-700 font-medium">Upload failed</p>
            <p className="text-sm text-red-600 mt-1">{error}</p>
          </div>
          <button
            onClick={resetUpload}
            className="px-4 py-2 bg-red-100 text-red-700 rounded-md hover:bg-red-200 transition-colors"
          >
            Try Again
          </button>
        </div>
      )
    }

    return (
      <div className="space-y-4">
        <div className="text-gray-400">
          <svg className="mx-auto h-12 w-12" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
          </svg>
        </div>
        <div>
          <p className="text-lg font-medium">
            {isDragActive ? 'Drop files here...' : 'Drag & drop images here'}
          </p>
          <p className="text-sm text-gray-500 mt-1">
            or <span className="text-blue-600 underline">browse files</span>
          </p>
        </div>
        <div className="text-xs text-gray-400 space-y-1">
          <p>Supported formats: JPEG, PNG, WebP, ZIP</p>
          <p>Max {maxFiles} files, {formatBytes(maxFileSize)} each</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div {...getRootProps()} className={getDropzoneClassName()}>
        <input {...getInputProps()} />
        {renderContent()}
      </div>

      {/* File validation results */}
      {(validFiles.length > 0 || invalidFiles.length > 0) && !isUploading && (
        <div className="space-y-3">
          {validFiles.length > 0 && (
            <div className="bg-green-50 border border-green-200 rounded-lg p-4">
              <h4 className="text-green-800 font-medium mb-2">
                {validFiles.length} valid files ready to upload
              </h4>
              <div className="space-y-1">
                {validFiles.slice(0, 5).map((file, index) => (
                  <div key={index} className="flex justify-between text-sm text-green-700">
                    <span className="truncate">{file.name}</span>
                    <span>{formatBytes(file.size)}</span>
                  </div>
                ))}
                {validFiles.length > 5 && (
                  <p className="text-sm text-green-600">
                    ... and {validFiles.length - 5} more files
                  </p>
                )}
              </div>
            </div>
          )}

          {invalidFiles.length > 0 && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <h4 className="text-red-800 font-medium mb-2">
                {invalidFiles.length} files failed validation
              </h4>
              <div className="space-y-1">
                {invalidFiles.slice(0, 5).map(({ file, error }, index) => (
                  <div key={index} className="text-sm text-red-700">
                    <div className="font-medium">{file.name}</div>
                    <div className="text-red-600">{error}</div>
                  </div>
                ))}
                {invalidFiles.length > 5 && (
                  <p className="text-sm text-red-600">
                    ... and {invalidFiles.length - 5} more files
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}