"""File validation utilities"""

from fastapi import UploadFile
from typing import List, Dict, Any
import magic
from pathlib import Path


def validate_file(
    file: UploadFile,
    allowed_extensions: List[str],
    max_size: int
) -> bool:
    """
    Validate uploaded file
    
    Args:
        file: Uploaded file object
        allowed_extensions: List of allowed file extensions
        max_size: Maximum file size in bytes
        
    Returns:
        bool: True if valid, False otherwise
    """
    # Check file extension
    if not file.filename:
        return False
        
    extension = file.filename.split('.')[-1].lower()
    if extension not in allowed_extensions:
        return False
    
    # Check file size
    if file.size and file.size > max_size:
        return False
    
    return True


def validate_image_dimensions(file_path: Path, min_size: int = 512, max_size: int = 4096) -> bool:
    """
    Validate image dimensions
    
    Args:
        file_path: Path to the image file
        min_size: Minimum dimension size
        max_size: Maximum dimension size
        
    Returns:
        bool: True if dimensions are valid
    """
    from PIL import Image
    
    try:
        with Image.open(file_path) as img:
            width, height = img.size
            
            # Check minimum dimensions
            if width < min_size or height < min_size:
                return False
            
            # Check maximum dimensions
            if width > max_size or height > max_size:
                return False
            
            return True
    except Exception:
        return False


def get_file_mime_type(file_path: Path) -> str:
    """
    Get MIME type of a file
    
    Args:
        file_path: Path to the file
        
    Returns:
        str: MIME type string
    """
    try:
        mime = magic.Magic(mime=True)
        return mime.from_file(str(file_path))
    except Exception:
        # Fallback to extension-based detection
        extension = file_path.suffix.lower()
        mime_types = {
            '.jpg': 'image/jpeg',
            '.jpeg': 'image/jpeg',
            '.png': 'image/png',
            '.webp': 'image/webp',
            '.zip': 'application/zip'
        }
        return mime_types.get(extension, 'application/octet-stream')


def sanitize_filename(filename: str) -> str:
    """
    Sanitize filename to prevent directory traversal and other issues
    
    Args:
        filename: Original filename
        
    Returns:
        str: Sanitized filename
    """
    import re
    
    # Remove any path components
    filename = Path(filename).name
    
    # Remove special characters except dots and underscores
    filename = re.sub(r'[^a-zA-Z0-9._-]', '_', filename)
    
    # Limit length
    if len(filename) > 255:
        name, ext = filename.rsplit('.', 1) if '.' in filename else (filename, '')
        filename = name[:250] + ('.' + ext if ext else '')
    
    return filename


async def validate_image_file(file: UploadFile) -> Dict[str, Any]:
    """
    Validate an uploaded image file
    
    Args:
        file: Uploaded file object
        
    Returns:
        Dict with validation result
    """
    from app.config import settings
    
    result = {
        'valid': False,
        'error': None,
        'file_type': None,
        'size': file.size or 0
    }
    
    # Check file exists
    if not file.filename:
        result['error'] = 'No filename provided'
        return result
    
    # Check extension
    extension = file.filename.split('.')[-1].lower()
    if extension not in ['jpg', 'jpeg', 'png', 'webp']:
        result['error'] = f'Invalid file extension: {extension}'
        return result
    
    # Check size
    if file.size and file.size > settings.max_upload_size:
        result['error'] = f'File too large: {file.size} bytes (max: {settings.max_upload_size})'
        return result
    
    result['valid'] = True
    result['file_type'] = extension
    return result


def validate_batch_size(file_count: int, total_size: int) -> bool:
    """
    Validate batch upload constraints
    
    Args:
        file_count: Number of files
        total_size: Total size in bytes
        
    Returns:
        bool: True if valid
    """
    from app.config import settings
    
    if file_count > settings.max_images_per_batch:
        return False
    
    if total_size > settings.max_batch_size:
        return False
    
    return True