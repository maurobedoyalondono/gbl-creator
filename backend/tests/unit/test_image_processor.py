"""Unit tests for image processor service"""

import pytest
import numpy as np
from PIL import Image
import tempfile
from pathlib import Path

from app.services.image_processor import ImageProcessor
from app.models.schemas import ModelSettings


class TestImageProcessor:
    """Test cases for ImageProcessor service"""
    
    @pytest.fixture
    def processor(self):
        return ImageProcessor()
    
    @pytest.mark.asyncio
    async def test_validate_image_valid(self, processor, sample_image_file):
        """Test image validation with valid image"""
        result = await processor.validate_image(sample_image_file)
        assert result is True
    
    @pytest.mark.asyncio
    async def test_validate_image_invalid_path(self, processor):
        """Test image validation with invalid path"""
        result = await processor.validate_image("nonexistent.jpg")
        assert result is False
    
    @pytest.mark.asyncio
    async def test_load_image_success(self, processor, sample_image_file):
        """Test successful image loading"""
        image = await processor.load_image(sample_image_file)
        assert image is not None
        assert isinstance(image, Image.Image)
        assert image.mode == 'RGB'
    
    @pytest.mark.asyncio
    async def test_load_image_failure(self, processor):
        """Test image loading failure"""
        image = await processor.load_image("nonexistent.jpg")
        assert image is None
    
    @pytest.mark.asyncio
    async def test_resize_image_maintain_aspect(self, processor, sample_image_file):
        """Test image resizing with aspect ratio maintenance"""
        original_image = await processor.load_image(sample_image_file)
        resized = await processor.resize_image(
            original_image, 
            (512, 512), 
            maintain_aspect=True
        )
        
        assert resized.size == (512, 512)
        assert isinstance(resized, Image.Image)
    
    @pytest.mark.asyncio
    async def test_resize_image_no_aspect(self, processor, sample_image_file):
        """Test image resizing without aspect ratio maintenance"""
        original_image = await processor.load_image(sample_image_file)
        resized = await processor.resize_image(
            original_image, 
            (400, 300), 
            maintain_aspect=False
        )
        
        assert resized.size == (400, 300)
    
    @pytest.mark.asyncio
    async def test_enhance_image(self, processor, sample_image_file):
        """Test image enhancement"""
        original_image = await processor.load_image(sample_image_file)
        enhanced = await processor.enhance_image(original_image)
        
        assert isinstance(enhanced, Image.Image)
        assert enhanced.size == original_image.size
    
    @pytest.mark.asyncio
    async def test_extract_features(self, processor, sample_image_file):
        """Test feature extraction from image"""
        image = await processor.load_image(sample_image_file)
        features = await processor.extract_features(image)
        
        assert isinstance(features, dict)
        assert 'sift_keypoints' in features
        assert 'orb_keypoints' in features
        assert 'image_quality_score' in features
        assert isinstance(features['sift_keypoints'], int)
        assert isinstance(features['orb_keypoints'], int)
        assert 0 <= features['image_quality_score'] <= 1
    
    @pytest.mark.asyncio
    async def test_analyze_coverage_insufficient(self, processor):
        """Test coverage analysis with insufficient images"""
        images = []  # Empty list
        coverage = await processor.analyze_coverage(images)
        
        assert coverage['coverage_score'] == 0
        assert coverage['sufficient_coverage'] is False
        assert 'recommendations' in coverage
        assert len(coverage['recommendations']) > 0
    
    @pytest.mark.asyncio
    async def test_analyze_coverage_sufficient(self, processor, sample_images_list):
        """Test coverage analysis with sufficient images"""
        images = []
        for path in sample_images_list:
            image = await processor.load_image(path)
            images.append(image)
        
        coverage = await processor.analyze_coverage(images)
        
        assert isinstance(coverage['coverage_score'], int)
        assert 0 <= coverage['coverage_score'] <= 100
        assert isinstance(coverage['sufficient_coverage'], bool)
        assert 'total_images' in coverage
        assert coverage['total_images'] == len(images)
    
    @pytest.mark.asyncio
    async def test_prepare_for_reconstruction(self, processor, sample_images_list):
        """Test image preparation for reconstruction"""
        settings = ModelSettings(
            background_color="#ffffff",
            scale=1.0,
            quality="medium"
        )
        
        result = await processor.prepare_for_reconstruction(
            sample_images_list, 
            settings
        )
        
        assert 'processed_images' in result
        assert 'failed_images' in result
        assert 'coverage_analysis' in result
        assert 'success_count' in result
        assert 'total_count' in result
        
        assert result['total_count'] == len(sample_images_list)
        assert result['success_count'] <= result['total_count']
        assert len(result['processed_images']) == result['success_count']
    
    @pytest.mark.asyncio
    async def test_save_processed_image(self, processor, sample_image_file, test_temp_dir):
        """Test saving processed image"""
        image = await processor.load_image(sample_image_file)
        output_path = test_temp_dir / "output.jpg"
        
        success = await processor.save_processed_image(image, output_path)
        
        assert success is True
        assert output_path.exists()
        assert output_path.stat().st_size > 0
    
    @pytest.mark.asyncio
    async def test_remove_background_threshold(self, processor, sample_image_file):
        """Test background removal using threshold method"""
        image = await processor.load_image(sample_image_file)
        result = await processor.remove_background(image, method='threshold')
        
        assert isinstance(result, Image.Image)
        assert result.size == image.size
    
    @pytest.mark.asyncio
    async def test_remove_background_grabcut(self, processor, sample_image_file):
        """Test background removal using GrabCut method"""
        image = await processor.load_image(sample_image_file)
        result = await processor.remove_background(image, method='grabcut')
        
        assert isinstance(result, Image.Image)
        assert result.size == image.size
    
    def test_supported_formats(self, processor):
        """Test that processor has correct supported formats"""
        expected_formats = ['.jpg', '.jpeg', '.png', '.webp', '.bmp', '.tiff']
        assert all(fmt in processor.supported_formats for fmt in expected_formats)
    
    def test_supported_mime_types(self, processor):
        """Test that processor has correct MIME types"""
        expected_mimes = [
            'image/jpeg', 'image/png', 'image/webp', 
            'image/bmp', 'image/tiff'
        ]
        assert all(mime in processor.supported_mime_types for mime in expected_mimes)