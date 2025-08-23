# GLB Creator

A powerful web application for generating 3D GLB models from multiple 2D images using advanced computer vision and 3D reconstruction techniques.

## Features

- **Multi-Image Upload**: Upload multiple photos from different angles
- **Real-time Processing**: Live progress updates via WebSocket connections
- **3D Model Generation**: Create high-quality GLB files for web and AR applications
- **Interactive Preview**: Real-time 3D model viewer with customization options
- **Coverage Guidance**: AI-powered recommendations for optimal photo angles
- **Background Removal**: Automatic background removal for cleaner models
- **Model Customization**: Adjust scale, quality, and other parameters
- **Export Options**: Download GLB files compatible with web browsers and AR frameworks

## Technology Stack

### Backend
- **FastAPI**: Modern Python web framework
- **Python 3.11+**: Core language
- **Socket.IO**: Real-time communication
- **Trimesh**: 3D geometry processing
- **PIL/OpenCV**: Image processing
- **Redis**: Task queue and caching
- **Celery**: Background task processing

### Frontend
- **Next.js 15**: React framework with TypeScript
- **React Three Fiber**: 3D rendering with Three.js
- **Tailwind CSS**: Utility-first CSS framework
- **Zustand**: State management
- **Socket.IO Client**: Real-time updates

### Infrastructure
- **Docker**: Containerization
- **Nginx**: Reverse proxy and load balancer
- **Redis**: In-memory data store
- **Multi-stage builds**: Optimized production images

## Quick Start

### Prerequisites

- Docker and Docker Compose
- Node.js 20+ (for local development)
- Python 3.11+ (for local development)

### Development Setup

1. **Clone the repository**:
   ```bash
   git clone <repository-url>
   cd gbl-creator
   ```

2. **Start with Docker Compose**:
   ```bash
   docker-compose up -d
   ```

3. **Access the application**:
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:8000
   - API Documentation: http://localhost:8000/docs
   - Celery Monitor: http://localhost:5555

### Manual Development Setup

1. **Backend Setup**:
   ```bash
   cd backend
   python -m venv venv
   source venv/bin/activate  # On Windows: venv\Scripts\activate
   pip install -r requirements.txt
   cp .env.example .env  # Configure environment variables
   uvicorn app.main:app --reload --port 8000
   ```

2. **Frontend Setup**:
   ```bash
   cd frontend
   npm install  # or yarn install or pnpm install
   cp .env.local.example .env.local  # Configure environment variables
   npm run dev
   ```

3. **Redis (Required)**:
   ```bash
   # Using Docker
   docker run -d -p 6379:6379 redis:7-alpine
   
   # Or install locally
   # macOS: brew install redis && redis-server
   # Ubuntu: sudo apt install redis-server && redis-server
   ```

## Environment Configuration

### Backend (.env)
```env
ENVIRONMENT=development
API_HOST=0.0.0.0
API_PORT=8000
REDIS_URL=redis://localhost:6379
CORS_ORIGINS=http://localhost:3000
STORAGE_PATH=./storage
MAX_IMAGE_SIZE=10485760
MAX_IMAGES_PER_MODEL=20
```

### Frontend (.env.local)
```env
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_WS_URL=http://localhost:8000
NODE_ENV=development
```

## Usage

1. **Upload Images**: Select multiple photos of your subject from different angles
2. **Coverage Analysis**: Review the coverage analysis and follow recommendations
3. **Start Processing**: Click "Generate 3D Model" to begin reconstruction
4. **Monitor Progress**: Watch real-time progress updates
5. **Preview & Customize**: View your 3D model and adjust settings
6. **Download**: Export your GLB file for use in web apps, AR, or 3D software

## API Documentation

The backend provides a comprehensive REST API and WebSocket interface:

- **REST API**: Available at `/docs` (Swagger UI) and `/redoc` (ReDoc)
- **WebSocket Events**:
  - `connect`: Client connection
  - `start_processing`: Begin model generation
  - `processing_progress`: Real-time progress updates
  - `model_ready`: Model generation complete
  - `error`: Error notifications

## Development

### Project Structure
```
gbl-creator/
├── backend/                 # FastAPI backend
│   ├── app/
│   │   ├── api/            # API routes and WebSocket handlers
│   │   ├── models/         # Pydantic models and schemas
│   │   ├── services/       # Business logic (GLB generation, image processing)
│   │   └── utils/          # Utility functions
│   ├── tests/              # Backend tests
│   └── requirements.txt    # Python dependencies
├── frontend/               # Next.js frontend
│   ├── src/
│   │   ├── app/           # Next.js app router
│   │   ├── components/    # React components
│   │   ├── hooks/         # Custom React hooks
│   │   └── stores/        # Zustand stores
│   └── package.json       # Node.js dependencies
├── nginx/                 # Nginx configuration
├── docs/                  # Documentation
└── docker-compose.yml     # Docker services
```

### Available Commands

Use the Makefile for common development tasks:

```bash
make help              # Show available commands
make dev               # Start development environment
make build             # Build production images
make test              # Run tests
make lint              # Run linters
make clean             # Clean up containers and volumes
make logs              # View logs
```

### Testing

```bash
# Backend tests
cd backend
pytest

# Frontend tests
cd frontend
npm test

# Integration tests
docker-compose -f docker-compose.test.yml up --abort-on-container-exit
```

## Production Deployment

### Docker Production
```bash
# Build production images
docker-compose -f docker-compose.prod.yml build

# Deploy
docker-compose -f docker-compose.prod.yml up -d
```

### Environment Variables for Production
- Set `ENVIRONMENT=production`
- Configure proper Redis instance
- Set up SSL certificates in `nginx/ssl/`
- Configure domain names and CORS origins
- Set secure API keys and secrets

## Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature-name`
3. Make your changes and add tests
4. Run the test suite: `make test`
5. Submit a pull request

## Troubleshooting

### Common Issues

1. **Port Conflicts**: Check if ports 3000, 8000, 6379 are available
2. **Docker Issues**: Try `docker-compose down -v` then `docker-compose up -d`
3. **Memory Issues**: 3D processing requires adequate RAM (4GB+ recommended)
4. **Permission Issues**: Ensure Docker has access to project directory

### Logs

```bash
# All services
docker-compose logs -f

# Specific service
docker-compose logs -f backend
docker-compose logs -f frontend
```

## License

This project is licensed under the MIT License - see the LICENSE file for details.

## Support

For support, please open an issue in the repository or contact the development team.