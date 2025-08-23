"""Test configuration and fixtures"""

import pytest
import asyncio
import tempfile
import shutil
from pathlib import Path
from fastapi.testclient import TestClient
from PIL import Image
import numpy as np
import io

from app.main import app, sio
from app.config import get_settings
from app.services.image_processor import ImageProcessor
from app.services.reconstruction import ReconstructionService
from app.services.glb_generator import GLBGenerator


@pytest.fixture
def settings():
    """Get test settings"""
    return get_settings()


@pytest.fixture
def client():
    """FastAPI test client"""
    return TestClient(app)


@pytest.fixture
def test_temp_dir():
    """Create temporary directory for tests"""
    temp_dir = Path(tempfile.mkdtemp())
    yield temp_dir
    # Cleanup
    shutil.rmtree(temp_dir, ignore_errors=True)


@pytest.fixture
def image_processor():
    """Image processor service fixture"""
    return ImageProcessor()


@pytest.fixture
def reconstruction_service():
    """Reconstruction service fixture"""
    return ReconstructionService()


@pytest.fixture
def glb_generator():
    """GLB generator service fixture"""
    return GLBGenerator()


@pytest.fixture
def sample_image():
    """Create a sample test image"""
    # Create a simple RGB image
    image_array = np.random.randint(0, 256, (256, 256, 3), dtype=np.uint8)
    image = Image.fromarray(image_array)
    
    # Save to bytes
    img_buffer = io.BytesIO()
    image.save(img_buffer, format='PNG')
    img_buffer.seek(0)
    
    return img_buffer


@pytest.fixture
def sample_image_file(test_temp_dir):
    """Create a sample image file on disk"""
    # Create a simple RGB image
    image_array = np.random.randint(0, 256, (256, 256, 3), dtype=np.uint8)
    image = Image.fromarray(image_array)
    
    # Save to file
    image_path = test_temp_dir / "test_image.png"
    image.save(image_path)
    
    return image_path


@pytest.fixture
def sample_images_list(test_temp_dir):
    """Create multiple sample image files"""
    image_paths = []
    
    for i in range(5):
        # Create different images
        image_array = np.random.randint(0, 256, (256, 256, 3), dtype=np.uint8)
        # Add some variation
        image_array[:, :, i % 3] = (image_array[:, :, i % 3] * 0.5 + 128 * (i + 1) / 6).astype(np.uint8)
        
        image = Image.fromarray(image_array)
        image_path = test_temp_dir / f"test_image_{i}.png"
        image.save(image_path)
        image_paths.append(image_path)
    
    return image_paths


@pytest.fixture
def mock_upload_file(sample_image):
    """Mock UploadFile object"""
    class MockUploadFile:
        def __init__(self, file_buffer, filename="test.png", content_type="image/png"):
            self.file = file_buffer
            self.filename = filename
            self.content_type = content_type
            self.size = len(file_buffer.getvalue())
            
        async def read(self):
            content = self.file.read()
            self.file.seek(0)
            return content
            
        async def seek(self, position):
            self.file.seek(position)
    
    return MockUploadFile(sample_image)


@pytest.fixture(scope="session")
def event_loop():
    """Create event loop for async tests"""
    loop = asyncio.new_event_loop()
    yield loop
    loop.close()


@pytest.fixture
async def async_client():
    """Async FastAPI test client"""
    from httpx import AsyncClient
    async with AsyncClient(app=app, base_url="http://test") as ac:
        yield ac


# Helper functions for tests
def create_test_image(size=(256, 256), format="PNG"):
    """Create a test image with random content"""
    image_array = np.random.randint(0, 256, (*size, 3), dtype=np.uint8)
    image = Image.fromarray(image_array)
    
    img_buffer = io.BytesIO()
    image.save(img_buffer, format=format)
    img_buffer.seek(0)
    
    return img_buffer, image


def create_test_point_cloud(num_points=1000):
    """Create a test 3D point cloud"""
    # Create random points on a sphere
    phi = np.random.uniform(0, 2 * np.pi, num_points)
    costheta = np.random.uniform(-1, 1, num_points)
    u = np.random.uniform(0, 1, num_points)
    
    theta = np.arccos(costheta)
    r = u ** (1/3)
    
    x = r * np.sin(theta) * np.cos(phi)
    y = r * np.sin(theta) * np.sin(phi)
    z = r * np.cos(theta)
    
    return np.column_stack([x, y, z])


# Test markers
pytestmark = pytest.mark.asyncio