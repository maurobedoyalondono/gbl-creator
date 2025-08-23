#!/bin/bash

# Restart script for GLB Creator services

echo "🔄 Restarting GLB Creator services..."

# Kill existing backend services
echo "Stopping backend services..."
pkill -f "uvicorn.*8000" 2>/dev/null
pkill -f "python.*app.main" 2>/dev/null
sleep 1

# Kill existing frontend services  
echo "Stopping frontend services..."
pkill -f "next.*3000" 2>/dev/null
pkill -f "npm.*dev" 2>/dev/null
pkill -f "node.*next" 2>/dev/null
sleep 1

# Start backend
echo "Starting backend on port 8000..."
cd /home/negrito/src/projects/gbl-creator/backend
source venv/bin/activate
nohup python -m uvicorn app.main:socket_app --host 0.0.0.0 --port 8000 --reload > backend.log 2>&1 &
BACKEND_PID=$!
echo "Backend started with PID: $BACKEND_PID"

# Wait for backend to be ready
echo "Waiting for backend to be ready..."
for i in {1..10}; do
    if curl -s http://localhost:8000/api/health > /dev/null 2>&1; then
        echo "✅ Backend is ready!"
        break
    fi
    echo -n "."
    sleep 1
done

# Start frontend
echo "Starting frontend on port 3000..."
cd /home/negrito/src/projects/gbl-creator/frontend
nohup npm run dev > frontend.log 2>&1 &
FRONTEND_PID=$!
echo "Frontend started with PID: $FRONTEND_PID"

# Wait for frontend to be ready
echo "Waiting for frontend to be ready..."
for i in {1..15}; do
    if curl -s http://localhost:3000 > /dev/null 2>&1; then
        echo "✅ Frontend is ready!"
        break
    fi
    echo -n "."
    sleep 1
done

echo ""
echo "✨ GLB Creator services restarted successfully!"
echo ""
echo "📝 Service URLs:"
echo "  Frontend: http://localhost:3000"
echo "  Backend API: http://localhost:8000/api"
echo "  API Docs: http://localhost:8000/docs"
echo ""
echo "📋 Process IDs:"
echo "  Backend PID: $BACKEND_PID"
echo "  Frontend PID: $FRONTEND_PID"
echo ""
echo "📂 Log files:"
echo "  Backend: /home/negrito/src/projects/gbl-creator/backend/backend.log"
echo "  Frontend: /home/negrito/src/projects/gbl-creator/frontend/frontend.log"
echo ""
echo "To stop services, run: pkill -f uvicorn && pkill -f 'npm.*dev'"