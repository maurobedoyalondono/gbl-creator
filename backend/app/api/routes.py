"""API routes for the GLB Creator backend"""

from fastapi import APIRouter, HTTPException, Depends, status
from fastapi.responses import FileResponse, JSONResponse
from typing import List, Optional, Dict, Any
import uuid
from pathlib import Path
from datetime import datetime

from ..config import get_settings
from ..models.schemas import (
    ModelGenerationRequest,
    ModelStatus,
    ProcessingStatus,
    GuidanceResponse,
    ModelCustomization,
    ErrorResponse
)
from .upload import router as upload_router

# Create main router
router = APIRouter()

# Include upload routes under /upload prefix
router.include_router(upload_router, prefix="/upload", tags=["upload"])

# Get settings
settings = get_settings()


@router.post("/generate", response_model=ModelStatus)
async def generate_3d_model(
    request: ModelGenerationRequest
):
    """
    Start 3D model generation from uploaded images
    
    Args:
        request: Model generation parameters
        
    Returns:
        ModelStatus with generation details
    """
    try:
        from ..services.reconstruction import ReconstructionService
        
        # Get reconstruction service from app state would be better
        # For now, create a new instance
        reconstruction_service = ReconstructionService()
        
        # Start model generation
        model_id = await reconstruction_service.start_generation(
            project_id=request.project_id,
            quality=request.quality,
            background_color=request.background_color,
            scale_factor=request.scale_factor,
            image_ids=getattr(request, 'image_ids', None)
        )
        
        return ModelStatus(
            id=model_id,
            project_id=request.project_id,
            status=ProcessingStatus.PROCESSING,
            progress=0.0,
            message="Model generation started"
        )
        
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to start model generation: {str(e)}"
        )


@router.get("/project/{project_id}/models")
async def get_project_models(project_id: str):
    """Get all models for a project"""
    try:
        models_path = Path(settings.MODELS_PATH)
        project_models = []
        
        # Look for model files that belong to this project
        # Files are named as {project_id}_{model_id}.glb
        for glb_file in models_path.glob(f"{project_id}_*.glb"):
            # Extract model_id from filename
            filename = glb_file.stem  # e.g., "project_123_model_456"
            model_id = filename.replace(f"{project_id}_", "", 1)
            
            project_models.append({
                'id': model_id,
                'project_id': project_id,
                'status': 'completed',
                'glb_url': f"/api/model/{model_id}/download",
                'created_at': datetime.fromtimestamp(glb_file.stat().st_mtime).isoformat()
            })
        
        return project_models
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to get project models: {str(e)}"
        )


@router.get("/model/{model_id}", response_model=ModelStatus)
async def get_model_status(model_id: str):
    """Get the status of a 3D model generation"""
    
    try:
        from ..services.reconstruction import ReconstructionService
        
        reconstruction_service = ReconstructionService()
        status_info = await reconstruction_service.get_model_status(model_id)
        
        if not status_info:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Model not found"
            )
        
        return status_info
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to get model status: {str(e)}"
        )


@router.get("/model/{model_id}/download")
async def download_glb_model(model_id: str):
    """Download the generated GLB file"""
    
    try:
        # Try to find the model file (could be {project_id}_{model_id}.glb or just {model_id}.glb)
        models_path = Path(settings.MODELS_PATH)
        
        # First try to find with wildcard
        model_files = list(models_path.glob(f"*_{model_id}.glb"))
        if model_files:
            model_path = model_files[0]
        else:
            # Fallback to old naming
            model_path = models_path / f"{model_id}.glb"
        
        if not model_path.exists():
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Model not found"
            )
        
        return FileResponse(
            path=str(model_path),
            media_type="model/gltf-binary",
            filename=f"{model_id}.glb",
            headers={"Content-Disposition": f"attachment; filename={model_id}.glb"}
        )
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Download failed: {str(e)}"
        )


@router.delete("/model/{model_id}")
async def delete_model(model_id: str):
    """Delete a generated model and associated files"""
    
    try:
        from ..utils.storage import StorageManager
        
        storage = StorageManager()
        deleted = await storage.delete_model(model_id)
        
        if not deleted:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Model not found"
            )
        
        return JSONResponse(
            status_code=status.HTTP_200_OK,
            content={"message": "Model deleted successfully"}
        )
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Delete failed: {str(e)}"
        )


@router.put("/model/{model_id}/customize", response_model=ModelStatus)
async def customize_model(
    model_id: str,
    customization: ModelCustomization
):
    """Update model customization settings and trigger regeneration"""
    
    try:
        from ..services.glb_generator import GLBGenerator
        
        glb_generator = GLBGenerator()
        updated_model = await glb_generator.apply_customization(model_id, customization)
        
        return updated_model
        
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Customization failed: {str(e)}"
        )


@router.get("/guidance/{project_id}", response_model=GuidanceResponse)
async def get_coverage_guidance(project_id: str):
    """Get image coverage analysis and recommendations for better reconstruction"""
    
    try:
        from ..services.image_processor import ImageProcessor
        
        image_processor = ImageProcessor()
        guidance = await image_processor.analyze_project_coverage(project_id)
        
        return guidance
        
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Coverage analysis failed: {str(e)}"
        )


@router.get("/projects/{project_id}/status")
async def get_project_status(project_id: str):
    """Get overall project status including all models and processing"""
    
    try:
        from ..utils.storage import StorageManager
        
        storage = StorageManager()
        project_info = await storage.get_project_status(project_id)
        
        if not project_info:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Project not found"
            )
        
        return project_info
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to get project status: {str(e)}"
        )


@router.get("/health")
async def health_check() -> Dict[str, Any]:
    """Health check endpoint"""
    return {
        "status": "healthy",
        "timestamp": datetime.now().isoformat(),
        "service": "GLB Creator API",
        "version": settings.APP_VERSION
    }


@router.get("/info")
async def api_info() -> Dict[str, Any]:
    """API information endpoint"""
    return {
        "name": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "description": "Generate 3D GLB models from 2D images",
        "endpoints": {
            "upload": "/api/upload",
            "generate": "/api/generate",
            "models": "/api/model",
            "guidance": "/api/guidance",
            "projects": "/api/projects"
        }
    }