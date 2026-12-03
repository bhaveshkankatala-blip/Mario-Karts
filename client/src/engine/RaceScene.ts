import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { TrackSpline } from '@shared/spline';
import type { ActiveWeaponEntity, ItemBoxState, RacerState } from '@shared/types';
import { buildTrackGeometry, type BuiltTrack } from '../maps/TrackBuilder';
import { buildTrackEnvironment, type BuiltEnvironment } from '../maps/EnvironmentBuilder';
import { buildKartMesh, type KartRig } from '../karts/KartBuilder';
import { createWeaponEntityMesh, type WeaponMeshHandle } from '../weapons/WeaponVisuals';

export interface ProjectedLabel {
  id: string;
  name: string;
  rank: number;
  team: 'cyan' | 'magenta' | 'none';
  isBot: boolean;
  x: number;
  y: number;
  visible: boolean;
  lockedOn: boolean;
  shielded: boolean;
}

interface RemoteInterp {
  prevPos: THREE.Vector3;
  currPos: THREE.Vector3;
  prevQuat: THREE.Quaternion;
  currQuat: THREE.Quaternion;
  lastUpdate: number;
}

interface TrailRibbon {
  mesh: THREE.Line;
  points: THREE.Vector3[];
  mat: THREE.LineBasicMaterial;
}

export class RaceScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private renderTarget: THREE.WebGLRenderTarget;
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envTex: THREE.Texture;
  private sunLight: THREE.DirectionalLight;
  private sunTarget: THREE.Object3D;

  private builtTrack: BuiltTrack;
  private builtEnv: BuiltEnvironment;
  private spline: TrackSpline;

  private kartRigs = new Map<string, KartRig>();
  private remoteInterps = new Map<string, RemoteInterp>();
  private weaponMeshes = new Map<string, WeaponMeshHandle>();
  private trails = new Map<string, TrailRibbon>();

  private camPos = new THREE.Vector3();
  private camUp = new THREE.Vector3(0, 1, 0);
  private camLook = new THREE.Vector3();
  private camInitialized = false;

  // Spectator drone controls for Knockout elimination
  public spectateTargetId: string | null = null;
  public spectateFreeOrbit = false;
  private orbitAngle = 0;

  // Spark particle pool
  private particles: Array<{ mesh: THREE.Mesh; vel: THREE.Vector3; ttl: number; maxTtl: number }> = [];
  private particleGeo = new THREE.OctahedronGeometry(0.32, 0);

  private resizeObs: ResizeObserver;

  constructor(container: HTMLElement, spline: TrackSpline, itemBoxes: ItemBoxState[]) {
    this.container = container;
    this.spline = spline;

    const w = Math.max(320, container.clientWidth);
    const h = Math.max(240, container.clientHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.AgXToneMapping;
    this.renderer.toneMappingExposure = 0.94;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTex;
    this.scene.environmentIntensity = 0.38;
    pmrem.dispose();

    const theme = spline.def.theme;
    const envType = theme.environmentType;
    const isDaytime =
      envType === 'bio_dome_canopy' ||
      envType === 'mirage_solar_canyon' ||
      envType === 'cloudburst_spire' ||
      envType === 'cryo_glacier_tube';
    const isSunset = envType === 'neon_loopway' || envType === 'clockwork_citadel';

    this.scene.fog = new THREE.Fog(theme.fogColor, theme.fogNear, theme.fogFar);
    this.camera = new THREE.PerspectiveCamera(64, w / h, 0.3, 2600);

    // Biome-calibrated cinema-grade 3-point PBR lighting (zero blowout, crisp cast shadows!)
    const hemiSky = isDaytime ? '#e0f2fe' : isSunset ? '#ffe4d6' : '#c7d2fe';
    const hemiGround = isDaytime ? '#3f6212' : isSunset ? '#3b2d4a' : '#0f172a';
    const hemi = new THREE.HemisphereLight(hemiSky, hemiGround, isDaytime ? 0.56 : 0.44);

    const sunHex = isDaytime ? '#fffaf0' : isSunset ? '#ffd8a8' : theme.sunColor;
    this.sunLight = new THREE.DirectionalLight(sunHex, isDaytime ? 1.32 : isSunset ? 1.22 : 1.08);
    this.sunLight.position.set(80, 140, 60);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 260;
    const sc = 48;
    this.sunLight.shadow.camera.left = -sc;
    this.sunLight.shadow.camera.right = sc;
    this.sunLight.shadow.camera.top = sc;
    this.sunLight.shadow.camera.bottom = -sc;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.04;
    this.sunTarget = new THREE.Object3D();
    this.sunLight.target = this.sunTarget;

    const rim = new THREE.DirectionalLight(isDaytime ? '#93c5fd' : theme.railPrimary, isDaytime ? 0.28 : 0.38);
    rim.position.set(-180, 90, -160);
    this.scene.add(hemi, this.sunLight, this.sunTarget, rim);

    // 4x MSAA HalfFloat HDR pipeline + biome-tuned selective bloom + OutputPass (AgX + sRGB)
    this.renderTarget = new THREE.WebGLRenderTarget(Math.floor(w * dpr), Math.floor(h * dpr), {
      type: THREE.HalfFloatType,
      samples: 4,
    });
    this.composer = new EffectComposer(this.renderer, this.renderTarget);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(w, h);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    const bloomStrength = isDaytime ? 0.16 : isSunset ? 0.22 : 0.28;
    const bloomThreshold = isDaytime ? 1.15 : 1.02;
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), bloomStrength, 0.34, bloomThreshold);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    // Build track & themed landmark world sharing crisp crowd/billboard textures
    this.builtTrack = buildTrackGeometry(spline, itemBoxes);
    this.builtEnv = buildTrackEnvironment(spline, this.builtTrack.textures);
    this.scene.add(this.builtTrack.group, this.builtEnv.group);

    this.resizeObs = new ResizeObserver(() => this.handleResize());
    this.resizeObs.observe(container);
  }

  private handleResize() {
    const w = Math.max(320, this.container.clientWidth);
    const h = Math.max(240, this.container.clientHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(w, h);
    this.bloomPass.setSize(w, h);
  }

  public spawnBurst(pos: [number, number, number], colorHex: string, count = 14) {
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.particleGeo, mat);
      m.position.set(pos[0], pos[1] + 0.8, pos[2]);
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 24,
        Math.random() * 14 + 3,
        (Math.random() - 0.5) * 24
      );
      this.scene.add(m);
      this.particles.push({ mesh: m, vel, ttl: 0.6, maxTtl: 0.6 });
    }
  }

  private ensureKartRig(racer: RacerState): KartRig {
    let rig = this.kartRigs.get(racer.id);
    if (!rig) {
      rig = buildKartMesh(racer.kartId, racer.team, racer.characterId);
      this.scene.add(rig.root);
      this.kartRigs.set(racer.id, rig);

      // Energy plasma trail ribbon
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i < 18; i++) pts.push(new THREE.Vector3(racer.pos[0], racer.pos[1], racer.pos[2]));
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const trailColor = racer.team === 'magenta' ? '#ff2bd6' : '#00f5ff';
      const mat = new THREE.LineBasicMaterial({ color: trailColor, transparent: true, opacity: 0.72 });
      const line = new THREE.Line(geo, mat);
      line.frustumCulled = false;
      this.scene.add(line);
      this.trails.set(racer.id, { mesh: line, points: pts, mat });
    }
    return rig;
  }

  public pushSnapshotForInterpolation(racers: RacerState[], localId: string) {
    const now = performance.now();
    for (const r of racers) {
      if (r.id === localId) continue;
      const existing = this.remoteInterps.get(r.id);
      const nextPos = new THREE.Vector3(r.pos[0], r.pos[1], r.pos[2]);
      const nextQuat = new THREE.Quaternion(r.quat[0], r.quat[1], r.quat[2], r.quat[3]);
      if (!existing) {
        this.remoteInterps.set(r.id, {
          prevPos: nextPos.clone(),
          currPos: nextPos.clone(),
          prevQuat: nextQuat.clone(),
          currQuat: nextQuat.clone(),
          lastUpdate: now,
        });
      } else {
        existing.prevPos.copy(existing.currPos);
        existing.prevQuat.copy(existing.currQuat);
        existing.currPos.copy(nextPos);
        existing.currQuat.copy(nextQuat);
        existing.lastUpdate = now;
      }
    }
  }

  public renderFrame(params: {
    dt: number;
    raceTime: number;
    localId: string;
    localState: {
      pos: [number, number, number];
      quat: [number, number, number, number];
      s: number;
      speed: number;
      steer: number;
      hoverBlend: number;
      driftDir: number;
      driftTier: 0 | 1 | 2 | 3;
      boostTier: 0 | 1 | 2 | 3 | 4;
      shielded: boolean;
      scrambled: boolean;
      phantom: boolean;
      slipstream: boolean;
      spinBoost: boolean;
      stunned: boolean;
      eliminated: boolean;
    };
    racers: RacerState[];
    weapons: ActiveWeaponEntity[];
    inactiveBoxIds: Set<string>;
  }): ProjectedLabel[] {
    const { dt, raceTime, localId, localState, racers, weapons, inactiveBoxIds } = params;
    const now = performance.now();

    // Animate track gimmicks, boost chevrons, item cubes & environment
    this.builtTrack.update(raceTime, dt);
    this.builtEnv.update(raceTime, dt);

    // Toggle item box visibility
    for (const [id, mesh] of this.builtTrack.itemBoxMeshes) {
      mesh.visible = !inactiveBoxIds.has(id);
    }

    // Update all karts & collect world positions
    const racerPosMap = new Map<string, THREE.Vector3>();
    const activeIds = new Set<string>();

    for (const r of racers) {
      activeIds.add(r.id);
      const rig = this.ensureKartRig(r);
      rig.root.visible = !r.eliminated;
      const trail = this.trails.get(r.id);
      if (trail) trail.mesh.visible = !r.eliminated;

      if (r.id === localId) {
        rig.root.position.set(localState.pos[0], localState.pos[1], localState.pos[2]);
        rig.root.quaternion.set(localState.quat[0], localState.quat[1], localState.quat[2], localState.quat[3]);
        rig.updateVisuals({
          dt,
          time: raceTime,
          speed: localState.speed,
          steer: localState.steer,
          hoverBlend: localState.hoverBlend,
          driftDir: localState.driftDir,
          driftTier: localState.driftTier,
          boostTier: localState.boostTier,
          shielded: localState.shielded,
          scrambled: localState.scrambled,
          phantom: localState.phantom,
          slipstream: localState.slipstream,
          spinBoost: localState.spinBoost,
          stunned: localState.stunned,
        });
      } else {
        const interp = this.remoteInterps.get(r.id);
        if (interp) {
          const alpha = Math.min(1, (now - interp.lastUpdate) / 42);
          rig.root.position.lerpVectors(interp.prevPos, interp.currPos, alpha);
          rig.root.quaternion.slerpQuaternions(interp.prevQuat, interp.currQuat, alpha);
        } else {
          rig.root.position.set(r.pos[0], r.pos[1], r.pos[2]);
          rig.root.quaternion.set(r.quat[0], r.quat[1], r.quat[2], r.quat[3]);
        }
        rig.updateVisuals({
          dt,
          time: raceTime,
          speed: r.speed,
          steer: r.steer,
          hoverBlend: r.hoverBlend,
          driftDir: r.driftDir,
          driftTier: r.driftTier,
          boostTier: r.boostTier,
          shielded: r.shieldTimer > 0,
          scrambled: r.scrambleTimer > 0,
          phantom: r.phantomTimer > 0,
          slipstream: r.slipstreamActive,
          spinBoost: r.spinBoostTimer > 0,
          stunned: r.stunTimer > 0,
        });
      }

      racerPosMap.set(r.id, rig.root.position.clone());

      // Update glowing energy ribbon trail
      if (trail && !r.eliminated) {
        const backOffset = new THREE.Vector3(0, 0.55, 1.55).applyQuaternion(rig.root.quaternion).add(rig.root.position);
        trail.points.pop();
        trail.points.unshift(backOffset);
        trail.mesh.geometry.setFromPoints(trail.points);
        const bt = r.id === localId ? localState.boostTier : r.boostTier;
        trail.mat.color.set(bt >= 3 ? '#ff2bd6' : bt === 2 ? '#ff9100' : bt === 1 ? '#00f5ff' : r.hoverBlend > 0.5 ? '#38bdf8' : '#22d3ee');
        trail.mat.opacity = bt > 0 ? 0.9 : 0.45;
      }
    }

    // Cleanup disconnected karts
    for (const [id, rig] of this.kartRigs) {
      if (!activeIds.has(id)) {
        this.scene.remove(rig.root);
        rig.dispose();
        this.kartRigs.delete(id);
        const tr = this.trails.get(id);
        if (tr) {
          this.scene.remove(tr.mesh);
          tr.mesh.geometry.dispose();
          tr.mat.dispose();
          this.trails.delete(id);
        }
      }
    }

    // Update Active Weapons
    const activeWeaponIds = new Set<string>();
    for (const w of weapons) {
      activeWeaponIds.add(w.id);
      let handle = this.weaponMeshes.get(w.id);
      if (!handle) {
        handle = createWeaponEntityMesh(w);
        this.scene.add(handle.group);
        this.weaponMeshes.set(w.id, handle);
      }
      handle.update(w, dt, raceTime, racerPosMap);
    }
    for (const [id, handle] of this.weaponMeshes) {
      if (!activeWeaponIds.has(id)) {
        this.scene.remove(handle.group);
        handle.dispose();
        this.weaponMeshes.delete(id);
      }
    }

    // Update Burst Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.ttl -= dt;
      if (p.ttl <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
      } else {
        p.mesh.position.addScaledVector(p.vel, dt);
        p.mesh.scale.setScalar(p.ttl / p.maxTtl);
        p.mesh.rotation.x += dt * 8;
        p.mesh.rotation.y += dt * 6;
      }
    }

    // Anchor shadow frustum cleanly around the active racer so kart shadows stay crisp everywhere!
    this.sunTarget.position.set(localState.pos[0], localState.pos[1], localState.pos[2]);
    this.sunLight.position.set(localState.pos[0] + 42, localState.pos[1] + 75, localState.pos[2] + 35);

    // Update Chase Camera (Anti-Grav Surface-Normal Horizon Tilting) OR Spectator Drone Cam!
    this.updateCamera(dt, localId, localState, racers);

    // Render with subtle bloom
    this.composer.render();

    // Project overhead nameplates & lock-on reticles to screen coordinates
    const labels: ProjectedLabel[] = [];
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    const tempV = new THREE.Vector3();

    for (const r of racers) {
      if (r.id === localId || r.eliminated) continue;
      const rig = this.kartRigs.get(r.id);
      if (!rig) continue;
      const upVec = new THREE.Vector3(0, 2.9, 0).applyQuaternion(rig.root.quaternion);
      tempV.copy(rig.root.position).add(upVec);
      const dist = tempV.distanceTo(this.camera.position);
      tempV.project(this.camera);

      const inFront = tempV.z < 1 && tempV.z > -1;
      const sx = (tempV.x * 0.5 + 0.5) * width;
      const sy = (-tempV.y * 0.5 + 0.5) * height;
      const visible = inFront && dist < 170 && sx > -60 && sx < width + 60 && sy > -40 && sy < height + 40;

      labels.push({
        id: r.id,
        name: r.name,
        rank: r.rank,
        team: r.team,
        isBot: r.isBot,
        x: sx,
        y: sy,
        visible,
        lockedOn: r.lockedOnBy !== null,
        shielded: r.shieldTimer > 0,
      });
    }

    return labels;
  }

  private updateCamera(
    dt: number,
    localId: string,
    localState: {
      pos: [number, number, number];
      quat: [number, number, number, number];
      s: number;
      speed: number;
      boostTier: number;
      eliminated: boolean;
    },
    racers: RacerState[]
  ) {
    // Knockout Spectator Drone Cam
    if (localState.eliminated) {
      const alive = racers.filter((r) => !r.eliminated);
      let targetRacer = alive.find((r) => r.id === this.spectateTargetId) ?? alive[0];
      if (targetRacer) {
        this.spectateTargetId = targetRacer.id;
        const rig = this.kartRigs.get(targetRacer.id);
        if (rig) {
          if (this.spectateFreeOrbit) {
            this.orbitAngle += dt * 0.55;
            const desired = rig.root.position
              .clone()
              .add(new THREE.Vector3(Math.cos(this.orbitAngle) * 20, 11, Math.sin(this.orbitAngle) * 20));
            this.camPos.lerp(desired, Math.min(1, dt * 6));
            this.camUp.lerp(new THREE.Vector3(0, 1, 0), Math.min(1, dt * 6)).normalize();
            this.camLook.lerp(rig.root.position, Math.min(1, dt * 8));
          } else {
            const back = new THREE.Vector3(0, 5.2, 12.2).applyQuaternion(rig.root.quaternion);
            const up = new THREE.Vector3(0, 1, 0).applyQuaternion(rig.root.quaternion);
            const desired = rig.root.position.clone().add(back);
            this.camPos.lerp(desired, Math.min(1, dt * 8));
            this.camUp.lerp(up, Math.min(1, dt * 7)).normalize();
            this.camLook.lerp(rig.root.position.clone().addScaledVector(up, 1.5), Math.min(1, dt * 10));
          }
          this.camera.position.copy(this.camPos);
          this.camera.up.copy(this.camUp);
          this.camera.lookAt(this.camLook);
          return;
        }
      }
    }

    // Active Player Third-Person Anti-Gravity Chase Camera
    const frame = this.spline.sampleAtS(localState.s);
    const kartPos = new THREE.Vector3(localState.pos[0], localState.pos[1], localState.pos[2]);
    const forward = new THREE.Vector3(frame.tangent.x, frame.tangent.y, frame.tangent.z);
    const normal = new THREE.Vector3(frame.normal.x, frame.normal.y, frame.normal.z);

    // Dynamic FOV punch during boosts!
    const targetFov = 68 + Math.min(16, (localState.speed / 70) * 10) + localState.boostTier * 3.2;
    this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 8);
    this.camera.updateProjectionMatrix();

    const followDist = 10.6 + localState.boostTier * 0.45;
    const followHeight = 4.3;
    const desiredPos = kartPos.clone().addScaledVector(forward, -followDist).addScaledVector(normal, followHeight);
    const desiredLook = kartPos.clone().addScaledVector(forward, 11.0).addScaledVector(normal, 1.5);

    if (!this.camInitialized) {
      this.camPos.copy(desiredPos);
      this.camUp.copy(normal);
      this.camLook.copy(desiredLook);
      this.camInitialized = true;
    } else {
      const posSmooth = Math.min(1, dt * 11.5);
      const upSmooth = Math.min(1, dt * 6.5);
      this.camPos.lerp(desiredPos, posSmooth);
      this.camUp.lerp(normal, upSmooth);
      if (this.camUp.lengthSq() < 0.01) this.camUp.copy(normal);
      this.camUp.normalize();
      this.camLook.lerp(desiredLook, Math.min(1, dt * 14));
    }

    this.camera.position.copy(this.camPos);
    this.camera.up.copy(this.camUp);
    this.camera.lookAt(this.camLook);
  }

  public dispose() {
    this.resizeObs.disconnect();
    this.builtTrack.dispose();
    this.builtEnv.dispose();
    for (const rig of this.kartRigs.values()) rig.dispose();
    for (const w of this.weaponMeshes.values()) w.dispose();
    for (const tr of this.trails.values()) {
      tr.mesh.geometry.dispose();
      tr.mat.dispose();
    }
    this.particleGeo.dispose();
    this.envTex.dispose();
    this.renderTarget.dispose();
    this.renderer.dispose();
  }
}
