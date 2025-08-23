"""Advanced 3D reconstruction service with multiple algorithms"""

import asyncio
from pathlib import Path
from typing import Dict, List, Optional, Any, Tuple, Union
import numpy as np
import trimesh
import logging
from PIL import Image
import cv2
import tempfile
import threading
from concurrent.futures import ThreadPoolExecutor
import time

from ..models.schemas import ModelSettings
from ..config import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()


class ReconstructionService:
    """Advanced service for 3D reconstruction from images using multiple techniques"""
    
    def __init__(self):
        """Initialize reconstruction service"""
        self.processing_status: Dict[str, Dict[str, Any]] = {}
        self.temp_dir = Path(tempfile.gettempdir()) / "glb_creator_reconstruction"
        self.temp_dir.mkdir(exist_ok=True)
        self.executor = ThreadPoolExecutor(max_workers=2)
        
        # Camera calibration parameters (can be improved with actual calibration)
        self.camera_matrix = np.array([
            [800, 0, 320],
            [0, 800, 240],
            [0, 0, 1]
        ], dtype=np.float32)
        
        self.distortion_coeffs = np.zeros((4, 1))
        
    async def process_single_image(self, model_id: str, image_path: Path) -> Optional[Path]:
        """
        Process a single image for 3D reconstruction
        
        Args:
            model_id: Unique model identifier
            image_path: Path to the input image
            
        Returns:
            Optional[Path]: Path to generated GLB file
        """
        try:
            # Update status
            self.processing_status[model_id] = {
                'status': 'processing',
                'progress': 0,
                'message': 'Starting reconstruction'
            }
            
            # Step 1: Preprocess image
            self.processing_status[model_id]['progress'] = 20
            self.processing_status[model_id]['message'] = 'Preprocessing image'
            processed_image = await self._preprocess_image(image_path)
            
            # Step 2: Generate 3D mesh (placeholder for TripoSR integration)
            self.processing_status[model_id]['progress'] = 50
            self.processing_status[model_id]['message'] = 'Generating 3D mesh'
            mesh = await self._generate_mesh_from_image(processed_image)
            
            # Step 3: Optimize mesh
            self.processing_status[model_id]['progress'] = 70
            self.processing_status[model_id]['message'] = 'Optimizing mesh'
            optimized_mesh = await self._optimize_mesh(mesh)
            
            # Step 4: Generate texture
            self.processing_status[model_id]['progress'] = 85
            self.processing_status[model_id]['message'] = 'Generating texture'
            textured_mesh = await self._generate_texture(optimized_mesh, processed_image)
            
            # Step 5: Export to GLB
            self.processing_status[model_id]['progress'] = 95
            self.processing_status[model_id]['message'] = 'Exporting to GLB'
            
            # Export to GLB using trimesh
            from ..config import get_settings
            settings = get_settings()
            
            # Create models directory if not exists
            models_dir = Path(settings.MODELS_PATH)
            models_dir.mkdir(parents=True, exist_ok=True)
            
            # Save mesh as GLB with project ID in filename for tracking
            project_id = self.processing_status.get(model_id, {}).get('project_id', 'unknown')
            glb_path = models_dir / f"{project_id}_{model_id}.glb"
            textured_mesh.export(str(glb_path))
            
            # Update final status
            self.processing_status[model_id] = {
                'status': 'ready',
                'progress': 100,
                'message': 'Model ready',
                'glb_path': str(glb_path)
            }
            
            return glb_path
            
        except Exception as e:
            logger.error(f"Error processing image for model {model_id}: {str(e)}")
            self.processing_status[model_id] = {
                'status': 'failed',
                'progress': 0,
                'message': f'Error: {str(e)}'
            }
            return None
    
    async def process_batch_images(
        self, 
        batch_id: str, 
        images: List[Dict[str, Any]]
    ) -> Optional[Path]:
        """
        Process multiple images for 3D reconstruction
        
        Args:
            batch_id: Batch identifier
            images: List of image information dictionaries
            
        Returns:
            Optional[Path]: Path to generated GLB file
        """
        try:
            # Update status
            self.processing_status[batch_id] = {
                'status': 'processing',
                'progress': 0,
                'message': f'Processing {len(images)} images'
            }
            
            # Process each image
            processed_images = []
            for i, img_info in enumerate(images):
                progress = int((i / len(images)) * 50)
                self.processing_status[batch_id]['progress'] = progress
                self.processing_status[batch_id]['message'] = f'Processing image {i+1}/{len(images)}'
                
                processed_img = await self._preprocess_image(Path(img_info['path']))
                processed_images.append(processed_img)
            
            # Generate 3D mesh from multiple views
            self.processing_status[batch_id]['progress'] = 60
            self.processing_status[batch_id]['message'] = 'Generating 3D mesh from multiple views'
            mesh = await self._generate_mesh_from_multiple_images(processed_images)
            
            # Optimize and texture
            self.processing_status[batch_id]['progress'] = 80
            optimized_mesh = await self._optimize_mesh(mesh)
            textured_mesh = await self._generate_texture(optimized_mesh, processed_images[0])
            
            # Export to GLB
            self.processing_status[batch_id]['progress'] = 95
            
            # Export to GLB using trimesh
            from ..config import get_settings
            settings = get_settings()
            
            # Create models directory if not exists
            models_dir = Path(settings.MODELS_PATH)
            models_dir.mkdir(parents=True, exist_ok=True)
            
            # Save mesh as GLB with project ID in filename
            project_id = self.processing_status.get(batch_id, {}).get('project_id', 'unknown')
            glb_path = models_dir / f"{project_id}_{batch_id}.glb"
            textured_mesh.export(str(glb_path))
            
            # Update final status
            self.processing_status[batch_id] = {
                'status': 'ready',
                'progress': 100,
                'message': 'Model ready',
                'glb_path': str(glb_path)
            }
            
            return glb_path
            
        except Exception as e:
            logger.error(f"Error processing batch {batch_id}: {str(e)}")
            self.processing_status[batch_id] = {
                'status': 'failed',
                'progress': 0,
                'message': f'Error: {str(e)}'
            }
            return None
    
    async def _preprocess_image(self, image_path: Path) -> np.ndarray:
        """
        Preprocess image for 3D reconstruction
        
        Args:
            image_path: Path to input image
            
        Returns:
            np.ndarray: Preprocessed image array
        """
        # Open and resize image
        img = Image.open(image_path)
        img = img.convert('RGB')
        
        # Resize to target size (512x512 default)
        target_size = (512, 512)
        img = img.resize(target_size, Image.Resampling.LANCZOS)
        
        # Convert to numpy array and normalize
        img_array = np.array(img).astype(np.float32) / 255.0
        
        return img_array
    
    async def _generate_mesh_from_image(self, image: np.ndarray) -> trimesh.Trimesh:
        """
        Generate 3D mesh from single image using depth estimation
        and surface reconstruction
        
        Args:
            image: Preprocessed image array
            
        Returns:
            trimesh.Trimesh: Generated 3D mesh
        """
        import cv2
        from scipy import ndimage
        
        height, width = image.shape[:2]
        
        # Convert to grayscale for processing
        if len(image.shape) == 3:
            gray = cv2.cvtColor((image * 255).astype(np.uint8), cv2.COLOR_RGB2GRAY)
        else:
            gray = (image * 255).astype(np.uint8)
        
        # Apply bilateral filter to reduce noise while keeping edges sharp
        filtered = cv2.bilateralFilter(gray, 9, 75, 75)
        
        # Use adaptive thresholding for better silhouette extraction
        binary = cv2.adaptiveThreshold(filtered, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, 
                                      cv2.THRESH_BINARY_INV, 11, 2)
        
        # Find contours
        contours, _ = cv2.findContours(binary, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        
        if contours:
            # Get the largest contour (main object)
            main_contour = max(contours, key=cv2.contourArea)
            
            # Create depth map from silhouette using distance transform
            mask = np.zeros(gray.shape, dtype=np.uint8)
            cv2.drawContours(mask, [main_contour], -1, 255, -1)
            
            # Distance transform gives us pseudo-depth
            dist = cv2.distanceTransform(mask, cv2.DIST_L2, 5)
            dist = cv2.normalize(dist, None, 0, 1.0, cv2.NORM_MINMAX)
            
            # Generate point cloud from depth map
            points = []
            
            # Sample points from the depth map
            step = 8  # Sampling step to reduce point density
            for y in range(0, height, step):
                for x in range(0, width, step):
                    if mask[y, x] > 0:
                        # Convert pixel to 3D point
                        z = dist[y, x] * 0.3  # Scale depth
                        px = (x - width/2) / width
                        # Convert Y coordinate - just use simple mapping
                        py = (y - height/2) / height
                        points.append([px, py, z])
            
            if len(points) > 10:
                points = np.array(points)
                
                # Create mesh using Delaunay triangulation
                from scipy.spatial import Delaunay
                
                # Project points to 2D for triangulation
                points_2d = points[:, :2]
                tri = Delaunay(points_2d)
                
                # Create front face mesh
                mesh = trimesh.Trimesh(vertices=points, faces=tri.simplices)
                
                # Extrude to create volume
                back_points = points.copy()
                back_points[:, 2] = -0.1  # Flat back
                
                # Combine front and back vertices
                all_vertices = np.vstack([points, back_points])
                
                # Create faces for back (reversed winding)
                back_faces = tri.simplices + len(points)
                back_faces = back_faces[:, [0, 2, 1]]
                
                # Create final mesh with volume
                mesh = trimesh.Trimesh(vertices=all_vertices, 
                                      faces=np.vstack([tri.simplices, back_faces]))
                
                # Fix normals to ensure they point outward
                mesh.fix_normals()
                
                # Smooth the mesh
                mesh = trimesh.smoothing.filter_laplacian(mesh, iterations=1)
            else:
                # Fallback to icosphere if not enough points
                mesh = trimesh.creation.icosphere(subdivisions=3, radius=0.5)
        else:
            # No contours found, create icosphere
            mesh = trimesh.creation.icosphere(subdivisions=3, radius=0.5)
        
        # Clean up mesh
        mesh.remove_degenerate_faces()
        mesh.remove_duplicate_faces()
        mesh.remove_unreferenced_vertices()
        mesh.fix_normals()
        
        # Apply 180-degree rotation around X-axis to fix upside-down orientation
        rotation_matrix = trimesh.transformations.rotation_matrix(
            3.14159,  # 180 degrees in radians (pi)
            [1, 0, 0],  # Rotate around X-axis
            mesh.centroid  # Rotate around mesh center
        )
        mesh.apply_transform(rotation_matrix)
        
        return mesh
    
    async def _generate_mesh_from_multiple_images(
        self, 
        images: List[np.ndarray]
    ) -> trimesh.Trimesh:
        """
        Generate 3D mesh from multiple images using multi-view reconstruction
        
        Args:
            images: List of preprocessed image arrays
            
        Returns:
            trimesh.Trimesh: Generated 3D mesh
        """
        from scipy.spatial import ConvexHull
        
        if not images:
            return trimesh.creation.icosphere(subdivisions=3, radius=0.5)
        
        # Generate meshes from ALL views - use all uploaded images
        view_meshes = []
        for i, img in enumerate(images):  # Process ALL images, not just 4
            logger.info(f"Processing view {i+1}/{len(images)}")
            mesh = await self._generate_mesh_from_image(img)
            
            # Rotate mesh based on view index to simulate different angles
            if i == 1:  # Side view
                mesh.apply_transform(trimesh.transformations.rotation_matrix(
                    np.pi/2, [0, 1, 0]))
            elif i == 2:  # Back view
                mesh.apply_transform(trimesh.transformations.rotation_matrix(
                    np.pi, [0, 1, 0]))
            elif i == 3:  # Other side
                mesh.apply_transform(trimesh.transformations.rotation_matrix(
                    -np.pi/2, [0, 1, 0]))
            
            view_meshes.append(mesh)
        
        # Merge meshes from different views
        if len(view_meshes) == 1:
            combined_mesh = view_meshes[0]
        else:
            # Combine all vertices
            all_vertices = np.vstack([m.vertices for m in view_meshes])
            
            # Use convex hull to create unified mesh
            try:
                hull = ConvexHull(all_vertices)
                combined_mesh = trimesh.Trimesh(vertices=all_vertices[hull.vertices], 
                                               faces=hull.simplices)
            except:
                # If convex hull fails, concatenate meshes
                combined_mesh = trimesh.util.concatenate(view_meshes)
        
        # Apply smoothing
        combined_mesh = trimesh.smoothing.filter_laplacian(combined_mesh, iterations=2)
        
        # Simplify mesh to target face count if needed
        target_faces = 25000  # Medium quality
        if len(combined_mesh.faces) > target_faces:
            # Try to simplify if method is available
            try:
                combined_mesh = combined_mesh.simplify_quadric_decimation(face_count=target_faces)
            except:
                # If open3d not available, keep original mesh
                logger.info(f"Keeping original mesh with {len(combined_mesh.faces)} faces")
        
        # Final cleanup
        combined_mesh.remove_degenerate_faces()
        combined_mesh.remove_duplicate_faces()
        combined_mesh.remove_unreferenced_vertices()
        combined_mesh.fix_normals()
        combined_mesh.fill_holes()
        
        return combined_mesh
    
    async def _optimize_mesh(self, mesh: trimesh.Trimesh) -> trimesh.Trimesh:
        """
        Optimize mesh (reduce polygons, smooth surfaces)
        
        Args:
            mesh: Input mesh
            
        Returns:
            trimesh.Trimesh: Optimized mesh
        """
        # Set target face count based on quality setting
        quality_faces = {
            'low': 10000,
            'medium': 25000,
            'high': 50000
        }
        # Use medium quality as default for now
        target_faces = quality_faces.get('medium', 25000)
        
        # Simplify mesh if needed using basic decimation
        if len(mesh.faces) > target_faces:
            # Skip simplification if open3d not available
            pass  # Keep original mesh size
        
        # Smooth mesh
        trimesh.smoothing.filter_laplacian(mesh, iterations=2)
        
        # Fix mesh issues
        mesh.fix_normals()
        mesh.remove_degenerate_faces()
        mesh.remove_duplicate_faces()
        mesh.remove_unreferenced_vertices()
        
        return mesh
    
    async def _generate_texture(
        self, 
        mesh: trimesh.Trimesh, 
        reference_image: np.ndarray
    ) -> trimesh.Trimesh:
        """
        Generate texture for mesh from reference image
        
        Args:
            mesh: Input mesh
            reference_image: Reference image for texture
            
        Returns:
            trimesh.Trimesh: Textured mesh
        """
        # Ensure image is in correct format
        if reference_image.dtype != np.uint8:
            if reference_image.max() <= 1.0:
                reference_image = (reference_image * 255).astype(np.uint8)
            else:
                reference_image = reference_image.astype(np.uint8)
        
        # Create UV coordinates using automatic unwrapping
        vertices = mesh.vertices.copy()
        
        # Normalize vertices for better UV mapping
        center = vertices.mean(axis=0)
        vertices_centered = vertices - center
        max_dist = np.max(np.linalg.norm(vertices_centered, axis=1))
        if max_dist > 0:
            vertices_normalized = vertices_centered / max_dist
        else:
            vertices_normalized = vertices_centered
        
        # Generate UV coordinates using cylindrical projection
        u = 0.5 + np.arctan2(vertices_normalized[:, 0], vertices_normalized[:, 2]) / (2 * np.pi)
        v = 0.5 + (vertices_normalized[:, 1] + 1) / 2
        
        # Ensure UV coordinates are in valid range
        u = np.clip(u, 0, 1)
        v = np.clip(v, 0, 1)
        
        uv = np.column_stack([u, v])
        
        # Create high-quality texture from reference image
        texture_size = 2048  # Higher resolution texture
        
        # Convert to PIL Image if needed
        if len(reference_image.shape) == 2:
            # Grayscale to RGB
            reference_image = np.stack([reference_image] * 3, axis=-1)
        
        texture_image = Image.fromarray(reference_image)
        texture_image = texture_image.resize((texture_size, texture_size), Image.Resampling.LANCZOS)
        
        # Apply some image enhancements
        from PIL import ImageEnhance
        enhancer = ImageEnhance.Sharpness(texture_image)
        texture_image = enhancer.enhance(1.2)
        
        # Create PBR material with the texture
        material = trimesh.visual.material.PBRMaterial(
            baseColorTexture=texture_image,
            roughnessFactor=0.3,  # Lower roughness for shinier appearance
            metallicFactor=0.1    # Slight metallic look
        )
        
        # Apply texture to mesh
        mesh.visual = trimesh.visual.TextureVisuals(
            uv=uv,
            material=material
        )
        
        return mesh
    
    async def estimate_camera_poses(
        self, 
        images: List[np.ndarray]
    ) -> Tuple[List[np.ndarray], List[np.ndarray]]:
        """
        Estimate camera poses from multiple images using structure from motion
        
        Args:
            images: List of image arrays
            
        Returns:
            Tuple of (camera_poses, feature_points)
        """
        if len(images) < 2:
            raise ValueError("Need at least 2 images for pose estimation")
            
        # Convert images to grayscale
        gray_images = []
        for img in images:
            if len(img.shape) == 3:
                gray = cv2.cvtColor(img, cv2.COLOR_RGB2GRAY)
            else:
                gray = img
            gray_images.append(gray)
            
        # Detect and match features between consecutive image pairs
        camera_poses = []
        feature_points = []
        
        # SIFT detector
        sift = cv2.SIFT_create()
        
        # Initialize with identity pose for first image
        camera_poses.append(np.eye(4))
        
        for i in range(len(gray_images) - 1):
            img1, img2 = gray_images[i], gray_images[i + 1]
            
            # Find keypoints and descriptors
            kp1, des1 = sift.detectAndCompute(img1, None)
            kp2, des2 = sift.detectAndCompute(img2, None)
            
            if des1 is None or des2 is None:
                # Fallback pose
                pose = np.eye(4)
                pose[0, 3] = i + 1  # Simple translation
                camera_poses.append(pose)
                continue
                
            # Match features
            matcher = cv2.BFMatcher(cv2.NORM_L2, crossCheck=True)
            matches = matcher.match(des1, des2)
            
            if len(matches) < 8:
                # Not enough matches for robust pose estimation
                pose = np.eye(4)
                pose[0, 3] = i + 1
                camera_poses.append(pose)
                continue
                
            # Extract matched points
            pts1 = np.array([kp1[m.queryIdx].pt for m in matches])
            pts2 = np.array([kp2[m.trainIdx].pt for m in matches])
            
            # Estimate fundamental matrix
            F, mask = cv2.findFundamentalMat(
                pts1, pts2, 
                cv2.FM_RANSAC, 
                ransacReprojThreshold=1.0, 
                confidence=0.99
            )
            
            if F is None:
                pose = np.eye(4)
                pose[0, 3] = i + 1
                camera_poses.append(pose)
                continue
                
            # Estimate essential matrix
            E = self.camera_matrix.T @ F @ self.camera_matrix
            
            # Recover pose from essential matrix
            _, R, t, mask = cv2.recoverPose(E, pts1, pts2, self.camera_matrix)
            
            # Create pose matrix
            pose = np.eye(4)
            pose[:3, :3] = R
            pose[:3, 3] = t.flatten()
            
            # Accumulate transformation
            if len(camera_poses) > 0:
                pose = camera_poses[-1] @ pose
                
            camera_poses.append(pose)
            
            # Store matched feature points for triangulation
            feature_points.append({
                'pts1': pts1[mask.ravel() == 1],
                'pts2': pts2[mask.ravel() == 1],
                'pose1': camera_poses[i],
                'pose2': pose
            })
            
        return camera_poses, feature_points
        
    async def triangulate_points(
        self, 
        feature_points: List[Dict[str, Any]], 
        camera_poses: List[np.ndarray]
    ) -> np.ndarray:
        """
        Triangulate 3D points from matched features and camera poses
        
        Args:
            feature_points: Matched feature points between image pairs
            camera_poses: Camera pose matrices
            
        Returns:
            np.ndarray: 3D point cloud
        """
        all_points_3d = []
        
        for fp in feature_points:
            pts1 = fp['pts1']
            pts2 = fp['pts2']
            pose1 = fp['pose1']
            pose2 = fp['pose2']
            
            # Create projection matrices
            P1 = self.camera_matrix @ pose1[:3, :]
            P2 = self.camera_matrix @ pose2[:3, :]
            
            # Triangulate points
            points_4d = cv2.triangulatePoints(P1, P2, pts1.T, pts2.T)
            
            # Convert from homogeneous to 3D coordinates
            points_3d = points_4d[:3] / points_4d[3]
            points_3d = points_3d.T
            
            # Filter out points that are too far or behind cameras
            valid_mask = (
                (points_3d[:, 2] > 0) &  # In front of cameras
                (np.linalg.norm(points_3d, axis=1) < 10)  # Reasonable distance
            )
            
            valid_points = points_3d[valid_mask]
            if len(valid_points) > 0:
                all_points_3d.append(valid_points)
                
        if not all_points_3d:
            # Fallback: create a simple point cloud
            return self._create_fallback_point_cloud()
            
        # Combine all 3D points
        point_cloud = np.vstack(all_points_3d)
        
        return point_cloud
        
    def _create_fallback_point_cloud(self) -> np.ndarray:
        """Create a simple fallback point cloud"""
        # Create a simple sphere point cloud
        phi = np.random.uniform(0, 2 * np.pi, 1000)
        costheta = np.random.uniform(-1, 1, 1000)
        u = np.random.uniform(0, 1, 1000)
        
        theta = np.arccos(costheta)
        r = u ** (1/3)
        
        x = r * np.sin(theta) * np.cos(phi)
        y = r * np.sin(theta) * np.sin(phi)
        z = r * np.cos(theta)
        
        return np.column_stack([x, y, z])
        
    async def filter_outliers(
        self, 
        point_cloud: np.ndarray, 
        method: str = 'statistical'
    ) -> np.ndarray:
        """
        Filter outliers from point cloud
        
        Args:
            point_cloud: Input point cloud
            method: Filtering method ('statistical' or 'radius')
            
        Returns:
            np.ndarray: Filtered point cloud
        """
        if len(point_cloud) < 50:
            return point_cloud
            
        if method == 'statistical':
            # Statistical outlier removal
            distances = []
            for i, point in enumerate(point_cloud):
                dists = np.linalg.norm(point_cloud - point, axis=1)
                dists = np.sort(dists)[1:11]  # k=10 nearest neighbors
                distances.append(np.mean(dists))
                
            distances = np.array(distances)
            mean_dist = np.mean(distances)
            std_dist = np.std(distances)
            
            # Keep points within 2 standard deviations
            mask = distances < (mean_dist + 2 * std_dist)
            return point_cloud[mask]
            
        elif method == 'radius':
            # Radius outlier removal
            filtered_points = []
            for point in point_cloud:
                dists = np.linalg.norm(point_cloud - point, axis=1)
                neighbors = np.sum(dists < 0.1)  # Points within radius 0.1
                
                if neighbors > 5:  # Minimum 5 neighbors
                    filtered_points.append(point)
                    
            return np.array(filtered_points) if filtered_points else point_cloud
        else:
            return point_cloud
            
    async def create_mesh_from_point_cloud(
        self, 
        point_cloud: np.ndarray, 
        method: str = 'poisson'
    ) -> trimesh.Trimesh:
        """
        Create mesh from point cloud using various reconstruction methods
        
        Args:
            point_cloud: Input point cloud
            method: Reconstruction method ('poisson', 'delaunay', 'alpha_shape')
            
        Returns:
            trimesh.Trimesh: Reconstructed mesh
        """
        if len(point_cloud) < 4:
            # Fallback to simple primitive
            return trimesh.creation.box(extents=[1, 1, 1])
            
        try:
            if method == 'poisson':
                return await self._poisson_reconstruction(point_cloud)
            elif method == 'delaunay':
                return await self._delaunay_reconstruction(point_cloud)
            elif method == 'alpha_shape':
                return await self._alpha_shape_reconstruction(point_cloud)
            else:
                # Default to convex hull
                return trimesh.convex.convex_hull(point_cloud)
                
        except Exception as e:
            logger.warning(f"Mesh reconstruction failed with {method}: {e}")
            # Fallback to convex hull
            try:
                return trimesh.convex.convex_hull(point_cloud)
            except:
                # Final fallback
                return trimesh.creation.box(extents=[1, 1, 1])
                
    async def _poisson_reconstruction(self, point_cloud: np.ndarray) -> trimesh.Trimesh:
        """Poisson surface reconstruction (simplified version)"""
        # This is a simplified version - full Poisson reconstruction requires more complex implementation
        # For now, use convex hull with some smoothing
        hull = trimesh.convex.convex_hull(point_cloud)
        
        # Add some noise to make it more interesting
        vertices = hull.vertices
        noise = np.random.normal(0, 0.05, vertices.shape)
        hull.vertices = vertices + noise
        
        # Smooth the mesh
        hull = hull.smoothed()
        
        return hull
        
    async def _delaunay_reconstruction(self, point_cloud: np.ndarray) -> trimesh.Trimesh:
        """3D Delaunay triangulation reconstruction"""
        try:
            from scipy.spatial import Delaunay
            
            # Create Delaunay triangulation
            tri = Delaunay(point_cloud)
            
            # Extract surface triangles (simplified approach)
            # In practice, you'd need alpha shapes or other methods to extract the surface
            faces = tri.simplices
            
            # Create mesh
            mesh = trimesh.Trimesh(vertices=point_cloud, faces=faces)
            
            # Clean up the mesh
            mesh.remove_degenerate_faces()
            mesh.remove_duplicate_faces()
            mesh.remove_unreferenced_vertices()
            
            return mesh
            
        except ImportError:
            # Fallback if scipy is not available
            return trimesh.convex.convex_hull(point_cloud)
            
    async def _alpha_shape_reconstruction(self, point_cloud: np.ndarray) -> trimesh.Trimesh:
        """Alpha shape reconstruction"""
        # Simplified alpha shape - in practice, use libraries like alphashape
        try:
            # Use convex hull as approximation
            hull = trimesh.convex.convex_hull(point_cloud)
            
            # Refine based on alpha parameter
            alpha = 0.1
            
            # This is a placeholder - real alpha shapes are more complex
            return hull
            
        except Exception:
            return trimesh.convex.convex_hull(point_cloud)
            
    async def optimize_mesh_topology(self, mesh: trimesh.Trimesh) -> trimesh.Trimesh:
        """Optimize mesh topology and geometry"""
        try:
            # Remove degenerate faces
            mesh.remove_degenerate_faces()
            mesh.remove_duplicate_faces()
            mesh.remove_unreferenced_vertices()
            
            # Fix normals
            mesh.fix_normals()
            
            # Merge close vertices
            mesh.merge_vertices()
            
            # Smooth if necessary
            if len(mesh.faces) > 1000:
                # Apply Laplacian smoothing
                trimesh.smoothing.filter_laplacian(mesh, iterations=1)
                
            return mesh
            
        except Exception as e:
            logger.warning(f"Mesh optimization failed: {e}")
            return mesh
            
    async def apply_texture_projection(
        self, 
        mesh: trimesh.Trimesh, 
        images: List[np.ndarray],
        camera_poses: List[np.ndarray]
    ) -> trimesh.Trimesh:
        """Apply texture using multi-view projection"""
        try:
            if not images or not camera_poses:
                return mesh
                
            # Use the first image as primary texture
            primary_image = images[0]
            
            # Create UV coordinates using spherical projection
            vertices = mesh.vertices
            
            # Normalize vertices
            center = vertices.mean(axis=0)
            vertices_centered = vertices - center
            
            # Spherical projection
            r = np.linalg.norm(vertices_centered, axis=1)
            r[r == 0] = 1e-8  # Avoid division by zero
            
            theta = np.arccos(np.clip(vertices_centered[:, 2] / r, -1, 1))
            phi = np.arctan2(vertices_centered[:, 1], vertices_centered[:, 0])
            
            # Convert to UV coordinates
            u = (phi + np.pi) / (2 * np.pi)
            v = theta / np.pi
            
            uv = np.column_stack([u, v])
            
            # Create texture
            texture_image = Image.fromarray((primary_image * 255).astype(np.uint8))
            
            # Apply texture to mesh
            mesh.visual = trimesh.visual.TextureVisuals(
                uv=uv,
                image=texture_image
            )
            
            return mesh
            
        except Exception as e:
            logger.warning(f"Texture application failed: {e}")
            return mesh
            
    async def get_status(self, model_id: str) -> Optional[Dict[str, Any]]:
        """
        Get processing status for a model
        
        Args:
            model_id: Model identifier
            
        Returns:
            Optional[Dict]: Status information
        """
        return self.processing_status.get(model_id)
        
    def cleanup_temp_files(self, model_id: str):
        """Clean up temporary files for a model"""
        model_temp_dir = self.temp_dir / model_id
        if model_temp_dir.exists():
            import shutil
            shutil.rmtree(model_temp_dir)
    
    async def start_generation(
        self,
        project_id: str,
        quality: str = "medium",
        background_color: str = "#ffffff",
        scale_factor: float = 1.0,
        image_ids: Optional[List[str]] = None
    ) -> str:
        """
        Start 3D model generation from project images
        
        Args:
            project_id: Project identifier
            quality: Model quality setting
            background_color: Background color
            scale_factor: Model scale factor
            image_ids: Optional list of specific image IDs to use
            
        Returns:
            str: Generated model ID
        """
        import uuid
        from ..config import get_settings
        
        settings = get_settings()
        model_id = str(uuid.uuid4())
        
        # Validate project has images
        project_path = Path(settings.UPLOAD_PATH) / project_id
        
        if image_ids:
            # Use only specified images
            image_files = []
            for img_id in image_ids:
                # Look for image with this ID
                img_path = project_path / f"{img_id}.jpg"
                if not img_path.exists():
                    img_path = project_path / f"{img_id}.png"
                if not img_path.exists():
                    img_path = project_path / f"{img_id}.jpeg"
                if img_path.exists():
                    image_files.append(img_path)
            logger.info(f"Using specific images: {[f.name for f in image_files]}")
        else:
            # Use all images in project (backward compatibility)
            image_files = list(project_path.glob("*.png")) + list(project_path.glob("*.jpg")) + list(project_path.glob("*.jpeg"))
            # Sort by modification time and take only the most recent ones (up to 10)
            image_files = sorted(image_files, key=lambda p: p.stat().st_mtime, reverse=True)[:10]
            logger.info(f"Using most recent images: {[f.name for f in image_files]}")
        
        if len(image_files) < 1:
            raise ValueError("Invalid project or insufficient images")
        
        # Initialize processing status
        self.processing_status[model_id] = {
            'id': model_id,
            'project_id': project_id,
            'status': 'pending',
            'progress': 0.0,
            'message': 'Generation queued',
            'created_at': time.time(),
            'quality': quality,
            'background_color': background_color,
            'scale_factor': scale_factor
        }
        
        # Start background processing task
        asyncio.create_task(self._process_generation_task(model_id, image_files, quality))
        
        return model_id
    
    async def get_model_status(self, model_id: str) -> Optional[Dict[str, Any]]:
        """
        Get model generation status
        
        Args:
            model_id: Model identifier
            
        Returns:
            Optional[Dict]: Model status information
        """
        from ..config import get_settings
        
        settings = get_settings()
        
        # Check if model file exists (completed)
        # Try to find with new naming format first
        models_path = Path(settings.MODELS_PATH)
        model_files = list(models_path.glob(f"*_{model_id}.glb"))
        
        if model_files:
            return {
                'id': model_id,
                'status': 'completed',
                'progress': 1.0,
                'message': 'Model ready',
                'glb_url': f"/api/model/{model_id}/download"
            }
        
        # Fallback to old naming
        model_path = models_path / f"{model_id}.glb"
        if model_path.exists():
            return {
                'id': model_id,
                'status': 'completed',
                'progress': 1.0,
                'message': 'Model ready',
                'glb_url': f"/api/model/{model_id}/download"
            }
        
        # Return processing status if available
        return self.processing_status.get(model_id)
    
    async def _process_generation_task(self, model_id: str, image_files: List[Path], quality: str):
        """
        Background task for processing 3D model generation
        
        Args:
            model_id: Model identifier
            image_files: List of image file paths
            quality: Quality setting
        """
        try:
            # Sort image files by modification time to use the most recent ones
            image_files = sorted(image_files, key=lambda p: p.stat().st_mtime, reverse=True)
            
            logger.info(f"Starting generation task for model {model_id} with {len(image_files)} images")
            logger.info(f"Using images: {[f.name for f in image_files]}")
            
            # Update status to processing
            self.processing_status[model_id].update({
                'status': 'processing',
                'progress': 0.1,
                'message': 'Starting 3D reconstruction'
            })
            
            if len(image_files) == 1:
                logger.info(f"Processing single image: {image_files[0]}")
                # Single image reconstruction
                result = await self.process_single_image(model_id, image_files[0])
            else:
                logger.info(f"Processing {len(image_files)} images: {[f.name for f in image_files]}")
                # Multi-image reconstruction
                image_info = [{'path': str(p)} for p in image_files]
                result = await self.process_batch_images(model_id, image_info)
            
            if result:
                logger.info(f"Model generation completed for {model_id}, saved to {result}")
                self.processing_status[model_id].update({
                    'status': 'completed',
                    'progress': 1.0,
                    'message': 'Model generation completed',
                    'glb_path': str(result)
                })
                
                # Send WebSocket notification if available
                try:
                    from ..api.websocket import emit_model_ready
                    await emit_model_ready(model_id, str(result))
                except Exception as ws_error:
                    logger.warning(f"Failed to send WebSocket notification: {ws_error}")
            else:
                raise Exception("Model generation failed")
                
        except Exception as e:
            logger.error(f"Generation task failed for model {model_id}: {e}", exc_info=True)
            self.processing_status[model_id].update({
                'status': 'failed',
                'progress': 0.0,
                'message': f'Generation failed: {str(e)}'
            })
    
    async def _validate_project_images(self, project_id: str) -> bool:
        """Validate project has sufficient images"""
        from ..config import get_settings
        
        settings = get_settings()
        project_path = Path(settings.UPLOAD_PATH) / project_id
        
        if not project_path.exists():
            return False
            
        image_files = list(project_path.glob("*.png")) + list(project_path.glob("*.jpg")) + list(project_path.glob("*.jpeg"))
        return len(image_files) >= 1
    
    def _estimate_processing_time(self, num_images: int, quality: str) -> float:
        """Estimate processing time in seconds"""
        base_time = 30  # Base time in seconds
        image_factor = num_images * 5  # 5 seconds per additional image
        
        quality_multipliers = {
            'low': 0.5,
            'medium': 1.0,
            'high': 2.0,
            'ultra': 3.0
        }
        
        quality_factor = quality_multipliers.get(quality, 1.0)
        
        return base_time + image_factor * quality_factor