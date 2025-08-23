#!/usr/bin/env python3
"""
GLB Creator Backend Entry Point

This is the main entry point for the GLB Creator FastAPI application.
It imports and runs the application from the app module.
"""

if __name__ == "__main__":
    import uvicorn
    import os
    from pathlib import Path
    
    # Add the backend directory to Python path
    backend_dir = Path(__file__).parent
    if str(backend_dir) not in os.environ.get('PYTHONPATH', ''):
        import sys
        sys.path.insert(0, str(backend_dir))
    
    # Import and run the app
    from app.main import socket_app, settings
    
    print(f"Starting {settings.APP_NAME} v{settings.APP_VERSION}")
    print(f"Server will run on {settings.API_HOST}:{settings.API_PORT}")
    print(f"Debug mode: {settings.DEBUG}")
    print(f"Environment: {settings.ENVIRONMENT}")
    
    uvicorn.run(
        socket_app,
        host=settings.API_HOST,
        port=int(settings.API_PORT),
        reload=settings.RELOAD,
        log_level="info" if not settings.DEBUG else "debug"
    )