#!/bin/bash

# Stop script for GLB Creator services

echo "🛑 Stopping GLB Creator services..."

# Kill backend services
echo "Stopping backend services..."
pkill -f "uvicorn.*8000" 2>/dev/null
pkill -f "uvicorn.*8001" 2>/dev/null  # Also kill any on 8001
pkill -f "python.*app.main" 2>/dev/null

# Kill frontend services
echo "Stopping frontend services..."
pkill -f "next.*3000" 2>/dev/null
pkill -f "npm.*dev" 2>/dev/null
pkill -f "node.*next" 2>/dev/null

# Check if services are stopped
sleep 1
BACKEND_RUNNING=$(pgrep -f "uvicorn" | wc -l)
FRONTEND_RUNNING=$(pgrep -f "next.*3000" | wc -l)

if [ $BACKEND_RUNNING -eq 0 ] && [ $FRONTEND_RUNNING -eq 0 ]; then
    echo "✅ All services stopped successfully!"
else
    echo "⚠️ Some services may still be running:"
    if [ $BACKEND_RUNNING -gt 0 ]; then
        echo "  - Backend processes still running: $BACKEND_RUNNING"
        echo "    Try: kill -9 $(pgrep -f uvicorn)"
    fi
    if [ $FRONTEND_RUNNING -gt 0 ]; then
        echo "  - Frontend processes still running: $FRONTEND_RUNNING"
        echo "    Try: kill -9 $(pgrep -f next)"
    fi
fi