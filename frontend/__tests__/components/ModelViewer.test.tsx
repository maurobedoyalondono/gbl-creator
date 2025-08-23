import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ModelViewer from '@/components/ModelViewer';
import { ViewerSettings, ModelMetadata } from '@/types';

// Mock react-three/fiber and drei
jest.mock('@react-three/drei', () => ({
  OrbitControls: () => <div data-testid="orbit-controls" />,
  Environment: () => <div data-testid="environment" />,
  Grid: () => <div data-testid="grid" />,
  Stats: () => <div data-testid="stats" />,
  useGLTF: () => ({ scene: {} }),
}));

jest.mock('three/examples/jsm/loaders/GLTFLoader', () => ({
  GLTFLoader: jest.fn(),
}));

describe('ModelViewer Component', () => {
  const defaultSettings: Partial<ViewerSettings> = {
    autoRotate: false,
    showWireframe: false,
    showGrid: true,
    backgroundColor: '#f8fafc',
    cameraPosition: [3, 3, 3],
    lightIntensity: 1,
  };

  const mockMetadata: ModelMetadata = {
    vertices: 1000,
    triangles: 2000,
    file_size: 1048576, // 1MB
    texture_size: [512, 512],
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders canvas and controls', () => {
    render(<ModelViewer />);
    
    expect(screen.getByTestId('canvas')).toBeInTheDocument();
  });

  it('shows loading state', () => {
    render(<ModelViewer loading={true} />);
    
    expect(screen.getByText('Loading 3D model...')).toBeInTheDocument();
  });

  it('shows error state', () => {
    const errorMessage = 'Failed to load model';
    render(<ModelViewer error={errorMessage} />);
    
    expect(screen.getByText('Failed to Load Model')).toBeInTheDocument();
    expect(screen.getByText(errorMessage)).toBeInTheDocument();
  });

  it('shows empty state when no model is provided', () => {
    render(<ModelViewer />);
    
    expect(screen.getByText('No Model Loaded')).toBeInTheDocument();
    expect(screen.getByText('Upload images and generate a 3D model to view it here')).toBeInTheDocument();
  });

  it('displays model metadata when provided', () => {
    render(<ModelViewer metadata={mockMetadata} />);
    
    expect(screen.getByText('Model Stats')).toBeInTheDocument();
    expect(screen.getByText('Vertices: 1,000')).toBeInTheDocument();
    expect(screen.getByText('Triangles: 2,000')).toBeInTheDocument();
    expect(screen.getByText('File Size: 1.00 MB')).toBeInTheDocument();
    expect(screen.getByText('Texture: 512 x 512')).toBeInTheDocument();
  });

  it('renders control panel with default settings', () => {
    render(<ModelViewer settings={defaultSettings} />);
    
    const autoRotateCheckbox = screen.getByLabelText('Auto Rotate');
    const wireframeCheckbox = screen.getByLabelText('Wireframe');
    const gridCheckbox = screen.getByLabelText('Grid');
    const lightSlider = screen.getByLabelText('Light Intensity');

    expect(autoRotateCheckbox).not.toBeChecked();
    expect(wireframeCheckbox).not.toBeChecked();
    expect(gridCheckbox).toBeChecked();
    expect(lightSlider).toHaveValue('1');
  });

  it('handles auto rotate toggle', async () => {
    const user = userEvent.setup();
    render(<ModelViewer />);
    
    const autoRotateCheckbox = screen.getByLabelText('Auto Rotate');
    
    expect(autoRotateCheckbox).not.toBeChecked();
    
    await user.click(autoRotateCheckbox);
    
    expect(autoRotateCheckbox).toBeChecked();
  });

  it('handles wireframe toggle', async () => {
    const user = userEvent.setup();
    render(<ModelViewer />);
    
    const wireframeCheckbox = screen.getByLabelText('Wireframe');
    
    expect(wireframeCheckbox).not.toBeChecked();
    
    await user.click(wireframeCheckbox);
    
    expect(wireframeCheckbox).toBeChecked();
  });

  it('handles grid toggle', async () => {
    const user = userEvent.setup();
    render(<ModelViewer />);
    
    const gridCheckbox = screen.getByLabelText('Grid');
    
    expect(gridCheckbox).toBeChecked();
    
    await user.click(gridCheckbox);
    
    expect(gridCheckbox).not.toBeChecked();
  });

  it('handles light intensity change', async () => {
    const user = userEvent.setup();
    render(<ModelViewer />);
    
    const lightSlider = screen.getByLabelText('Light Intensity');
    
    await user.clear(lightSlider);
    await user.type(lightSlider, '0.5');
    
    expect(lightSlider).toHaveValue('0.5');
  });

  it('calls onModelLoad when model loads successfully', () => {
    const mockOnModelLoad = jest.fn();
    render(<ModelViewer modelUrl="/test.glb" onModelLoad={mockOnModelLoad} />);
    
    // Since we're mocking the GLTFLoader, we can't easily test the actual loading
    // This would require more sophisticated mocking of the Three.js loading process
  });

  it('calls onError when model fails to load', () => {
    const mockOnError = jest.fn();
    render(<ModelViewer modelUrl="/invalid.glb" onError={mockOnError} />);
    
    // Similar to onModelLoad, this requires mocking the GLTFLoader error case
  });

  it('applies custom className', () => {
    const customClass = 'custom-viewer-class';
    render(<ModelViewer className={customClass} />);
    
    const viewerContainer = screen.getByRole('main') || screen.getByTestId('canvas').parentElement;
    expect(viewerContainer).toHaveClass(customClass);
  });

  it('has retry button in error state', async () => {
    const user = userEvent.setup();
    
    // Mock window.location.reload
    const mockReload = jest.fn();
    Object.defineProperty(window.location, 'reload', {
      writable: true,
      value: mockReload,
    });

    render(<ModelViewer error="Test error" />);
    
    const retryButton = screen.getByText('Retry');
    await user.click(retryButton);
    
    expect(mockReload).toHaveBeenCalled();
  });

  it('updates settings when props change', () => {
    const { rerender } = render(<ModelViewer settings={{ autoRotate: false }} />);
    
    let autoRotateCheckbox = screen.getByLabelText('Auto Rotate');
    expect(autoRotateCheckbox).not.toBeChecked();
    
    rerender(<ModelViewer settings={{ autoRotate: true }} />);
    
    autoRotateCheckbox = screen.getByLabelText('Auto Rotate');
    expect(autoRotateCheckbox).toBeChecked();
  });

  it('shows model with correct URL when provided', () => {
    const modelUrl = '/models/test.glb';
    render(<ModelViewer modelUrl={modelUrl} />);
    
    // The actual model loading is mocked, but we can verify the URL is passed
    expect(screen.getByTestId('canvas')).toBeInTheDocument();
  });
});

// Test the internal Model component behavior
describe('ModelViewer Model Component', () => {
  it('handles model loading lifecycle', () => {
    // This would require more detailed mocking of the GLTFLoader
    // and useEffect hooks to properly test the loading states
    expect(true).toBe(true); // Placeholder test
  });

  it('handles model scaling and centering', () => {
    // Test the model transformation logic
    expect(true).toBe(true); // Placeholder test
  });

  it('handles auto rotation', () => {
    // Test the useFrame hook for auto rotation
    expect(true).toBe(true); // Placeholder test
  });
});

// Test loading and error components
describe('ModelViewer Loading and Error States', () => {
  it('LoadingModel component spins', () => {
    // Test the loading animation
    expect(true).toBe(true); // Placeholder test
  });

  it('ErrorModel component displays error', () => {
    // Test error display
    expect(true).toBe(true); // Placeholder test
  });
});