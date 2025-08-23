"""File storage utilities"""

import aiofiles
import shutil
from pathlib import Path
from typing import Optional, List, Tuple
import asyncio
from datetime import datetime, timedelta
from PIL import Image
import io


class StorageManager:
    """Manage file storage operations"""
    
    def __init__(self, base_dir: Path):
        """
        Initialize storage manager
        
        Args:
            base_dir: Base directory for storage
        """
        self.base_dir = base_dir
        self.base_dir.mkdir(parents=True, exist_ok=True)
    
    async def save_file(self, content: bytes, filename: str, subdir: Optional[str] = None) -> Path:
        """
        Save file to storage
        
        Args:
            content: File content as bytes
            filename: Name of the file
            subdir: Optional subdirectory
            
        Returns:
            Path: Path to saved file
        """
        if subdir:
            save_dir = self.base_dir / subdir
            save_dir.mkdir(parents=True, exist_ok=True)
        else:
            save_dir = self.base_dir
        
        file_path = save_dir / filename
        
        async with aiofiles.open(file_path, 'wb') as f:
            await f.write(content)
        
        return file_path
    
    async def read_file(self, file_path: Path) -> bytes:
        """
        Read file from storage
        
        Args:
            file_path: Path to the file
            
        Returns:
            bytes: File content
        """
        async with aiofiles.open(file_path, 'rb') as f:
            return await f.read()
    
    async def delete_file(self, file_path: Path) -> bool:
        """
        Delete a file
        
        Args:
            file_path: Path to the file
            
        Returns:
            bool: True if deleted successfully
        """
        try:
            if file_path.exists():
                file_path.unlink()
                return True
            return False
        except Exception:
            return False
    
    async def move_file(self, source: Path, destination: Path) -> Path:
        """
        Move a file from source to destination
        
        Args:
            source: Source file path
            destination: Destination file path
            
        Returns:
            Path: New file path
        """
        destination.parent.mkdir(parents=True, exist_ok=True)
        shutil.move(str(source), str(destination))
        return destination
    
    async def list_files(self, pattern: str = "*", subdir: Optional[str] = None) -> List[Path]:
        """
        List files matching pattern
        
        Args:
            pattern: Glob pattern for matching files
            subdir: Optional subdirectory to search in
            
        Returns:
            List[Path]: List of matching file paths
        """
        search_dir = self.base_dir / subdir if subdir else self.base_dir
        return list(search_dir.glob(pattern))
    
    async def cleanup_old_files(self, max_age_hours: int = 1) -> int:
        """
        Clean up files older than specified age
        
        Args:
            max_age_hours: Maximum age in hours
            
        Returns:
            int: Number of files deleted
        """
        deleted_count = 0
        cutoff_time = datetime.now() - timedelta(hours=max_age_hours)
        
        for file_path in self.base_dir.rglob("*"):
            if file_path.is_file():
                file_time = datetime.fromtimestamp(file_path.stat().st_mtime)
                if file_time < cutoff_time:
                    try:
                        file_path.unlink()
                        deleted_count += 1
                    except Exception:
                        pass
        
        return deleted_count
    
    def get_file_size(self, file_path: Path) -> int:
        """
        Get file size in bytes
        
        Args:
            file_path: Path to the file
            
        Returns:
            int: File size in bytes
        """
        return file_path.stat().st_size if file_path.exists() else 0
    
    def get_directory_size(self, subdir: Optional[str] = None) -> int:
        """
        Get total size of directory
        
        Args:
            subdir: Optional subdirectory
            
        Returns:
            int: Total size in bytes
        """
        search_dir = self.base_dir / subdir if subdir else self.base_dir
        total_size = 0
        
        for file_path in search_dir.rglob("*"):
            if file_path.is_file():
                total_size += file_path.stat().st_size
        
        return total_size
    
    async def create_thumbnail(self, image_path: Path, size: Tuple[int, int] = (200, 200)) -> Optional[Path]:
        """
        Create a thumbnail for an image
        
        Args:
            image_path: Path to the original image
            size: Thumbnail size (width, height)
            
        Returns:
            Optional[Path]: Path to thumbnail file or None if failed
        """
        try:
            # Open the image
            with Image.open(image_path) as img:
                # Convert RGBA to RGB if necessary
                if img.mode == 'RGBA':
                    # Create a white background
                    background = Image.new('RGB', img.size, (255, 255, 255))
                    background.paste(img, mask=img.split()[3])  # Use alpha channel as mask
                    img = background
                elif img.mode not in ['RGB', 'L']:
                    img = img.convert('RGB')
                
                # Create thumbnail
                img.thumbnail(size, Image.Resampling.LANCZOS)
                
                # Generate thumbnail filename
                thumb_filename = f"thumb_{image_path.stem}.jpg"
                thumb_dir = image_path.parent / "thumbnails"
                thumb_dir.mkdir(exist_ok=True)
                thumb_path = thumb_dir / thumb_filename
                
                # Save thumbnail
                img.save(thumb_path, 'JPEG', quality=85, optimize=True)
                
                return thumb_path
                
        except Exception as e:
            print(f"Error creating thumbnail: {e}")
            return None
    
    async def delete_model(self, model_id: str) -> bool:
        """
        Delete a model and its associated files
        
        Args:
            model_id: Model identifier
            
        Returns:
            bool: True if deleted successfully
        """
        from ..config import get_settings
        settings = get_settings()
        
        model_path = Path(settings.MODELS_PATH) / f"{model_id}.glb"
        return await self.delete_file(model_path)
    
    async def get_project_status(self, project_id: str) -> Optional[dict]:
        """
        Get project status including files and models
        
        Args:
            project_id: Project identifier
            
        Returns:
            Optional[dict]: Project status information
        """
        from ..config import get_settings
        settings = get_settings()
        
        project_dir = Path(settings.UPLOAD_PATH) / project_id
        if not project_dir.exists():
            return None
        
        # Count images
        image_files = list(project_dir.glob("*.jpg")) + \
                     list(project_dir.glob("*.jpeg")) + \
                     list(project_dir.glob("*.png")) + \
                     list(project_dir.glob("*.webp"))
        
        # Check for models
        models_dir = Path(settings.MODELS_PATH)
        model_files = list(models_dir.glob(f"{project_id}*.glb")) if models_dir.exists() else []
        
        return {
            "project_id": project_id,
            "image_count": len(image_files),
            "model_count": len(model_files),
            "total_size": self.get_directory_size(project_id),
            "created": datetime.fromtimestamp(project_dir.stat().st_ctime).isoformat(),
            "modified": datetime.fromtimestamp(project_dir.stat().st_mtime).isoformat()
        }