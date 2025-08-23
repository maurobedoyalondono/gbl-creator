"""Main FastAPI application module"""

import os
import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
import socketio
from typing import AsyncGenerator
from pathlib import Path

from .config import get_settings
from .api import routes
from .api import websocket
from .services.image_processor import ImageProcessor
from .services.reconstruction import ReconstructionService
from .services.glb_generator import GLBGenerator

# Get settings instance
settings = get_settings()

# Configure logging
logging.basicConfig(
    level=logging.INFO if not settings.DEBUG else logging.DEBUG,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Global service instances
image_processor = None
reconstruction_service = None
glb_generator = None


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator:
    """Application lifespan manager"""
    global image_processor, reconstruction_service, glb_generator
    
    # Startup
    logger.info(f"Starting {settings.APP_NAME} v{settings.APP_VERSION}")
    
    # Create necessary directories
    os.makedirs(settings.STORAGE_PATH, exist_ok=True)
    os.makedirs(settings.UPLOAD_PATH, exist_ok=True)
    os.makedirs(settings.MODELS_PATH, exist_ok=True)
    os.makedirs(settings.TEMP_PATH, exist_ok=True)
    
    # Initialize services
    logger.info("Initializing services...")
    image_processor = ImageProcessor()
    reconstruction_service = ReconstructionService()
    glb_generator = GLBGenerator()
    
    # Store services in app state
    app.state.image_processor = image_processor
    app.state.reconstruction_service = reconstruction_service
    app.state.glb_generator = glb_generator
    
    logger.info("Application startup complete")
    
    yield
    
    # Shutdown
    logger.info("Shutting down application")
    
    # Cleanup services
    if reconstruction_service:
        reconstruction_service.executor.shutdown(wait=False)


# Create Socket.IO server first
sio = socketio.AsyncServer(
    async_mode='asgi',
    cors_allowed_origins=settings.CORS_ORIGINS.split(',') if settings.CORS_ORIGINS else ["*"],
    ping_timeout=int(os.getenv('WEBSOCKET_PING_TIMEOUT', '60')),
    ping_interval=int(os.getenv('WEBSOCKET_PING_INTERVAL', '25'))
)


# Create FastAPI app
app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    debug=settings.DEBUG,
    description="GLB Creator API - Generate 3D models from 2D images",
    lifespan=lifespan
)

# Configure CORS
cors_origins = settings.CORS_ORIGINS.split(',') if settings.CORS_ORIGINS else ["*"]
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)

# Create ASGI app with Socket.IO
socket_app = socketio.ASGIApp(sio, app)

# Include API routes with services
app.include_router(routes.router, prefix="/api")

# Mount static files for serving generated models and storage
storage_path = Path(settings.STORAGE_PATH)
if storage_path.exists():
    app.mount("/storage", StaticFiles(directory=str(storage_path)), name="storage")

# Mount uploads directory for serving uploaded images and thumbnails
upload_path = Path(settings.UPLOAD_PATH)
if upload_path.exists():
    app.mount("/uploads", StaticFiles(directory=str(upload_path)), name="uploads")

# Register Socket.IO events
websocket.register_events(sio)


@app.get("/")
async def root():
    """Root endpoint"""
    return {
        "name": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "status": "running",
        "description": "GLB Creator API - Generate 3D models from 2D images",
        "docs": "/docs",
        "health": "/health"
    }


@app.get("/health")
async def health_check():
    """Health check endpoint for monitoring"""
    try:
        # Check if services are initialized
        services_status = {
            "image_processor": hasattr(app.state, 'image_processor') and app.state.image_processor is not None,
            "reconstruction_service": hasattr(app.state, 'reconstruction_service') and app.state.reconstruction_service is not None,
            "glb_generator": hasattr(app.state, 'glb_generator') and app.state.glb_generator is not None,
        }
        
        # Check if directories exist
        directories_status = {
            "storage": Path(settings.STORAGE_PATH).exists(),
            "uploads": Path(settings.UPLOAD_PATH).exists(),
            "models": Path(settings.MODELS_PATH).exists(),
            "temp": Path(settings.TEMP_PATH).exists(),
        }
        
        all_healthy = all(services_status.values()) and all(directories_status.values())
        
        return {
            "status": "healthy" if all_healthy else "degraded",
            "version": settings.APP_VERSION,
            "services": services_status,
            "directories": directories_status,
            "timestamp": os.environ.get('TIMESTAMP', 'unknown')
        }
    except Exception as e:
        logger.error(f"Health check failed: {e}")
        return {
            "status": "unhealthy",
            "error": str(e),
            "timestamp": os.environ.get('TIMESTAMP', 'unknown')
        }


# Additional endpoints for monitoring and debugging
@app.get("/api/info")
async def api_info():
    """API information and configuration"""
    return {
        "name": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "environment": settings.ENVIRONMENT,
        "debug": settings.DEBUG,
        "max_image_size": settings.MAX_IMAGE_SIZE,
        "max_images_per_model": settings.MAX_IMAGES_PER_MODEL,
        "allowed_image_types": settings.ALLOWED_IMAGE_TYPES.split(','),
        "features": {
            "background_removal": settings.ENABLE_BACKGROUND_REMOVAL,
            "texture_optimization": settings.ENABLE_TEXTURE_OPTIMIZATION,
            "mesh_simplification": settings.ENABLE_MESH_SIMPLIFICATION,
            "coverage_analysis": settings.ENABLE_COVERAGE_ANALYSIS,
        }
    }


# Error handlers
@app.exception_handler(404)
async def not_found_handler(request, exc):
    return {"detail": "Resource not found"}


@app.exception_handler(500)
async def internal_error_handler(request, exc):
    logger.error(f"Internal server error: {exc}")
    return {"detail": "Internal server error"}


if __name__ == "__main__":
    import uvicorn
    
    # Get configuration from environment
    host = settings.API_HOST
    port = int(settings.API_PORT)
    reload = settings.RELOAD
    
    logger.info(f"Starting server on {host}:{port}")
    
    uvicorn.run(
        "app.main:socket_app",
        host=host,
        port=port,
        reload=reload,
        log_level="info" if not settings.DEBUG else "debug"
    )