'use client';

import React, { useEffect, useRef, useState, Suspense } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { 
  OrbitControls, 
  Environment, 
  Stage, 
  Grid, 
  Center,
  useGLTF,
  PerspectiveCamera,
  Stats as DreiStats
} from '@react-three/drei';
import * as THREE from 'three';
import { useModelStore } from '@/stores/modelStore';

// Model component that loads and displays the GLB
function Model({ url }: { url: string }) {
  // Construct full URL for the GLB file
  // Remove /api prefix since the backend URL already includes it
  const apiBase = process.env.NEXT_PUBLIC_API_URL?.replace('/api', '') || 'http://localhost:8000';
  const fullUrl = url.startsWith('http') ? url : `${apiBase}/api${url}`;
  console.log('Loading GLB from:', fullUrl);
  const gltf = useGLTF(fullUrl);
  const modelRef = useRef<THREE.Group>(null);
  const { setModelStats } = useModelStore();

  useEffect(() => {
    if (gltf.scene) {
      // Calculate model stats
      let vertices = 0;
      let triangles = 0;
      
      gltf.scene.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          const geometry = child.geometry;
          vertices += geometry.attributes.position?.count || 0;
          triangles += geometry.index ? geometry.index.count / 3 : geometry.attributes.position.count / 3;
        }
      });

      // Calculate bounding box
      const box = new THREE.Box3().setFromObject(gltf.scene);
      const size = box.getSize(new THREE.Vector3());
      
      setModelStats({
        vertices,
        triangles: Math.floor(triangles),
        boundingBox: {
          x: size.x,
          y: size.y,
          z: size.z
        }
      });
    }
  }, [gltf, setModelStats]);

  // Auto-rotate animation
  useFrame((state, delta) => {
    const { autoRotate } = useModelStore.getState().viewerSettings;
    if (autoRotate && modelRef.current) {
      modelRef.current.rotation.y += delta * 0.5;
    }
  });

  return (
    <Center>
      <primitive 
        ref={modelRef}
        object={gltf.scene} 
        scale={useModelStore.getState().viewerSettings.modelScale}
      />
    </Center>
  );
}

// Loading component
function LoadingModel() {
  return (
    <mesh>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial color="gray" wireframe />
    </mesh>
  );
}

// Scene component with lighting and environment
function Scene({ modelUrl }: { modelUrl?: string }) {
  const { 
    viewerSettings: { 
      backgroundColor, 
      showGrid, 
      showStats,
      environmentPreset 
    } 
  } = useModelStore();

  return (
    <>
      <color attach="background" args={[backgroundColor]} />
      
      <PerspectiveCamera makeDefault position={[5, 5, 5]} />
      
      <OrbitControls
        enablePan={true}
        enableZoom={true}
        enableRotate={true}
        minDistance={1}
        maxDistance={50}
        autoRotate={false}
      />

      {showGrid && (
        <Grid 
          args={[20, 20]} 
          cellSize={1} 
          cellThickness={0.5} 
          sectionSize={5}
          sectionThickness={1}
          fadeDistance={30}
          fadeStrength={1}
          followCamera={false}
          infiniteGrid={true}
        />
      )}

      <ambientLight intensity={0.5} />
      <directionalLight position={[10, 10, 5]} intensity={1} castShadow />
      
      <Environment preset={environmentPreset as any} />
      
      <Suspense fallback={<LoadingModel />}>
        {modelUrl ? (
          <Model url={modelUrl} />
        ) : (
          <LoadingModel />
        )}
      </Suspense>

      {showStats && <DreiStats />}
    </>
  );
}

export default function ModelViewer() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { selectedModel, currentProject, isLoading } = useModelStore();
  const currentModel = currentProject?.models?.find(m => m.id === selectedModel);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Reset error when model changes
    setError(null);
  }, [currentModel?.glb_url]);

  const handleError = (error: Error) => {
    console.error('3D Viewer Error:', error);
    setError('Failed to load 3D model');
  };

  return (
    <div className="relative w-full h-full bg-gray-100 dark:bg-gray-900 rounded-lg overflow-hidden">
      {/* Loading overlay */}
      {false && (
        <div className="absolute inset-0 bg-black/50 flex items-center justify-center z-10">
          <div className="bg-white dark:bg-gray-800 rounded-lg p-6 shadow-xl">
            <div className="flex items-center space-x-4">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
              <span className="text-gray-700 dark:text-gray-300">Loading 3D model...</span>
            </div>
          </div>
        </div>
      )}

      {/* Error overlay */}
      {error && (
        <div className="absolute inset-0 bg-red-50 dark:bg-red-900/20 flex items-center justify-center z-10">
          <div className="bg-white dark:bg-gray-800 rounded-lg p-6 shadow-xl max-w-md">
            <div className="text-red-600 dark:text-red-400 mb-2">
              <svg className="w-8 h-8 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <p className="text-gray-700 dark:text-gray-300 text-center">{error}</p>
            <button 
              onClick={() => setError(null)}
              className="mt-4 w-full px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Canvas */}
      <Canvas
        ref={canvasRef}
        shadows
        dpr={[1, 2]}
        camera={{ position: [5, 5, 5], fov: 50 }}
        onError={handleError}
        className="w-full h-full"
      >
        <Scene modelUrl={currentModel?.glb_url} />
      </Canvas>

      {/* No model message */}
      {!currentModel && !isLoading && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="text-center">
            <svg className="w-16 h-16 mx-auto mb-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <p className="text-gray-500 dark:text-gray-400">Upload images to generate a 3D model</p>
          </div>
        </div>
      )}
    </div>
  );
}