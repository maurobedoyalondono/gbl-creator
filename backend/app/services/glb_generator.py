"""GLB model generation service using 3D reconstruction techniques"""

import os
import asyncio
import tempfile
import shutil
from typing import List, Dict, Any, Optional, Tuple
from pathlib import Path

import numpy as np
import trimesh
from pygltflib import GLTF2
import socketio
from PIL import Image

from ..models.schemas import ProcessingStatus, ModelMetadata, ModelSettings
from .image_processor import ImageProcessor
from .reconstruction import ReconstructionService
# WebSocket events will be handled by the caller
# from ..api.websocket import emit_progress, emit_model_ready, emit_error


class GLBGenerator:
    """Service for generating GLB files from multiple input images"""
    
    def __init__(self, progress_callback=None, error_callback=None):
        """Initialize GLB generator with optional callbacks
        
        Args:
            progress_callback: Optional async function(model_id, step, progress)
            error_callback: Optional async function(model_id, error)
        """
        self.progress_callback = progress_callback
        self.error_callback = error_callback
        self.image_processor = ImageProcessor()
        self.reconstruction = ReconstructionService()
        self.temp_dir = Path(tempfile.gettempdir()) / "glb_creator"
        self.temp_dir.mkdir(exist_ok=True)
        
    async def generate_glb_from_images(
        self,
        model_id: str,
        image_paths: List[str],
        settings: ModelSettings,
        output_path: str,
        room: Optional[str] = None
    ) -> Tuple[bool, Optional[str], Optional[ModelMetadata]]:
        """
        Generate a GLB file from multiple input images
        
        Args:
            model_id: Unique identifier for the model
            image_paths: List of paths to input images
            settings: Model generation settings
            output_path: Path where the GLB file should be saved
            room: WebSocket room for progress updates
            
        Returns:
            Tuple of (success, error_message, metadata)
        """
        try:
            # Step 1: Validate and preprocess images
            if self.progress_callback:
                await self.progress_callback(model_id, "Validating images", 5)
            
            if not await self._validate_images(image_paths):
                return False, "Invalid or insufficient images provided", None
                
            # Step 2: Process images for reconstruction
            if self.progress_callback:
                await self.progress_callback(model_id, "Processing images", 15)
            processed_images = await self._process_images(image_paths, settings)
            
            # Step 3: Extract camera poses and features
            if self.progress_callback:
                await self.progress_callback(model_id, "Extracting features", 30)
            camera_poses, features = await self._extract_camera_data(processed_images)
            
            # Step 4: Generate 3D point cloud
            if self.progress_callback:
                await self.progress_callback(model_id, "Generating point cloud", 50)
            point_cloud = await self._generate_point_cloud(features, camera_poses)
            
            # Step 5: Create mesh from point cloud
            if self.progress_callback:
                await self.progress_callback(model_id, "Creating mesh", 70)
            mesh = await self._create_mesh(point_cloud, settings)
            
            # Step 6: Generate texture
            if self.progress_callback:
                await self.progress_callback(model_id, "Generating texture", 85)
            textured_mesh = await self._apply_texture(mesh, processed_images, settings)
            
            # Step 7: Export to GLB format
            if self.progress_callback:
                await self.progress_callback(model_id, "Exporting GLB", 95)
            success, metadata = await self._export_glb(textured_mesh, output_path, settings)
            
            if success:
                if self.progress_callback:
                    await self.progress_callback(model_id, "Complete", 100)
                return True, None, metadata
            else:
                return False, "Failed to export GLB file", None
                
        except Exception as e:
            error_msg = f"GLB generation failed: {str(e)}"
            if self.error_callback:
                await self.error_callback(model_id, error_msg)
            return False, error_msg, None
            
    async def _validate_images(self, image_paths: List[str]) -> bool:
        """Validate input images"""
        if len(image_paths) < 3:
            return False
            
        valid_count = 0
        for path in image_paths:
            if await self.image_processor.validate_image(path):
                valid_count += 1
                
        return valid_count >= 3
        
    async def _process_images(
        self, 
        image_paths: List[str], 
        settings: ModelSettings
    ) -> List[Dict[str, Any]]:
        """Preprocess images for reconstruction"""
        processed = []
        
        for path in image_paths:
            # Load and preprocess image
            image_data = await self.image_processor.load_image(path)
            
            if image_data is not None:
                # Resize to consistent dimensions
                resized = await self.image_processor.resize_image(
                    image_data, target_size=(512, 512)
                )
                
                # Remove background if needed
                if settings.background_color != "#ffffff":
                    masked = await self.image_processor.remove_background(resized)
                else:
                    masked = resized
                    
                processed.append({
                    'path': path,
                    'image': masked,
                    'original': image_data
                })
                
        return processed
        
    async def _extract_camera_data(
        self, 
        processed_images: List[Dict[str, Any]]
    ) -> Tuple[List[np.ndarray], List[np.ndarray]]:
        """Extract camera poses and feature points from images"""
        camera_poses = []
        features = []
        
        # Use reconstruction service to extract camera data
        poses, feature_points = await self.reconstruction.estimate_camera_poses(
            [img['image'] for img in processed_images]
        )
        
        camera_poses = poses
        features = feature_points
        
        return camera_poses, features
        
    async def _generate_point_cloud(
        self, 
        features: List[np.ndarray], 
        camera_poses: List[np.ndarray]
    ) -> np.ndarray:
        """Generate dense 3D point cloud from features and camera poses"""
        # Use reconstruction service for triangulation
        point_cloud = await self.reconstruction.triangulate_points(features, camera_poses)
        
        # Filter outliers
        filtered_cloud = await self.reconstruction.filter_outliers(point_cloud)
        
        return filtered_cloud
        
    async def _create_mesh(
        self, 
        point_cloud: np.ndarray, 
        settings: ModelSettings
    ) -> trimesh.Trimesh:
        """Create mesh from point cloud using Poisson reconstruction"""
        try:
            # Create trimesh point cloud
            cloud = trimesh.points.PointCloud(point_cloud)
            
            # Use convex hull for now (in production, use Poisson reconstruction)
            mesh = cloud.convex_hull
            
            # Apply smoothing
            mesh = mesh.smoothed()
            
            # Scale according to settings
            mesh.apply_scale(settings.scale)
            
            return mesh
            
        except Exception as e:
            # Fallback: create simple mesh from point cloud
            vertices = point_cloud[:, :3]  # Take only XYZ coordinates
            
            # Create simple triangulation (Delaunay would be better)
            faces = self._simple_triangulation(vertices)
            
            mesh = trimesh.Trimesh(vertices=vertices, faces=faces)
            mesh.apply_scale(settings.scale)
            
            return mesh
            
    def _simple_triangulation(self, vertices: np.ndarray) -> np.ndarray:
        """Create simple triangulation for fallback mesh creation"""
        # This is a simplified triangulation - in production use proper algorithms
        n_vertices = len(vertices)
        faces = []
        
        # Create triangular faces using a simple approach
        for i in range(0, min(n_vertices - 2, 300), 3):  # Limit faces for performance
            faces.append([i, i + 1, i + 2])
            
        return np.array(faces) if faces else np.array([[0, 1, 2]])
        
    async def _apply_texture(
        self, 
        mesh: trimesh.Trimesh, 
        processed_images: List[Dict[str, Any]], 
        settings: ModelSettings
    ) -> trimesh.Trimesh:
        """Apply texture to the mesh using input images"""
        try:
            # For now, use the first image as primary texture
            if processed_images:
                primary_image = processed_images[0]['image']
                
                # Convert PIL to numpy if needed
                if isinstance(primary_image, Image.Image):
                    texture_array = np.array(primary_image)
                else:
                    texture_array = primary_image
                    
                # Create UV mapping (simplified)
                uv_coords = self._generate_uv_coordinates(mesh.vertices)
                
                # Apply texture
                visual = trimesh.visual.TextureVisuals(
                    uv=uv_coords,
                    image=primary_image
                )
                
                mesh.visual = visual
                
        except Exception as e:
            print(f"Warning: Could not apply texture: {e}")
            # Continue without texture
            
        return mesh
        
    def _generate_uv_coordinates(self, vertices: np.ndarray) -> np.ndarray:
        """Generate UV coordinates for texture mapping"""
        # Simple UV mapping based on vertex positions
        min_coords = vertices.min(axis=0)
        max_coords = vertices.max(axis=0)
        
        # Normalize to 0-1 range for UV mapping
        u = (vertices[:, 0] - min_coords[0]) / (max_coords[0] - min_coords[0] + 1e-8)
        v = (vertices[:, 1] - min_coords[1]) / (max_coords[1] - min_coords[1] + 1e-8)
        
        return np.column_stack([u, v])
        
    async def _export_glb(
        self, 
        mesh: trimesh.Trimesh, 
        output_path: str, 
        settings: ModelSettings
    ) -> Tuple[bool, Optional[ModelMetadata]]:
        """Export mesh to GLB format"""
        try:
            # Ensure output directory exists
            output_dir = Path(output_path).parent
            output_dir.mkdir(parents=True, exist_ok=True)
            
            # Export to GLB
            mesh.export(output_path)
            
            # Generate metadata
            metadata = ModelMetadata(
                vertices=len(mesh.vertices),
                triangles=len(mesh.faces),
                file_size=Path(output_path).stat().st_size,
                texture_size=(512, 512)  # Default texture size
            )
            
            return True, metadata
            
        except Exception as e:
            print(f"Export failed: {e}")
            return False, None
            
            
    async def get_model_stats(self, glb_path: str) -> Optional[Dict[str, Any]]:
        """Get statistics for a generated GLB model"""
        try:
            if not Path(glb_path).exists():
                return None
                
            # Load mesh to get stats
            mesh = trimesh.load(glb_path)
            
            stats = {
                'vertices': len(mesh.vertices) if hasattr(mesh, 'vertices') else 0,
                'faces': len(mesh.faces) if hasattr(mesh, 'faces') else 0,
                'file_size': Path(glb_path).stat().st_size,
                'has_texture': hasattr(mesh.visual, 'material'),
                'bounds': mesh.bounds.tolist() if hasattr(mesh, 'bounds') else None
            }
            
            return stats
            
        except Exception as e:
            print(f"Could not get model stats: {e}")
            return None
            
    def cleanup_temp_files(self, model_id: str):
        """Clean up temporary files for a model"""
        model_temp_dir = self.temp_dir / model_id
        if model_temp_dir.exists():
            shutil.rmtree(model_temp_dir)