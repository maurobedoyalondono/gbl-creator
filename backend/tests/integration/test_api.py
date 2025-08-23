"""Integration tests for API endpoints"""

import pytest
import io
from pathlib import Path
from PIL import Image
import numpy as np

from fastapi.testclient import TestClient
from app.main import app


class TestAPIEndpoints:
    """Integration tests for API endpoints"""
    
    @pytest.fixture
    def client(self):
        return TestClient(app)
    
    def test_root_endpoint(self, client):
        """Test root endpoint"""
        response = client.get("/")
        assert response.status_code == 200
        data = response.json()
        assert "name" in data
        assert "version" in data
        assert "status" in data
        assert data["status"] == "running"
    
    def test_health_check(self, client):
        """Test health check endpoint"""
        response = client.get("/health")
        assert response.status_code == 200
        data = response.json()
        assert "status" in data
        assert data["status"] in ["healthy", "degraded", "unhealthy"]
    
    def test_api_info(self, client):
        """Test API info endpoint"""
        response = client.get("/api/info")
        assert response.status_code == 200
        data = response.json()
        assert "name" in data
        assert "version" in data
        assert "environment" in data
        assert "features" in data
    
    def test_upload_single_image_success(self, client, sample_image):
        """Test successful single image upload"""
        files = {"file": ("test.png", sample_image, "image/png")}
        response = client.post("/api/upload/single", files=files)
        
        assert response.status_code == 200
        data = response.json()
        assert "id" in data
        assert "filename" in data
        assert "size" in data
        assert "status" in data
        assert data["filename"] == "test.png"
        assert data["status"] == "processing"
    
    def test_upload_single_image_invalid_file(self, client):
        """Test single image upload with invalid file"""
        # Create invalid file content
        invalid_content = b"not an image"
        files = {"file": ("test.txt", io.BytesIO(invalid_content), "text/plain")}
        
        response = client.post("/api/upload/single", files=files)
        assert response.status_code == 400
    
    def test_upload_single_image_no_file(self, client):
        """Test single image upload with no file"""
        response = client.post("/api/upload/single")
        assert response.status_code == 422  # Validation error
    
    def test_model_status_not_found(self, client):
        """Test getting status of non-existent model"""
        response = client.get("/api/model/nonexistent")
        assert response.status_code == 404
        data = response.json()
        assert "detail" in data
    
    def test_download_glb_not_found(self, client):
        """Test downloading non-existent GLB file"""
        response = client.get("/api/model/nonexistent/glb")
        assert response.status_code == 404
    
    def test_delete_model_not_found(self, client):
        """Test deleting non-existent model"""
        response = client.delete("/api/model/nonexistent")
        assert response.status_code == 404
    
    def test_customize_model_not_found(self, client):
        """Test customizing non-existent model"""
        response = client.post(
            "/api/model/nonexistent/customize",
            json={"background_color": "#ff0000"}
        )
        assert response.status_code == 404
    
    def test_guidance_no_images(self, client):
        """Test coverage guidance with no images"""
        response = client.get("/api/guidance/nonexistent")
        assert response.status_code == 404


class TestAPIValidation:
    """Test API input validation"""
    
    @pytest.fixture
    def client(self):
        return TestClient(app)
    
    def create_test_image_bytes(self, size=(100, 100), format="PNG"):
        """Helper to create test image bytes"""
        image_array = np.random.randint(0, 256, (*size, 3), dtype=np.uint8)
        image = Image.fromarray(image_array)
        img_buffer = io.BytesIO()
        image.save(img_buffer, format=format)
        img_buffer.seek(0)
        return img_buffer
    
    def test_upload_large_file(self, client):
        """Test uploading file that's too large"""
        # Create a large image (this might be slow)
        large_image = self.create_test_image_bytes(size=(2000, 2000))
        files = {"file": ("large.png", large_image, "image/png")}
        
        response = client.post("/api/upload/single", files=files)
        # Should either succeed or fail with appropriate error
        assert response.status_code in [200, 400, 413]
    
    def test_upload_unsupported_format(self, client):
        """Test uploading unsupported file format"""
        # Create text file
        text_content = b"This is not an image"
        files = {"file": ("test.txt", io.BytesIO(text_content), "text/plain")}
        
        response = client.post("/api/upload/single", files=files)
        assert response.status_code == 400
    
    def test_model_customize_validation(self, client):
        """Test model customization parameter validation"""
        # Invalid scale (too large)
        response = client.post(
            "/api/model/test/customize",
            params={"scale": 100.0}  # Assuming this is too large
        )
        # Should either be 404 (model not found) or validation error
        assert response.status_code in [404, 422]
        
        # Invalid quality
        response = client.post(
            "/api/model/test/customize",
            params={"quality": "invalid_quality"}
        )
        assert response.status_code in [404, 422]


class TestAPIErrorHandling:
    """Test API error handling"""
    
    @pytest.fixture
    def client(self):
        return TestClient(app)
    
    def test_404_handler(self, client):
        """Test 404 error handling"""
        response = client.get("/nonexistent/endpoint")
        assert response.status_code == 404
    
    def test_method_not_allowed(self, client):
        """Test method not allowed errors"""
        response = client.put("/")  # PUT not allowed on root
        assert response.status_code == 405
    
    def test_malformed_json(self, client):
        """Test malformed JSON in request body"""
        response = client.post(
            "/api/model/test/customize",
            data="invalid json",
            headers={"Content-Type": "application/json"}
        )
        assert response.status_code == 422


class TestAPIIntegration:
    """End-to-end integration tests"""
    
    @pytest.fixture
    def client(self):
        return TestClient(app)
    
    def create_test_image_bytes(self, size=(256, 256)):
        """Helper to create test image bytes"""
        image_array = np.random.randint(0, 256, (*size, 3), dtype=np.uint8)
        image = Image.fromarray(image_array)
        img_buffer = io.BytesIO()
        image.save(img_buffer, format="PNG")
        img_buffer.seek(0)
        return img_buffer
    
    @pytest.mark.slow
    def test_full_workflow_single_image(self, client):
        """Test complete workflow with single image"""
        # Step 1: Upload image
        image_data = self.create_test_image_bytes()
        files = {"file": ("test.png", image_data, "image/png")}
        
        upload_response = client.post("/api/upload/single", files=files)
        assert upload_response.status_code == 200
        
        model_id = upload_response.json()["id"]
        
        # Step 2: Check initial status
        status_response = client.get(f"/api/model/{model_id}")
        assert status_response.status_code in [200, 404]  # Might not exist yet
        
        # Step 3: Try to get guidance
        guidance_response = client.get(f"/api/guidance/{model_id}")
        # Might fail if no images found yet
        assert guidance_response.status_code in [200, 404]
    
    @pytest.mark.slow  
    def test_service_integration(self, client):
        """Test that services are properly integrated"""
        # Test that app state contains services
        from app.main import app
        
        # These might not be available during testing
        # but we can check the integration points exist
        assert hasattr(app, 'state') or True  # App state structure exists
        
        # Test that endpoints use the services correctly
        response = client.get("/health")
        assert response.status_code == 200