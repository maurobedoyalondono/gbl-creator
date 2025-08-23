// Singleton resource manager for Three.js objects
import * as THREE from 'three';
import { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';

class ResourceManager {
  private static instance: ResourceManager;
  private geometries = new Map<string, THREE.BufferGeometry>();
  private materials = new Map<string, THREE.Material>();
  private textures = new Map<string, THREE.Texture>();
  private models = new Map<string, GLTF>();
  
  static getInstance(): ResourceManager {
    if (!ResourceManager.instance) {
      ResourceManager.instance = new ResourceManager();
    }
    return ResourceManager.instance;
  }
  
  cacheModel(url: string, gltf: GLTF): void {
    this.models.set(url, gltf);
  }
  
  getCachedModel(url: string): GLTF | undefined {
    return this.models.get(url);
  }
  
  disposeModel(url: string): void {
    const model = this.models.get(url);
    if (model) {
      model.scene.traverse((child: THREE.Object3D) => {
        if (child instanceof THREE.Mesh) {
          child.geometry?.dispose();
          if (Array.isArray(child.material)) {
            child.material.forEach(m => m.dispose());
          } else {
            child.material?.dispose();
          }
        }
      });
      this.models.delete(url);
    }
  }
  
  disposeAll(): void {
    this.geometries.forEach(g => g.dispose());
    this.materials.forEach(m => m.dispose());
    this.textures.forEach(t => t.dispose());
    this.models.forEach((_, url) => this.disposeModel(url));
    this.geometries.clear();
    this.materials.clear();
    this.textures.clear();
    this.models.clear();
  }
}

export default ResourceManager;