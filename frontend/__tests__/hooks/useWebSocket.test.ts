import { renderHook, act, waitFor } from '@testing-library/react';
import { useWebSocket, useModelProcessing, useNotifications } from '@/hooks/useWebSocket';

// Mock socket.io-client
const mockSocket = {
  on: jest.fn(),
  off: jest.fn(),
  emit: jest.fn(),
  connect: jest.fn(),
  disconnect: jest.fn(),
  connected: false,
};

jest.mock('socket.io-client', () => ({
  io: jest.fn(() => mockSocket),
}));

describe('useWebSocket Hook', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSocket.connected = false;
  });

  it('initializes with disconnected state', () => {
    const { result } = renderHook(() => useWebSocket({ autoConnect: false }));
    
    expect(result.current.isConnected).toBe(false);
    expect(result.current.connectionStatus).toBe('disconnected');
  });

  it('connects automatically when autoConnect is true', () => {
    const { io } = require('socket.io-client');
    
    renderHook(() => useWebSocket({ autoConnect: true }));
    
    expect(io).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        autoConnect: false,
        timeout: 5000,
        transports: ['websocket', 'polling'],
      })
    );
    expect(mockSocket.connect).toHaveBeenCalled();
  });

  it('updates connection status on connect', async () => {
    const { result } = renderHook(() => useWebSocket());
    
    // Simulate connection
    act(() => {
      mockSocket.connected = true;
      const connectHandler = mockSocket.on.mock.calls.find(
        call => call[0] === 'connect'
      )?.[1];
      connectHandler?.();
    });

    await waitFor(() => {
      expect(result.current.isConnected).toBe(true);
      expect(result.current.connectionStatus).toBe('connected');
    });
  });

  it('updates connection status on disconnect', async () => {
    const { result } = renderHook(() => useWebSocket());
    
    // First connect
    act(() => {
      mockSocket.connected = true;
      const connectHandler = mockSocket.on.mock.calls.find(
        call => call[0] === 'connect'
      )?.[1];
      connectHandler?.();
    });

    // Then disconnect
    act(() => {
      mockSocket.connected = false;
      const disconnectHandler = mockSocket.on.mock.calls.find(
        call => call[0] === 'disconnect'
      )?.[1];
      disconnectHandler?.('transport close');
    });

    await waitFor(() => {
      expect(result.current.isConnected).toBe(false);
      expect(result.current.connectionStatus).toBe('disconnected');
    });
  });

  it('sends messages correctly', () => {
    const { result } = renderHook(() => useWebSocket());
    
    // Mock connected state
    mockSocket.connected = true;
    
    act(() => {
      result.current.sendMessage('test_event', { data: 'test' });
    });

    expect(mockSocket.emit).toHaveBeenCalledWith('test_event', { data: 'test' });
  });

  it('does not send messages when disconnected', () => {
    const { result } = renderHook(() => useWebSocket());
    
    // Ensure disconnected state
    mockSocket.connected = false;
    
    act(() => {
      result.current.sendMessage('test_event', { data: 'test' });
    });

    expect(mockSocket.emit).not.toHaveBeenCalled();
  });

  it('subscribes to events correctly', () => {
    const { result } = renderHook(() => useWebSocket());
    const mockHandler = jest.fn();
    
    act(() => {
      const unsubscribe = result.current.subscribe('test_event', mockHandler);
      expect(typeof unsubscribe).toBe('function');
    });

    expect(mockSocket.on).toHaveBeenCalledWith('test_event', mockHandler);
  });

  it('unsubscribes from events correctly', () => {
    const { result } = renderHook(() => useWebSocket());
    const mockHandler = jest.fn();
    
    let unsubscribe: (() => void) | undefined;
    
    act(() => {
      unsubscribe = result.current.subscribe('test_event', mockHandler);
    });

    act(() => {
      unsubscribe?.();
    });

    expect(mockSocket.off).toHaveBeenCalledWith('test_event', mockHandler);
  });

  it('reconnects manually', () => {
    const { result } = renderHook(() => useWebSocket());
    
    act(() => {
      result.current.reconnect();
    });

    expect(mockSocket.disconnect).toHaveBeenCalled();
    // reconnect should be called after a timeout
  });

  it('handles connection errors', async () => {
    const { result } = renderHook(() => useWebSocket());
    
    act(() => {
      const errorHandler = mockSocket.on.mock.calls.find(
        call => call[0] === 'connect_error'
      )?.[1];
      errorHandler?.(new Error('Connection failed'));
    });

    await waitFor(() => {
      expect(result.current.connectionStatus).toBe('error');
    });
  });
});

describe('useModelProcessing Hook', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('initializes with default state', () => {
    const { result } = renderHook(() => useModelProcessing());
    
    expect(result.current.processingStatus).toBe(null);
    expect(result.current.progress).toBe(0);
    expect(result.current.currentStep).toBe('');
  });

  it('handles processing progress updates', async () => {
    const { result } = renderHook(() => useModelProcessing());
    
    // Mock the subscribe function to immediately call the handler
    const mockSubscribe = jest.fn((event, handler) => {
      if (event === 'processing_progress') {
        // Immediately call handler with test data
        setTimeout(() => {
          handler({
            progress: 50,
            step: 'Generating mesh',
            model_id: 'test-model',
          });
        }, 0);
      }
      return jest.fn(); // Return unsubscribe function
    });

    // Need to mock the useWebSocket hook
    jest.doMock('@/hooks/useWebSocket', () => ({
      useWebSocket: () => ({
        isConnected: true,
        subscribe: mockSubscribe,
        sendMessage: jest.fn(),
      }),
    }));

    await waitFor(() => {
      expect(result.current.progress).toBe(50);
      expect(result.current.currentStep).toBe('Generating mesh');
    });
  });

  it('starts processing correctly', () => {
    const mockSendMessage = jest.fn();
    
    // Mock useWebSocket to return our mock function
    jest.doMock('@/hooks/useWebSocket', () => ({
      useWebSocket: () => ({
        isConnected: true,
        subscribe: jest.fn(() => jest.fn()),
        sendMessage: mockSendMessage,
      }),
    }));

    const { result } = renderHook(() => useModelProcessing());
    
    act(() => {
      result.current.startProcessing('test-model', ['/path1.jpg'], { quality: 'high' });
    });

    expect(mockSendMessage).toHaveBeenCalledWith('start_processing', {
      model_id: 'test-model',
      image_paths: ['/path1.jpg'],
      settings: { quality: 'high' },
    });
  });

  it('updates settings correctly', () => {
    const mockSendMessage = jest.fn();
    
    jest.doMock('@/hooks/useWebSocket', () => ({
      useWebSocket: () => ({
        isConnected: true,
        subscribe: jest.fn(() => jest.fn()),
        sendMessage: mockSendMessage,
      }),
    }));

    const { result } = renderHook(() => useModelProcessing());
    
    act(() => {
      result.current.updateSettings('test-model', { scale: 2.0 });
    });

    expect(mockSendMessage).toHaveBeenCalledWith('update_settings', {
      model_id: 'test-model',
      settings: { scale: 2.0 },
    });
  });
});

describe('useNotifications Hook', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('initializes with empty notifications', () => {
    const { result } = renderHook(() => useNotifications());
    
    expect(result.current.notifications).toEqual([]);
  });

  it('adds notifications on events', async () => {
    let errorHandler: ((data: any) => void) | undefined;
    
    const mockSubscribe = jest.fn((event, handler) => {
      if (event === 'error') {
        errorHandler = handler;
      }
      return jest.fn();
    });

    jest.doMock('@/hooks/useWebSocket', () => ({
      useWebSocket: () => ({
        subscribe: mockSubscribe,
      }),
    }));

    const { result } = renderHook(() => useNotifications());
    
    act(() => {
      errorHandler?.({
        message: 'Test error occurred',
        model_id: 'test-model',
      });
    });

    await waitFor(() => {
      expect(result.current.notifications).toHaveLength(1);
      expect(result.current.notifications[0].type).toBe('error');
      expect(result.current.notifications[0].message).toBe('Test error occurred');
    });
  });

  it('clears individual notifications', () => {
    const { result } = renderHook(() => useNotifications());
    
    // First add a notification
    act(() => {
      (result.current as any).notifications = [
        { id: 1, type: 'error', title: 'Error', message: 'Test' },
        { id: 2, type: 'success', title: 'Success', message: 'Test' },
      ];
    });

    act(() => {
      result.current.clearNotification(1);
    });

    expect(result.current.notifications).toHaveLength(1);
    expect(result.current.notifications[0].id).toBe(2);
  });

  it('clears all notifications', () => {
    const { result } = renderHook(() => useNotifications());
    
    // First add notifications
    act(() => {
      (result.current as any).notifications = [
        { id: 1, type: 'error', title: 'Error', message: 'Test' },
        { id: 2, type: 'success', title: 'Success', message: 'Test' },
      ];
    });

    act(() => {
      result.current.clearAllNotifications();
    });

    expect(result.current.notifications).toHaveLength(0);
  });
});