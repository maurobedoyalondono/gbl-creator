"""WebSocket event handlers for real-time updates"""

import socketio
from typing import Dict, Any, Optional
import asyncio
import os
from pathlib import Path
import logging

from ..models.schemas import ModelSettings

logger = logging.getLogger(__name__)

# Global reference to Socket.IO server
_sio_instance: Optional[socketio.AsyncServer] = None


def register_events(sio: socketio.AsyncServer) -> None:
    """Register Socket.IO event handlers"""
    
    # Store global reference
    global _sio_instance
    _sio_instance = sio
    
    @sio.event
    async def connect(sid: str, environ: Dict[str, Any]) -> None:
        """Handle client connection"""
        print(f"Client connected: {sid}")
        await sio.emit('connected', {'message': 'Connected to GLB Creator'}, to=sid)
    
    @sio.event
    async def disconnect(sid: str) -> None:
        """Handle client disconnection"""
        print(f"Client disconnected: {sid}")
    
    @sio.event
    async def start_processing(sid: str, data: Dict[str, Any]) -> None:
        """Start 3D reconstruction processing"""
        model_id = data.get('model_id')
        image_paths = data.get('image_paths', [])
        settings_data = data.get('settings', {})
        
        print(f"Starting processing for model: {model_id} with {len(image_paths)} images")
        
        # Send initial acknowledgment
        await sio.emit('processing_started', {
            'model_id': model_id,
            'status': 'started',
            'image_count': len(image_paths)
        }, to=sid)
        
        # Start background processing task
        asyncio.create_task(process_model_async(sio, sid, model_id, image_paths, settings_data))
    
    @sio.event
    async def update_settings(sid: str, data: Dict[str, Any]) -> None:
        """Update model settings in real-time"""
        model_id = data.get('model_id')
        settings = data.get('settings', {})
        
        print(f"Updating settings for model {model_id}: {settings}")
        
        # Apply settings and send confirmation
        await sio.emit('settings_updated', {
            'model_id': model_id,
            'settings': settings
        }, to=sid)
    
    @sio.event
    async def request_guidance(sid: str, data: Dict[str, Any]) -> None:
        """Request coverage guidance"""
        model_id = data.get('model_id')
        
        # Send guidance (placeholder)
        await sio.emit('guidance_update', {
            'model_id': model_id,
            'recommendations': [
                'Add more side views for better coverage',
                'Consider adding a top-down view'
            ]
        }, to=sid)


async def emit_progress(
    sio: socketio.AsyncServer,
    model_id: str,
    step: str,
    progress: int,
    room: str = None
) -> None:
    """Emit processing progress update"""
    data = {
        'model_id': model_id,
        'step': step,
        'progress': progress
    }
    
    if room:
        await sio.emit('processing_progress', data, room=room)
    else:
        await sio.emit('processing_progress', data)


async def emit_model_ready(
    sio: socketio.AsyncServer,
    model_id: str,
    model_url: str,
    stats: Dict[str, Any],
    room: str = None
) -> None:
    """Emit model ready notification"""
    data = {
        'model_id': model_id,
        'model_url': model_url,
        'stats': stats
    }
    
    if room:
        await sio.emit('model_ready', data, room=room)
    else:
        await sio.emit('model_ready', data)


async def emit_error(
    sio: socketio.AsyncServer,
    model_id: str,
    error_message: str,
    error_code: str = "PROCESSING_ERROR",
    room: str = None
) -> None:
    """Emit error notification"""
    data = {
        'model_id': model_id,
        'message': error_message,
        'code': error_code
    }
    
    if room:
        await sio.emit('error', data, room=room)
    else:
        await sio.emit('error', data)


async def emit_model_ready(model_id: str, glb_path: str) -> None:
    """
    Emit model ready notification to all connected clients
    
    Args:
        model_id: Model identifier
        glb_path: Path to generated GLB file
    """
    global _sio_instance
    if _sio_instance:
        try:
            await _sio_instance.emit('model_ready', {
                'model_id': model_id,
                'status': 'completed',
                'glb_url': f"/api/model/{model_id}/download",
                'message': 'Model generation completed'
            })
            logger.info(f"Sent model_ready notification for {model_id}")
        except Exception as e:
            logger.error(f"Failed to send model_ready notification: {e}")


async def process_model_async(
    sio: socketio.AsyncServer,
    sid: str,
    model_id: str,
    image_paths: list[str],
    settings_data: Dict[str, Any]
) -> None:
    """Asynchronously process model generation"""
    try:
        # Parse settings
        settings = ModelSettings(**settings_data)
        
        # Create GLB generator instance
        generator = GLBGenerator(sio=sio)
        
        # Define output path
        output_dir = Path("storage/models")
        output_dir.mkdir(parents=True, exist_ok=True)
        output_path = output_dir / f"{model_id}.glb"
        
        # Generate GLB model
        success, error_msg, metadata = await generator.generate_glb_from_images(
            model_id=model_id,
            image_paths=image_paths,
            settings=settings,
            output_path=str(output_path),
            room=sid
        )
        
        if success and metadata:
            # Get additional stats
            stats = await generator.get_model_stats(str(output_path))
            
            # Emit success
            await emit_model_ready(
                sio=sio,
                model_id=model_id,
                model_url=f"/model/{model_id}/download",
                stats=stats or {},
                room=sid
            )
            
        else:
            # Emit error
            await emit_error(
                sio=sio,
                model_id=model_id,
                error_message=error_msg or "Unknown error occurred",
                room=sid
            )
            
        # Cleanup temporary files
        generator.cleanup_temp_files(model_id)
        
    except Exception as e:
        await emit_error(
            sio=sio,
            model_id=model_id,
            error_message=f"Processing failed: {str(e)}",
            room=sid
        )