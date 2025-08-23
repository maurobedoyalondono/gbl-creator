// Global type definitions for GLB Creator frontend

export interface ImageFile {
  id: string;
  file: File;
  preview: string;
  status: 'pending' | 'uploading' | 'uploaded' | 'error';
  progress: number;
  error?: string;
  uploadedUrl?: string;
}

export interface ModelSettings {
  background_color: string;
  scale: number;
  quality: 'low' | 'medium' | 'high';
}

export interface ProcessingStatus {
  model_id: string;
  status: 'pending' | 'processing' | 'ready' | 'failed';
  progress: number;
  step: string;
  message?: string;
  glb_url?: string;
  created_at: string;
}

export interface ModelMetadata {
  vertices: number;
  triangles: number;
  file_size: number;
  texture_size: [number, number];
}

export interface Model3D {
  id: string;
  images: ImageFile[];
  status: ProcessingStatus['status'];
  glb_url?: string;
  metadata?: ModelMetadata;
  settings: ModelSettings;
  created_at: string;
}

export interface CoverageRecommendation {
  priority: 'high' | 'medium' | 'low';
  angle: string;
  description: string;
}

export interface CoverageGuidance {
  model_id: string;
  coverage_score: number;
  covered_angles: string[];
  missing_angles: string[];
  recommendations: CoverageRecommendation[];
}

export interface UploadProgress {
  loaded: number;
  total: number;
  percentage: number;
}

export interface WebSocketMessage {
  type: string;
  data: any;
  timestamp: string;
}

export interface APIError {
  detail: string;
  code?: string;
  timestamp: string;
}

export interface Toast {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message?: string;
  duration?: number;
  actions?: ToastAction[];
}

export interface ToastAction {
  label: string;
  onClick: () => void;
  variant?: 'primary' | 'secondary';
}

export interface ViewerSettings {
  autoRotate: boolean;
  showWireframe: boolean;
  showGrid: boolean;
  backgroundColor: string;
  cameraPosition: [number, number, number];
  lightIntensity: number;
}

export interface DropZoneProps {
  onDrop: (files: File[]) => void;
  accept: string[];
  maxFiles: number;
  maxSize: number;
  disabled?: boolean;
  className?: string;
}

export interface ProgressBarProps {
  progress: number;
  status: string;
  showPercentage?: boolean;
  animated?: boolean;
  className?: string;
}

// WebSocket Event Types
export type WebSocketEventType = 
  | 'connected'
  | 'processing_started'
  | 'processing_progress'
  | 'model_ready'
  | 'settings_updated'
  | 'guidance_update'
  | 'error';

// API Response Types
export interface APIResponse<T = any> {
  success: boolean;
  data?: T;
  error?: APIError;
  message?: string;
}

export interface UploadResponse {
  id: string;
  filename: string;
  size: number;
  status: string;
  uploaded_at: string;
}

export interface ModelStatsResponse {
  vertices: number;
  faces: number;
  file_size: number;
  has_texture: boolean;
  bounds?: number[][];
}

// Form Types
export interface ModelGenerationForm {
  images: ImageFile[];
  settings: ModelSettings;
}

export interface SettingsForm {
  quality: ModelSettings['quality'];
  scale: number;
  background_color: string;
  auto_rotate: boolean;
  enable_wireframe: boolean;
}

// Hook Return Types
export interface UseImageUpload {
  images: ImageFile[];
  isUploading: boolean;
  uploadProgress: number;
  addImages: (files: File[]) => void;
  removeImage: (id: string) => void;
  clearImages: () => void;
  uploadImages: () => Promise<void>;
}

export interface UseWebSocket {
  isConnected: boolean;
  connectionStatus: 'connecting' | 'connected' | 'disconnected' | 'error';
  sendMessage: (type: string, data: any) => void;
  subscribe: (event: WebSocketEventType, handler: (data: any) => void) => () => void;
  reconnect: () => void;
}

export interface UseModel3D {
  models: Model3D[];
  currentModel?: Model3D;
  isGenerating: boolean;
  progress: number;
  createModel: (images: ImageFile[], settings: ModelSettings) => Promise<string>;
  updateSettings: (modelId: string, settings: Partial<ModelSettings>) => void;
  deleteModel: (modelId: string) => void;
  downloadModel: (modelId: string) => void;
}

// Store Types
export interface AppStore {
  // UI State
  theme: 'light' | 'dark';
  sidebarOpen: boolean;
  modalOpen: boolean;
  loading: boolean;
  
  // User Preferences
  preferences: {
    autoSave: boolean;
    notifications: boolean;
    defaultQuality: ModelSettings['quality'];
    defaultScale: number;
  };
  
  // Actions
  setTheme: (theme: 'light' | 'dark') => void;
  toggleSidebar: () => void;
  setLoading: (loading: boolean) => void;
  updatePreferences: (preferences: Partial<AppStore['preferences']>) => void;
}

export interface ToastStore {
  toasts: Toast[];
  addToast: (toast: Omit<Toast, 'id'>) => void;
  removeToast: (id: string) => void;
  clearToasts: () => void;
}

// Component Props Types
export interface ButtonProps {
  children: React.ReactNode;
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  loading?: boolean;
  onClick?: () => void;
  type?: 'button' | 'submit' | 'reset';
  className?: string;
}

export interface InputProps {
  label?: string;
  placeholder?: string;
  value: string;
  onChange: (value: string) => void;
  type?: 'text' | 'email' | 'password' | 'number';
  disabled?: boolean;
  error?: string;
  className?: string;
}

export interface SliderProps {
  label?: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (value: number) => void;
  disabled?: boolean;
  className?: string;
}

export interface SelectProps {
  label?: string;
  options: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  className?: string;
}

// Utility Types
export type Awaited<T> = T extends Promise<infer U> ? U : T;

export type Optional<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;

export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends object ? DeepPartial<T[P]> : T[P];
};