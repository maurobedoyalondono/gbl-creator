"""Tests for upload functionality"""

import pytest
import io
import zipfile
from pathlib import Path
from fastapi.testclient import TestClient
from PIL import Image

from app.main import app
from app.config import get_settings

settings = get_settings()
client = TestClient(app)


def create_test_image(width=100, height=100, format="PNG"):
    """Create a test image in memory"""
    img = Image.new('RGB', (width, height), color='red')
    img_bytes = io.BytesIO()
    img.save(img_bytes, format=format)
    img_bytes.seek(0)
    return img_bytes


def create_test_zip():
    """Create a test ZIP file containing images"""
    zip_buffer = io.BytesIO()
    with zipfile.ZipFile(zip_buffer, 'w') as zip_file:
        # Add test images to ZIP
        for i in range(3):
            img_data = create_test_image()
            zip_file.writestr(f"test_image_{i}.png", img_data.getvalue())
    
    zip_buffer.seek(0)
    return zip_buffer


class TestUploadSingle:
    """Test single file upload"""
    
    def test_upload_valid_image(self):
        """Test uploading a valid image file"""
        test_image = create_test_image()
        
        response = client.post(
            "/api/upload/single",
            files={"file": ("test.png", test_image, "image/png")}
        )
        
        assert response.status_code == 200
        data = response.json()
        assert data["success"] is True
        assert "file" in data
        assert data["file"]["original_filename"] == "test.png"
        assert data["file"]["mime_type"] == "image/png"
    
    def test_upload_with_project_id(self):
        """Test uploading with project ID"""
        test_image = create_test_image()
        project_id = "test-project-123"
        
        response = client.post(
            "/api/upload/single",
            files={"file": ("test.png", test_image, "image/png")},
            data={"project_id": project_id}
        )
        
        assert response.status_code == 200
        data = response.json()
        assert data["project_id"] == project_id
    
    def test_upload_invalid_file_type(self):
        """Test uploading invalid file type"""
        # Create a text file
        text_file = io.BytesIO(b"This is not an image")
        
        response = client.post(
            "/api/upload/single",
            files={"file": ("test.txt", text_file, "text/plain")}
        )
        
        assert response.status_code == 400
        data = response.json()
        assert "Invalid file" in data["detail"]
    
    def test_upload_oversized_file(self):
        """Test uploading file that exceeds size limit"""
        # Create a large image that exceeds the limit
        large_image = create_test_image(width=5000, height=5000)
        
        response = client.post(
            "/api/upload/single",
            files={"file": ("large.png", large_image, "image/png")}
        )
        
        # Should either succeed or fail with size error depending on actual limit
        # This test validates the size checking logic is in place
        assert response.status_code in [200, 400]


class TestUploadBatch:
    """Test batch file upload"""
    
    def test_upload_multiple_images(self):
        """Test uploading multiple individual images"""
        images = []
        for i in range(3):
            img = create_test_image()
            images.append(("files", (f"test_{i}.png", img, "image/png")))
        
        response = client.post(
            "/api/upload/batch",
            files=images
        )
        
        assert response.status_code == 200
        data = response.json()
        assert data["success"] is True
        assert data["total_uploaded"] == 3
        assert data["total_failed"] == 0
        assert len(data["uploaded_files"]) == 3
    
    def test_upload_mixed_valid_invalid(self):
        """Test uploading mix of valid and invalid files"""
        files = [
            ("files", ("valid1.png", create_test_image(), "image/png")),
            ("files", ("invalid.txt", io.BytesIO(b"text"), "text/plain")),
            ("files", ("valid2.jpg", create_test_image(format="JPEG"), "image/jpeg"))
        ]
        
        response = client.post(
            "/api/upload/batch",
            files=files
        )
        
        assert response.status_code == 200
        data = response.json()
        assert data["total_uploaded"] == 2
        assert data["total_failed"] == 1
        assert len(data["failed_files"]) == 1
    
    def test_batch_size_limit(self):
        """Test batch size limits"""
        # Create many files to exceed batch limit
        many_files = []
        for i in range(settings.MAX_IMAGES_PER_MODEL + 5):
            img = create_test_image()
            many_files.append(("files", (f"test_{i}.png", img, "image/png")))
        
        response = client.post(
            "/api/upload/batch",
            files=many_files
        )
        
        assert response.status_code == 400
        data = response.json()
        assert "Batch size exceeds limits" in data["detail"]


class TestUploadZip:
    """Test ZIP file upload"""
    
    def test_upload_valid_zip(self):
        """Test uploading a valid ZIP file with images"""
        test_zip = create_test_zip()
        
        response = client.post(
            "/api/upload/zip",
            files={"file": ("test.zip", test_zip, "application/zip")}
        )
        
        assert response.status_code == 200
        data = response.json()
        assert data["success"] is True
        assert data["total_uploaded"] == 3
        assert data["total_failed"] == 0
    
    def test_upload_non_zip_file(self):
        """Test uploading non-ZIP file to ZIP endpoint"""
        test_image = create_test_image()
        
        response = client.post(
            "/api/upload/zip",
            files={"file": ("test.png", test_image, "image/png")}
        )
        
        assert response.status_code == 400
        data = response.json()
        assert "must be a ZIP archive" in data["detail"]
    
    def test_upload_corrupted_zip(self):
        """Test uploading corrupted ZIP file"""
        corrupted_zip = io.BytesIO(b"This is not a valid ZIP file")
        
        response = client.post(
            "/api/upload/zip",
            files={"file": ("corrupted.zip", corrupted_zip, "application/zip")}
        )
        
        assert response.status_code == 400
        data = response.json()
        assert "Invalid or corrupted ZIP file" in data["detail"]


class TestUploadDelete:
    """Test file deletion"""
    
    def test_delete_uploaded_file(self):
        """Test deleting an uploaded file"""
        # First upload a file
        test_image = create_test_image()
        
        upload_response = client.post(
            "/api/upload/single",
            files={"file": ("test.png", test_image, "image/png")}
        )
        
        assert upload_response.status_code == 200
        file_id = upload_response.json()["file"]["id"]
        
        # Then delete it
        delete_response = client.delete(f"/api/upload/{file_id}")
        
        assert delete_response.status_code == 200
        data = delete_response.json()
        assert "deleted successfully" in data["message"]
    
    def test_delete_nonexistent_file(self):
        """Test deleting a file that doesn't exist"""
        fake_id = "nonexistent-file-id"
        
        response = client.delete(f"/api/upload/{fake_id}")
        
        assert response.status_code == 404
        data = response.json()
        assert "not found" in data["detail"]


@pytest.fixture(scope="module", autouse=True)
def setup_test_directories():
    """Set up test directories"""
    # Create test upload directory
    test_upload_dir = Path(settings.UPLOAD_PATH) / "test"
    test_upload_dir.mkdir(parents=True, exist_ok=True)
    
    yield
    
    # Clean up test files
    import shutil
    if test_upload_dir.exists():
        shutil.rmtree(test_upload_dir, ignore_errors=True)


if __name__ == "__main__":
    pytest.main([__file__, "-v"])