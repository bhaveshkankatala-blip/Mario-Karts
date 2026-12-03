import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { TeamId } from '@shared/types';
import { buildKartMesh, type KartRig } from '../karts/KartBuilder';

/**
 * Studio-Lit PBR Showroom 3D Garage Preview with specular reflections, soft shadows,
 * all 20 sculpted karts, all 18 cartoon drivers & Anti-Grav Hover demo!
 */
export class GaragePreview {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private turntable: THREE.Group;
  private kartRig: KartRig | null = null;
  private envTex: THREE.Texture;
  private rafId = 0;
  private lastTime = performance.now();
  private elapsed = 0;
  private hoverDemo = false;
  private hoverBlend = 0;
  private resizeObs: ResizeObserver;

  constructor(container: HTMLElement, initialKartId: string, team: TeamId = 'none', initialCharacterId = 'red_ace') {
    this.container = container;
    const w = Math.max(240, container.clientWidth);
    const h = Math.max(200, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.AgXToneMapping;
    this.renderer.toneMappingExposure = 0.95;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();

    // Calibrated studio PBR reflections (crisp chrome/clearcoat speculars without overexposure!)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTex;
    this.scene.environmentIntensity = 0.42;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 100);
    this.camera.position.set(3.85, 2.55, -4.45);
    this.camera.lookAt(0, 0.85, 0);

    // Balanced studio 3-point lighting + crisp 2048px soft pedestal shadows
    const hemi = new THREE.HemisphereLight('#e2e8f0', '#1e293b', 0.42);
    const key = new THREE.DirectionalLight('#fff6e8', 1.15);
    key.position.set(4.5, 8.5, -5.5);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 24;
    key.shadow.camera.left = -4;
    key.shadow.camera.right = 4;
    key.shadow.camera.top = 4;
    key.shadow.camera.bottom = -4;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.03;

    const rimCyan = new THREE.PointLight('#00f5ff', 0.95, 16);
    rimCyan.position.set(-4.5, 3.2, 3.5);
    const rimMag = new THREE.PointLight('#ff2bd6', 0.85, 16);
    rimMag.position.set(4.5, 2.4, 3.5);
    this.scene.add(hemi, key, rimCyan, rimMag);

    // Glossy Showroom Turntable Pedestal
    this.turntable = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(2.65, 2.95, 0.34, 42),
      new THREE.MeshPhysicalMaterial({
        color: '#0f172a',
        metalness: 0.72,
        roughness: 0.16,
        clearcoat: 1.0,
      })
    );
    base.position.y = -0.18;
    base.receiveShadow = true;

    const ringOuter = new THREE.Mesh(
      new THREE.TorusGeometry(2.7, 0.06, 10, 56),
      new THREE.MeshBasicMaterial({ color: '#00f5ff' })
    );
    ringOuter.rotation.x = Math.PI * 0.5;
    ringOuter.position.y = 0.01;

    const ringInner = new THREE.Mesh(
      new THREE.TorusGeometry(1.95, 0.04, 8, 48),
      new THREE.MeshBasicMaterial({ color: '#ff2bd6' })
    );
    ringInner.rotation.x = Math.PI * 0.5;
    ringInner.position.y = 0.02;

    this.turntable.add(base, ringOuter, ringInner);
    this.scene.add(this.turntable);

    this.setKart(initialKartId, team, initialCharacterId);

    this.resizeObs = new ResizeObserver(() => this.handleResize());
    this.resizeObs.observe(container);

    this.loop();
  }

  private handleResize() {
    const w = Math.max(240, this.container.clientWidth);
    const h = Math.max(200, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  public setKart(kartId: string, team: TeamId = 'none', characterId = 'red_ace') {
    if (this.kartRig) {
      this.turntable.remove(this.kartRig.root);
      this.kartRig.dispose();
    }
    this.kartRig = buildKartMesh(kartId, team, characterId);
    this.kartRig.root.position.y = 0.04;
    this.turntable.add(this.kartRig.root);
  }

  public setHoverDemo(hover: boolean) {
    this.hoverDemo = hover;
  }

  private loop = () => {
    this.rafId = requestAnimationFrame(this.loop);
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.elapsed += dt;

    this.turntable.rotation.y += dt * 0.58;
    const target = this.hoverDemo ? 1 : 0;
    this.hoverBlend += (target - this.hoverBlend) * Math.min(1, dt * 6);

    if (this.kartRig) {
      this.kartRig.updateVisuals({
        dt,
        time: this.elapsed,
        speed: this.hoverDemo ? 48 : 16,
        steer: Math.sin(this.elapsed * 0.9) * 0.25,
        hoverBlend: this.hoverBlend,
        driftDir: 0,
        driftTier: 0,
        boostTier: this.hoverDemo ? 2 : 0,
        shielded: false,
        scrambled: false,
        phantom: false,
        slipstream: false,
        spinBoost: false,
        stunned: false,
      });
    }

    this.renderer.render(this.scene, this.camera);
  };

  public dispose() {
    cancelAnimationFrame(this.rafId);
    this.resizeObs.disconnect();
    if (this.kartRig) this.kartRig.dispose();
    this.envTex.dispose();
    this.renderer.dispose();
  }
}
