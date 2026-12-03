import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CHARACTERS } from '@shared/characterData';
import { buildCharacterMesh } from './CharacterBuilder';

const portraitCache = new Map<string, string>();
let allRendered = false;

/**
 * Renders crisp studio-lit 3D bust thumbnails of all 18 characters once into memory
 * so the Lobby & Quick Swap character roster grid displays real 3D character art!
 */
export function renderAllCharacterPortraits(): Record<string, string> {
  if (allRendered) {
    return Object.fromEntries(portraitCache.entries());
  }

  const size = 256;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(size, size);
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 0.94;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const scene = new THREE.Scene();
  scene.environment = envTex;
  scene.environmentIntensity = 0.38;

  const hemi = new THREE.HemisphereLight('#f1f5f9', '#334155', 0.48);
  const key = new THREE.DirectionalLight('#fff6e8', 1.15);
  key.position.set(2.4, 3.2, -3.4);
  const rim = new THREE.DirectionalLight('#38bdf8', 0.42);
  rim.position.set(-2.5, 2.0, 2.5);
  scene.add(hemi, key, rim);

  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 20);
  camera.position.set(0.62, 0.92, -1.72);
  camera.lookAt(0, 0.62, 0);

  for (const ch of CHARACTERS) {
    const rig = buildCharacterMesh(ch.id);
    // Slight 3/4 charming hero angle matching the reference roster sheet!
    rig.root.rotation.y = 0.28;
    scene.add(rig.root);
    renderer.render(scene, camera);
    portraitCache.set(ch.id, renderer.domElement.toDataURL('image/png'));
    scene.remove(rig.root);
    rig.dispose();
  }

  envTex.dispose();
  pmrem.dispose();
  renderer.dispose();
  allRendered = true;

  return Object.fromEntries(portraitCache.entries());
}
