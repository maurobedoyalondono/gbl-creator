"""Unit tests for reconstruction service"""

import pytest
import numpy as np
import trimesh
from unittest.mock import Mock, patch

from app.services.reconstruction import ReconstructionService
from tests.conftest import create_test_point_cloud


class TestReconstructionService:
    """Test cases for ReconstructionService"""
    
    @pytest.fixture
    def service(self):
        return ReconstructionService()
    
    @pytest.mark.asyncio
    async def test_estimate_camera_poses_insufficient_images(self, service):
        """Test camera pose estimation with insufficient images"""
        images = [np.random.rand(256, 256, 3)]  # Only one image
        
        with pytest.raises(ValueError, match="Need at least 2 images"):
            await service.estimate_camera_poses(images)
    
    @pytest.mark.asyncio
    async def test_estimate_camera_poses_success(self, service):
        """Test successful camera pose estimation"""
        # Create test images with some variation
        images = []
        for i in range(3):
            img = np.random.rand(256, 256, 3) * 255
            img = img.astype(np.uint8)
            images.append(img)
        
        camera_poses, feature_points = await service.estimate_camera_poses(images)
        
        assert len(camera_poses) == len(images)
        assert isinstance(camera_poses, list)
        assert all(pose.shape == (4, 4) for pose in camera_poses)
        assert isinstance(feature_points, list)
    
    @pytest.mark.asyncio
    async def test_triangulate_points_empty_features(self, service):
        """Test triangulation with empty feature points"""
        feature_points = []
        camera_poses = [np.eye(4), np.eye(4)]
        
        point_cloud = await service.triangulate_points(feature_points, camera_poses)
        
        # Should return fallback point cloud
        assert isinstance(point_cloud, np.ndarray)
        assert point_cloud.shape[1] == 3  # 3D points
        assert len(point_cloud) > 0
    
    @pytest.mark.asyncio
    async def test_triangulate_points_with_features(self, service):
        """Test triangulation with valid feature points"""
        # Create mock feature points
        feature_points = [{
            'pts1': np.random.rand(10, 2) * 256,  # 10 points in first image
            'pts2': np.random.rand(10, 2) * 256,  # 10 points in second image
            'pose1': np.eye(4),
            'pose2': np.array([
                [1, 0, 0, 1],  # Translation in x
                [0, 1, 0, 0],
                [0, 0, 1, 0],
                [0, 0, 0, 1]
            ])
        }]
        camera_poses = [np.eye(4), feature_points[0]['pose2']]
        
        point_cloud = await service.triangulate_points(feature_points, camera_poses)
        
        assert isinstance(point_cloud, np.ndarray)
        assert point_cloud.shape[1] == 3
    
    @pytest.mark.asyncio
    async def test_filter_outliers_statistical(self, service):
        """Test statistical outlier filtering"""
        point_cloud = create_test_point_cloud(100)
        
        # Add some outliers
        outliers = np.array([[10, 10, 10], [-10, -10, -10]])
        point_cloud_with_outliers = np.vstack([point_cloud, outliers])
        
        filtered = await service.filter_outliers(
            point_cloud_with_outliers, 
            method='statistical'
        )
        
        assert isinstance(filtered, np.ndarray)
        assert filtered.shape[1] == 3
        assert len(filtered) <= len(point_cloud_with_outliers)
    
    @pytest.mark.asyncio
    async def test_filter_outliers_radius(self, service):
        """Test radius-based outlier filtering"""
        point_cloud = create_test_point_cloud(100)
        
        filtered = await service.filter_outliers(point_cloud, method='radius')
        
        assert isinstance(filtered, np.ndarray)
        assert filtered.shape[1] == 3
        assert len(filtered) <= len(point_cloud)
    
    @pytest.mark.asyncio
    async def test_filter_outliers_small_cloud(self, service):
        """Test outlier filtering with small point cloud"""
        small_cloud = np.random.rand(10, 3)  # Very small cloud
        
        filtered = await service.filter_outliers(small_cloud)
        
        # Should return original cloud unchanged
        np.testing.assert_array_equal(filtered, small_cloud)
    
    @pytest.mark.asyncio
    async def test_create_mesh_from_point_cloud_insufficient_points(self, service):
        """Test mesh creation with insufficient points"""
        small_cloud = np.random.rand(2, 3)  # Only 2 points
        
        mesh = await service.create_mesh_from_point_cloud(small_cloud)
        
        assert isinstance(mesh, trimesh.Trimesh)
        # Should return fallback box
        assert len(mesh.vertices) > 0
        assert len(mesh.faces) > 0
    
    @pytest.mark.asyncio
    async def test_create_mesh_poisson(self, service):
        """Test Poisson mesh reconstruction"""
        point_cloud = create_test_point_cloud(1000)
        
        mesh = await service.create_mesh_from_point_cloud(
            point_cloud, 
            method='poisson'
        )
        
        assert isinstance(mesh, trimesh.Trimesh)
        assert len(mesh.vertices) > 0
        assert len(mesh.faces) > 0
    
    @pytest.mark.asyncio
    async def test_create_mesh_delaunay(self, service):
        """Test Delaunay mesh reconstruction"""
        point_cloud = create_test_point_cloud(100)
        
        with patch('scipy.spatial.Delaunay') as mock_delaunay:
            # Mock Delaunay triangulation
            mock_tri = Mock()
            mock_tri.simplices = np.array([[0, 1, 2], [1, 2, 3]])
            mock_delaunay.return_value = mock_tri
            
            mesh = await service.create_mesh_from_point_cloud(
                point_cloud, 
                method='delaunay'
            )
            
            assert isinstance(mesh, trimesh.Trimesh)
    
    @pytest.mark.asyncio
    async def test_create_mesh_alpha_shape(self, service):
        """Test alpha shape mesh reconstruction"""
        point_cloud = create_test_point_cloud(100)
        
        mesh = await service.create_mesh_from_point_cloud(
            point_cloud, 
            method='alpha_shape'
        )
        
        assert isinstance(mesh, trimesh.Trimesh)
        assert len(mesh.vertices) > 0
        assert len(mesh.faces) > 0
    
    @pytest.mark.asyncio
    async def test_optimize_mesh_topology(self, service):
        """Test mesh topology optimization"""
        # Create a simple mesh
        vertices = np.array([
            [0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]
        ])
        faces = np.array([[0, 1, 2], [0, 1, 3], [0, 2, 3], [1, 2, 3]])
        mesh = trimesh.Trimesh(vertices=vertices, faces=faces)
        
        optimized = await service.optimize_mesh_topology(mesh)
        
        assert isinstance(optimized, trimesh.Trimesh)
        assert len(optimized.vertices) > 0
        assert len(optimized.faces) > 0
    
    @pytest.mark.asyncio
    async def test_apply_texture_projection_no_images(self, service):
        """Test texture projection with no images"""
        vertices = np.array([[0, 0, 0], [1, 0, 0], [0, 1, 0]])
        faces = np.array([[0, 1, 2]])
        mesh = trimesh.Trimesh(vertices=vertices, faces=faces)
        
        textured = await service.apply_texture_projection(mesh, [], [])
        
        # Should return mesh unchanged
        assert isinstance(textured, trimesh.Trimesh)
        np.testing.assert_array_equal(textured.vertices, mesh.vertices)
    
    @pytest.mark.asyncio
    async def test_apply_texture_projection_with_images(self, service):
        """Test texture projection with images"""
        # Create simple mesh
        vertices = np.array([[0, 0, 0], [1, 0, 0], [0, 1, 0]])
        faces = np.array([[0, 1, 2]])
        mesh = trimesh.Trimesh(vertices=vertices, faces=faces)
        
        # Create test image
        images = [np.random.rand(256, 256, 3)]
        camera_poses = [np.eye(4)]
        
        textured = await service.apply_texture_projection(
            mesh, images, camera_poses
        )
        
        assert isinstance(textured, trimesh.Trimesh)
        assert hasattr(textured, 'visual')
    
    def test_fallback_point_cloud_creation(self, service):
        """Test fallback point cloud creation"""
        point_cloud = service._create_fallback_point_cloud()
        
        assert isinstance(point_cloud, np.ndarray)
        assert point_cloud.shape[1] == 3
        assert len(point_cloud) == 1000  # Default size
        
        # Points should be roughly on unit sphere
        distances = np.linalg.norm(point_cloud, axis=1)
        assert np.all(distances <= 1.0)  # All points within unit sphere
    
    def test_get_status_nonexistent(self, service):
        """Test getting status for non-existent model"""
        status = service.processing_status.get("nonexistent")
        assert status is None
    
    def test_get_status_existing(self, service):
        """Test getting status for existing model"""
        model_id = "test_model"
        test_status = {
            'status': 'processing',
            'progress': 50,
            'message': 'Test message'
        }
        service.processing_status[model_id] = test_status
        
        status = service.processing_status.get(model_id)
        assert status == test_status
    
    def test_cleanup_temp_files(self, service, test_temp_dir):
        """Test cleanup of temporary files"""
        model_id = "test_model"
        model_temp_dir = test_temp_dir / "reconstruction" / model_id
        model_temp_dir.mkdir(parents=True)
        
        # Create some test files
        (model_temp_dir / "test_file.txt").write_text("test")
        
        # Set temp_dir to our test directory
        service.temp_dir = test_temp_dir / "reconstruction"
        
        service.cleanup_temp_files(model_id)
        
        assert not model_temp_dir.exists()