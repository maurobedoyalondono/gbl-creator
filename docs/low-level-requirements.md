# Low Level Requirements - GLB Creator

## 1. System Architecture

### 1.1 Frontend (Next.js + TypeScript)
- **Framework:** Next.js 14+ with App Router
- **Language:** TypeScript 5.0+
- **Package Manager:** pnpm
- **3D Rendering:** Three.js + React Three Fiber
- **UI Components:** Tailwind CSS + Shadcn/ui
- **State Management:** Zustand
- **File Handling:** react-dropzone

### 1.2 Backend (Python FastAPI)
- **Framework:** FastAPI 0.100+
- **Python Version:** 3.10+
- **3D Reconstruction:** TripoSR (open source)
- **File Processing:** Pillow, NumPy
- **GLB Generation:** trimesh, pygltflib
- **WebSocket:** python-socketio
- **Task Queue:** Celery + Redis

### 1.3 Infrastructure
- **Containerization:** Docker + Docker Compose
- **Reverse Proxy:** Nginx
- **Storage:** Local filesystem (development), S3-compatible (production)

## 2. Functional Requirements

### 2.1 Image Upload Module

#### 2.1.1 Single Image Upload
- **Input:** JPEG, PNG, WEBP formats
- **Max Size:** 10MB per image
- **Validation:** File type, size, dimensions (min 512x512, max 4096x4096)
- **Response:** Upload confirmation with image ID

#### 2.1.2 Batch Upload (ZIP)
- **Input:** ZIP file containing images
- **Max Size:** 50MB total
- **Max Images:** 20 per batch
- **Extraction:** Server-side unzip with validation
- **Response:** List of processed images with IDs

#### 2.1.3 Drag & Drop Interface
- **Features:**
  - Visual feedback during drag
  - Progress indicators
  - Thumbnail preview
  - Remove capability

### 2.2 3D Reconstruction Engine

#### 2.2.1 Image Processing Pipeline
```
Input Images → Preprocessing → Feature Extraction → 
3D Reconstruction → Mesh Generation → Texture Mapping → 
GLB Export
```

#### 2.2.2 Processing Steps
1. **Image Preprocessing**
   - Resize to optimal dimensions (1024x1024)
   - Normalize pixel values
   - Apply denoising if needed

2. **3D Reconstruction**
   - Use TripoSR model for single-image reconstruction
   - Multi-view fusion for multiple images
   - Generate point cloud
   - Create mesh from point cloud

3. **Mesh Optimization**
   - Reduce polygon count (target: <50k triangles)
   - Smooth surfaces
   - Fix non-manifold edges
   - Remove isolated vertices

4. **Texture Generation**
   - UV unwrapping
   - Texture atlas creation (2048x2048)
   - PBR material generation

### 2.3 Real-time 3D Viewer

#### 2.3.1 Viewer Features
- **Controls:**
  - Orbit controls (rotate, zoom, pan)
  - Reset view button
  - Fullscreen mode
  - Auto-rotate toggle

- **Rendering:**
  - PBR materials support
  - Environment mapping
  - Shadow rendering
  - Anti-aliasing

#### 2.3.2 Live Updates
- **WebSocket Connection:** Real-time progress updates
- **Progressive Loading:** Show low-poly preview first
- **Status Indicators:**
  - Processing progress (0-100%)
  - Current step description
  - Estimated time remaining

### 2.4 Image Guidance System

#### 2.4.1 Coverage Analysis
- Analyze existing images for coverage gaps
- Identify missing viewpoints:
  - Front, Back, Left, Right
  - Top, Bottom
  - 45° angles (8 positions)

#### 2.4.2 Recommendations
- **Visual Guide:** 
  - Overlay showing recommended angles
  - Color-coded coverage map
  - Suggested next shot indicator

- **Text Feedback:**
  - "Add a top view for better reconstruction"
  - "Side views will improve texture quality"
  - "Current coverage: 60% - Good"

### 2.5 Customization Options

#### 2.5.1 Background Color
- **Color Picker:** RGB/HEX input
- **Presets:** White, Black, Gray, Blue, Green
- **Real-time Preview:** Instant update in viewer

#### 2.5.2 Model Scaling
- **Scale Control:** Slider (0.1x - 10x)
- **Uniform Scaling:** Maintain proportions
- **Size Display:** Show dimensions in units
- **Reset Button:** Return to original size

#### 2.5.3 Quality Settings
- **Mesh Detail:**
  - Low (10k triangles)
  - Medium (25k triangles)
  - High (50k triangles)
  
- **Texture Resolution:**
  - Low (512x512)
  - Medium (1024x1024)
  - High (2048x2048)

### 2.6 Export Functionality

#### 2.6.1 GLB Export
- **Compression:** Draco geometry compression
- **Optimization:** Remove unused data
- **Metadata:** Include creation info
- **File Size:** Display before download

#### 2.6.2 Additional Formats (Future)
- **OBJ:** With MTL and textures
- **FBX:** For 3D software compatibility
- **USDZ:** For iOS AR

## 3. Non-Functional Requirements

### 3.1 Performance
- **Processing Time:** <30 seconds for single image
- **Viewer FPS:** Minimum 30 FPS on mid-range devices
- **Load Time:** <3 seconds for viewer initialization
- **Concurrent Users:** Support 10 simultaneous processing jobs

### 3.2 Reliability
- **Uptime:** 99% availability
- **Error Recovery:** Graceful degradation
- **Data Persistence:** Temporary files cleanup after 1 hour
- **Retry Logic:** 3 attempts for failed operations

### 3.3 Security
- **File Validation:** Strict type checking
- **Size Limits:** Enforced on client and server
- **Rate Limiting:** 10 requests per minute per IP
- **Content Scanning:** Check for malicious files

### 3.4 Usability
- **Responsive Design:** Mobile, tablet, desktop
- **Accessibility:** WCAG 2.1 Level AA
- **Browser Support:** Chrome, Firefox, Safari, Edge (latest 2 versions)
- **Loading States:** Clear progress indicators

### 3.5 Scalability
- **Horizontal Scaling:** Stateless backend design
- **Queue System:** Handle burst traffic
- **Caching:** CDN for static assets
- **Database:** PostgreSQL for metadata (future)

## 4. API Specifications

### 4.1 REST Endpoints

```typescript
POST   /api/upload/single     // Single image upload
POST   /api/upload/batch      // ZIP file upload
GET    /api/model/{id}        // Get model status
GET    /api/model/{id}/glb    // Download GLB file
DELETE /api/model/{id}        // Delete model
POST   /api/model/{id}/customize // Update model settings
GET    /api/guidance/{id}     // Get coverage recommendations
```

### 4.2 WebSocket Events

```typescript
// Client → Server
'start_processing'    // Begin 3D reconstruction
'update_settings'     // Change model properties
'request_guidance'    // Get recommendations

// Server → Client
'processing_progress' // { step: string, progress: number }
'model_ready'        // { modelUrl: string, stats: object }
'guidance_update'    // { recommendations: string[] }
'error'             // { message: string, code: string }
```

## 5. Data Models

### 5.1 Image Upload
```typescript
interface ImageUpload {
  id: string;
  filename: string;
  size: number;
  mimeType: string;
  dimensions: { width: number; height: number };
  uploadedAt: Date;
}
```

### 5.2 3D Model
```typescript
interface Model3D {
  id: string;
  images: ImageUpload[];
  status: 'processing' | 'ready' | 'failed';
  glbUrl?: string;
  metadata: {
    vertices: number;
    triangles: number;
    fileSize: number;
    textureSize: [number, number];
  };
  settings: {
    backgroundColor: string;
    scale: number;
    quality: 'low' | 'medium' | 'high';
  };
  createdAt: Date;
}
```

### 5.3 Coverage Analysis
```typescript
interface CoverageAnalysis {
  modelId: string;
  coverageScore: number; // 0-100
  coveredAngles: string[];
  missingAngles: string[];
  recommendations: {
    priority: 'high' | 'medium' | 'low';
    angle: string;
    description: string;
  }[];
}
```

## 6. Testing Requirements

### 6.1 Unit Tests
- **Coverage:** Minimum 80%
- **Framework:** Jest (Frontend), Pytest (Backend)
- **Focus Areas:**
  - File validation
  - Image processing
  - 3D calculations
  - API endpoints

### 6.2 Integration Tests
- **API Testing:** All endpoints
- **WebSocket Testing:** Event handling
- **File Upload:** Various formats and sizes
- **3D Pipeline:** End-to-end processing

### 6.3 Performance Tests
- **Load Testing:** 100 concurrent users
- **Stress Testing:** Large file uploads
- **Memory Profiling:** No memory leaks
- **Response Times:** Meet SLA requirements

### 6.4 User Acceptance Tests
- **Scenarios:**
  - Upload single image → View 3D model → Export GLB
  - Upload multiple images → Get recommendations → Add more images
  - Customize model → Download → Re-import

## 7. Documentation Requirements

### 7.1 User Documentation
- **Getting Started Guide**
- **Image Capture Best Practices**
- **Troubleshooting Guide**
- **FAQ Section**

### 7.2 Technical Documentation
- **API Documentation** (OpenAPI/Swagger)
- **Architecture Diagrams**
- **Deployment Guide**
- **Development Setup**

## 8. Success Metrics

### 8.1 Quality Metrics
- **Build:** Zero errors, zero warnings
- **Tests:** 100% pass rate
- **Code Quality:** ESLint/Prettier (Frontend), Black/Pylint (Backend)
- **Type Safety:** Strict TypeScript, Python type hints

### 8.2 Performance Metrics
- **Processing Speed:** <30s average
- **Viewer Performance:** 60 FPS target
- **File Size:** GLB <5MB for standard quality
- **API Response:** <200ms for non-processing endpoints

### 8.3 User Experience Metrics
- **Upload Success Rate:** >95%
- **Model Quality Score:** User rating >4/5
- **Export Success Rate:** >99%
- **Browser Compatibility:** 100% on supported browsers