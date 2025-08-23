# GLB Creator - Development and Deployment Makefile
.PHONY: help dev build test lint clean logs shell backup restore deploy health install-deps

# Default target
help: ## Show this help message
	@echo "GLB Creator - Available Commands:"
	@echo "================================="
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | sort | awk 'BEGIN {FS = ":.*?## "}; {printf "\033[36m%-20s\033[0m %s\n", $$1, $$2}'

# Development Commands
dev: ## Start development environment
	@echo "🚀 Starting development environment..."
	docker compose up -d --build
	@echo "✅ Development environment started!"
	@echo "📝 Frontend: http://localhost:3000"
	@echo "📝 Backend API: http://localhost:8000"
	@echo "📝 API Docs: http://localhost:8000/docs"
	@echo "📝 Celery Monitor: http://localhost:5555"

dev-logs: ## Follow development logs
	docker compose logs -f

stop: ## Stop development environment
	@echo "🛑 Stopping development environment..."
	docker compose down
	@echo "✅ Environment stopped!"

restart: ## Restart development environment
	@echo "🔄 Restarting development environment..."
	docker compose restart
	@echo "✅ Environment restarted!"

# Build Commands
build: ## Build all Docker images
	@echo "🏗️ Building all Docker images..."
	docker compose build --no-cache
	@echo "✅ All images built successfully!"

build-backend: ## Build backend image only
	@echo "🏗️ Building backend image..."
	docker compose build --no-cache backend
	@echo "✅ Backend image built!"

build-frontend: ## Build frontend image only
	@echo "🏗️ Building frontend image..."
	docker compose build --no-cache frontend
	@echo "✅ Frontend image built!"

build-prod: ## Build production images
	@echo "🏭 Building production images..."
	docker compose -f docker compose.prod.yml build --no-cache
	@echo "✅ Production images built!"

# Testing Commands
test: ## Run all tests
	@echo "🧪 Running all tests..."
	@make test-backend
	@make test-frontend
	@echo "✅ All tests completed!"

test-backend: ## Run backend tests
	@echo "🧪 Running backend tests..."
	docker compose exec backend pytest -v --cov=app --cov-report=term-missing
	@echo "✅ Backend tests completed!"

test-frontend: ## Run frontend tests
	@echo "🧪 Running frontend tests..."
	docker compose exec frontend npm test
	@echo "✅ Frontend tests completed!"

test-integration: ## Run integration tests
	@echo "🧪 Running integration tests..."
	docker compose -f docker compose.test.yml up --build --abort-on-container-exit
	@echo "✅ Integration tests completed!"

# Code Quality Commands
lint: ## Run all linters
	@echo "🔍 Running all linters..."
	@make lint-backend
	@make lint-frontend
	@echo "✅ All linters completed!"

lint-backend: ## Run backend linting
	@echo "🔍 Running backend linting..."
	docker compose exec backend flake8 app/
	docker compose exec backend black --check app/
	docker compose exec backend mypy app/
	@echo "✅ Backend linting completed!"

lint-frontend: ## Run frontend linting
	@echo "🔍 Running frontend linting..."
	docker compose exec frontend npm run lint
	@echo "✅ Frontend linting completed!"

format: ## Format code
	@echo "✨ Formatting code..."
	docker compose exec backend black app/
	docker compose exec frontend npm run format || echo "Frontend formatting completed"
	@echo "✅ Code formatting completed!"

# Database Commands
db-migrate: ## Run database migrations
	@echo "🗄️ Running database migrations..."
	docker compose exec backend alembic upgrade head
	@echo "✅ Database migrations completed!"

db-reset: ## Reset database
	@echo "🗄️ Resetting database..."
	docker compose exec backend alembic downgrade base
	docker compose exec backend alembic upgrade head
	@echo "✅ Database reset completed!"

# Utility Commands
logs: ## Show logs from all services
	docker compose logs -f

logs-backend: ## Show backend logs
	docker compose logs -f backend

logs-frontend: ## Show frontend logs
	docker compose logs -f frontend

logs-nginx: ## Show nginx logs
	docker compose logs -f nginx

shell-backend: ## Open backend shell
	docker compose exec backend bash

shell-frontend: ## Open frontend shell
	docker compose exec frontend sh

shell-redis: ## Open Redis CLI
	docker compose exec redis redis-cli

# Cleanup Commands
clean: ## Clean up containers, images, and volumes
	@echo "🧹 Cleaning up Docker resources..."
	docker compose down -v --rmi all --remove-orphans
	docker system prune -f
	@echo "✅ Cleanup completed!"

clean-volumes: ## Remove all volumes
	@echo "🧹 Removing volumes..."
	docker compose down -v
	@echo "✅ Volumes removed!"

clean-images: ## Remove all images
	@echo "🧹 Removing images..."
	docker compose down --rmi all
	@echo "✅ Images removed!"

# Production Commands
deploy: ## Deploy to production
	@echo "🚀 Deploying to production..."
	docker compose -f docker compose.prod.yml down
	docker compose -f docker compose.prod.yml pull
	docker compose -f docker compose.prod.yml up -d --build
	@echo "✅ Production deployment completed!"

deploy-staging: ## Deploy to staging
	@echo "🚀 Deploying to staging..."
	docker compose -f docker compose.staging.yml down
	docker compose -f docker compose.staging.yml pull
	docker compose -f docker compose.staging.yml up -d --build
	@echo "✅ Staging deployment completed!"

# Health and Monitoring Commands
health: ## Check service health
	@echo "🏥 Checking service health..."
	@echo "Backend Health:"
	@curl -s http://localhost:8000/health | jq . || echo "Backend not responding"
	@echo "\nFrontend Health:"
	@curl -s http://localhost:3000/api/health || echo "Frontend not responding"
	@echo "\nRedis Health:"
	@docker compose exec redis redis-cli ping || echo "Redis not responding"

status: ## Show service status
	@echo "📊 Service Status:"
	docker compose ps

stats: ## Show resource usage
	@echo "📊 Resource Usage:"
	docker stats --no-stream

# Backup and Restore Commands
backup: ## Create backup of persistent data
	@echo "💾 Creating backup..."
	mkdir -p backups
	docker compose exec redis redis-cli BGSAVE
	docker run --rm -v gbl-creator_redis_data:/data -v $(PWD)/backups:/backup alpine tar czf /backup/redis-backup-$(shell date +%Y%m%d-%H%M%S).tar.gz -C /data .
	docker run --rm -v gbl-creator_storage_volume:/data -v $(PWD)/backups:/backup alpine tar czf /backup/storage-backup-$(shell date +%Y%m%d-%H%M%S).tar.gz -C /data .
	@echo "✅ Backup completed!"

restore: ## Restore from backup (specify BACKUP_DATE=YYYYMMDD-HHMMSS)
	@echo "📥 Restoring from backup..."
	@if [ -z "$(BACKUP_DATE)" ]; then echo "❌ Please specify BACKUP_DATE=YYYYMMDD-HHMMSS"; exit 1; fi
	docker compose down
	docker run --rm -v gbl-creator_redis_data:/data -v $(PWD)/backups:/backup alpine tar xzf /backup/redis-backup-$(BACKUP_DATE).tar.gz -C /data
	docker run --rm -v gbl-creator_storage_volume:/data -v $(PWD)/backups:/backup alpine tar xzf /backup/storage-backup-$(BACKUP_DATE).tar.gz -C /data
	docker compose up -d
	@echo "✅ Restore completed!"

# Installation and Setup Commands
install-deps: ## Install local development dependencies
	@echo "📦 Installing local development dependencies..."
	@echo "Installing backend dependencies..."
	cd backend && python -m pip install -r requirements.txt
	@echo "Installing frontend dependencies..."
	cd frontend && npm install
	@echo "✅ Dependencies installed!"

setup: ## Initial project setup
	@echo "🔧 Setting up GLB Creator..."
	@echo "Creating environment files..."
	cp backend/.env.example backend/.env || echo "Backend .env already exists"
	cp frontend/.env.local.example frontend/.env.local || echo "Frontend .env.local already exists"
	@echo "Creating storage directories..."
	mkdir -p storage/models storage/images storage/temp
	@echo "Building and starting services..."
	@make dev
	@echo "✅ Setup completed!"
	@echo "🎉 GLB Creator is ready! Visit http://localhost:3000"

# Security Commands
security-scan: ## Run security scans
	@echo "🔒 Running security scans..."
	docker compose exec backend safety check
	docker compose exec frontend npm audit
	@echo "✅ Security scans completed!"

# Update Commands
update: ## Update all dependencies
	@echo "📦 Updating dependencies..."
	docker compose exec backend pip list --outdated
	docker compose exec frontend npm outdated
	@echo "💡 Review outdated packages and update manually"

# SSL Commands
ssl-setup: ## Generate SSL certificates for development
	@echo "🔐 Generating SSL certificates..."
	mkdir -p nginx/ssl
	openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
		-keyout nginx/ssl/key.pem \
		-out nginx/ssl/cert.pem \
		-subj "/C=US/ST=State/L=City/O=Organization/CN=localhost"
	@echo "✅ SSL certificates generated!"

# Documentation Commands
docs: ## Generate and serve documentation
	@echo "📚 Generating documentation..."
	@echo "API documentation available at: http://localhost:8000/docs"
	@echo "Frontend: http://localhost:3000"

# Performance Commands
benchmark: ## Run performance benchmarks
	@echo "📊 Running performance benchmarks..."
	@echo "Backend API benchmarks:"
	docker compose exec backend python -m pytest tests/benchmarks/ -v || echo "No benchmark tests found"
	@echo "💡 Add benchmark tests in backend/tests/benchmarks/"

# Development utilities
seed-data: ## Seed database with sample data
	@echo "🌱 Seeding database with sample data..."
	docker compose exec backend python scripts/seed_data.py || echo "No seed script found"

reset-dev: ## Reset development environment
	@echo "🔄 Resetting development environment..."
	@make clean
	@make dev
	@echo "✅ Development environment reset!"

# Quick aliases
up: dev ## Alias for dev
down: stop ## Alias for stop
build-all: build ## Alias for build

# Environment info
info: ## Show environment information
	@echo "🔍 Environment Information:"
	@echo "=========================="
	@echo "Docker version: $(shell docker --version)"
	@echo "Docker Compose version: $(shell docker compose --version)"
	@echo "Project directory: $(PWD)"
	@echo "Available make targets: $(shell make help | wc -l) commands"