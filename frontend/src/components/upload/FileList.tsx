'use client';

import React from 'react';
import { ImageFile } from '@/types';

interface FileListProps {
  images: ImageFile[];
  onRemove: (id: string) => void;
  onClear: () => void;
  disabled?: boolean;
  className?: string;
}

const FileList: React.FC<FileListProps> = ({
  images,
  onRemove,
  onClear,
  disabled = false,
  className = ''
}) => {
  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const getStatusIcon = (status: ImageFile['status']) => {
    switch (status) {
      case 'uploading':
        return (
          <div className="animate-spin rounded-full h-4 w-4 border-2 border-blue-500 border-t-transparent"></div>
        );
      case 'uploaded':
        return (
          <div className="flex items-center justify-center w-4 h-4 bg-green-100 rounded-full">
            <svg className="h-3 w-3 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
        );
      case 'error':
        return (
          <div className="flex items-center justify-center w-4 h-4 bg-red-100 rounded-full">
            <svg className="h-3 w-3 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </div>
        );
      default:
        return (
          <div className="flex items-center justify-center w-4 h-4 bg-gray-100 rounded-full">
            <svg className="h-3 w-3 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
        );
    }
  };

  const getStatusColor = (status: ImageFile['status']) => {
    switch (status) {
      case 'uploading':
        return 'border-blue-200 bg-blue-50';
      case 'uploaded':
        return 'border-green-200 bg-green-50';
      case 'error':
        return 'border-red-200 bg-red-50';
      default:
        return 'border-gray-200 bg-gray-50';
    }
  };

  const getStatusText = (image: ImageFile) => {
    switch (image.status) {
      case 'pending':
        return 'Ready to upload';
      case 'uploading':
        return `Uploading... ${image.progress}%`;
      case 'uploaded':
        return 'Uploaded successfully';
      case 'error':
        return image.error || 'Upload failed';
      default:
        return 'Unknown status';
    }
  };

  if (images.length === 0) {
    return null;
  }

  const uploadedCount = images.filter(img => img.status === 'uploaded').length;
  const uploadingCount = images.filter(img => img.status === 'uploading').length;
  const errorCount = images.filter(img => img.status === 'error').length;
  const totalSize = images.reduce((sum, img) => sum + img.file.size, 0);

  return (
    <div className={`bg-white border border-gray-200 rounded-lg ${className}`}>
      {/* Header */}
      <div className="flex justify-between items-center p-4 border-b border-gray-200">
        <div className="flex items-center space-x-4">
          <h3 className="text-lg font-medium text-gray-900">
            File List ({images.length} files)
          </h3>
          <div className="flex items-center space-x-2 text-sm text-gray-500">
            <span className="flex items-center">
              <div className="w-2 h-2 bg-green-500 rounded-full mr-1"></div>
              {uploadedCount} uploaded
            </span>
            {uploadingCount > 0 && (
              <span className="flex items-center">
                <div className="w-2 h-2 bg-blue-500 rounded-full mr-1"></div>
                {uploadingCount} uploading
              </span>
            )}
            {errorCount > 0 && (
              <span className="flex items-center">
                <div className="w-2 h-2 bg-red-500 rounded-full mr-1"></div>
                {errorCount} failed
              </span>
            )}
          </div>
        </div>
        
        <div className="flex items-center space-x-2">
          <span className="text-sm text-gray-500">
            Total: {formatFileSize(totalSize)}
          </span>
          <button
            onClick={onClear}
            disabled={disabled}
            className="px-3 py-1 text-sm text-red-600 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Clear All
          </button>
        </div>
      </div>

      {/* File Items */}
      <div className="max-h-64 overflow-y-auto">
        {images.map((image, index) => (
          <div
            key={image.id}
            className={`flex items-center p-3 border-l-4 ${getStatusColor(image.status)} ${
              index < images.length - 1 ? 'border-b border-gray-100' : ''
            }`}
          >
            {/* File Preview */}
            <div className="flex-shrink-0 w-12 h-12 rounded-lg overflow-hidden bg-gray-100 mr-3 flex items-center justify-center">
              {image.preview ? (
                <img
                  src={image.preview}
                  alt={image.file.name}
                  className="w-full h-full object-cover"
                  loading="lazy"
                />
              ) : (
                <svg className="w-6 h-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              )}
            </div>

            {/* File Info */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-gray-900 truncate pr-2">
                  {image.file.name}
                </p>
                <div className="flex items-center space-x-2">
                  {getStatusIcon(image.status)}
                  <button
                    onClick={() => onRemove(image.id)}
                    disabled={disabled || image.status === 'uploading'}
                    className="p-1 text-gray-400 hover:text-gray-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    title="Remove file"
                  >
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                </div>
              </div>
              
              <div className="flex items-center justify-between mt-1">
                <p className="text-xs text-gray-500">
                  {formatFileSize(image.file.size)}
                </p>
                <p className={`text-xs ${
                  image.status === 'error' 
                    ? 'text-red-600' 
                    : image.status === 'uploaded' 
                      ? 'text-green-600' 
                      : image.status === 'uploading'
                        ? 'text-blue-600'
                        : 'text-gray-500'
                }`}>
                  {getStatusText(image)}
                </p>
              </div>

              {/* Progress Bar for Uploading */}
              {image.status === 'uploading' && (
                <div className="mt-2">
                  <div className="bg-gray-200 rounded-full h-1.5 overflow-hidden">
                    <div
                      className="bg-blue-500 h-full transition-all duration-300 ease-out"
                      style={{ width: `${image.progress}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Error Message */}
              {image.status === 'error' && image.error && (
                <div className="mt-1">
                  <p className="text-xs text-red-600 bg-red-50 px-2 py-1 rounded border border-red-200">
                    {image.error}
                  </p>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Footer Summary */}
      <div className="px-4 py-3 bg-gray-50 border-t border-gray-200 rounded-b-lg">
        <div className="flex justify-between items-center text-sm">
          <div className="text-gray-600">
            {uploadedCount} of {images.length} files ready
            {errorCount > 0 && (
              <span className="text-red-600 ml-2">
                • {errorCount} failed
              </span>
            )}
          </div>
          
          <div className="flex items-center space-x-4">
            {uploadingCount > 0 && (
              <div className="flex items-center text-blue-600">
                <div className="animate-spin rounded-full h-3 w-3 border border-blue-600 border-t-transparent mr-1"></div>
                Uploading {uploadingCount} files...
              </div>
            )}
            
            {uploadedCount === images.length && images.length > 0 && (
              <div className="flex items-center text-green-600">
                <svg className="h-4 w-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                All files uploaded
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default FileList;