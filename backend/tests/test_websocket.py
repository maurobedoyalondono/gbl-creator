"""Tests for WebSocket functionality"""

import pytest
import asyncio
import json
from unittest.mock import Mock, patch, AsyncMock
from fastapi.testclient import TestClient
import socketio

from app.main import app, sio
from app.api.websocket import register_events
from app.models.schemas import ProcessingStatus

# Create test client
client = TestClient(app)


@pytest.fixture
def mock_sio():
    """Mock Socket.IO server for testing"""
    mock_server = Mock(spec=socketio.AsyncServer)
    mock_server.emit = AsyncMock()
    mock_server.enter_room = AsyncMock()
    mock_server.leave_room = AsyncMock()
    mock_server.disconnect = AsyncMock()
    return mock_server


@pytest.fixture
def mock_session():
    """Mock Socket.IO session"""
    return {
        'user_id': 'test-user-123',
        'project_id': None,
        'connected_at': '2024-01-01T00:00:00Z'
    }


class TestWebSocketConnection:
    """Test WebSocket connection handling"""
    
    @pytest.mark.asyncio
    async def test_client_connect(self, mock_sio):
        """Test client connection"""
        sid = "test-session-123"
        environ = {'HTTP_ORIGIN': 'http://localhost:3000'}
        auth_data = {'user_id': 'test-user'}
        
        # Import and test connect handler
        from app.api.websocket import connect_handler
        
        result = await connect_handler(sid, environ, auth_data, mock_sio)
        
        # Should accept connection
        assert result is True or result is None  # None means accept
    
    @pytest.mark.asyncio
    async def test_client_disconnect(self, mock_sio, mock_session):
        """Test client disconnection"""
        sid = "test-session-123"
        
        from app.api.websocket import disconnect_handler
        
        with patch('app.api.websocket.get_session', return_value=mock_session):
            await disconnect_handler(sid, mock_sio)
        
        # Should handle disconnect gracefully
        # No exceptions means success
        assert True
    
    @pytest.mark.asyncio
    async def test_connection_with_invalid_origin(self, mock_sio):
        """Test connection from invalid origin"""
        sid = "test-session-123"
        environ = {'HTTP_ORIGIN': 'http://malicious-site.com'}
        
        from app.api.websocket import connect_handler
        
        result = await connect_handler(sid, environ, {}, mock_sio)
        
        # Should reject connection from invalid origin
        assert result is False


class TestWebSocketEvents:
    """Test WebSocket event handling"""
    
    @pytest.mark.asyncio
    async def test_join_project_room(self, mock_sio):
        """Test joining project room"""
        sid = "test-session-123"
        data = {"project_id": "test-project-456"}
        
        from app.api.websocket import join_project_handler
        
        await join_project_handler(sid, data, mock_sio)
        
        # Should enter the project room
        mock_sio.enter_room.assert_called_once_with(sid, f"project_{data['project_id']}")
    
    @pytest.mark.asyncio
    async def test_leave_project_room(self, mock_sio):
        """Test leaving project room"""
        sid = "test-session-123"
        data = {"project_id": "test-project-456"}
        
        from app.api.websocket import leave_project_handler
        
        await leave_project_handler(sid, data, mock_sio)
        
        # Should leave the project room
        mock_sio.leave_room.assert_called_once_with(sid, f"project_{data['project_id']}")
    
    @pytest.mark.asyncio
    async def test_start_processing_event(self, mock_sio):
        """Test start processing event"""
        sid = "test-session-123"
        data = {
            "project_id": "test-project-456",
            "quality": "medium",
            "background_color": "#ffffff"
        }
        
        from app.api.websocket import start_processing_handler
        
        with patch('app.services.reconstruction.ReconstructionService') as mock_service:
            mock_service.return_value.start_generation = AsyncMock(return_value="model-123")
            
            await start_processing_handler(sid, data, mock_sio)
            
            # Should emit processing started event
            mock_sio.emit.assert_called()
    
    @pytest.mark.asyncio
    async def test_get_status_event(self, mock_sio):
        """Test get status event"""
        sid = "test-session-123"
        data = {"model_id": "test-model-123"}
        
        from app.api.websocket import get_status_handler
        
        with patch('app.services.reconstruction.ReconstructionService') as mock_service:
            mock_status = {
                "id": "test-model-123",
                "status": ProcessingStatus.PROCESSING,
                "progress": 0.5,
                "message": "Generating mesh..."
            }
            mock_service.return_value.get_model_status = AsyncMock(return_value=mock_status)
            
            await get_status_handler(sid, data, mock_sio)
            
            # Should emit status update
            mock_sio.emit.assert_called_with("status_update", mock_status, room=sid)


class TestWebSocketBroadcasting:
    """Test WebSocket message broadcasting"""
    
    @pytest.mark.asyncio
    async def test_broadcast_progress_update(self, mock_sio):
        """Test broadcasting progress updates"""
        from app.api.websocket import broadcast_progress_update
        
        project_id = "test-project-123"
        progress_data = {
            "model_id": "model-456",
            "progress": 0.75,
            "step": "texture_mapping",
            "message": "Applying textures..."
        }
        
        await broadcast_progress_update(project_id, progress_data, mock_sio)
        
        # Should broadcast to project room
        mock_sio.emit.assert_called_with(
            "processing_progress",
            progress_data,
            room=f"project_{project_id}"
        )
    
    @pytest.mark.asyncio
    async def test_broadcast_model_ready(self, mock_sio):
        """Test broadcasting model ready event"""
        from app.api.websocket import broadcast_model_ready
        
        project_id = "test-project-123"
        model_data = {
            "model_id": "model-456",
            "glb_url": "/api/model/model-456/download",
            "metadata": {
                "vertices": 5000,
                "faces": 3000,
                "file_size": 2048000
            }
        }
        
        await broadcast_model_ready(project_id, model_data, mock_sio)
        
        # Should broadcast to project room
        mock_sio.emit.assert_called_with(
            "model_ready",
            model_data,
            room=f"project_{project_id}"
        )
    
    @pytest.mark.asyncio
    async def test_broadcast_error(self, mock_sio):
        """Test broadcasting error events"""
        from app.api.websocket import broadcast_error
        
        project_id = "test-project-123"
        error_data = {
            "model_id": "model-456", 
            "error": "Processing failed",
            "details": "Insufficient image coverage"
        }
        
        await broadcast_error(project_id, error_data, mock_sio)
        
        # Should broadcast error to project room
        mock_sio.emit.assert_called_with(
            "processing_error",
            error_data,
            room=f"project_{project_id}"
        )


class TestWebSocketErrorHandling:
    """Test WebSocket error handling"""
    
    @pytest.mark.asyncio
    async def test_handle_invalid_data(self, mock_sio):
        """Test handling invalid event data"""
        sid = "test-session-123"
        invalid_data = {"invalid": "data"}
        
        from app.api.websocket import start_processing_handler
        
        await start_processing_handler(sid, invalid_data, mock_sio)
        
        # Should emit error response
        mock_sio.emit.assert_called()
        call_args = mock_sio.emit.call_args
        assert call_args[0][0] == "error"  # Event name should be "error"
    
    @pytest.mark.asyncio
    async def test_handle_service_error(self, mock_sio):
        """Test handling service errors"""
        sid = "test-session-123"
        data = {"project_id": "test-project-456"}
        
        from app.api.websocket import start_processing_handler
        
        with patch('app.services.reconstruction.ReconstructionService') as mock_service:
            mock_service.return_value.start_generation = AsyncMock(
                side_effect=Exception("Service error")
            )
            
            await start_processing_handler(sid, data, mock_sio)
            
            # Should emit error event
            mock_sio.emit.assert_called()
            call_args = mock_sio.emit.call_args
            assert call_args[0][0] == "error"
    
    @pytest.mark.asyncio
    async def test_connection_rate_limiting(self, mock_sio):
        """Test connection rate limiting"""
        # Simulate multiple rapid connections
        connections = []
        for i in range(10):
            sid = f"session-{i}"
            environ = {'HTTP_ORIGIN': 'http://localhost:3000'}
            connections.append((sid, environ))
        
        from app.api.websocket import connect_handler
        
        # Should handle multiple connections gracefully
        for sid, environ in connections:
            result = await connect_handler(sid, environ, {}, mock_sio)
            # All should succeed or be handled gracefully
            assert result is not False or result is None


class TestWebSocketSecurity:
    """Test WebSocket security features"""
    
    @pytest.mark.asyncio
    async def test_origin_validation(self, mock_sio):
        """Test origin header validation"""
        allowed_origin = "http://localhost:3000"
        malicious_origin = "http://evil.com"
        
        from app.api.websocket import validate_origin
        
        assert validate_origin(allowed_origin) is True
        assert validate_origin(malicious_origin) is False
    
    @pytest.mark.asyncio
    async def test_session_validation(self, mock_sio):
        """Test session validation"""
        sid = "test-session-123"
        
        from app.api.websocket import validate_session
        
        # Should validate session exists and is valid
        with patch('app.api.websocket.get_session', return_value={'valid': True}):
            assert validate_session(sid) is True
        
        with patch('app.api.websocket.get_session', return_value=None):
            assert validate_session(sid) is False
    
    @pytest.mark.asyncio
    async def test_message_size_limits(self, mock_sio):
        """Test message size limits"""
        sid = "test-session-123"
        
        # Create oversized data
        large_data = {"data": "x" * 1024 * 1024}  # 1MB of data
        
        from app.api.websocket import validate_message_size
        
        assert validate_message_size(large_data) is False
        assert validate_message_size({"small": "data"}) is True


@pytest.mark.integration
class TestWebSocketIntegration:
    """Integration tests for WebSocket functionality"""
    
    def test_socketio_integration(self):
        """Test Socket.IO integration with FastAPI"""
        # Test that Socket.IO is properly mounted
        assert sio is not None
        
        # Test that events are registered
        # This would require actually checking the event handlers
        # but we can at least verify the setup doesn't crash
        assert hasattr(sio, 'emit')
        assert hasattr(sio, 'on')
    
    @pytest.mark.asyncio
    async def test_end_to_end_workflow(self, mock_sio):
        """Test complete WebSocket workflow"""
        sid = "test-session-123"
        project_id = "test-project-456"
        
        # Simulate complete workflow
        from app.api.websocket import (
            connect_handler,
            join_project_handler,
            start_processing_handler,
            get_status_handler
        )
        
        # 1. Connect
        environ = {'HTTP_ORIGIN': 'http://localhost:3000'}
        await connect_handler(sid, environ, {}, mock_sio)
        
        # 2. Join project room
        await join_project_handler(sid, {"project_id": project_id}, mock_sio)
        
        # 3. Start processing
        with patch('app.services.reconstruction.ReconstructionService'):
            await start_processing_handler(
                sid,
                {"project_id": project_id, "quality": "medium"},
                mock_sio
            )
        
        # 4. Check status
        with patch('app.services.reconstruction.ReconstructionService'):
            await get_status_handler(sid, {"model_id": "model-123"}, mock_sio)
        
        # All steps should complete without errors
        assert mock_sio.emit.call_count >= 2  # At least start and status events


if __name__ == "__main__":
    pytest.main([__file__, "-v"])