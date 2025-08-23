"""Tests for 3D reconstruction service"""

import pytest
import tempfile
import shutil
from pathlib import Path
from unittest.mock import Mock, patch, AsyncMock
from PIL import Image
import io

from app.services.reconstruction import ReconstructionService
from app.models.schemas import ModelQuality, ProcessingStatus
from app.config import get_settings

settings = get_settings()


def create_test_image(width=512, height=512, format="PNG"):
    """Create a test image file"""
    img = Image.new('RGB', (width, height), color='blue')
    img_bytes = io.BytesIO()
    img.save(img_bytes, format=format)
    img_bytes.seek(0)
    return img_bytes


@pytest.fixture
def reconstruction_service():
    """Create reconstruction service instance"""
    return ReconstructionService()


@pytest.fixture
def temp_image_files():
    """Create temporary image files for testing"""
    temp_dir = Path(tempfile.mkdtemp())
    image_files = []
    
    # Create test images
    for i in range(3):
        img_path = temp_dir / f"test_image_{i}.png"
        img = Image.new('RGB', (512, 512), color=['red', 'green', 'blue'][i])
        img.save(img_path)
        image_files.append(img_path)
    
    yield image_files
    
    # Cleanup
    shutil.rmtree(temp_dir, ignore_errors=True)


class TestReconstructionService:
    """Test reconstruction service functionality"""
    
    @pytest.mark.asyncio
    async def test_service_initialization(self, reconstruction_service):
        """Test service initializes correctly"""
        assert reconstruction_service is not None
        assert hasattr(reconstruction_service, 'model_loaded')
        # Don't require model to be loaded in tests by default
    
    @pytest.mark.asyncio
    async def test_start_generation(self, reconstruction_service):
        """Test starting model generation"""
        project_id = "test-project-123"
        
        with patch.object(reconstruction_service, '_validate_project_images', return_value=True):
            with patch.object(reconstruction_service, '_queue_generation_task', return_value="model-id-123") as mock_queue:
                model_id = await reconstruction_service.start_generation(
                    project_id=project_id,
                    quality=ModelQuality.MEDIUM
                )
                
                assert model_id is not None
                mock_queue.assert_called_once()
    
    @pytest.mark.asyncio
    async def test_get_model_status_pending(self, reconstruction_service):
        """Test getting status of pending model"""
        model_id = "test-model-123"
        
        # Mock a pending status
        with patch.object(reconstruction_service, '_get_processing_status') as mock_status:
            mock_status.return_value = {
                'id': model_id,
                'status': ProcessingStatus.PROCESSING,
                'progress': 0.5,
                'message': 'Generating mesh...'
            }
            
            status = await reconstruction_service.get_model_status(model_id)
            assert status['status'] == ProcessingStatus.PROCESSING
            assert status['progress'] == 0.5
    
    @pytest.mark.asyncio
    async def test_get_model_status_completed(self, reconstruction_service):
        """Test getting status of completed model"""
        model_id = "completed-model-123"
        
        # Mock completed model
        with patch('pathlib.Path.exists', return_value=True):
            status = await reconstruction_service.get_model_status(model_id)
            assert status is not None
    
    @pytest.mark.asyncio
    async def test_preprocess_images(self, reconstruction_service, temp_image_files):
        """Test image preprocessing"""
        processed_images = await reconstruction_service._preprocess_images(temp_image_files)
        
        assert len(processed_images) == len(temp_image_files)
        for processed in processed_images:
            assert processed.exists()
            # Verify processed image is valid
            with Image.open(processed) as img:
                assert img.size[0] > 0
                assert img.size[1] > 0
    
    @pytest.mark.asyncio 
    async def test_validate_project_images_valid(self, reconstruction_service, temp_image_files):
        """Test validation with valid images"""
        # Create a fake project directory with images
        project_dir = temp_image_files[0].parent
        
        with patch.object(reconstruction_service, '_get_project_images', return_value=temp_image_files):
            is_valid = await reconstruction_service._validate_project_images("test-project")
            assert is_valid is True
    
    @pytest.mark.asyncio
    async def test_validate_project_images_insufficient(self, reconstruction_service):
        """Test validation with insufficient images"""
        # Mock project with only 1 image (need at least 2)
        single_image = [Path("/fake/image.png")]
        
        with patch.object(reconstruction_service, '_get_project_images', return_value=single_image):
            is_valid = await reconstruction_service._validate_project_images("test-project")
            assert is_valid is False
    
    @pytest.mark.asyncio
    async def test_estimate_processing_time(self, reconstruction_service):
        """Test processing time estimation"""
        # Test with different parameters
        time_low = reconstruction_service._estimate_processing_time(3, ModelQuality.LOW)
        time_high = reconstruction_service._estimate_processing_time(3, ModelQuality.HIGH)
        time_more_images = reconstruction_service._estimate_processing_time(10, ModelQuality.MEDIUM)
        
        assert time_low < time_high  # Higher quality takes longer
        assert time_more_images > reconstruction_service._estimate_processing_time(3, ModelQuality.MEDIUM)  # More images take longer
    
    @pytest.mark.asyncio
    async def test_generate_mesh_mock(self, reconstruction_service, temp_image_files):
        """Test mesh generation with mocked ML model"""
        with patch.object(reconstruction_service, '_load_triposr_model') as mock_load:
            with patch.object(reconstruction_service, '_run_triposr_inference') as mock_inference:
                # Mock successful mesh generation
                mock_inference.return_value = "/fake/path/to/mesh.obj"
                
                mesh_path = await reconstruction_service._generate_mesh(
                    temp_image_files,
                    quality=ModelQuality.MEDIUM
                )
                
                assert mesh_path == "/fake/path/to/mesh.obj"
                mock_inference.assert_called_once()
    
    @pytest.mark.asyncio
    async def test_error_handling(self, reconstruction_service):
        """Test error handling in generation process"""
        project_id = "invalid-project"
        
        with patch.object(reconstruction_service, '_validate_project_images', return_value=False):
            with pytest.raises(ValueError, match="Invalid project or insufficient images"):
                await reconstruction_service.start_generation(project_id)
    
    @pytest.mark.asyncio
    async def test_concurrent_generations(self, reconstruction_service):
        """Test handling multiple concurrent generations"""
        project_ids = ["project-1", "project-2", "project-3"]
        
        with patch.object(reconstruction_service, '_validate_project_images', return_value=True):
            with patch.object(reconstruction_service, '_queue_generation_task') as mock_queue:
                mock_queue.side_effect = [f"model-{i}" for i in range(3)]
                
                # Start multiple generations
                model_ids = []
                for pid in project_ids:
                    model_id = await reconstruction_service.start_generation(pid)
                    model_ids.append(model_id)
                
                assert len(set(model_ids)) == 3  # All should be unique
                assert mock_queue.call_count == 3


class TestReconstructionIntegration:
    """Integration tests for reconstruction workflow"""
    
    @pytest.mark.asyncio
    @pytest.mark.slow
    async def test_full_workflow_mock(self, reconstruction_service, temp_image_files):
        """Test complete workflow with mocked components"""
        project_id = "integration-test"
        
        with patch.object(reconstruction_service, '_get_project_images', return_value=temp_image_files):
            with patch.object(reconstruction_service, '_generate_mesh') as mock_mesh:
                with patch.object(reconstruction_service, '_convert_to_glb') as mock_glb:
                    mock_mesh.return_value = "/fake/mesh.obj"
                    mock_glb.return_value = "/fake/model.glb"
                    
                    # Start generation
                    model_id = await reconstruction_service.start_generation(project_id)
                    assert model_id is not None
                    
                    # Check status updates
                    status = await reconstruction_service.get_model_status(model_id)
                    assert status is not None


@pytest.mark.integration
class TestReconstructionPerformance:
    """Performance tests for reconstruction"""
    
    @pytest.mark.asyncio
    async def test_memory_usage(self, reconstruction_service, temp_image_files):
        """Test memory usage doesn't exceed limits"""
        import psutil
        import os
        
        process = psutil.Process(os.getpid())
        initial_memory = process.memory_info().rss / 1024 / 1024  # MB
        
        # Mock heavy processing
        with patch.object(reconstruction_service, '_generate_mesh'):
            await reconstruction_service._preprocess_images(temp_image_files)
        
        final_memory = process.memory_info().rss / 1024 / 1024  # MB
        memory_increase = final_memory - initial_memory
        
        # Should not increase by more than reasonable amount (500MB for test)
        assert memory_increase < 500
    
    @pytest.mark.asyncio
    async def test_processing_timeout(self, reconstruction_service):
        """Test processing respects timeout limits"""
        import asyncio
        
        with patch.object(reconstruction_service, '_generate_mesh') as mock_mesh:
            # Simulate long-running process
            async def slow_generation(*args, **kwargs):
                await asyncio.sleep(2)  # 2 second delay
                return "/fake/mesh.obj"
            
            mock_mesh.side_effect = slow_generation
            
            # Set short timeout
            with patch.object(reconstruction_service, 'processing_timeout', 1):  # 1 second timeout
                with pytest.raises(asyncio.TimeoutError):
                    await reconstruction_service._generate_mesh([], ModelQuality.LOW)


if __name__ == "__main__":
    pytest.main([__file__, "-v"])