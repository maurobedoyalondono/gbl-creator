'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { WebSocketEventType, UseWebSocket } from '@/types';

interface WebSocketConfig {
  url?: string;
  autoConnect?: boolean;
  reconnectAttempts?: number;
  reconnectDelay?: number;
  timeout?: number;
}

export const useWebSocket = (config: WebSocketConfig = {}): UseWebSocket => {
  const {
    url = process.env.NEXT_PUBLIC_WS_URL || 'http://localhost:8000',
    autoConnect = true,
    reconnectAttempts = 5,
    reconnectDelay = 1000,
    timeout = 5000
  } = config;

  const [isConnected, setIsConnected] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<'connecting' | 'connected' | 'disconnected' | 'error'>('disconnected');
  
  const socketRef = useRef<Socket | null>(null);
  const reconnectAttemptsRef = useRef(0);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const eventHandlersRef = useRef<Map<string, Set<(data: any) => void>>>(new Map());

  // Initialize socket connection
  const connect = useCallback(() => {
    if (socketRef.current?.connected) {
      return;
    }

    setConnectionStatus('connecting');

    try {
      socketRef.current = io(url, {
        autoConnect: false,
        timeout,
        transports: ['websocket', 'polling'],
        upgrade: true,
        rememberUpgrade: true,
      });

      // Connection event handlers
      socketRef.current.on('connect', () => {
        console.log('WebSocket connected');
        setIsConnected(true);
        setConnectionStatus('connected');
        reconnectAttemptsRef.current = 0;
        
        // Clear any pending reconnection timeout
        if (reconnectTimeoutRef.current) {
          clearTimeout(reconnectTimeoutRef.current);
          reconnectTimeoutRef.current = null;
        }
      });

      socketRef.current.on('disconnect', (reason) => {
        console.log('WebSocket disconnected:', reason);
        setIsConnected(false);
        setConnectionStatus('disconnected');
        
        // Auto-reconnect on disconnect (except manual disconnect)
        if (reason !== 'io client disconnect' && reconnectAttemptsRef.current < reconnectAttempts) {
          scheduleReconnect();
        }
      });

      socketRef.current.on('connect_error', (error) => {
        console.error('WebSocket connection error:', error);
        setConnectionStatus('error');
        
        if (reconnectAttemptsRef.current < reconnectAttempts) {
          scheduleReconnect();
        }
      });

      // Register existing event handlers
      eventHandlersRef.current.forEach((handlers, event) => {
        handlers.forEach(handler => {
          socketRef.current?.on(event, handler);
        });
      });

      // Actually connect
      socketRef.current.connect();

    } catch (error) {
      console.error('Failed to create socket connection:', error);
      setConnectionStatus('error');
    }
  }, [url, timeout, reconnectAttempts]);

  // Schedule reconnection
  const scheduleReconnect = useCallback(() => {
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
    }

    const delay = reconnectDelay * Math.pow(2, reconnectAttemptsRef.current);
    reconnectAttemptsRef.current++;
    
    console.log(`Attempting to reconnect in ${delay}ms (attempt ${reconnectAttemptsRef.current}/${reconnectAttempts})`);
    
    reconnectTimeoutRef.current = setTimeout(() => {
      if (reconnectAttemptsRef.current <= reconnectAttempts) {
        connect();
      }
    }, delay);
  }, [reconnectDelay, reconnectAttempts, connect]);

  // Disconnect socket
  const disconnect = useCallback(() => {
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }
    
    socketRef.current?.disconnect();
    setIsConnected(false);
    setConnectionStatus('disconnected');
  }, []);

  // Send message to server
  const sendMessage = useCallback((type: string, data: any) => {
    if (!socketRef.current?.connected) {
      console.warn('Cannot send message: WebSocket not connected');
      return;
    }

    try {
      socketRef.current.emit(type, data);
      console.log(`Sent message: ${type}`, data);
    } catch (error) {
      console.error('Failed to send message:', error);
    }
  }, []);

  // Subscribe to events
  const subscribe = useCallback((event: WebSocketEventType, handler: (data: any) => void) => {
    // Store handler reference
    if (!eventHandlersRef.current.has(event)) {
      eventHandlersRef.current.set(event, new Set());
    }
    eventHandlersRef.current.get(event)!.add(handler);

    // Register with socket if connected
    if (socketRef.current) {
      socketRef.current.on(event, handler);
    }

    // Return unsubscribe function
    return () => {
      eventHandlersRef.current.get(event)?.delete(handler);
      if (eventHandlersRef.current.get(event)?.size === 0) {
        eventHandlersRef.current.delete(event);
      }
      socketRef.current?.off(event, handler);
    };
  }, []);

  // Manual reconnect
  const reconnect = useCallback(() => {
    disconnect();
    reconnectAttemptsRef.current = 0;
    setTimeout(() => connect(), 100);
  }, [disconnect, connect]);

  // Initialize connection
  useEffect(() => {
    if (autoConnect) {
      connect();
    }

    return () => {
      disconnect();
    };
  }, [autoConnect, connect, disconnect]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      socketRef.current?.disconnect();
    };
  }, []);

  return {
    isConnected,
    connectionStatus,
    sendMessage,
    subscribe,
    reconnect
  };
};

// Custom hook for model processing events
export const useModelProcessing = () => {
  const { isConnected, sendMessage, subscribe } = useWebSocket();
  const [processingStatus, setProcessingStatus] = useState<any>(null);
  const [progress, setProgress] = useState(0);
  const [currentStep, setCurrentStep] = useState('');

  useEffect(() => {
    const unsubscribeProgress = subscribe('processing_progress', (data) => {
      setProgress(data.progress);
      setCurrentStep(data.step);
      setProcessingStatus(data);
    });

    const unsubscribeReady = subscribe('model_ready', (data) => {
      setProgress(100);
      setCurrentStep('Complete');
      setProcessingStatus(data);
    });

    const unsubscribeError = subscribe('error', (data) => {
      setProcessingStatus({ ...data, status: 'error' });
    });

    const unsubscribeStarted = subscribe('processing_started', (data) => {
      setProgress(0);
      setCurrentStep('Starting');
      setProcessingStatus(data);
    });

    return () => {
      unsubscribeProgress();
      unsubscribeReady();
      unsubscribeError();
      unsubscribeStarted();
    };
  }, [subscribe]);

  const startProcessing = useCallback((modelId: string, imagePaths: string[], settings: any) => {
    sendMessage('start_processing', {
      model_id: modelId,
      image_paths: imagePaths,
      settings
    });
  }, [sendMessage]);

  const updateSettings = useCallback((modelId: string, settings: any) => {
    sendMessage('update_settings', {
      model_id: modelId,
      settings
    });
  }, [sendMessage]);

  const requestGuidance = useCallback((modelId: string) => {
    sendMessage('request_guidance', {
      model_id: modelId
    });
  }, [sendMessage]);

  return {
    isConnected,
    processingStatus,
    progress,
    currentStep,
    startProcessing,
    updateSettings,
    requestGuidance
  };
};

// Custom hook for real-time notifications
export const useNotifications = () => {
  const { subscribe } = useWebSocket();
  const [notifications, setNotifications] = useState<any[]>([]);

  useEffect(() => {
    const unsubscribeError = subscribe('error', (data) => {
      setNotifications(prev => [...prev, {
        id: Date.now(),
        type: 'error',
        title: 'Error',
        message: data.message || 'An error occurred',
        timestamp: new Date(),
        data
      }]);
    });

    const unsubscribeModelReady = subscribe('model_ready', (data) => {
      setNotifications(prev => [...prev, {
        id: Date.now(),
        type: 'success',
        title: 'Model Ready',
        message: `Your 3D model has been generated successfully!`,
        timestamp: new Date(),
        data
      }]);
    });

    const unsubscribeGuidance = subscribe('guidance_update', (data) => {
      setNotifications(prev => [...prev, {
        id: Date.now(),
        type: 'info',
        title: 'Coverage Guidance',
        message: `Coverage analysis updated (${data.coverage_score}% complete)`,
        timestamp: new Date(),
        data
      }]);
    });

    return () => {
      unsubscribeError();
      unsubscribeModelReady();
      unsubscribeGuidance();
    };
  }, [subscribe]);

  const clearNotification = useCallback((id: number) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
  }, []);

  const clearAllNotifications = useCallback(() => {
    setNotifications([]);
  }, []);

  return {
    notifications,
    clearNotification,
    clearAllNotifications
  };
};

export default useWebSocket;