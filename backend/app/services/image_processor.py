"""Image processing service for 3D reconstruction"""

from pathlib import Path
from typing import List, Dict, Any, Optional, Tuple, Union
from PIL import Image, ImageFilter, ImageEnhance, ImageOps
import numpy as np
import cv2
import zipfile
import uuid
import asyncio
from fastapi import UploadFile
import tempfile
import os

from ..models.schemas import ModelSettings


class ImageProcessor:
    """Advanced image processing service for 3D reconstruction"""
    
    def __init__(self):
        self.supported_formats = ['.jpg', '.jpeg', '.png', '.webp', '.bmp', '.tiff']
        self.supported_mime_types = [
            'image/jpeg', 'image/png', 'image/webp', 
            'image/bmp', 'image/tiff'
        ]
        self.temp_dir = Path(tempfile.gettempdir()) / "glb_creator"
        self.temp_dir.mkdir(exist_ok=True)
    
    async def process_image(self, image_path: Path) -> Dict[str, Any]:
        """Process a single image for 3D reconstruction"""
        
        try:
            with Image.open(image_path) as img:
                # Get image info
                width, height = img.size
                format_type = img.format
                
                # Resize if needed
                if max(width, height) > settings.image_process_size:
                    img.thumbnail((settings.image_process_size, settings.image_process_size))
                    processed_path = image_path.parent / f"processed_{image_path.name}"
                    img.save(processed_path)
                else:
                    processed_path = image_path
                
                return {
                    'path': str(processed_path),
                    'original_size': (width, height),
                    'processed_size': img.size,
                    'format': format_type
                }
        except Exception as e:
            raise Exception(f"Failed to process image: {str(e)}")
    
    async def extract_zip(self, file: UploadFile, batch_id: str) -> List[Dict[str, Any]]:
        """Extract and process images from a ZIP file"""
        
        extracted_images = []
        temp_zip_path = settings.temp_dir / f"{batch_id}.zip"
        
        try:
            # Save ZIP file
            content = await file.read()
            with open(temp_zip_path, "wb") as f:
                f.write(content)
            
            # Extract images
            with zipfile.ZipFile(temp_zip_path, 'r') as zip_ref:
                extract_dir = settings.temp_dir / batch_id
                extract_dir.mkdir(exist_ok=True)
                
                for file_info in zip_ref.filelist:
                    if not file_info.is_dir():
                        file_ext = Path(file_info.filename).suffix.lower()
                        if file_ext in self.supported_formats:
                            # Extract file
                            zip_ref.extract(file_info, extract_dir)
                            file_path = extract_dir / file_info.filename
                            
                            # Generate ID for this image
                            image_id = str(uuid.uuid4())
                            
                            # Move to upload directory
                            new_path = settings.upload_dir / f"{image_id}_{Path(file_info.filename).name}"
                            file_path.rename(new_path)
                            
                            extracted_images.append({
                                'id': image_id,
                                'filename': Path(file_info.filename).name,
                                'path': str(new_path),
                                'size': file_info.file_size
                            })
                            
                            if len(extracted_images) >= settings.max_images_per_batch:
                                break
            
            # Cleanup
            temp_zip_path.unlink()
            
        except Exception as e:
            # Cleanup on error
            if temp_zip_path.exists():
                temp_zip_path.unlink()
            raise Exception(f"Failed to extract ZIP: {str(e)}")
        
        return extracted_images
    
    async def validate_image(self, image_path: Union[str, Path]) -> bool:
        """Validate if image is suitable for 3D reconstruction"""
        try:
            with Image.open(image_path) as img:
                # Check format
                if img.format.lower() not in ['jpeg', 'png', 'webp', 'bmp', 'tiff']:
                    return False
                    
                # Check dimensions
                width, height = img.size
                if width < 100 or height < 100:
                    return False
                    
                if width > 8192 or height > 8192:
                    return False
                    
                # Check if image is corrupted
                img.verify()
                return True
                
        except Exception:
            return False
            
    async def load_image(self, image_path: Union[str, Path]) -> Optional[Image.Image]:
        """Load and validate image"""
        try:
            img = Image.open(image_path)
            
            # Convert to RGB if necessary
            if img.mode != 'RGB':
                img = img.convert('RGB')
                
            return img
        except Exception as e:
            print(f"Failed to load image {image_path}: {e}")
            return None
            
    async def resize_image(
        self, 
        image: Image.Image, 
        target_size: Tuple[int, int], 
        maintain_aspect: bool = True
    ) -> Image.Image:
        """Resize image while optionally maintaining aspect ratio"""
        if maintain_aspect:
            image.thumbnail(target_size, Image.Resampling.LANCZOS)
            
            # Create new image with exact target size and paste resized image
            new_img = Image.new('RGB', target_size, (255, 255, 255))
            offset = ((target_size[0] - image.size[0]) // 2,
                     (target_size[1] - image.size[1]) // 2)
            new_img.paste(image, offset)
            return new_img
        else:
            return image.resize(target_size, Image.Resampling.LANCZOS)
            
    async def enhance_image(self, image: Image.Image) -> Image.Image:
        """Enhance image quality for better 3D reconstruction"""
        # Enhance contrast
        enhancer = ImageEnhance.Contrast(image)
        image = enhancer.enhance(1.2)
        
        # Enhance sharpness
        enhancer = ImageEnhance.Sharpness(image)
        image = enhancer.enhance(1.1)
        
        # Reduce noise with a gentle filter
        image = image.filter(ImageFilter.UnsharpMask(radius=1, percent=150, threshold=3))
        
        return image
        
    async def remove_background(
        self, 
        image: Image.Image, 
        method: str = 'grabcut'
    ) -> Image.Image:
        """Remove background from image using various methods"""
        try:
            # Convert PIL to OpenCV format
            img_array = np.array(image)
            img_cv = cv2.cvtColor(img_array, cv2.COLOR_RGB2BGR)
            
            if method == 'grabcut':
                return await self._remove_background_grabcut(img_cv)
            elif method == 'threshold':
                return await self._remove_background_threshold(img_cv)
            else:
                # Fallback to simple threshold method
                return await self._remove_background_threshold(img_cv)
                
        except Exception as e:
            print(f"Background removal failed: {e}")
            return image
            
    async def _remove_background_grabcut(self, img_cv: np.ndarray) -> Image.Image:
        """Remove background using GrabCut algorithm"""
        height, width = img_cv.shape[:2]
        
        # Create mask
        mask = np.zeros((height, width), np.uint8)
        
        # Create rectangles (foreground area)
        rect = (int(width * 0.1), int(height * 0.1), 
                int(width * 0.8), int(height * 0.8))
        
        # Initialize background and foreground models
        bgd_model = np.zeros((1, 65), np.float64)
        fgd_model = np.zeros((1, 65), np.float64)
        
        # Apply GrabCut
        cv2.grabCut(img_cv, mask, rect, bgd_model, fgd_model, 5, cv2.GC_INIT_WITH_RECT)
        
        # Create final mask
        mask2 = np.where((mask == 2) | (mask == 0), 0, 1).astype('uint8')
        
        # Apply mask
        result = img_cv * mask2[:, :, np.newaxis]
        
        # Convert back to PIL
        result_rgb = cv2.cvtColor(result, cv2.COLOR_BGR2RGB)
        return Image.fromarray(result_rgb)
        
    async def _remove_background_threshold(self, img_cv: np.ndarray) -> Image.Image:
        """Remove background using simple thresholding"""
        # Convert to grayscale
        gray = cv2.cvtColor(img_cv, cv2.COLOR_BGR2GRAY)
        
        # Apply threshold
        _, thresh = cv2.threshold(gray, 240, 255, cv2.THRESH_BINARY)
        
        # Invert threshold to create mask
        mask = cv2.bitwise_not(thresh)
        
        # Apply morphological operations to clean mask
        kernel = np.ones((3, 3), np.uint8)
        mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, kernel)
        mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, kernel)
        
        # Apply mask to original image
        result = cv2.bitwise_and(img_cv, img_cv, mask=mask)
        
        # Convert back to PIL
        result_rgb = cv2.cvtColor(result, cv2.COLOR_BGR2RGB)
        return Image.fromarray(result_rgb)
        
    async def extract_features(self, image: Image.Image) -> Dict[str, Any]:
        """Extract features from image for 3D reconstruction"""
        img_array = np.array(image)
        img_gray = cv2.cvtColor(img_array, cv2.COLOR_RGB2GRAY)
        
        # SIFT feature extraction
        sift = cv2.SIFT_create()
        keypoints, descriptors = sift.detectAndCompute(img_gray, None)
        
        # ORB feature extraction (as backup)
        orb = cv2.ORB_create()
        orb_kp, orb_desc = orb.detectAndCompute(img_gray, None)
        
        return {
            'sift_keypoints': len(keypoints) if keypoints else 0,
            'sift_descriptors': descriptors,
            'orb_keypoints': len(orb_kp) if orb_kp else 0,
            'orb_descriptors': orb_desc,
            'image_quality_score': await self._calculate_quality_score(img_gray)
        }
        
    async def _calculate_quality_score(self, img_gray: np.ndarray) -> float:
        """Calculate image quality score based on various metrics"""
        # Variance of Laplacian (sharpness)
        laplacian_var = cv2.Laplacian(img_gray, cv2.CV_64F).var()
        
        # Normalize to 0-1 range
        sharpness_score = min(laplacian_var / 1000.0, 1.0)
        
        # Brightness analysis
        brightness = np.mean(img_gray) / 255.0
        brightness_score = 1.0 - abs(brightness - 0.5) * 2  # Penalize extreme brightness
        
        # Contrast analysis
        contrast = np.std(img_gray) / 128.0
        contrast_score = min(contrast, 1.0)
        
        # Combined quality score
        quality_score = (sharpness_score * 0.5 + 
                        brightness_score * 0.3 + 
                        contrast_score * 0.2)
        
        return float(quality_score)
        
    async def analyze_coverage(self, images: List[Image.Image]) -> Dict[str, Any]:
        """Analyze image coverage for 3D reconstruction"""
        if len(images) < 3:
            return {
                'coverage_score': 0,
                'sufficient_coverage': False,
                'recommendations': ['Need at least 3 images for reconstruction']
            }
            
        # Simple coverage analysis based on image differences
        coverage_angles = []
        total_features = 0
        
        for i, img in enumerate(images):
            features = await self.extract_features(img)
            total_features += features['sift_keypoints']
            
            # Estimate viewing angle based on feature distribution
            # This is a simplified approach - in production, use proper pose estimation
            angle = (i / len(images)) * 360
            coverage_angles.append(angle)
            
        # Calculate coverage score
        coverage_score = min(len(images) / 10.0, 1.0) * 100  # Up to 10 images for full score
        sufficient_coverage = len(images) >= 6 and total_features > 500
        
        recommendations = []
        if len(images) < 6:
            recommendations.append('Add more images from different angles')
        if total_features < 500:
            recommendations.append('Ensure images have sufficient detail and sharpness')
            
        return {
            'coverage_score': int(coverage_score),
            'sufficient_coverage': sufficient_coverage,
            'total_images': len(images),
            'total_features': total_features,
            'coverage_angles': coverage_angles,
            'recommendations': recommendations
        }
        
    async def prepare_for_reconstruction(
        self, 
        image_paths: List[Union[str, Path]], 
        settings: Optional[ModelSettings] = None
    ) -> Dict[str, Any]:
        """Prepare images for 3D reconstruction with enhanced processing"""
        processed_images = []
        failed_images = []
        
        for path in image_paths:
            try:
                # Load image
                image = await self.load_image(path)
                if image is None:
                    failed_images.append(str(path))
                    continue
                    
                # Enhance image quality
                enhanced_image = await self.enhance_image(image)
                
                # Resize to standard size
                resized_image = await self.resize_image(
                    enhanced_image, 
                    (512, 512), 
                    maintain_aspect=True
                )
                
                # Remove background if requested
                if settings and settings.background_color != "#ffffff":
                    processed_image = await self.remove_background(resized_image)
                else:
                    processed_image = resized_image
                    
                # Convert to numpy array
                img_array = np.array(processed_image)
                processed_images.append({
                    'path': str(path),
                    'image_array': img_array,
                    'image': processed_image,
                    'features': await self.extract_features(processed_image)
                })
                
            except Exception as e:
                print(f"Failed to process image {path}: {e}")
                failed_images.append(str(path))
                
        # Analyze coverage
        coverage_analysis = await self.analyze_coverage([item['image'] for item in processed_images])
        
        return {
            'processed_images': processed_images,
            'failed_images': failed_images,
            'coverage_analysis': coverage_analysis,
            'success_count': len(processed_images),
            'total_count': len(image_paths)
        }
        
    async def save_processed_image(
        self, 
        image: Image.Image, 
        output_path: Union[str, Path],
        quality: int = 85
    ) -> bool:
        """Save processed image to disk"""
        try:
            output_path = Path(output_path)
            output_path.parent.mkdir(parents=True, exist_ok=True)
            
            # Save with appropriate format
            if output_path.suffix.lower() in ['.jpg', '.jpeg']:
                image.save(output_path, 'JPEG', quality=quality, optimize=True)
            elif output_path.suffix.lower() == '.png':
                image.save(output_path, 'PNG', optimize=True)
            elif output_path.suffix.lower() == '.webp':
                image.save(output_path, 'WebP', quality=quality, method=6)
            else:
                image.save(output_path)
                
            return True
        except Exception as e:
            print(f"Failed to save image to {output_path}: {e}")
            return False
    
    async def analyze_project_coverage(self, project_id: str) -> Dict[str, Any]:
        """
        Analyze image coverage for a project and provide guidance
        
        Args:
            project_id: Project identifier
            
        Returns:
            Dict: Coverage analysis and guidance
        """
        from ..config import get_settings
        from ..models.schemas import GuidanceResponse, Recommendation
        
        settings = get_settings()
        project_path = Path(settings.UPLOAD_PATH) / project_id
        
        if not project_path.exists():
            raise ValueError(f"Project {project_id} not found")
        
        # Find all image files in project
        image_files = []
        for ext in ['*.png', '*.jpg', '*.jpeg', '*.webp']:
            image_files.extend(list(project_path.glob(ext)))
        
        if not image_files:
            raise ValueError("No images found in project")
        
        # Load and analyze images
        images = []
        for img_path in image_files:
            try:
                img = Image.open(img_path)
                images.append(img)
            except Exception as e:
                print(f"Failed to load image {img_path}: {e}")
                continue
        
        if len(images) < 2:
            return GuidanceResponse(
                model_id=project_id,
                coverage_score=20,
                covered_angles=["front"] if images else [],
                missing_angles=["back", "left", "right", "top", "bottom"],
                recommendations=[
                    Recommendation(
                        priority="high",
                        angle="multiple",
                        description="Need at least 2 images from different angles for 3D reconstruction"
                    )
                ]
            ).dict()
        
        # Analyze coverage using existing method
        coverage_result = await self.analyze_coverage(images)
        
        # Convert to guidance format
        covered_angles = []
        missing_angles = []
        recommendations = []
        
        num_images = len(images)
        coverage_score = coverage_result.get('coverage_score', 0)
        
        # Determine covered angles based on number of images
        if num_images >= 1:
            covered_angles.append("front")
        if num_images >= 2:
            covered_angles.append("right")
        if num_images >= 3:
            covered_angles.append("left")
        if num_images >= 4:
            covered_angles.append("back")
        if num_images >= 5:
            covered_angles.append("top")
        if num_images >= 6:
            covered_angles.append("bottom")
        
        # Determine missing angles
        all_angles = ["front", "back", "left", "right", "top", "bottom"]
        missing_angles = [angle for angle in all_angles if angle not in covered_angles]
        
        # Generate recommendations
        if num_images < 4:
            recommendations.append(Recommendation(
                priority="high",
                angle="back",
                description="Add images from behind the subject for complete 360° coverage"
            ))
        
        if num_images < 6:
            recommendations.append(Recommendation(
                priority="medium",
                angle="top",
                description="Add overhead shots to capture the top of the subject"
            ))
        
        if coverage_result.get('total_features', 0) < 500:
            recommendations.append(Recommendation(
                priority="high",
                angle="detail",
                description="Take sharper, more detailed photos with better lighting"
            ))
        
        if not recommendations and coverage_score < 80:
            recommendations.append(Recommendation(
                priority="low",
                angle="quality",
                description="Consider adding more images for better reconstruction quality"
            ))
        
        return GuidanceResponse(
            model_id=project_id,
            coverage_score=min(max(coverage_score, 0), 100),
            covered_angles=covered_angles,
            missing_angles=missing_angles,
            recommendations=recommendations
        ).dict()