#!/bin/bash

echo "🐳 Docker Setup for GLB Creator"
echo "==============================="

# Check if Docker is installed
if ! command -v docker &> /dev/null; then
    echo "❌ Docker is not installed. Please install Docker first."
    echo "Visit: https://docs.docker.com/get-docker/"
    exit 1
fi

# Check if user is in docker group
if ! groups | grep -q docker; then
    echo "⚠️  You're not in the docker group. You have two options:"
    echo ""
    echo "Option 1: Add yourself to the docker group (recommended):"
    echo "  sudo usermod -aG docker $USER"
    echo "  Then logout and login again"
    echo ""
    echo "Option 2: Run commands with sudo:"
    echo "  sudo make build"
    echo "  sudo make dev"
    echo ""
    read -p "Would you like to add yourself to the docker group now? (y/n) " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        sudo usermod -aG docker $USER
        echo "✅ Added to docker group. Please logout and login again."
        echo "After logging back in, run: make build && make dev"
    else
        echo "📝 You'll need to use sudo with Docker commands."
        echo "To build: sudo make build"
        echo "To run: sudo make dev"
    fi
else
    echo "✅ You're already in the docker group!"
    echo ""
    echo "You can now run:"
    echo "  make build  # Build Docker images"
    echo "  make dev    # Start development environment"
fi