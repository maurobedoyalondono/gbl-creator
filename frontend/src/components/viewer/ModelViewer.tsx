'use client';

import { Suspense, useRef, useEffect } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { 
  OrbitControls, 
  Box, 
  Center, 
  useGLTF, 
  PerspectiveCamera,
  Stats as DreiStats,
  Grid
} from '@react-three/drei';
import * as THREE from 'three';
import { useModelStore } from '@/stores/modelStore';

// Loading component
function LoadingBox() {
  const meshRef = useRef<THREE.Mesh>(null);
  
  useFrame((state, delta) => {
    if (meshRef.current) {
      meshRef.current.rotation.x += delta;
      meshRef.current.rotation.y += delta * 0.5;
    }
  });

  return (
    <Box ref={meshRef} args={[1, 1, 1]}>
      <meshStandardMaterial color="#3b82f6" wireframe />
    </Box>
  );
}

// Model component - loads GLB
function Model({ url }: { url: string }) {
  const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api';
  const fullUrl = url.startsWith('http') ? url : `${apiBase}${url}`;
  
  const gltf = useGLTF(fullUrl);
  const modelRef = useRef<THREE.Group>(null);
  const { setModelStats, viewerSettings } = useModelStore();
  const { modelScale, autoRotate } = viewerSettings;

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
      
      console.log('GLB loaded successfully:', fullUrl);
      console.log('Model bounds:', {
        size: { x: size.x, y: size.y, z: size.z },
        center: box.getCenter(new THREE.Vector3())
      });
    }
  }, [gltf.scene, setModelStats, fullUrl]);

  useFrame((state, delta) => {
    if (autoRotate && modelRef.current) {
      modelRef.current.rotation.y += delta * 0.5;
    }
  });
  
  return (
    <Center>
      <primitive 
        ref={modelRef}
        object={gltf.scene} 
        scale={modelScale * 6}
      />
    </Center>
  );
}

export default function ModelViewer() {
  const selectedModel = useModelStore((state) => state.selectedModel);
  const currentProject = useModelStore((state) => state.currentProject);
  const isLoading = useModelStore((state) => state.isLoading);
  const viewerSettings = useModelStore((state) => state.viewerSettings);
  const currentModel = currentProject?.models?.find(m => m.id === selectedModel);
  const modelUrl = currentModel?.glb_url;

  const { backgroundColor, showGrid, showStats, autoRotate } = viewerSettings;

  return (
    <div className="w-full h-full bg-gray-100 dark:bg-gray-900 rounded-lg overflow-hidden">
      <Canvas shadows camera={{ position: [5, 5, 5], fov: 50 }}>
        <PerspectiveCamera makeDefault position={[5, 5, 5]} fov={50} />
        
        <color attach="background" args={[backgroundColor]} />
        
        <ambientLight intensity={0.8} />
        <directionalLight 
          position={[10, 10, 5]} 
          intensity={1.5} 
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-camera-far={50}
          shadow-camera-left={-10}
          shadow-camera-right={10}
          shadow-camera-top={10}
          shadow-camera-bottom={-10}
        />
        <pointLight position={[-10, -10, -5]} intensity={0.5} />
        
        <Suspense fallback={<LoadingBox />}>
          {modelUrl ? (
            <Model url={modelUrl} />
          ) : (
            <LoadingBox />
          )}
        </Suspense>
        
        <OrbitControls 
          enablePan={true}
          enableZoom={true}
          enableRotate={true}
          minDistance={1}
          maxDistance={50}
          autoRotate={autoRotate}
          autoRotateSpeed={2}
        />

        {showGrid && (
          <Grid 
            args={[20, 20]} 
            cellSize={1} 
            cellThickness={0.5} 
            cellColor="#6b7280"
            sectionSize={5}
            sectionThickness={1}
            sectionColor="#9ca3af"
            fadeDistance={30}
            fadeStrength={1}
            followCamera={false}
            infiniteGrid={true}
          />
        )}
        
        {showStats && <DreiStats />}
      </Canvas>

      {/* No model overlay */}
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