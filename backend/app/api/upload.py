"""Upload handlers for image files"""

import os
import shutil
from typing import List, Optional
from datetime import datetime
from pathlib import Path
from fastapi import APIRouter, UploadFile, File, Form, HTTPException, status, Depends
from fastapi.responses import JSONResponse
from PIL import Image
import zipfile
import tempfile
import uuid

from ..models.schemas import (
    UploadResponse, 
    BatchUploadResponse,
    ImageMetadata,
    ErrorResponse
)
from ..utils.validators import validate_image_file, validate_batch_size
from ..utils.storage import StorageManager
from ..config import settings
router = APIRouter()
storage = StorageManager(Path(settings.UPLOAD_PATH))


@router.post("/single", response_model=UploadResponse)
async def upload_single_image(
    file: UploadFile = File(...),
    project_id: Optional[str] = Form(None)
):
    """
    Upload a single image file
    
    Args:
        file: Image file to upload
        project_id: Optional project ID to associate with upload
        
    Returns:
        UploadResponse with file metadata and upload details
    """
    try:
        # Validate file
        validation_result = await validate_image_file(file)
        if not validation_result['valid']:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid file: {validation_result.get('error', 'Unknown error')}"
            )
        
        # Generate unique ID and filename
        upload_id = str(uuid.uuid4())
        file_extension = Path(file.filename).suffix.lower()
        safe_filename = f"{upload_id}{file_extension}"
        
        # Create project directory
        if project_id:
            upload_dir = Path(settings.UPLOAD_PATH) / project_id
        else:
            upload_dir = Path(settings.UPLOAD_PATH) / "temp" / upload_id
        
        upload_dir.mkdir(parents=True, exist_ok=True)
        file_path = upload_dir / safe_filename
        
        # Save file
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
        
        # Extract image metadata
        try:
            with Image.open(file_path) as img:
                width, height = img.size
                format_name = img.format
                mode = img.mode
        except Exception as e:
            # Clean up failed upload
            if file_path.exists():
                file_path.unlink()
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid image file: {str(e)}"
            )
        
        # Generate thumbnail
        thumbnail_path = None
        try:
            thumbnail_path = await storage.create_thumbnail(file_path, size=(200, 200))
        except Exception as e:
            # Thumbnail generation failure is not critical
            print(f"Warning: Failed to generate thumbnail: {e}")
        
        # Create response
        metadata = ImageMetadata(
            id=upload_id,
            filename=safe_filename,
            original_filename=file.filename,
            file_size=file_path.stat().st_size,
            mime_type=file.content_type,
            width=width,
            height=height,
            format=format_name,
            mode=mode,
            file_path=str(file_path),
            thumbnail_path=str(thumbnail_path) if thumbnail_path else None,
            uploaded_at=datetime.utcnow()
        )
        
        return UploadResponse(
            success=True,
            message="File uploaded successfully",
            file=metadata,
            project_id=project_id
        )
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Upload failed: {str(e)}"
        )


@router.post("/batch", response_model=BatchUploadResponse) 
async def upload_batch_images(
    files: List[UploadFile] = File(...),
    project_id: Optional[str] = Form(None)
):
    """
    Upload multiple image files
    
    Args:
        files: List of image files to upload
        project_id: Optional project ID to associate with uploads
        
    Returns:
        BatchUploadResponse with metadata for all uploaded files
    """
    try:
        # Validate batch size
        total_size = 0
        for file in files:
            content = await file.read()
            total_size += len(content)
            await file.seek(0)  # Reset file pointer
            
        if not validate_batch_size(len(files), total_size):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Batch size exceeds limits. Max {settings.MAX_IMAGES_PER_MODEL} files, {settings.MAX_MODEL_SIZE} bytes total"
            )
        
        successful_uploads = []
        failed_uploads = []
        
        # Create project directory
        if not project_id:
            project_id = str(uuid.uuid4())
        
        upload_dir = Path(settings.UPLOAD_PATH) / project_id
        upload_dir.mkdir(parents=True, exist_ok=True)
        
        for file in files:
            try:
                # Validate individual file
                validation_result = await validate_image_file(file)
                if not validation_result['valid']:
                    failed_uploads.append({
                        "filename": file.filename,
                        "error": validation_result.get('error', 'Invalid file')
                    })
                    continue
                
                # Generate unique filename
                upload_id = str(uuid.uuid4())
                file_extension = Path(file.filename).suffix.lower()
                safe_filename = f"{upload_id}{file_extension}"
                file_path = upload_dir / safe_filename
                
                # Save file
                with open(file_path, "wb") as buffer:
                    shutil.copyfileobj(file.file, buffer)
                
                # Extract metadata
                with Image.open(file_path) as img:
                    width, height = img.size
                    format_name = img.format
                    mode = img.mode
                
                # Generate thumbnail
                thumbnail_path = None
                try:
                    thumbnail_path = await storage.create_thumbnail(file_path, size=(200, 200))
                except Exception:
                    pass  # Thumbnail generation failure is not critical
                
                metadata = ImageMetadata(
                    id=upload_id,
                    filename=safe_filename,
                    original_filename=file.filename,
                    file_size=file_path.stat().st_size,
                    mime_type=file.content_type,
                    width=width,
                    height=height,
                    format=format_name,
                    mode=mode,
                    file_path=str(file_path),
                    thumbnail_path=str(thumbnail_path) if thumbnail_path else None,
                    uploaded_at=datetime.utcnow()
                )
                
                successful_uploads.append(metadata)
                
            except Exception as e:
                failed_uploads.append({
                    "filename": file.filename,
                    "error": str(e)
                })
        
        return BatchUploadResponse(
            success=len(failed_uploads) == 0,
            message=f"Uploaded {len(successful_uploads)} of {len(files)} files",
            project_id=project_id,
            uploaded_files=successful_uploads,
            failed_files=failed_uploads,
            total_uploaded=len(successful_uploads),
            total_failed=len(failed_uploads)
        )
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Batch upload failed: {str(e)}"
        )


@router.post("/zip", response_model=BatchUploadResponse)
async def upload_zip_file(
    file: UploadFile = File(...),
    project_id: Optional[str] = Form(None)
):
    """
    Upload a ZIP file containing multiple images
    
    Args:
        file: ZIP file containing images
        project_id: Optional project ID to associate with uploads
        
    Returns:
        BatchUploadResponse with metadata for all extracted images
    """
    try:
        # Validate ZIP file
        if not file.filename.lower().endswith('.zip'):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="File must be a ZIP archive"
            )
        
        if file.size > settings.MAX_MODEL_SIZE:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"ZIP file too large. Maximum size: {settings.MAX_MODEL_SIZE} bytes"
            )
        
        successful_uploads = []
        failed_uploads = []
        
        # Create project directory
        if not project_id:
            project_id = str(uuid.uuid4())
            
        upload_dir = Path(settings.UPLOAD_PATH) / project_id
        upload_dir.mkdir(parents=True, exist_ok=True)
        
        # Create temporary directory for extraction
        with tempfile.TemporaryDirectory() as temp_dir:
            temp_zip_path = Path(temp_dir) / file.filename
            
            # Save ZIP file temporarily
            with open(temp_zip_path, "wb") as buffer:
                shutil.copyfileobj(file.file, buffer)
            
            # Extract ZIP file
            try:
                with zipfile.ZipFile(temp_zip_path, 'r') as zip_ref:
                    zip_ref.extractall(temp_dir)
            except zipfile.BadZipFile:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Invalid or corrupted ZIP file"
                )
            
            # Process extracted files
            extracted_files = []
            for root, dirs, files in os.walk(temp_dir):
                for filename in files:
                    if filename.lower().endswith(('.jpg', '.jpeg', '.png', '.webp')):
                        extracted_files.append(Path(root) / filename)
            
            if len(extracted_files) > settings.MAX_IMAGES_PER_MODEL:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Too many images in ZIP. Maximum: {settings.MAX_IMAGES_PER_MODEL}"
                )
            
            # Process each extracted image
            for file_path in extracted_files:
                try:
                    # Generate unique filename
                    upload_id = str(uuid.uuid4())
                    file_extension = file_path.suffix.lower()
                    safe_filename = f"{upload_id}{file_extension}"
                    target_path = upload_dir / safe_filename
                    
                    # Copy and validate image
                    shutil.copy2(file_path, target_path)
                    
                    with Image.open(target_path) as img:
                        width, height = img.size
                        format_name = img.format
                        mode = img.mode
                    
                    # Generate thumbnail
                    thumbnail_path = None
                    try:
                        thumbnail_path = await storage.create_thumbnail(target_path, size=(200, 200))
                    except Exception:
                        pass
                    
                    metadata = ImageMetadata(
                        id=upload_id,
                        filename=safe_filename,
                        original_filename=file_path.name,
                        file_size=target_path.stat().st_size,
                        mime_type=f"image/{file_extension[1:]}",
                        width=width,
                        height=height,
                        format=format_name,
                        mode=mode,
                        file_path=str(target_path),
                        thumbnail_path=str(thumbnail_path) if thumbnail_path else None,
                        uploaded_at=datetime.utcnow()
                    )
                    
                    successful_uploads.append(metadata)
                    
                except Exception as e:
                    failed_uploads.append({
                        "filename": file_path.name,
                        "error": str(e)
                    })
        
        return BatchUploadResponse(
            success=len(failed_uploads) == 0,
            message=f"Extracted and uploaded {len(successful_uploads)} images from ZIP",
            project_id=project_id,
            uploaded_files=successful_uploads,
            failed_files=failed_uploads,
            total_uploaded=len(successful_uploads),
            total_failed=len(failed_uploads)
        )
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"ZIP upload failed: {str(e)}"
        )


@router.delete("/{file_id}")
async def delete_uploaded_file(file_id: str):
    """
    Delete an uploaded file
    
    Args:
        file_id: ID of the file to delete
        
    Returns:
        Success message
    """
    try:
        # Find and delete file
        deleted = await storage.delete_file(file_id)
        
        if not deleted:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="File not found"
            )
        
        return JSONResponse(
            status_code=status.HTTP_200_OK,
            content={"message": "File deleted successfully"}
        )
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Delete failed: {str(e)}"
        )