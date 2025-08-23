import { useRef, useCallback, MutableRefObject } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import ResourceManager from '@/utils/ResourceManager';
import { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';

export interface SceneController {
  loadModel: (url: string) => Promise<void>;
  clearModel: () => void;
  updateModelScale: (scale: number) => void;
  setAutoRotate: (enabled: boolean) => void;
  dispose: () => void;
}

export function useThreeScene(): {
  sceneRef: MutableRefObject<THREE.Scene | null>;
  modelRef: MutableRefObject<THREE.Group | null>;
  controller: SceneController;
} {
  const sceneRef = useRef<THREE.Scene | null>(null);
  const modelRef = useRef<THREE.Group | null>(null);
  const autoRotateRef = useRef(false);
  const resourceManager = ResourceManager.getInstance();
  
  const loadModel = useCallback(async (url: string) => {
    if (!sceneRef.current) return;
    
    // Clear existing model
    if (modelRef.current) {
      sceneRef.current.remove(modelRef.current);
      modelRef.current = null;
    }
    
    try {
      // Check cache first
      let gltf = resourceManager.getCachedModel(url);
      
      if (!gltf) {
        // Load new model
        const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api';
        const fullUrl = url.startsWith('http') ? url : `${apiBase}${url}`;
        // Load new model using GLTFLoader
        gltf = await new Promise<GLTF>((resolve, reject) => {
          const loader = new GLTFLoader();
          loader.load(fullUrl, resolve, undefined, reject);
        });
        if (gltf) {
          resourceManager.cacheModel(url, gltf);
        }
      }
      
      if (gltf) {
        // Clone for scene (to allow multiple instances)
        const model = gltf.scene.clone();
        modelRef.current = model;
        sceneRef.current.add(model);
      }
      
    } catch (error) {
      console.error('Failed to load model:', error);
    }
  }, [resourceManager]);
  
  const clearModel = useCallback(() => {
    if (modelRef.current && sceneRef.current) {
      sceneRef.current.remove(modelRef.current);
      modelRef.current = null;
    }
  }, []);
  
  const updateModelScale = useCallback((scale: number) => {
    if (modelRef.current) {
      modelRef.current.scale.setScalar(scale);
    }
  }, []);
  
  const setAutoRotate = useCallback((enabled: boolean) => {
    autoRotateRef.current = enabled;
  }, []);
  
  const dispose = useCallback(() => {
    clearModel();
    // Don't dispose cached resources here - let ResourceManager handle it
  }, [clearModel]);
  
  return {
    sceneRef,
    modelRef,
    controller: {
      loadModel,
      clearModel,
      updateModelScale,
      setAutoRotate,
      dispose
    }
  };
}