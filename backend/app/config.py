"""Configuration module for the GLB Creator backend"""

import os
from pathlib import Path
from functools import lru_cache
from pydantic import Field
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Application settings with environment variable support"""
    
    # Application Settings
    ENVIRONMENT: str = Field(default="development")
    APP_NAME: str = Field(default="GLB Creator API")
    APP_VERSION: str = Field(default="1.0.0")
    DEBUG: bool = Field(default=True)
    
    # Server Configuration
    API_HOST: str = Field(default="0.0.0.0")
    API_PORT: str = Field(default="8000")
    RELOAD: bool = Field(default=True)
    
    # CORS Configuration
    CORS_ORIGINS: str = Field(default="http://localhost:3000,http://127.0.0.1:3000")
    
    # Redis Configuration
    REDIS_URL: str = Field(default="redis://localhost:6379")
    REDIS_DB: int = Field(default=0)
    REDIS_PASSWORD: str = Field(default="")
    REDIS_MAX_CONNECTIONS: int = Field(default=10)
    
    # Storage Configuration
    STORAGE_PATH: str = Field(default="./storage")
    UPLOAD_PATH: str = Field(default="./storage/uploads")
    MODELS_PATH: str = Field(default="./storage/models")
    TEMP_PATH: str = Field(default="/tmp/glb_creator")
    
    # File Upload Limits
    MAX_IMAGE_SIZE: int = Field(default=10485760)  # 10MB
    MAX_IMAGES_PER_BATCH: int = Field(default=20)
    MAX_BATCH_SIZE: int = Field(default=52428800)  # 50MB
    MAX_IMAGES_PER_MODEL: int = Field(default=20)
    ALLOWED_IMAGE_TYPES: str = Field(default="jpg,jpeg,png,webp")
    MAX_MODEL_SIZE: int = Field(default=104857600)  # 100MB
    
    # Processing Configuration
    PROCESSING_TIMEOUT: int = Field(default=1800)  # 30 minutes
    MAX_CONCURRENT_JOBS: int = Field(default=2)
    CLEANUP_TEMP_FILES: bool = Field(default=True)
    DEFAULT_MODEL_QUALITY: str = Field(default="medium")
    
    # WebSocket Configuration
    WEBSOCKET_PING_INTERVAL: int = Field(default=25)
    WEBSOCKET_PING_TIMEOUT: int = Field(default=60)
    WEBSOCKET_MAX_SIZE: int = Field(default=1048576)
    
    # Celery Configuration
    CELERY_BROKER_URL: str = Field(default="redis://localhost:6379/1")
    CELERY_RESULT_BACKEND: str = Field(default="redis://localhost:6379/1")
    CELERY_TASK_SERIALIZER: str = Field(default="json")
    CELERY_RESULT_SERIALIZER: str = Field(default="json")
    CELERY_ACCEPT_CONTENT: str = Field(default="json")
    CELERY_TIMEZONE: str = Field(default="UTC")
    CELERY_ENABLE_UTC: bool = Field(default=True)
    CELERY_WORKER_CONCURRENCY: int = Field(default=2)
    
    # Logging Configuration
    LOG_LEVEL: str = Field(default="INFO")
    LOG_FORMAT: str = Field(default="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
    LOG_FILE_PATH: str = Field(default="./logs/app.log")
    
    # Security Configuration
    SECRET_KEY: str = Field(default="your-super-secret-key-change-this-in-production")
    JWT_SECRET_KEY: str = Field(default="your-jwt-secret-key-change-this-in-production")
    JWT_ALGORITHM: str = Field(default="HS256")
    JWT_ACCESS_TOKEN_EXPIRE_MINUTES: int = Field(default=1440)  # 24 hours
    
    # API Rate Limiting
    RATE_LIMIT_PER_MINUTE: int = Field(default=60)
    UPLOAD_RATE_LIMIT_PER_MINUTE: int = Field(default=10)
    WEBSOCKET_RATE_LIMIT_PER_MINUTE: int = Field(default=120)
    
    # Feature Flags
    ENABLE_BACKGROUND_REMOVAL: bool = Field(default=True)
    ENABLE_TEXTURE_OPTIMIZATION: bool = Field(default=True)
    ENABLE_MESH_SIMPLIFICATION: bool = Field(default=True)
    ENABLE_COVERAGE_ANALYSIS: bool = Field(default=True)
    ENABLE_PREVIEW_GENERATION: bool = Field(default=True)
    
    # Performance Tuning
    WORKER_THREADS: int = Field(default=4)
    PROCESSING_MEMORY_LIMIT: int = Field(default=2048)  # MB
    IMAGE_PROCESSING_QUALITY: int = Field(default=85)
    MESH_PROCESSING_THREADS: int = Field(default=2)
    
    # Health Check Configuration
    HEALTH_CHECK_TIMEOUT: int = Field(default=30)
    ENABLE_HEALTH_CHECKS: bool = Field(default=True)
    
    class Config:
        env_file = ".env"
        case_sensitive = True
        
    @property
    def cors_origins_list(self) -> list[str]:
        """Get CORS origins as a list"""
        return [origin.strip() for origin in self.CORS_ORIGINS.split(',') if origin.strip()]
    
    @property
    def allowed_image_types_list(self) -> list[str]:
        """Get allowed image types as a list"""
        return [ext.strip() for ext in self.ALLOWED_IMAGE_TYPES.split(',') if ext.strip()]


@lru_cache()
def get_settings() -> Settings:
    """Get cached settings instance"""
    return Settings()


# Create global settings instance
settings = Settings()

# For backward compatibility
def get_config():
    """Legacy function for getting settings"""
    return get_settings()