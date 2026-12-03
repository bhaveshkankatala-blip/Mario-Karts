import * as THREE from 'three';
import type { KartDefinition, TeamId } from '@shared/types';
import { getKartDef } from '@shared/kartData';
import { buildCharacterMesh, type CharacterRig } from '../characters/CharacterBuilder';
import {
  createKartLiveryTexture,
  createTireSidewallTexture,
  getCheckeredBadgeTexture,
  getTireTreadTexture,
} from './KartTextures';

export interface KartRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  wheelPivots: Array<{ pivot: THREE.Group; wheel: THREE.Group; side: number; isFront: boolean; glowRing: THREE.Mesh }>;
  hoverCoils: THREE.Mesh[];
  flameMeshes: THREE.Mesh[];
  sparkLeft: THREE.Mesh;
  sparkRight: THREE.Mesh;
  shieldMesh: THREE.Mesh;
  slipstreamMesh: THREE.Mesh;
  scrambleRing: THREE.Mesh;
  steeringWheel: THREE.Group;
  characterRig: CharacterRig;
  bodyMaterials: THREE.MeshPhysicalMaterial[];
  updateVisuals: (params: {
    dt: number;
    time: number;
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
  }) => void;
  dispose: () => void;
}

/**
 * Creates a rounded beveled prism for sculpted Nintendo/arcade kart body curves
 */
function createRoundedBoxGeo(w: number, h: number, d: number, r = 0.14): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const hw = Math.max(0.05, w * 0.5 - r);
  const hh = Math.max(0.05, h * 0.5 - r);
  shape.moveTo(-hw, -hh - r);
  shape.lineTo(hw, -hh - r);
  shape.quadraticCurveTo(hw + r, -hh - r, hw + r, -hh);
  shape.lineTo(hw + r, hh);
  shape.quadraticCurveTo(hw + r, hh + r, hw, hh + r);
  shape.lineTo(-hw, hh + r);
  shape.quadraticCurveTo(-hw - r, hh + r, -hw - r, hh);
  shape.lineTo(-hw - r, -hh);
  shape.quadraticCurveTo(-hw - r, -hh - r, -hw, -hh - r);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.08, d - r * 2),
    bevelEnabled: true,
    bevelThickness: r,
    bevelSize: r,
    bevelSegments: 6,
    curveSegments: 14,
  });
  geo.center();
  return geo;
}

export function buildKartMesh(kartId: string, team: TeamId = 'none', characterId?: string): KartRig {
  const def: KartDefinition = getKartDef(kartId);
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];
  const bodyMaterials: THREE.MeshPhysicalMaterial[] = [];

  const g = <T extends THREE.BufferGeometry>(geo: T): T => {
    geos.push(geo);
    return geo;
  };
  const m = <T extends THREE.Material>(mat: T): T => {
    mats.push(mat);
    if (mat instanceof THREE.MeshPhysicalMaterial) bodyMaterials.push(mat);
    return mat;
  };
  const t = <T extends THREE.Texture>(tex: T): T => {
    texs.push(tex);
    return tex;
  };

  // Glossy Clearcoat Nintendo/Arcade Car-Paint Materials!
  const primaryHex = team === 'cyan' ? '#06b6d4' : team === 'magenta' ? '#ec4899' : def.primaryColor;
  const glowHex = team === 'cyan' ? '#00f5ff' : team === 'magenta' ? '#ff2bd6' : def.glowColor;
  const liveryTex = t(createKartLiveryTexture(primaryHex, def.accentColor, def.index));

  const primaryMat = m(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(primaryHex),
      metalness: 0.16,
      roughness: 0.28,
      clearcoat: 0.72,
      clearcoatRoughness: 0.14,
    })
  );
  const liveryMat = m(
    new THREE.MeshPhysicalMaterial({
      map: liveryTex,
      metalness: 0.14,
      roughness: 0.28,
      clearcoat: 0.72,
      clearcoatRoughness: 0.14,
    })
  );
  const secondaryMat = m(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(def.secondaryColor),
      metalness: 0.28,
      roughness: 0.34,
      clearcoat: 0.45,
      clearcoatRoughness: 0.22,
    })
  );
  const accentMat = m(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(def.accentColor),
      metalness: 0.2,
      roughness: 0.28,
      clearcoat: 0.65,
    })
  );
  const chromeMat = m(
    new THREE.MeshPhysicalMaterial({
      color: '#cbd5e1',
      metalness: 0.9,
      roughness: 0.14,
      clearcoat: 0.6,
    })
  );
  const heatPipeMat = m(
    new THREE.MeshPhysicalMaterial({
      color: '#4f46e5',
      metalness: 0.85,
      roughness: 0.2,
      clearcoat: 0.6,
    })
  );
  const seatVinylMat = m(
    new THREE.MeshPhysicalMaterial({
      color: '#1e293b',
      roughness: 0.72,
      metalness: 0.04,
      clearcoat: 0.08,
    })
  );
  const glowMat = m(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(glowHex),
      emissive: new THREE.Color(glowHex),
      emissiveIntensity: 1.2,
      roughness: 0.2,
    })
  );
  const headlightMat = m(
    new THREE.MeshStandardMaterial({
      color: '#fef3c7',
      emissive: '#facc15',
      emissiveIntensity: 1.25,
      roughness: 0.15,
    })
  );
  const taillightMat = m(
    new THREE.MeshStandardMaterial({
      color: '#fca5a5',
      emissive: '#ef4444',
      emissiveIntensity: 1.25,
      roughness: 0.2,
    })
  );
  const glassMat = m(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#7dd3fc'),
      transparent: true,
      opacity: 0.48,
      roughness: 0.06,
      metalness: 0.1,
      clearcoat: 1.0,
    })
  );
  const badgeMat = m(
    new THREE.MeshPhysicalMaterial({
      map: getCheckeredBadgeTexture(),
      roughness: 0.25,
      clearcoat: 0.8,
    })
  );

  // Shared chunky rubber tire materials for this kart
  const tireTreadMat = m(
    new THREE.MeshStandardMaterial({
      map: getTireTreadTexture(),
      roughness: 0.78,
      metalness: 0.08,
    })
  );
  const sidewallTex = t(createTireSidewallTexture(def.accentColor));
  const tireSideMat = m(
    new THREE.MeshPhysicalMaterial({
      map: sidewallTex,
      roughness: 0.45,
      clearcoat: 0.35,
    })
  );

  // Sculpting helpers
  const addRounded = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    r = 0.14,
    rx = 0,
    ry = 0,
    rz = 0
  ) => {
    const mesh = new THREE.Mesh(g(createRoundedBoxGeo(w, h, d, r)), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    bodyGroup.add(mesh);
    return mesh;
  };

  const addCyl = (
    rt: number,
    rb: number,
    h: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    rx = 0,
    rz = 0,
    segs = 18
  ) => {
    const mesh = new THREE.Mesh(g(new THREE.CylinderGeometry(rt, rb, h, segs)), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, 0, rz);
    bodyGroup.add(mesh);
    return mesh;
  };

  const addSphere = (
    rad: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    sx = 1,
    sy = 1,
    sz = 1
  ) => {
    const mesh = new THREE.Mesh(g(new THREE.SphereGeometry(rad, 28, 22)), mat);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    bodyGroup.add(mesh);
    return mesh;
  };

  const addHeadlight = (x: number, y: number, z: number, radius = 0.14) => {
    addCyl(radius * 1.15, radius * 1.2, 0.12, x, y, z, chromeMat, Math.PI * 0.5);
    const lens = new THREE.Mesh(g(new THREE.SphereGeometry(radius, 12, 10)), headlightMat);
    lens.scale.set(1, 1, 0.45);
    lens.position.set(x, y, z - 0.05);
    bodyGroup.add(lens);
  };

  const addCheckeredPod = (x: number, y: number, z: number, radius = 0.34) => {
    const side = x >= 0 ? 1 : -1;
    const disc = new THREE.Mesh(g(new THREE.CylinderGeometry(radius, radius, 0.14, 20)), primaryMat);
    disc.rotation.z = Math.PI * 0.5;
    disc.position.set(x, y, z);
    const decal = new THREE.Mesh(g(new THREE.CircleGeometry(radius * 0.86, 20)), badgeMat);
    decal.rotation.y = side * Math.PI * 0.5;
    decal.position.set(x + side * 0.08, y, z);
    bodyGroup.add(disc, decal);
  };

  const wheelPivots: KartRig['wheelPivots'] = [];
  const hoverCoils: THREE.Mesh[] = [];
  const flameMeshes: THREE.Mesh[] = [];

  // High-detail sculpted arcade kart wheel with tread, painted rim, suspension coil & hover repulsor!
  const addWheel = (
    x: number,
    y: number,
    z: number,
    radius: number,
    width: number,
    isFront: boolean,
    knobby = false
  ) => {
    const side = x >= 0 ? 1 : -1;

    // Suspension control arm + chrome coil spring linking wheel hub to body!
    const armLen = Math.max(0.25, Math.abs(x) - 0.45);
    addCyl(0.055, 0.055, armLen, side * (Math.abs(x) - armLen * 0.5), y + 0.08, z, chromeMat, 0, Math.PI * 0.5, 10);
    const spring = new THREE.Mesh(g(new THREE.CylinderGeometry(0.09, 0.09, 0.38, 10)), accentMat);
    spring.position.set(side * (Math.abs(x) - 0.28), y + 0.22, z);
    spring.rotation.z = side * 0.35;
    bodyGroup.add(spring);

    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);
    const wheel = new THREE.Group();

    // Rounded chunky tire cylinder (multi-material: tread on side, painted rim/lettering on faces!)
    const cylGeo = g(new THREE.CylinderGeometry(radius, radius, width, 32));
    cylGeo.rotateZ(Math.PI * 0.5);
    const tireMesh = new THREE.Mesh(cylGeo, [tireTreadMat, tireSideMat, tireSideMat]);
    wheel.add(tireMesh);

    // Sculpted rubber shoulder bevel rings so tires look plump & rounded like Mario Kart!
    for (const s of [-1, 1]) {
      const shoulder = new THREE.Mesh(g(new THREE.TorusGeometry(radius * 0.86, radius * 0.15, 12, 32)), tireTreadMat);
      shoulder.rotation.y = Math.PI * 0.5;
      shoulder.position.x = s * (width * 0.42);
      wheel.add(shoulder);
    }

    // Knobby monster truck treads if heavy/offroad!
    if (knobby) {
      const lugGeo = g(new THREE.BoxGeometry(width * 0.9, 0.14, 0.16));
      for (let i = 0; i < 10; i++) {
        const ang = (i / 10) * Math.PI * 2;
        const lug = new THREE.Mesh(lugGeo, tireTreadMat);
        lug.position.set(0, Math.cos(ang) * (radius + 0.03), Math.sin(ang) * (radius + 0.03));
        lug.rotation.x = ang;
        wheel.add(lug);
      }
    }

    // Deep-dish chrome outer hub ring
    const hubRing = new THREE.Mesh(g(new THREE.TorusGeometry(radius * 0.56, radius * 0.08, 8, 20)), chromeMat);
    hubRing.rotation.y = Math.PI * 0.5;
    hubRing.position.x = side * (width * 0.48);
    wheel.add(hubRing);

    // Anti-Grav Glowing Repulsor Disc (lights up brightly when tires flip flat!)
    const glowRingGeo = g(new THREE.RingGeometry(radius * 0.22, radius * 0.95, 22));
    glowRingGeo.rotateY(Math.PI * 0.5);
    const glowRingMat = m(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(glowHex),
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
      })
    );
    const glowRing = new THREE.Mesh(glowRingGeo, glowRingMat);
    glowRing.position.x = -side * (width * 0.54);
    wheel.add(glowRing);

    pivot.add(wheel);
    bodyGroup.add(pivot);
    wheelPivots.push({ pivot, wheel, side, isFront, glowRing });
  };

  // Sculpted Angled Chrome & Heat-Blued Racing Exhaust Trumpet!
  const addExhaust = (x: number, y: number, z: number, radius = 0.22, tiltUp = 0.25, flareOut = 0.12) => {
    const grp = new THREE.Group();
    grp.position.set(x, y, z);
    grp.rotation.set(tiltUp, x >= 0 ? flareOut : -flareOut, 0);

    const pipe = new THREE.Mesh(g(new THREE.CylinderGeometry(radius * 0.72, radius * 0.95, 0.72, 16)), heatPipeMat);
    pipe.rotation.x = Math.PI * 0.5;
    const tip = new THREE.Mesh(g(new THREE.CylinderGeometry(radius * 1.18, radius * 0.85, 0.24, 16)), accentMat);
    tip.rotation.x = Math.PI * 0.5;
    tip.position.z = 0.42;
    const ring = new THREE.Mesh(g(new THREE.TorusGeometry(radius * 1.14, 0.035, 8, 18)), chromeMat);
    ring.position.z = 0.54;

    const flameGeo = g(new THREE.ConeGeometry(radius * 0.95, 1.4, 12));
    flameGeo.rotateX(Math.PI * 0.5);
    flameGeo.translate(0, 0, 0.75);
    const flameMat = m(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(glowHex),
        transparent: true,
        opacity: 0.86,
      })
    );
    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.z = 0.48;
    grp.add(pipe, tip, ring, flame);
    bodyGroup.add(grp);
    flameMeshes.push(flame);
  };

  const addHoverCoil = (x: number, y: number, z: number, radius = 0.5) => {
    const coilGeo = g(new THREE.TorusGeometry(radius, 0.085, 10, 24));
    coilGeo.rotateX(Math.PI * 0.5);
    const coil = new THREE.Mesh(coilGeo, glowMat);
    coil.position.set(x, y, z);
    bodyGroup.add(coil);
    hoverCoils.push(coil);
  };

  // Sculpted Bucket Seat + Steering Wheel / Handlebars
  const steeringWheel = new THREE.Group();
  let seatY = 0.62;
  let seatZ = 0.26;
  let isBike = false;

  // --- ALL 20 HIGH-DETAIL SCULPTED KART MODELS ---
  switch (def.archetype) {
    case 'starbolt': {
      // 6. Starbolt GT — Classic Mario Kart Standard Pipe-Frame Hero Kart (Image 2 Top-Left style!)
      addRounded(1.32, 0.36, 2.55, 0, 0.48, 0.05, primaryMat, 0.14);
      addRounded(0.96, 0.42, 1.15, 0, 0.64, -1.02, liveryMat, 0.18, 0.14); // Sculpted curved nose cone
      addRounded(1.12, 0.22, 0.36, 0, 0.42, -1.58, chromeMat, 0.09); // Rounded chrome front bumper
      addCheckeredPod(-0.76, 0.64, 0.12, 0.38);
      addCheckeredPod(0.76, 0.64, 0.12, 0.38);
      addHeadlight(-0.36, 0.62, -1.52, 0.12);
      addHeadlight(0.36, 0.62, -1.52, 0.12);
      addWheel(-1.05, 0.44, -0.96, 0.44, 0.38, true);
      addWheel(1.05, 0.44, -0.96, 0.44, 0.38, true);
      addWheel(-1.12, 0.52, 1.02, 0.52, 0.48, false);
      addWheel(1.12, 0.52, 1.02, 0.52, 0.48, false);
      addExhaust(-0.48, 0.92, 1.24, 0.22, 0.34, 0.16);
      addExhaust(0.48, 0.92, 1.24, 0.22, 0.34, 0.16);
      seatY = 0.64;
      seatZ = 0.22;
      break;
    }
    case 'wasp': {
      // 1. Pulse Wasp — Sculpted yellow-black micro-hovercraft with ducted split tail fins
      addRounded(1.26, 0.42, 2.45, 0, 0.54, 0, liveryMat, 0.18);
      addSphere(0.58, 0, 0.58, -1.18, primaryMat, 1.05, 0.65, 1.3); // Rounded wasp nose
      addRounded(0.14, 0.78, 1.05, -0.68, 0.96, 0.92, primaryMat, 0.05, -0.22, 0, 0.2);
      addRounded(0.14, 0.78, 1.05, 0.68, 0.96, 0.92, primaryMat, 0.05, -0.22, 0, -0.2);
      addHeadlight(-0.32, 0.58, -1.62, 0.11);
      addHeadlight(0.32, 0.58, -1.62, 0.11);
      addWheel(-0.96, 0.4, -0.92, 0.38, 0.32, true);
      addWheel(0.96, 0.4, -0.92, 0.38, 0.32, true);
      addWheel(-1.02, 0.44, 0.96, 0.43, 0.38, false);
      addWheel(1.02, 0.44, 0.96, 0.43, 0.38, false);
      addExhaust(-0.38, 0.74, 1.32, 0.2, 0.22, 0.1);
      addExhaust(0.38, 0.74, 1.32, 0.2, 0.22, 0.1);
      break;
    }
    case 'buggy': {
      // 2. Neon Buggy — Sculpted open-frame rally dune buggy with roll cage & rally lamps
      addRounded(1.38, 0.38, 2.6, 0, 0.52, 0, liveryMat, 0.14);
      addRounded(1.06, 0.34, 1.1, 0, 0.68, -1.08, primaryMat, 0.14, 0.12);
      // Curved tubular roll cage
      const cage = new THREE.Mesh(g(new THREE.TorusGeometry(0.62, 0.065, 10, 22, Math.PI)), glowMat);
      cage.position.set(0, 0.95, 0.55);
      bodyGroup.add(cage);
      addCyl(0.055, 0.055, 1.35, -0.58, 1.15, -0.05, glowMat, 0.55);
      addCyl(0.055, 0.055, 1.35, 0.58, 1.15, -0.05, glowMat, 0.55);
      addHeadlight(-0.36, 0.7, -1.58, 0.13);
      addHeadlight(0, 0.7, -1.6, 0.13);
      addHeadlight(0.36, 0.7, -1.58, 0.13);
      addWheel(-1.06, 0.48, -1.0, 0.46, 0.36, true, true);
      addWheel(1.06, 0.48, -1.0, 0.46, 0.36, true, true);
      addWheel(-1.12, 0.54, 1.04, 0.52, 0.42, false, true);
      addWheel(1.12, 0.54, 1.04, 0.52, 0.42, false, true);
      addExhaust(-0.42, 0.82, 1.36, 0.22, 0.25);
      addExhaust(0.42, 0.82, 1.36, 0.22, 0.25);
      break;
    }
    case 'glider': {
      // 3. Spark Glider — Watercraft / Hydro-Aero Speed Racer (Image 2 Bottom-Left Dorrie Watercraft style!)
      addRounded(1.22, 0.44, 2.95, 0, 0.56, -0.05, primaryMat, 0.2);
      addSphere(0.62, 0, 0.52, -1.38, primaryMat, 0.96, 0.65, 1.35); // Boat prow!
      addRounded(1.36, 0.24, 2.75, 0, 0.38, -0.1, accentMat, 0.11); // Contrasting hull bottom
      // Twin shrouded ducted turbo fans in back!
      for (const side of [-1, 1]) {
        const shroud = new THREE.Mesh(g(new THREE.TorusGeometry(0.34, 0.08, 10, 20)), primaryMat);
        shroud.position.set(side * 0.68, 0.94, 1.12);
        const hub = new THREE.Mesh(g(new THREE.SphereGeometry(0.14, 10, 8)), chromeMat);
        hub.position.set(side * 0.68, 0.94, 1.12);
        bodyGroup.add(shroud, hub);
      }
      addHeadlight(0, 0.68, -1.96, 0.16);
      addWheel(-0.92, 0.38, -0.95, 0.36, 0.28, true);
      addWheel(0.92, 0.38, -0.95, 0.36, 0.28, true);
      addWheel(-0.96, 0.42, 0.98, 0.4, 0.34, false);
      addWheel(0.96, 0.42, 0.98, 0.4, 0.34, false);
      addExhaust(-0.68, 0.94, 1.28, 0.2, 0.05);
      addExhaust(0.68, 0.94, 1.28, 0.2, 0.05);
      isBike = true;
      break;
    }
    case 'scooter': {
      // 4. Pixel Scooter — Retro Vespa-Style City Scooter Trike (Image 2 Mid-Right style!)
      addRounded(0.86, 0.24, 2.15, 0, 0.42, 0.1, secondaryMat, 0.1);
      addRounded(0.88, 0.88, 0.38, 0, 0.86, -0.82, primaryMat, 0.16, -0.18); // Classic scooter leg shield
      addRounded(0.92, 0.48, 1.05, 0, 0.72, 0.68, primaryMat, 0.18); // Sculpted rear cowl
      addHeadlight(0, 1.28, -0.96, 0.15);
      addWheel(0, 0.42, -1.18, 0.42, 0.34, true);
      addWheel(-0.82, 0.42, 0.86, 0.42, 0.34, false);
      addWheel(0.82, 0.42, 0.86, 0.42, 0.34, false);
      addExhaust(0.54, 0.54, 1.08, 0.18, 0.16, 0.15);
      addExhaust(-0.54, 0.54, 1.08, 0.18, 0.16, 0.15);
      seatY = 0.82;
      isBike = true;
      break;
    }
    case 'dart': {
      // 5. Vortex Dart — Sleek needle-nose retro bubble-fender speedster
      addRounded(1.22, 0.4, 2.7, 0, 0.52, 0.15, liveryMat, 0.16);
      const cone = new THREE.Mesh(g(new THREE.ConeGeometry(0.62, 1.8, 18)), primaryMat);
      cone.rotation.x = -Math.PI * 0.5;
      cone.position.set(0, 0.54, -1.45);
      bodyGroup.add(cone);
      addRounded(1.78, 0.14, 0.42, 0, 1.02, 1.32, accentMat, 0.05);
      addHeadlight(-0.34, 0.56, -1.55, 0.11);
      addHeadlight(0.34, 0.56, -1.55, 0.11);
      addWheel(-0.96, 0.4, -0.92, 0.38, 0.3, true);
      addWheel(0.96, 0.4, -0.92, 0.38, 0.3, true);
      addWheel(-1.04, 0.46, 1.0, 0.45, 0.38, false);
      addWheel(1.04, 0.46, 1.0, 0.45, 0.38, false);
      addExhaust(0, 0.68, 1.54, 0.26, 0.2);
      break;
    }
    case 'apex': {
      // 7. Apex Striker — Sculpted Formula Open-Wheel + Sporty Carbon Wing
      addRounded(1.04, 0.44, 3.1, 0, 0.5, -0.08, liveryMat, 0.16);
      addRounded(2.15, 0.14, 0.52, 0, 0.34, -1.72, secondaryMat, 0.05); // Front aero wing
      addRounded(1.66, 0.38, 1.32, 0, 0.52, 0.22, primaryMat, 0.14); // Sculpted sidepods
      addCheckeredPod(-0.84, 0.54, 0.22, 0.28);
      addCheckeredPod(0.84, 0.54, 0.22, 0.28);
      addRounded(1.92, 0.14, 0.52, 0, 1.18, 1.38, secondaryMat, 0.05); // Rear spoiler
      addRounded(0.1, 0.58, 0.46, -0.88, 0.88, 1.36, primaryMat, 0.04);
      addRounded(0.1, 0.58, 0.46, 0.88, 0.88, 1.36, primaryMat, 0.04);
      addWheel(-1.14, 0.44, -1.12, 0.44, 0.38, true);
      addWheel(1.14, 0.44, -1.12, 0.44, 0.38, true);
      addWheel(-1.18, 0.5, 1.06, 0.5, 0.46, false);
      addWheel(1.18, 0.5, 1.06, 0.5, 0.46, false);
      addExhaust(-0.34, 0.68, 1.52, 0.2, 0.18);
      addExhaust(0.34, 0.68, 1.52, 0.2, 0.18);
      break;
    }
    case 'synth': {
      // 8. Synth Coupé — Voluptuous Rounded Retro Classic Coupe (Image 2 Top-Center Pink Retro style!)
      addRounded(1.74, 0.52, 3.05, 0, 0.56, 0, liveryMat, 0.22);
      // Four voluptuous bubble fenders!
      addSphere(0.46, -0.78, 0.62, -0.95, primaryMat, 0.78, 0.88, 1.45);
      addSphere(0.46, 0.78, 0.62, -0.95, primaryMat, 0.78, 0.88, 1.45);
      addSphere(0.48, -0.8, 0.64, 0.92, primaryMat, 0.82, 0.9, 1.5);
      addSphere(0.48, 0.8, 0.64, 0.92, primaryMat, 0.82, 0.9, 1.5);
      // Sculpted chrome grille & tinted windshield
      addRounded(0.68, 0.36, 0.22, 0, 0.54, -1.52, chromeMat, 0.08);
      addRounded(1.24, 0.28, 0.14, 0, 0.96, -0.58, glassMat, 0.05, -0.45);
      addHeadlight(-0.66, 0.62, -1.48, 0.14);
      addHeadlight(0.66, 0.62, -1.48, 0.14);
      addWheel(-1.04, 0.44, -1.0, 0.44, 0.34, true);
      addWheel(1.04, 0.44, -1.0, 0.44, 0.34, true);
      addWheel(-1.08, 0.46, 1.0, 0.46, 0.38, false);
      addWheel(1.08, 0.46, 1.0, 0.46, 0.38, false);
      addExhaust(-0.52, 0.56, 1.56, 0.2, 0.12);
      addExhaust(0.52, 0.56, 1.56, 0.2, 0.12);
      seatY = 0.72;
      break;
    }
    case 'circuit': {
      // 9. Circuit Runner — Sculpted Rally Hatch with Quad Yellow Fog Lamps (Image 2 Top-Right style!)
      addRounded(1.72, 0.56, 2.95, 0, 0.6, 0, liveryMat, 0.18);
      addRounded(1.48, 0.34, 0.14, 0, 1.04, -0.62, glassMat, 0.04, -0.35); // Rally windscreen
      addRounded(1.56, 0.14, 0.44, 0, 1.24, 1.32, secondaryMat, 0.05); // Roof rally wing
      addRounded(0.1, 0.45, 0.24, -0.62, 1.0, 1.3, secondaryMat, 0.03);
      addRounded(0.1, 0.45, 0.24, 0.62, 1.0, 1.3, secondaryMat, 0.03);
      addCheckeredPod(-0.88, 0.62, 0.0, 0.32);
      addCheckeredPod(0.88, 0.62, 0.0, 0.32);
      // Iconic quad yellow rally fog lamps!
      addHeadlight(-0.52, 0.62, -1.48, 0.13);
      addHeadlight(-0.18, 0.62, -1.5, 0.13);
      addHeadlight(0.18, 0.62, -1.5, 0.13);
      addHeadlight(0.52, 0.62, -1.48, 0.13);
      addWheel(-1.05, 0.46, -0.98, 0.46, 0.38, true);
      addWheel(1.05, 0.46, -0.98, 0.46, 0.38, true);
      addWheel(-1.08, 0.48, 1.0, 0.48, 0.42, false);
      addWheel(1.08, 0.48, 1.0, 0.48, 0.42, false);
      addExhaust(-0.46, 0.54, 1.5, 0.2, 0.16);
      addExhaust(0.46, 0.54, 1.5, 0.2, 0.16);
      seatY = 0.72;
      break;
    }
    case 'roadster': {
      // 10. Hyper Roadster — Sleek open-top GT roadster with twin huge exhausts
      addRounded(1.68, 0.48, 3.05, 0, 0.54, 0, liveryMat, 0.18);
      addRounded(1.36, 0.28, 0.12, 0, 0.94, -0.58, glassMat, 0.04, -0.46);
      addHeadlight(-0.58, 0.58, -1.52, 0.14);
      addHeadlight(0.58, 0.58, -1.52, 0.14);
      addWheel(-1.04, 0.44, -1.04, 0.44, 0.36, true);
      addWheel(1.04, 0.44, -1.04, 0.44, 0.36, true);
      addWheel(-1.08, 0.48, 1.04, 0.48, 0.42, false);
      addWheel(1.08, 0.48, 1.04, 0.48, 0.42, false);
      addExhaust(-0.56, 0.68, 1.56, 0.26, 0.22, 0.14);
      addExhaust(0.56, 0.68, 1.56, 0.26, 0.22, 0.14);
      break;
    }
    case 'titan': {
      // 11. Titan Crusher — Lifted Monster Truck with Knobby Tires & Tubular Bullbar (Image 2 Bottom-Center style!)
      addRounded(1.74, 0.68, 2.95, 0, 0.98, 0, liveryMat, 0.22);
      addRounded(1.38, 0.38, 0.14, 0, 1.46, -0.62, glassMat, 0.05, -0.32);
      // Heavy chrome tubular bullbar!
      addCyl(0.08, 0.08, 1.75, 0, 0.82, -1.58, chromeMat, 0, Math.PI * 0.5);
      addCyl(0.08, 0.08, 1.55, 0, 1.08, -1.55, chromeMat, 0, Math.PI * 0.5);
      addHeadlight(-0.58, 1.04, -1.48, 0.16);
      addHeadlight(0.58, 1.04, -1.48, 0.16);
      addWheel(-1.26, 0.66, -1.04, 0.66, 0.56, true, true);
      addWheel(1.26, 0.66, -1.04, 0.66, 0.56, true, true);
      addWheel(-1.3, 0.68, 1.06, 0.68, 0.58, false, true);
      addWheel(1.3, 0.68, 1.06, 0.68, 0.58, false, true);
      addExhaust(-0.56, 1.12, 1.52, 0.26, 0.28);
      addExhaust(0.56, 1.12, 1.52, 0.26, 0.28);
      seatY = 1.06;
      break;
    }
    case 'rhino': {
      // 12. Iron Rhino — Rugged Tusked Off-Road Safari Rover (Image 2 Bottom-Right style!)
      addRounded(1.66, 0.68, 2.85, 0, 0.74, 0.05, primaryMat, 0.2);
      addCheckeredPod(-0.84, 0.78, -0.42, 0.3);
      addCheckeredPod(0.84, 0.78, -0.42, 0.3);
      // Curved Ivory Bull-Horns / Tusks on front bumper!
      const tuskMat = m(new THREE.MeshPhysicalMaterial({ color: '#fef3c7', roughness: 0.28, clearcoat: 0.6 }));
      for (const side of [-1, 1]) {
        const tusk = new THREE.Mesh(g(new THREE.ConeGeometry(0.14, 0.85, 10)), tuskMat);
        tusk.position.set(side * 0.62, 0.62, -1.66);
        tusk.rotation.set(-0.55, 0, -side * 0.45);
        bodyGroup.add(tusk);
      }
      addRounded(0.82, 0.44, 0.14, 0, 0.74, -1.42, secondaryMat, 0.05); // Heavy front grille
      addWheel(-1.18, 0.54, -1.0, 0.54, 0.48, true, true);
      addWheel(1.18, 0.54, -1.0, 0.54, 0.48, true, true);
      addWheel(-1.22, 0.58, 1.05, 0.58, 0.52, false, true);
      addWheel(1.22, 0.58, 1.05, 0.58, 0.52, false, true);
      addExhaust(-0.5, 0.94, 1.5, 0.24, 0.3);
      addExhaust(0.5, 0.94, 1.5, 0.24, 0.3);
      seatY = 0.84;
      break;
    }
    case 'magrig': {
      // 13. Mag-Rig Hauler — Compact muscular sci-fi semi-cab with quad chrome pipes!
      addRounded(1.86, 0.96, 2.3, 0, 0.94, -0.25, liveryMat, 0.2);
      addRounded(1.6, 0.38, 0.14, 0, 1.24, -1.42, glassMat, 0.05);
      addRounded(1.78, 0.52, 1.15, 0, 0.68, 1.05, secondaryMat, 0.14);
      addRounded(1.94, 0.22, 0.26, 0, 0.48, -1.46, chromeMat, 0.08);
      addHeadlight(-0.62, 0.72, -1.42, 0.15);
      addHeadlight(0.62, 0.72, -1.42, 0.15);
      addWheel(-1.18, 0.52, -0.98, 0.52, 0.44, true);
      addWheel(1.18, 0.52, -0.98, 0.52, 0.44, true);
      addWheel(-1.24, 0.56, 1.08, 0.56, 0.54, false);
      addWheel(1.24, 0.56, 1.08, 0.56, 0.54, false);
      addExhaust(-0.66, 1.08, 1.62, 0.19, 0.22);
      addExhaust(-0.24, 1.08, 1.62, 0.19, 0.22);
      addExhaust(0.24, 1.08, 1.62, 0.19, 0.22);
      addExhaust(0.66, 1.08, 1.62, 0.19, 0.22);
      seatY = 1.08;
      break;
    }
    case 'bunker': {
      // 14. Bunker Tanker — Low-slung rounded hover-tank with magnetic side skirts
      addRounded(1.92, 0.58, 3.08, 0, 0.6, 0, liveryMat, 0.18);
      addRounded(0.42, 0.46, 3.16, -1.16, 0.48, 0, secondaryMat, 0.14);
      addRounded(0.42, 0.46, 3.16, 1.16, 0.48, 0, secondaryMat, 0.14);
      addHeadlight(-0.6, 0.68, -1.55, 0.15);
      addHeadlight(0.6, 0.68, -1.55, 0.15);
      addHoverCoil(-0.95, 0.24, -0.95, 0.48);
      addHoverCoil(0.95, 0.24, -0.95, 0.48);
      addHoverCoil(-0.95, 0.24, 0.95, 0.48);
      addHoverCoil(0.95, 0.24, 0.95, 0.48);
      addExhaust(-0.56, 0.72, 1.6, 0.28, 0.16);
      addExhaust(0.56, 0.72, 1.6, 0.28, 0.16);
      seatY = 0.78;
      break;
    }
    case 'goliath': {
      // 15. Goliath Muscle — Wide-body supercharged cyber muscle car with chrome blower!
      addRounded(1.92, 0.54, 3.22, 0, 0.58, 0, liveryMat, 0.18);
      addRounded(0.72, 0.34, 0.78, 0, 0.98, -0.92, chromeMat, 0.08); // Supercharger blower
      addRounded(1.76, 0.14, 0.42, 0, 1.04, 1.44, secondaryMat, 0.05);
      addHeadlight(-0.68, 0.62, -1.62, 0.14);
      addHeadlight(0.68, 0.62, -1.62, 0.14);
      addWheel(-1.14, 0.46, -1.06, 0.46, 0.42, true);
      addWheel(1.14, 0.46, -1.06, 0.46, 0.42, true);
      addWheel(-1.18, 0.52, 1.06, 0.52, 0.5, false);
      addWheel(1.18, 0.52, 1.06, 0.52, 0.5, false);
      addExhaust(-0.58, 0.64, 1.64, 0.26, 0.18);
      addExhaust(0.58, 0.64, 1.64, 0.26, 0.18);
      break;
    }
    case 'flux': {
      // 16. Flux Sled — Sculpted Mecha / Magnetic Levitation Racer (Image 2 Mid-Center R.O.B. style!)
      addRounded(1.16, 0.46, 3.25, 0, 0.64, 0, liveryMat, 0.2);
      addRounded(0.36, 0.32, 2.7, -0.98, 0.56, -0.1, primaryMat, 0.14);
      addRounded(0.36, 0.32, 2.7, 0.98, 0.56, -0.1, primaryMat, 0.14);
      addCyl(0.14, 0.14, 0.65, 0, 0.72, -1.0, chromeMat, 0.5);
      addHeadlight(-0.24, 0.95, -1.32, 0.15);
      addHeadlight(0.24, 0.95, -1.32, 0.15);
      addHoverCoil(-0.98, 0.3, -1.02, 0.44);
      addHoverCoil(0.98, 0.3, -1.02, 0.44);
      addHoverCoil(-0.98, 0.3, 0.95, 0.44);
      addHoverCoil(0.98, 0.3, 0.95, 0.44);
      addExhaust(-0.44, 0.7, 1.66, 0.26, 0.12);
      addExhaust(0.44, 0.7, 1.66, 0.26, 0.12);
      break;
    }
    case 'gyro': {
      // 17. Gyro Sphere — Glossy transparent gyroscopic cockpit orb with twin side turbines
      addSphere(1.02, 0, 1.0, 0, glassMat);
      const outerRing = new THREE.Mesh(g(new THREE.TorusGeometry(1.16, 0.12, 12, 32)), glowMat);
      outerRing.position.set(0, 1.0, 0);
      outerRing.rotation.x = Math.PI * 0.5;
      bodyGroup.add(outerRing);
      hoverCoils.push(outerRing);
      const vertRing = new THREE.Mesh(g(new THREE.TorusGeometry(1.1, 0.085, 10, 28)), chromeMat);
      vertRing.position.set(0, 1.0, 0);
      vertRing.rotation.y = Math.PI * 0.5;
      bodyGroup.add(vertRing);
      addRounded(0.42, 0.48, 1.55, -1.34, 0.88, 0.15, primaryMat, 0.16);
      addRounded(0.42, 0.48, 1.55, 1.34, 0.88, 0.15, primaryMat, 0.16);
      addExhaust(-1.34, 0.88, 0.98, 0.24, 0.05);
      addExhaust(1.34, 0.88, 0.98, 0.24, 0.05);
      seatY = 0.52;
      seatZ = 0.0;
      break;
    }
    case 'chopper': {
      // 18. Plasma Chopper — Sculpted Superbike Sport Moto (Image 2 Mid-Left Mushroom Piston style!)
      addRounded(0.76, 0.64, 2.95, 0, 0.68, -0.05, liveryMat, 0.22);
      addSphere(0.46, 0, 0.88, -1.12, primaryMat, 0.88, 0.82, 1.35); // Sculpted moto fairing nose
      addSphere(0.38, 0, 1.15, -0.96, glassMat, 0.85, 0.72, 1.1); // Tinted cyan bubble windscreen!
      addHeadlight(0, 0.86, -1.68, 0.16);
      // Huge front sport bike wheel + rear wide slick wheel!
      addWheel(0, 0.58, -1.22, 0.58, 0.42, true);
      addWheel(-0.78, 0.48, 1.14, 0.48, 0.4, false);
      addWheel(0.78, 0.48, 1.14, 0.48, 0.4, false);
      addExhaust(-0.46, 0.56, 1.24, 0.2, 0.22, 0.12);
      addExhaust(0.46, 0.56, 1.24, 0.2, 0.22, 0.12);
      seatY = 0.82;
      isBike = true;
      break;
    }
    case 'ufo': {
      // 19. Aether UFO — Glossy retro-alien flying saucer hover-kart with crystal dome
      const disc = new THREE.Mesh(g(new THREE.CylinderGeometry(1.18, 1.78, 0.52, 28)), primaryMat);
      disc.position.set(0, 0.64, 0);
      bodyGroup.add(disc);
      const under = new THREE.Mesh(g(new THREE.CylinderGeometry(1.66, 0.92, 0.28, 28)), chromeMat);
      under.position.set(0, 0.34, 0);
      bodyGroup.add(under);
      const dome = new THREE.Mesh(g(new THREE.SphereGeometry(1.02, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.56)), glassMat);
      dome.position.set(0, 0.86, 0);
      bodyGroup.add(dome);
      addHoverCoil(0, 0.54, 0, 1.78);
      addHoverCoil(0, 0.24, 0, 0.98);
      addExhaust(-0.52, 0.58, 1.56, 0.24, 0.1);
      addExhaust(0.52, 0.58, 1.56, 0.24, 0.1);
      seatY = 0.68;
      seatZ = 0.0;
      break;
    }
    case 'chrono':
    default: {
      // 20. Chrono Interceptor — Sculpted gull-wing hypercar with glowing flux capacitor core!
      addRounded(1.82, 0.48, 3.25, 0, 0.54, 0, liveryMat, 0.18);
      addRounded(1.36, 0.34, 0.14, 0, 0.92, -0.62, glassMat, 0.04, -0.42);
      addRounded(0.76, 0.12, 1.22, -1.1, 0.92, 0.08, accentMat, 0.04, 0, 0, 0.34);
      addRounded(0.76, 0.12, 1.22, 1.1, 0.92, 0.08, accentMat, 0.04, 0, 0, -0.34);
      const core = new THREE.Mesh(g(new THREE.OctahedronGeometry(0.44, 0)), glowMat);
      core.position.set(0, 0.88, 1.18);
      bodyGroup.add(core);
      hoverCoils.push(core);
      addHeadlight(-0.64, 0.56, -1.62, 0.14);
      addHeadlight(0.64, 0.56, -1.62, 0.14);
      addWheel(-1.08, 0.44, -1.08, 0.44, 0.38, true);
      addWheel(1.08, 0.44, -1.08, 0.44, 0.38, true);
      addWheel(-1.14, 0.48, 1.08, 0.48, 0.44, false);
      addWheel(1.14, 0.48, 1.08, 0.48, 0.44, false);
      addExhaust(-0.5, 0.62, 1.64, 0.26, 0.18);
      addExhaust(0.5, 0.62, 1.64, 0.26, 0.18);
      break;
    }
  }

  // Crimson Glowing Rear Taillights on every kart
  const tailL = new THREE.Mesh(g(new THREE.BoxGeometry(0.28, 0.12, 0.08)), taillightMat);
  tailL.position.set(-0.54, seatY + 0.08, 1.44);
  const tailR = new THREE.Mesh(g(new THREE.BoxGeometry(0.28, 0.12, 0.08)), taillightMat);
  tailR.position.set(0.54, seatY + 0.08, 1.44);
  bodyGroup.add(tailL, tailR);

  // Sculpted Bucket Seat Cushion & Backrest
  addRounded(0.74, 0.18, 0.72, 0, seatY, seatZ, seatVinylMat, 0.07);
  addRounded(0.72, 0.58, 0.16, 0, seatY + 0.32, seatZ + 0.34, seatVinylMat, 0.07, -0.18);

  // Steering Column + Interactive Rotating Steering Wheel / Moto Handlebars!
  steeringWheel.position.set(0, seatY + 0.34, seatZ - 0.54);
  if (isBike) {
    const bar = new THREE.Mesh(g(new THREE.CylinderGeometry(0.04, 0.04, 0.88, 10)), chromeMat);
    bar.rotation.z = Math.PI * 0.5;
    steeringWheel.add(bar);
  } else {
    const rim = new THREE.Mesh(g(new THREE.TorusGeometry(0.24, 0.042, 8, 18)), seatVinylMat);
    const spoke = new THREE.Mesh(g(new THREE.BoxGeometry(0.42, 0.06, 0.04)), chromeMat);
    const hub = new THREE.Mesh(g(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 12)), primaryMat);
    hub.rotation.x = Math.PI * 0.5;
    steeringWheel.add(rim, spoke, hub);
    steeringWheel.rotation.x = -0.35;
  }
  const col = new THREE.Mesh(g(new THREE.CylinderGeometry(0.048, 0.06, 0.42, 10)), chromeMat);
  col.position.set(0, seatY + 0.2, seatZ - 0.62);
  col.rotation.x = 0.65;
  bodyGroup.add(col, steeringWheel);

  // Seat the Expressive 3D Cartoon Character right inside the cockpit!
  const characterRig = buildCharacterMesh(characterId);
  characterRig.root.position.set(0, seatY + 0.04, seatZ + 0.02);
  bodyGroup.add(characterRig.root);

  // Enable shadow casting & receiving across the whole kart chassis
  bodyGroup.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  // Rear Drift Spark Flares (Blue -> Orange -> Magenta)
  const sparkGeo = g(new THREE.OctahedronGeometry(0.44, 0));
  const sparkMatL = m(new THREE.MeshBasicMaterial({ color: '#00f5ff', transparent: true, opacity: 0.92 }));
  const sparkMatR = m(new THREE.MeshBasicMaterial({ color: '#00f5ff', transparent: true, opacity: 0.92 }));
  const sparkLeft = new THREE.Mesh(sparkGeo, sparkMatL);
  const sparkRight = new THREE.Mesh(sparkGeo, sparkMatR);
  sparkLeft.position.set(-1.12, 0.34, 1.32);
  sparkRight.position.set(1.12, 0.34, 1.32);
  sparkLeft.visible = false;
  sparkRight.visible = false;
  bodyGroup.add(sparkLeft, sparkRight);

  // Translucent Aegis Holo-Shield Bubble
  const shieldMesh = new THREE.Mesh(
    g(new THREE.IcosahedronGeometry(2.22, 1)),
    m(new THREE.MeshBasicMaterial({ color: '#00f5ff', wireframe: true, transparent: true, opacity: 0.55 }))
  );
  const shieldInner = new THREE.Mesh(
    g(new THREE.SphereGeometry(2.14, 18, 14)),
    m(new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.16, depthWrite: false }))
  );
  shieldMesh.add(shieldInner);
  shieldMesh.position.set(0, 0.95, 0);
  shieldMesh.visible = false;
  root.add(shieldMesh);

  // Slipstream Wind-Tunnel Cone
  const slipGeo = g(new THREE.CylinderGeometry(1.85, 0.6, 4.0, 14, 1, true));
  slipGeo.rotateX(Math.PI * 0.5);
  const slipstreamMesh = new THREE.Mesh(
    slipGeo,
    m(new THREE.MeshBasicMaterial({ color: '#bae6fd', transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false }))
  );
  slipstreamMesh.position.set(0, 0.92, -0.3);
  slipstreamMesh.visible = false;
  root.add(slipstreamMesh);

  // Polarity Scrambler Glitch Ring
  const scrambleRing = new THREE.Mesh(
    g(new THREE.TorusGeometry(1.6, 0.12, 8, 24)),
    m(new THREE.MeshBasicMaterial({ color: '#f59e0b', wireframe: true }))
  );
  scrambleRing.position.set(0, 1.65, 0);
  scrambleRing.rotation.x = Math.PI * 0.5;
  scrambleRing.visible = false;
  root.add(scrambleRing);

  return {
    root,
    bodyGroup,
    wheelPivots,
    hoverCoils,
    flameMeshes,
    sparkLeft,
    sparkRight,
    shieldMesh,
    slipstreamMesh,
    scrambleRing,
    steeringWheel,
    characterRig,
    bodyMaterials,
    updateVisuals: ({
      dt,
      time,
      speed,
      steer,
      hoverBlend,
      driftDir,
      driftTier,
      boostTier,
      shielded,
      scrambled,
      phantom,
      slipstream,
      spinBoost,
      stunned,
    }) => {
      // Wheel-to-Hover 90-degree magnetic flip!
      for (const wp of wheelPivots) {
        const flipAngle = wp.side * hoverBlend * (Math.PI * 0.5);
        wp.pivot.rotation.z = flipAngle;
        wp.pivot.rotation.y = wp.isFront ? -steer * 0.36 * (1 - hoverBlend * 0.6) : 0;
        if (hoverBlend < 0.85) {
          wp.wheel.rotation.x -= speed * dt * 0.16;
        }
        const ringMat = wp.glowRing.material as THREE.MeshBasicMaterial;
        ringMat.opacity = hoverBlend * (0.72 + Math.sin(time * 16) * 0.22);
      }

      // Rotate steering wheel / handlebars with player input
      if (isBike) steeringWheel.rotation.y = -steer * 0.38;
      else steeringWheel.rotation.z = -steer * 0.72;

      // Animate seated 3D cartoon driver!
      characterRig.update(dt, time, steer, boostTier, speed);

      // Hover coils pulse
      for (const coil of hoverCoils) {
        coil.rotation.y += dt * (2.5 + hoverBlend * 4);
        const s = 1 + hoverBlend * 0.12 + Math.sin(time * 10) * 0.04;
        coil.scale.setScalar(s);
      }

      // Hover float bob & engine chassis vibration
      const hoverFloat = hoverBlend > 0.1 ? Math.sin(time * 7.5) * 0.12 * hoverBlend : 0;
      const engineVib = speed > 2 ? Math.sin(time * 36) * 0.012 : 0;
      bodyGroup.position.y = hoverFloat + hoverBlend * 0.18 + engineVib;

      if (stunned) {
        bodyGroup.rotation.y += dt * 11.0;
      } else if (spinBoost) {
        bodyGroup.rotation.y += dt * 14.0;
      } else {
        const targetDriftYaw = driftDir !== 0 ? -driftDir * 0.24 : 0;
        bodyGroup.rotation.y += (targetDriftYaw - bodyGroup.rotation.y) * Math.min(1, dt * 12);
      }

      const leanFactor = def.archetype === 'chopper' || isBike ? 0.32 : 0.11;
      bodyGroup.rotation.z = steer * leanFactor;

      // Boost flames
      const flameColors = [glowHex, '#00f5ff', '#ff9100', '#ff2bd6', '#fde047'];
      const targetColor = flameColors[boostTier] ?? glowHex;
      const baseScale = boostTier > 0 ? 1.25 + boostTier * 0.5 : Math.max(0.22, Math.min(0.95, speed / 58));
      for (const fl of flameMeshes) {
        const flicker = 0.86 + Math.sin(time * 42 + fl.position.x * 9) * 0.18;
        fl.scale.set(0.88 + boostTier * 0.12, 0.88 + boostTier * 0.12, baseScale * flicker);
        (fl.material as THREE.MeshBasicMaterial).color.set(targetColor);
      }

      // 3-Tier Drift Sparks
      const showSparks = driftDir !== 0 && driftTier > 0;
      sparkLeft.visible = showSparks;
      sparkRight.visible = showSparks;
      if (showSparks) {
        const sparkColor = driftTier === 1 ? '#00f5ff' : driftTier === 2 ? '#ff9100' : '#ff2bd6';
        const spScale = 0.72 + driftTier * 0.44 + Math.sin(time * 38) * 0.2;
        (sparkLeft.material as THREE.MeshBasicMaterial).color.set(sparkColor);
        (sparkRight.material as THREE.MeshBasicMaterial).color.set(sparkColor);
        sparkLeft.scale.setScalar(spScale);
        sparkRight.scale.setScalar(spScale);
        sparkLeft.rotation.y += dt * 15;
        sparkRight.rotation.y -= dt * 15;
      }

      shieldMesh.visible = shielded;
      if (shielded) {
        shieldMesh.rotation.y += dt * 1.8;
        shieldMesh.rotation.x += dt * 0.9;
      }

      slipstreamMesh.visible = slipstream;
      if (slipstream) slipstreamMesh.rotation.z += dt * 9;

      scrambleRing.visible = scrambled;
      if (scrambled) {
        scrambleRing.rotation.z += dt * 8;
        scrambleRing.position.y = 1.6 + Math.sin(time * 18) * 0.25;
      }

      // Hyper-Warp Phantom phase-shift
      for (const bm of bodyMaterials) {
        if (bm === glassMat) continue;
        if (phantom) {
          bm.transparent = true;
          bm.opacity = 0.44 + Math.sin(time * 24) * 0.12;
          bm.emissive.set('#00f5ff');
          bm.emissiveIntensity = 1.1;
        } else if (bm.transparent) {
          bm.transparent = false;
          bm.opacity = 1;
          bm.emissive.set('#000000');
          bm.emissiveIntensity = 0;
        }
      }
    },
    dispose: () => {
      characterRig.dispose();
      for (const geo of geos) geo.dispose();
      for (const mat of mats) mat.dispose();
      for (const tex of texs) tex.dispose();
    },
  };
}
