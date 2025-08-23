"""File storage utilities"""

import aiofiles
import shutil
from pathlib import Path
from typing import Optional, List
import asyncio
from datetime import datetime, timedelta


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