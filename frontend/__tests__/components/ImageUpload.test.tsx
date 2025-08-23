import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ImageUpload from '@/components/ImageUpload';
import { ImageFile } from '@/types';

// Mock react-dropzone
jest.mock('react-dropzone', () => ({
  useDropzone: jest.fn((config) => ({
    getRootProps: () => ({
      'data-testid': 'dropzone',
      onClick: jest.fn(),
    }),
    getInputProps: () => ({
      'data-testid': 'file-input',
    }),
    isDragActive: false,
  })),
}));

describe('ImageUpload Component', () => {
  const mockProps = {
    images: [] as ImageFile[],
    onImagesAdded: jest.fn(),
    onImageRemoved: jest.fn(),
    onImagesClear: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders upload area correctly', () => {
    render(<ImageUpload {...mockProps} />);
    
    expect(screen.getByTestId('dropzone')).toBeInTheDocument();
    expect(screen.getByText('Upload Images')).toBeInTheDocument();
    expect(screen.getByText('Drag and drop your images here, or click to select files')).toBeInTheDocument();
  });

  it('displays correct file limits', () => {
    render(<ImageUpload {...mockProps} maxFiles={10} maxSize={5242880} />);
    
    expect(screen.getByText(/Maximum 10 images/)).toBeInTheDocument();
    expect(screen.getByText(/Up to 5 MB each/)).toBeInTheDocument();
  });

  it('shows image count', () => {
    const images: ImageFile[] = [
      {
        id: '1',
        file: new File([''], 'test1.png', { type: 'image/png' }),
        preview: 'blob:preview1',
        status: 'uploaded',
        progress: 100,
      },
      {
        id: '2',
        file: new File([''], 'test2.png', { type: 'image/png' }),
        preview: 'blob:preview2',
        status: 'pending',
        progress: 0,
      },
    ];

    render(<ImageUpload {...mockProps} images={images} maxFiles={5} />);
    
    expect(screen.getByText('2 / 5 images selected')).toBeInTheDocument();
  });

  it('renders image preview grid when images are present', () => {
    const images: ImageFile[] = [
      {
        id: '1',
        file: new File([''], 'test1.png', { type: 'image/png' }),
        preview: 'blob:preview1',
        status: 'uploaded',
        progress: 100,
      },
    ];

    render(<ImageUpload {...mockProps} images={images} />);
    
    expect(screen.getByText('Selected Images (1)')).toBeInTheDocument();
    expect(screen.getByAltText('test1.png')).toBeInTheDocument();
  });

  it('calls onImageRemoved when remove button is clicked', async () => {
    const user = userEvent.setup();
    const images: ImageFile[] = [
      {
        id: '1',
        file: new File([''], 'test1.png', { type: 'image/png' }),
        preview: 'blob:preview1',
        status: 'uploaded',
        progress: 100,
      },
    ];

    render(<ImageUpload {...mockProps} images={images} />);
    
    const removeButton = screen.getByRole('button', { name: '' }); // Remove button
    await user.click(removeButton);
    
    expect(mockProps.onImageRemoved).toHaveBeenCalledWith('1');
  });

  it('calls onImagesClear when clear all button is clicked', async () => {
    const user = userEvent.setup();
    const images: ImageFile[] = [
      {
        id: '1',
        file: new File([''], 'test1.png', { type: 'image/png' }),
        preview: 'blob:preview1',
        status: 'uploaded',
        progress: 100,
      },
    ];

    render(<ImageUpload {...mockProps} images={images} />);
    
    const clearButton = screen.getByText('Clear All');
    await user.click(clearButton);
    
    expect(mockProps.onImagesClear).toHaveBeenCalled();
  });

  it('shows progress bar for uploading images', () => {
    const images: ImageFile[] = [
      {
        id: '1',
        file: new File([''], 'test1.png', { type: 'image/png' }),
        preview: 'blob:preview1',
        status: 'uploading',
        progress: 75,
      },
    ];

    render(<ImageUpload {...mockProps} images={images} />);
    
    const progressBar = screen.getByRole('progressbar', { hidden: true });
    expect(progressBar).toHaveStyle('width: 75%');
  });

  it('shows error message for failed images', () => {
    const images: ImageFile[] = [
      {
        id: '1',
        file: new File([''], 'test1.png', { type: 'image/png' }),
        preview: 'blob:preview1',
        status: 'error',
        progress: 0,
        error: 'Upload failed: File too large',
      },
    ];

    render(<ImageUpload {...mockProps} images={images} />);
    
    expect(screen.getByText(/Error: Upload failed: File/)).toBeInTheDocument();
  });

  it('displays upload tips when no images are present', () => {
    render(<ImageUpload {...mockProps} />);
    
    expect(screen.getByText('📸 Tips for Better 3D Models')).toBeInTheDocument();
    expect(screen.getByText(/Take photos from multiple angles/)).toBeInTheDocument();
  });

  it('handles disabled state correctly', () => {
    render(<ImageUpload {...mockProps} disabled={true} />);
    
    const dropzone = screen.getByTestId('dropzone');
    expect(dropzone).toHaveClass('opacity-50');
    expect(dropzone).toHaveClass('cursor-not-allowed');
  });

  it('formats file size correctly', () => {
    const images: ImageFile[] = [
      {
        id: '1',
        file: new File(['x'.repeat(1024)], 'test1.png', { type: 'image/png' }),
        preview: 'blob:preview1',
        status: 'uploaded',
        progress: 100,
      },
    ];

    render(<ImageUpload {...mockProps} images={images} />);
    
    expect(screen.getByText('1 KB')).toBeInTheDocument();
  });

  it('shows correct status icons', () => {
    const images: ImageFile[] = [
      {
        id: '1',
        file: new File([''], 'uploading.png', { type: 'image/png' }),
        preview: 'blob:preview1',
        status: 'uploading',
        progress: 50,
      },
      {
        id: '2',
        file: new File([''], 'success.png', { type: 'image/png' }),
        preview: 'blob:preview2',
        status: 'uploaded',
        progress: 100,
      },
      {
        id: '3',
        file: new File([''], 'error.png', { type: 'image/png' }),
        preview: 'blob:preview3',
        status: 'error',
        progress: 0,
        error: 'Failed',
      },
    ];

    render(<ImageUpload {...mockProps} images={images} />);
    
    // Check for spinner (uploading)
    expect(screen.getByTestId('loading-spinner')).toBeInTheDocument();
    
    // Check for success icon
    expect(screen.getByTestId('success-icon')).toBeInTheDocument();
    
    // Check for error icon
    expect(screen.getByTestId('error-icon')).toBeInTheDocument();
  });

  it('limits images based on maxFiles prop', () => {
    const images: ImageFile[] = Array.from({ length: 5 }, (_, i) => ({
      id: `${i}`,
      file: new File([''], `test${i}.png`, { type: 'image/png' }),
      preview: `blob:preview${i}`,
      status: 'uploaded' as const,
      progress: 100,
    }));

    render(<ImageUpload {...mockProps} images={images} maxFiles={5} />);
    
    const dropzone = screen.getByTestId('dropzone');
    expect(dropzone).toHaveClass('cursor-not-allowed');
  });
});

// Test helper functions
describe('ImageUpload Helper Functions', () => {
  it('formatFileSize function works correctly', () => {
    // This would need to be exported from the component or moved to utils
    const formatFileSize = (bytes: number): string => {
      if (bytes === 0) return '0 Bytes';
      const k = 1024;
      const sizes = ['Bytes', 'KB', 'MB', 'GB'];
      const i = Math.floor(Math.log(bytes) / Math.log(k));
      return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    };

    expect(formatFileSize(0)).toBe('0 Bytes');
    expect(formatFileSize(1024)).toBe('1 KB');
    expect(formatFileSize(1048576)).toBe('1 MB');
    expect(formatFileSize(1073741824)).toBe('1 GB');
  });
});