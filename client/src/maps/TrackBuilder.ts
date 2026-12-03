import * as THREE from 'three';
import { TrackSpline, type TrackGimmickDef } from '@shared/spline';
import type { ItemBoxState } from '@shared/types';
import { createTrackTextures, type TrackTextureSet } from './TrackTextures';

export interface BuiltTrack {
  group: THREE.Group;
  textures: TrackTextureSet;
  itemBoxMeshes: Map<string, THREE.Group>;
  update: (raceTime: number, dt: number) => void;
  dispose: () => void;
}

function makeBasisMatrix(right: THREE.Vector3, up: THREE.Vector3, forward: THREE.Vector3): THREE.Matrix4 {
  const m = new THREE.Matrix4();
  const back = forward.clone().negate();
  m.makeBasis(right, up, back);
  return m;
}

function frameToThree(spline: TrackSpline, s: number) {
  const f = spline.sampleAtS(s);
  const pos = new THREE.Vector3(f.pos.x, f.pos.y, f.pos.z);
  const tangent = new THREE.Vector3(f.tangent.x, f.tangent.y, f.tangent.z);
  const normal = new THREE.Vector3(f.normal.x, f.normal.y, f.normal.z);
  const right = new THREE.Vector3(f.right.x, f.right.y, f.right.z);
  const quat = new THREE.Quaternion().setFromRotationMatrix(makeBasisMatrix(right, normal, tangent));
  return { frame: f, pos, tangent, normal, right, quat };
}

function createStarGeo(outerR = 1.6, innerR = 0.72, depth = 0.42): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i / 10) * Math.PI * 2 + Math.PI * 0.5;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSize: 0.14,
    bevelThickness: 0.14,
    bevelSegments: 3,
  });
  geo.center();
  return geo;
}

export function buildTrackGeometry(spline: TrackSpline, itemBoxes: ItemBoxState[]): BuiltTrack {
  const group = new THREE.Group();
  const def = spline.def;
  const theme = def.theme;
  const env = theme.environmentType;
  const dominantSurface = def.nodes[0]?.surface ?? 'normal';
  const textures = createTrackTextures(theme, dominantSurface);

  const isRainbow = env === 'orbital_ring_station' || env === 'quantum_prism_grid';
  const isGrassland = env === 'bio_dome_canopy' || env === 'neon_loopway' || env === 'cloudburst_spire';
  const isDesert = env === 'mirage_solar_canyon';

  const animatedHooks: Array<(raceTime: number, dt: number) => void> = [];
  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposableMats.push(m);
    return m;
  };

  // PBR Multi-Map Road Surface Materials (bumpMap + roughnessMap for crisp asphalt & glossy Rainbow glass!)
  const trackMatNormal = trackMat(
    isRainbow || dominantSurface === 'ice'
      ? new THREE.MeshPhysicalMaterial({
          map: textures.roadNormal,
          bumpMap: textures.roadBump,
          bumpScale: 0.12,
          roughnessMap: textures.roadRoughness,
          roughness: 0.2,
          metalness: isRainbow ? 0.15 : 0.1,
          clearcoat: 0.85,
          clearcoatRoughness: 0.12,
          emissive: new THREE.Color(isRainbow ? '#ffffff' : theme.roadGrid),
          emissiveMap: textures.roadNormal,
          emissiveIntensity: isRainbow ? 0.24 : 0.06,
          side: THREE.DoubleSide,
        })
      : new THREE.MeshStandardMaterial({
          map: textures.roadNormal,
          bumpMap: textures.roadBump,
          bumpScale: 0.14,
          roughnessMap: textures.roadRoughness,
          roughness: 0.72,
          metalness: env === 'neon_loopway' ? 0.16 : 0.08,
          side: THREE.DoubleSide,
        })
  );

  const trackMatAG = trackMat(
    isRainbow
      ? new THREE.MeshPhysicalMaterial({
          map: textures.roadAntiGrav,
          bumpMap: textures.roadBump,
          bumpScale: 0.12,
          roughnessMap: textures.roadRoughness,
          roughness: 0.18,
          metalness: 0.18,
          clearcoat: 0.9,
          emissive: new THREE.Color('#ffffff'),
          emissiveMap: textures.roadAntiGrav,
          emissiveIntensity: 0.28,
          side: THREE.DoubleSide,
        })
      : new THREE.MeshStandardMaterial({
          map: textures.roadAntiGrav,
          bumpMap: textures.roadBump,
          bumpScale: 0.12,
          roughnessMap: textures.roadRoughness,
          roughness: 0.54,
          metalness: 0.22,
          emissive: new THREE.Color(theme.antiGravGlow),
          emissiveMap: textures.roadAntiGrav,
          emissiveIntensity: 0.16,
          side: THREE.DoubleSide,
        })
  );

  const shoulderMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.shoulderTex,
      roughness: isRainbow ? 0.26 : 0.84,
      metalness: isRainbow ? 0.78 : 0.04,
      side: THREE.DoubleSide,
    })
  );

  const undersideMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(isGrassland ? '#7c5c3e' : isDesert ? '#8c4427' : '#1e293b'),
      roughness: 0.75,
      metalness: isGrassland || isDesert ? 0.1 : 0.55,
    })
  );

  const railMatL = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(theme.railPrimary),
      emissive: new THREE.Color(theme.railPrimary),
      emissiveIntensity: isRainbow ? 0.9 : 1.05,
      roughness: 0.25,
      metalness: 0.4,
    })
  );
  const railMatR = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(theme.railSecondary),
      emissive: new THREE.Color(theme.railSecondary),
      emissiveIntensity: isRainbow ? 0.9 : 1.05,
      roughness: 0.25,
      metalness: 0.4,
    })
  );

  // 1. Extrude Road Deck + Wide Sculpted Trackside Terrain Shoulders + Solid Viaduct Hull + Glowing Rails
  const frames = spline.frames;
  const N = frames.length;
  const deckThickness = 2.0;
  const shoulderWidth = isRainbow ? 2.2 : isGrassland || isDesert ? 12.5 : 6.0;

  const normalPos: number[] = [];
  const normalNorm: number[] = [];
  const normalUv: number[] = [];
  const agPos: number[] = [];
  const agNorm: number[] = [];
  const agUv: number[] = [];
  const shPos: number[] = [];
  const shNorm: number[] = [];
  const shUv: number[] = [];
  const underPos: number[] = [];
  const underNorm: number[] = [];
  const railLPos: number[] = [];
  const railRPos: number[] = [];

  const pushTri = (
    arrPos: number[],
    arrNorm: number[],
    arrUv: number[] | null,
    a: THREE.Vector3,
    b: THREE.Vector3,
    c: THREE.Vector3,
    na: THREE.Vector3,
    nb: THREE.Vector3,
    nc: THREE.Vector3,
    uva?: [number, number],
    uvb?: [number, number],
    uvc?: [number, number]
  ) => {
    arrPos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    arrNorm.push(na.x, na.y, na.z, nb.x, nb.y, nb.z, nc.x, nc.y, nc.z);
    if (arrUv && uva && uvb && uvc) {
      arrUv.push(uva[0], uva[1], uvb[0], uvb[1], uvc[0], uvc[1]);
    }
  };

  const pushQuadPosOnly = (arr: number[], a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3) => {
    arr.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    arr.push(a.x, a.y, a.z, c.x, c.y, c.z, d.x, d.y, d.z);
  };

  const uvScale = 0.055;
  for (let i = 0; i < N; i++) {
    const f0 = frames[i];
    const f1 = frames[(i + 1) % N];
    const p0 = new THREE.Vector3(f0.pos.x, f0.pos.y, f0.pos.z);
    const p1 = new THREE.Vector3(f1.pos.x, f1.pos.y, f1.pos.z);
    const r0 = new THREE.Vector3(f0.right.x, f0.right.y, f0.right.z);
    const r1 = new THREE.Vector3(f1.right.x, f1.right.y, f1.right.z);
    const n0 = new THREE.Vector3(f0.normal.x, f0.normal.y, f0.normal.z);
    const n1 = new THREE.Vector3(f1.normal.x, f1.normal.y, f1.normal.z);

    const hw0 = f0.width * 0.5;
    const hw1 = f1.width * 0.5;
    const tl0 = p0.clone().addScaledVector(r0, -hw0);
    const tr0 = p0.clone().addScaledVector(r0, hw0);
    const tl1 = p1.clone().addScaledVector(r1, -hw1);
    const tr1 = p1.clone().addScaledVector(r1, hw1);

    const v0 = f0.s * uvScale;
    const v1 = (i === N - 1 ? spline.totalLength : f1.s) * uvScale;

    if (f0.antiGrav) {
      pushTri(agPos, agNorm, agUv, tl0, tr0, tr1, n0, n0, n1, [0, v0], [1, v0], [1, v1]);
      pushTri(agPos, agNorm, agUv, tl0, tr1, tl1, n0, n1, n1, [0, v0], [1, v1], [0, v1]);
    } else {
      pushTri(normalPos, normalNorm, normalUv, tl0, tr0, tr1, n0, n0, n1, [0, v0], [1, v0], [1, v1]);
      pushTri(normalPos, normalNorm, normalUv, tl0, tr1, tl1, n0, n1, n1, [0, v0], [1, v1], [0, v1]);
    }

    // Lush sculpted trackside terrain shoulders hugging BOTH sides (slightly sloped outer verge!)
    const sw = f0.hasRails ? shoulderWidth : 1.4;
    const drop = isRainbow ? 0.1 : 0.75;
    const sl0 = tl0.clone().addScaledVector(r0, -sw).addScaledVector(n0, -drop);
    const sr0 = tr0.clone().addScaledVector(r0, sw).addScaledVector(n0, -drop);
    const sl1 = tl1.clone().addScaledVector(r1, -sw).addScaledVector(n1, -drop);
    const sr1 = tr1.clone().addScaledVector(r1, sw).addScaledVector(n1, -drop);

    // Left shoulder (U=0 hugs road edge, U=1 outer edge)
    pushTri(shPos, shNorm, shUv, sl0, tl0, tl1, n0, n0, n1, [1, v0], [0, v0], [0, v1]);
    pushTri(shPos, shNorm, shUv, sl0, tl1, sl1, n0, n1, n1, [1, v0], [0, v1], [1, v1]);
    // Right shoulder
    pushTri(shPos, shNorm, shUv, tr0, sr0, sr1, n0, n0, n1, [0, v0], [1, v0], [1, v1]);
    pushTri(shPos, shNorm, shUv, tr0, sr1, tr1, n0, n1, n1, [0, v0], [1, v1], [0, v1]);

    // Solid thick embankment / underside hull spanning full shoulder width
    const bl0 = sl0.clone().addScaledVector(n0, -deckThickness);
    const br0 = sr0.clone().addScaledVector(n0, -deckThickness);
    const bl1 = sl1.clone().addScaledVector(n1, -deckThickness);
    const br1 = sr1.clone().addScaledVector(n1, -deckThickness);
    const dn0 = n0.clone().negate();
    const dn1 = n1.clone().negate();
    pushTri(underPos, underNorm, null, br0, bl0, bl1, dn0, dn0, dn1);
    pushTri(underPos, underNorm, null, br0, bl1, br1, dn0, dn1, dn1);
    const lr0 = r0.clone().negate();
    const lr1 = r1.clone().negate();
    pushTri(underPos, underNorm, null, bl0, sl0, sl1, lr0, lr0, lr1);
    pushTri(underPos, underNorm, null, bl0, sl1, bl1, lr0, lr1, lr1);
    pushTri(underPos, underNorm, null, sr0, br0, br1, r0, r0, r1);
    pushTri(underPos, underNorm, null, sr0, br1, sr1, r0, r1, r1);

    // Sleek glowing edge rails on anti-grav & Rainbow/Sci-fi sections
    if (f0.hasRails && f1.hasRails && (f0.antiGrav || isRainbow || !isGrassland)) {
      const railH0 = 0.55;
      const railH1 = 1.15;
      const railOut = 0.45;
      const lb0 = tl0.clone().addScaledVector(r0, -railOut).addScaledVector(n0, railH0);
      const lt0 = tl0.clone().addScaledVector(r0, -railOut).addScaledVector(n0, railH1);
      const lb1 = tl1.clone().addScaledVector(r1, -railOut).addScaledVector(n1, railH0);
      const lt1 = tl1.clone().addScaledVector(r1, -railOut).addScaledVector(n1, railH1);
      pushQuadPosOnly(railLPos, lb0, lt0, lt1, lb1);
      pushQuadPosOnly(railLPos, lt0, lb0, lb1, lt1);

      const rb0 = tr0.clone().addScaledVector(r0, railOut).addScaledVector(n0, railH0);
      const rt0 = tr0.clone().addScaledVector(r0, railOut).addScaledVector(n0, railH1);
      const rb1 = tr1.clone().addScaledVector(r1, railOut).addScaledVector(n1, railH0);
      const rt1 = tr1.clone().addScaledVector(r1, railOut).addScaledVector(n1, railH1);
      pushQuadPosOnly(railRPos, rb0, rt0, rt1, rb1);
      pushQuadPosOnly(railRPos, rt0, rb0, rb1, rt1);
    }
  }

  const makeMesh = (pos: number[], norm: number[], uv: number[] | null, mat: THREE.Material, cast = false) => {
    if (pos.length === 0) return;
    const geo = trackGeo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    if (norm.length === pos.length) geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
    else geo.computeVertexNormals();
    if (uv && uv.length > 0) geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    mesh.castShadow = cast;
    group.add(mesh);
  };

  makeMesh(normalPos, normalNorm, normalUv, trackMatNormal);
  makeMesh(agPos, agNorm, agUv, trackMatAG);
  makeMesh(shPos, shNorm, shUv, shoulderMat);
  makeMesh(underPos, underNorm, null, undersideMat);
  makeMesh(railLPos, [], null, railMatL);
  makeMesh(railRPos, [], null, railMatR);

  // 2. Iconic Trackside Props Along the Entire Spline!
  //    - Multi-Color Arcade Barrier Blocks (Images 1, 10, 11, 12!)
  //    - Curved Highway Streetlamps (Image 4!)
  //    - Floating 3D Golden Star Posts (Image 2 & 6!)
  //    - Steel Bridge Viaduct Support Piers (Images 3, 5, 8!)
  //    - Trackside Green Warp Pipes, Red-Flower Bushes & Spinning Golden Coins (Images 3, 5, 10, 11!)
  const blockColors = ['#ef4444', '#facc15', '#2563eb', '#22c55e'];
  const blockMats = blockColors.map((hex) =>
    trackMat(new THREE.MeshPhysicalMaterial({ color: hex, roughness: 0.35, clearcoat: 0.45 }))
  );
  const blockGeo = trackGeo(new THREE.BoxGeometry(1.1, 1.35, 3.6));

  const goldStarGeo = trackGeo(createStarGeo(1.15, 0.52, 0.32));
  const goldMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#facc15',
      emissive: '#d97706',
      emissiveIntensity: 0.35,
      metalness: 0.88,
      roughness: 0.16,
      clearcoat: 0.8,
    })
  );
  const lampMetalMat = trackMat(new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.78, roughness: 0.28 }));
  const lampBulbMat = trackMat(new THREE.MeshStandardMaterial({ color: '#fef9c3', emissive: '#fde047', emissiveIntensity: 1.4 }));
  const pipeMat = trackMat(new THREE.MeshPhysicalMaterial({ color: '#16a34a', roughness: 0.22, clearcoat: 0.78 }));
  const bushMat = trackMat(new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.78 }));
  const flowerMat = trackMat(new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.4 }));
  const pierMat = trackMat(new THREE.MeshStandardMaterial({ color: '#64748b', metalness: 0.55, roughness: 0.5 }));
  const billboardMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.billboardTex, roughness: 0.35 }));

  const archGeo = trackGeo(new THREE.TorusGeometry(14.6, 0.45, 10, 28, Math.PI));
  const archMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(theme.railPrimary),
      emissive: new THREE.Color(theme.railPrimary),
      emissiveIntensity: 0.7,
      transparent: true,
      opacity: dominantSurface === 'water_tube' || dominantSurface === 'ice' ? 0.58 : 0.85,
    })
  );
  const glassTubeGeo = trackGeo(new THREE.CylinderGeometry(14.9, 14.9, 18, 22, 1, true, 0, Math.PI));
  const glassTubeMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(dominantSurface === 'water_tube' ? '#38bdf8' : '#bae6fd'),
      transparent: true,
      opacity: 0.16,
      roughness: 0.08,
      metalness: 0.1,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );

  // Spinning golden coins along apex racing lines (Images 10 & 11!)
  const coinGeo = trackGeo(new THREE.CylinderGeometry(0.68, 0.68, 0.16, 18));
  coinGeo.rotateX(Math.PI * 0.5);
  const coins: THREE.Mesh[] = [];

  for (let i = 0; i < N; i += 4) {
    const f = frames[i];
    const { pos, right, normal, quat } = frameToThree(spline, f.s);
    const hw = f.width * 0.5;

    // Multi-color Mario Kart barrier blocks along grounded stadium/grassland curves!
    if (f.hasRails && isGrassland && !f.antiGrav && i % 4 === 0) {
      const bm = blockMats[(i / 4) % blockMats.length];
      for (const side of [-1, 1]) {
        const b = new THREE.Mesh(blockGeo, bm);
        b.position.copy(pos).addScaledVector(right, side * (hw + 1.05)).addScaledVector(normal, 0.65);
        b.quaternion.copy(quat);
        b.castShadow = true;
        b.receiveShadow = true;
        group.add(b);
      }
    }

    // Floating Golden 5-Pointed Star Pillars on Rainbow Road tracks (Orbital Ring & Quantum Prism — Image 2!)
    if (isRainbow && i % 16 === 0) {
      for (const side of [-1, 1]) {
        const pillar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.45, 0.45, 4.4, 12)), goldMat);
        pillar.position.copy(pos).addScaledVector(right, side * (hw + 1.4)).addScaledVector(normal, 2.2);
        pillar.quaternion.copy(quat);
        const star = new THREE.Mesh(goldStarGeo, goldMat);
        star.position.copy(pos).addScaledVector(right, side * (hw + 1.4)).addScaledVector(normal, 5.2);
        star.quaternion.copy(quat);
        group.add(pillar, star);
      }
    }

    // Curved Highway Streetlamps (Image 4!) on Mirage Solar Canyon & Neon Loopway!
    if ((isDesert || env === 'neon_loopway' || env === 'clockwork_citadel') && f.hasRails && !f.antiGrav && i % 24 === 0) {
      for (const side of [-1, 1]) {
        const lamp = new THREE.Group();
        lamp.position.copy(pos).addScaledVector(right, side * (hw + 3.2));
        lamp.quaternion.copy(quat);
        const post = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.34, 10.5, 10)), lampMetalMat);
        post.position.y = 5.25;
        const arm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.2, 0.28, 0.28)), lampMetalMat);
        arm.position.set(-side * 1.9, 10.3, 0);
        const bulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.55, 10, 8)), lampBulbMat);
        bulb.position.set(-side * 3.8, 10.0, 0);
        lamp.add(post, arm, bulb);
        group.add(lamp);
      }
    }

    // Lush Round Bushes with Red Flowers & Classic Green Warp Pipes on Bio-Dome Canopy & Neon Loopway (Images 1, 3, 5, 10, 11!)
    if (isGrassland && !f.antiGrav && i % 20 === 0) {
      const side = (i / 20) % 2 === 0 ? 1 : -1;
      if ((i / 20) % 3 === 0) {
        // Iconic glossy Green Warp Pipe!
        const pipe = new THREE.Group();
        pipe.position.copy(pos).addScaledVector(right, side * (hw + 5.8)).addScaledVector(normal, -0.3);
        pipe.quaternion.copy(quat);
        const shaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.75, 1.75, 4.2, 20)), pipeMat);
        shaft.position.y = 2.1;
        const lip = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.15, 2.15, 1.0, 20)), pipeMat);
        lip.position.y = 4.2;
        const hole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.5, 1.5, 0.2, 16)), trackMat(new THREE.MeshBasicMaterial({ color: '#05080d' })));
        hole.position.y = 4.72;
        pipe.add(shaft, lip, hole);
        group.add(pipe);
      } else {
        // Lush flowering hedge bush!
        const bush = new THREE.Group();
        bush.position.copy(pos).addScaledVector(right, side * (hw + 6.2));
        bush.quaternion.copy(quat);
        const b1 = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(2.2, 14, 12)), bushMat);
        b1.scale.set(1.2, 0.85, 1.5);
        b1.position.y = 1.4;
        bush.add(b1);
        for (let fl = 0; fl < 5; fl++) {
          const dot = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.28, 8, 6)), flowerMat);
          dot.position.set((fl - 2) * 0.75, 1.9 + (fl % 2) * 0.45, (fl % 3 - 1) * 1.1);
          bush.add(dot);
        }
        group.add(bush);
      }
    }

    // Trackside Racing Sponsor Billboards along major straights
    if (!isRainbow && !f.antiGrav && i % 48 === 24) {
      const side = (i / 48) % 2 < 1 ? -1 : 1;
      const bb = new THREE.Group();
      bb.position.copy(pos).addScaledVector(right, side * (hw + 8.5));
      bb.quaternion.copy(quat);
      const legL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.5, 6.5, 0.5)), lampMetalMat);
      legL.position.set(0, 3.2, -3.5);
      const legR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.5, 6.5, 0.5)), lampMetalMat);
      legR.position.set(0, 3.2, 3.5);
      const board = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.5, 4.4, 9.5)), billboardMat);
      board.position.set(0, 6.2, 0);
      bb.add(legL, legR, board);
      group.add(bb);
    }

    // Sturdy Viaduct Steel Bridge Support Piers under elevated sections (Images 3, 5, 8!)
    if (!isRainbow && f.normal.y > 0.7 && f.pos.y > 6 && i % 24 === 0) {
      const pierH = Math.min(90, f.pos.y + 42);
      for (const side of [-1, 1]) {
        const pier = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, pierH, 2.2)), pierMat);
        pier.position.set(pos.x + right.x * side * (hw * 0.75), pos.y - pierH * 0.5 - 2.0, pos.z + right.z * side * (hw * 0.75));
        group.add(pier);
      }
    }

    // Translucent Glass Tunnel Shells & Arches (Atlantis Trench & Cryo Glacier Tube)
    if ((dominantSurface === 'water_tube' || dominantSurface === 'ice') && i % 20 === 0) {
      const arch = new THREE.Mesh(archGeo, archMat);
      arch.position.copy(pos);
      arch.quaternion.copy(quat);
      group.add(arch);
      if (dominantSurface === 'water_tube') {
        const shell = new THREE.Mesh(glassTubeGeo, glassTubeMat);
        shell.position.copy(pos);
        shell.quaternion.copy(quat);
        shell.rotateX(Math.PI * 0.5);
        shell.rotateY(-Math.PI * 0.5);
        group.add(shell);
      }
    }

    // Spinning Glossy Golden Arcade Coins along lines of 3!
    if (i > 24 && i % 40 >= 0 && i % 40 <= 8 && i % 4 === 0) {
      const coin = new THREE.Mesh(coinGeo, goldMat);
      const laneOffset = Math.sin(i * 0.15) * (hw * 0.45);
      coin.position.copy(pos).addScaledVector(right, laneOffset).addScaledVector(normal, 1.25);
      coin.quaternion.copy(quat);
      group.add(coin);
      coins.push(coin);
    }
  }

  animatedHooks.push((_t, dt) => {
    for (const c of coins) c.rotateY(dt * 3.2);
  });

  // 3. Anti-Gravity Magnetic Transition Strips & Illuminated Arches
  const stripMat = trackMat(new THREE.MeshBasicMaterial({ map: textures.antiGravStrip, transparent: true, opacity: 0.92, side: THREE.DoubleSide }));
  const portalRingMat = trackMat(new THREE.MeshStandardMaterial({ color: '#00f5ff', emissive: '#00f5ff', emissiveIntensity: 1.25 }));
  for (let i = 0; i < N; i++) {
    const fPrev = frames[(i - 1 + N) % N];
    const fCurr = frames[i];
    if (fPrev.antiGrav !== fCurr.antiGrav) {
      const { pos, normal, quat } = frameToThree(spline, fCurr.s);
      const strip = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(fCurr.width, 4.2)), stripMat);
      strip.position.copy(pos).addScaledVector(normal, 0.08);
      strip.quaternion.copy(quat);
      strip.rotateX(-Math.PI * 0.5);
      group.add(strip);

      const portal = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(fCurr.width * 0.55, 0.42, 12, 32, Math.PI)), portalRingMat);
      portal.position.copy(pos);
      portal.quaternion.copy(quat);
      group.add(portal);
    }
  }

  // 4. Grand Start / Finish Line + Painted 2x5 Starting Grid Slots + Iconic Gantry / Star Arch! (Images 1 & 2!)
  {
    const start = frameToThree(spline, 0);
    const finMesh = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(start.frame.width, 5.2)),
      trackMat(new THREE.MeshBasicMaterial({ map: textures.finishLine, side: THREE.DoubleSide }))
    );
    finMesh.position.copy(start.pos).addScaledVector(start.normal, 0.09);
    finMesh.quaternion.copy(start.quat);
    finMesh.rotateX(-Math.PI * 0.5);
    group.add(finMesh);

    // Painted white 2x5 starting grid slots right behind the finish line (Image 1 & 2!)
    const gridLineMat = trackMat(new THREE.MeshBasicMaterial({ color: '#f8fafc', side: THREE.DoubleSide }));
    for (let idx = 0; idx < 10; idx++) {
      const row = Math.floor(idx / 2);
      const col = idx % 2 === 0 ? -1 : 1;
      const slotS = (-(6 + row * 6.5) + spline.totalLength) % spline.totalLength;
      const sf = frameToThree(spline, slotS);
      const bracket = new THREE.Group();
      bracket.position.copy(sf.pos).addScaledVector(sf.right, col * 3.8).addScaledVector(sf.normal, 0.08);
      bracket.quaternion.copy(sf.quat);
      const frontBar = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.2, 0.35)), gridLineMat);
      frontBar.rotation.x = -Math.PI * 0.5;
      frontBar.position.z = -1.6;
      const sideL = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.32, 1.5)), gridLineMat);
      sideL.rotation.x = -Math.PI * 0.5;
      sideL.position.set(-1.45, 0, -0.9);
      const sideR = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.32, 1.5)), gridLineMat);
      sideR.rotation.x = -Math.PI * 0.5;
      sideR.position.set(1.45, 0, -0.9);
      bracket.add(frontBar, sideL, sideR);
      group.add(bracket);
    }

    const gantry = new THREE.Group();
    gantry.position.copy(start.pos);
    gantry.quaternion.copy(start.quat);
    const hw = start.frame.width * 0.5 + 1.4;
    const marqueeMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.marqueeTex,
        emissive: '#ffffff',
        emissiveMap: textures.marqueeTex,
        emissiveIntensity: 0.45,
        roughness: 0.25,
      })
    );

    if (isRainbow) {
      // Iconic Rainbow Road 5-Star Golden Arch Start Gantry (Image 2!)
      const archOuter = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(hw + 0.8, 0.95, 14, 42, Math.PI)), goldMat);
      const archRainbow = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(hw - 0.5, 0.8, 12, 42, Math.PI)),
        trackMat(new THREE.MeshStandardMaterial({ color: '#00f5ff', emissive: '#ff2bd6', emissiveIntensity: 0.9 }))
      );
      gantry.add(archOuter, archRainbow);
      // 5 Crowned Golden Stars across the arch!
      const starSizes = [1.5, 2.0, 2.75, 2.0, 1.5];
      const starAngles = [0.28 * Math.PI, 0.39 * Math.PI, 0.5 * Math.PI, 0.61 * Math.PI, 0.72 * Math.PI];
      for (let si = 0; si < 5; si++) {
        const st = new THREE.Mesh(trackGeo(createStarGeo(starSizes[si], starSizes[si] * 0.46, 0.55)), goldMat);
        st.position.set(Math.cos(starAngles[si]) * (hw + 2.3), Math.sin(starAngles[si]) * (hw + 2.3), 0);
        gantry.add(st);
      }
      const signBox = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(hw * 1.42, 3.8, 1.3)), marqueeMat);
      signBox.position.set(0, hw * 0.78, 0.2);
      gantry.add(signBox);
    } else {
      // Iconic Mario Kart Stadium Red/Silver Start Gantry + LED Marquee + Traffic Lights (Image 1!)
      const redMat = trackMat(new THREE.MeshPhysicalMaterial({ color: '#dc2626', roughness: 0.3, clearcoat: 0.6 }));
      const silverMat = trackMat(new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.72, roughness: 0.28 }));
      const pL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.4, 13.5, 2.8)), redMat);
      pL.position.set(-hw, 6.75, 0);
      const pR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.4, 13.5, 2.8)), redMat);
      pR.position.set(hw, 6.75, 0);
      const headerFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(hw * 2 + 2.6, 4.4, 2.4)), silverMat);
      headerFrame.position.set(0, 12.6, 0);
      const signFront = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(hw * 1.82, 3.4)), marqueeMat);
      signFront.position.set(0, 12.6, 1.24);
      const signBack = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(hw * 1.82, 3.4)), marqueeMat);
      signBack.position.set(0, 12.6, -1.24);
      signBack.rotation.y = Math.PI;
      // Glowing stadium countdown traffic bulbs on pillars!
      const lightColors = ['#ef4444', '#facc15', '#22c55e'];
      for (const side of [-1, 1]) {
        for (let li = 0; li < 3; li++) {
          const bulb = new THREE.Mesh(
            trackGeo(new THREE.SphereGeometry(0.42, 10, 8)),
            trackMat(new THREE.MeshStandardMaterial({ color: lightColors[li], emissive: lightColors[li], emissiveIntensity: 1.2 }))
          );
          bulb.position.set(side * hw, 9.2 - li * 1.35, 1.45);
          gantry.add(bulb);
        }
      }
      gantry.add(pL, pR, headerFrame, signFront, signBack);
    }
    group.add(gantry);
  }

  // 5. Directional Chevron Boost Pads
  const boostMat = trackMat(new THREE.MeshBasicMaterial({ map: textures.boostPad, transparent: true, opacity: 0.96, side: THREE.DoubleSide }));
  for (const bp of def.boostPads) {
    const s = bp.sFraction * spline.totalLength;
    const { pos, right, normal, quat } = frameToThree(spline, s);
    const pad = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(bp.width, bp.length)), boostMat);
    pad.position.copy(pos).addScaledVector(right, bp.lat).addScaledVector(normal, 0.12);
    pad.quaternion.copy(quat);
    pad.rotateX(-Math.PI * 0.5);
    group.add(pad);
  }
  animatedHooks.push((_t, dt) => {
    textures.boostPad.offset.y -= dt * 2.2;
  });

  // 6. Floating Holographic `?` Item Cubes
  const itemBoxMeshes = new Map<string, THREE.Group>();
  const boxOuterGeo = trackGeo(new THREE.BoxGeometry(2.1, 2.1, 2.1));
  const boxInnerGeo = trackGeo(new THREE.OctahedronGeometry(0.95));
  const boxOuterMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.itemBox,
      emissive: new THREE.Color('#8b5cf6'),
      emissiveMap: textures.itemBox,
      emissiveIntensity: 0.55,
      transparent: true,
      opacity: 0.9,
      roughness: 0.18,
    })
  );
  const boxInnerMat = trackMat(new THREE.MeshBasicMaterial({ color: '#00f5ff', wireframe: true }));

  for (const ib of itemBoxes) {
    const { pos, right, normal, quat } = frameToThree(spline, ib.s);
    const holder = new THREE.Group();
    holder.position.copy(pos).addScaledVector(right, ib.lat).addScaledVector(normal, 1.9 + ib.yOff);
    holder.quaternion.copy(quat);
    const cube = new THREE.Mesh(boxOuterGeo, boxOuterMat);
    const inner = new THREE.Mesh(boxInnerGeo, boxInnerMat);
    holder.add(cube, inner);
    holder.userData = { cube, inner, phase: Math.random() * Math.PI * 2, basePos: holder.position.clone(), normal: normal.clone() };
    group.add(holder);
    itemBoxMeshes.set(ib.id, holder);
  }

  animatedHooks.push((raceTime, dt) => {
    for (const holder of itemBoxMeshes.values()) {
      if (!holder.visible) continue;
      const { cube, inner, phase, basePos, normal } = holder.userData;
      cube.rotation.y += dt * 2.1;
      cube.rotation.x += dt * 1.1;
      inner.rotation.y -= dt * 3.0;
      const bob = Math.sin(raceTime * 3.2 + phase) * 0.35;
      holder.position.copy(basePos).addScaledVector(normal, bob);
    }
  });

  // 7. Interactive Track Gimmick Visuals (All 10 unique map mechanics!)
  const addGimmickMesh = (g: TrackGimmickDef) => {
    const s = g.sFraction * spline.totalLength;
    const { pos, right, normal, quat } = frameToThree(spline, s);

    if (g.type === 'split_boost_rail') {
      const endS = (g.sEndFraction ?? g.sFraction + 0.08) * spline.totalLength;
      const steps = 16;
      const railGeo = trackGeo(new THREE.BoxGeometry(g.width * 0.65, 0.35, (endS - s) / steps + 0.5));
      const railMat = trackMat(new THREE.MeshStandardMaterial({ color: '#00f5ff', emissive: '#ff2bd6', emissiveIntensity: 1.2 }));
      for (let i = 0; i < steps; i++) {
        const si = s + ((endS - s) * (i + 0.5)) / steps;
        const fr = frameToThree(spline, si);
        const seg = new THREE.Mesh(railGeo, railMat);
        seg.position.copy(fr.pos).addScaledVector(fr.right, g.lat).addScaledVector(fr.normal, 0.2);
        seg.quaternion.copy(fr.quat);
        group.add(seg);
      }
    } else if (g.type === 'solar_flare') {
      const flareGeo = trackGeo(new THREE.CylinderGeometry(g.width * 0.45, g.width * 0.55, 1.0, 18, 1, true));
      const flareMat = trackMat(new THREE.MeshBasicMaterial({ color: '#ff6d00', transparent: true, opacity: 0.4, side: THREE.DoubleSide }));
      const ring = new THREE.Mesh(flareGeo, flareMat);
      ring.position.copy(pos).addScaledVector(right, g.lat).addScaledVector(normal, 0.5);
      ring.quaternion.copy(quat);
      group.add(ring);
      const period = g.period ?? 6.0;
      const off = g.phaseOffset ?? 0;
      animatedHooks.push((raceTime) => {
        const phase = ((raceTime + off) % period) / period;
        const overheating = phase > 0.72;
        ring.scale.y = overheating ? 6.5 : 0.7 + Math.sin(raceTime * 6) * 0.2;
        flareMat.color.set(overheating ? '#ff1744' : '#ffab00');
        flareMat.opacity = overheating ? 0.85 : 0.3;
      });
    } else if (g.type === 'bounce_mushroom') {
      // Iconic Mario Kart Giant Red-and-White Spotted Bouncy Mushroom (Image 11!)
      const capGeo = trackGeo(new THREE.SphereGeometry(g.width * 0.56, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.55));
      const stemGeo = trackGeo(new THREE.CylinderGeometry(1.1, 1.5, 2.0, 16));
      const capMat = trackMat(new THREE.MeshPhysicalMaterial({ color: '#ef4444', roughness: 0.25, clearcoat: 0.8 }));
      const spotMat = trackMat(new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.28, clearcoat: 0.6 }));
      const stemMat = trackMat(new THREE.MeshStandardMaterial({ color: '#fef3c7', roughness: 0.6 }));
      const mush = new THREE.Group();
      mush.position.copy(pos).addScaledVector(right, g.lat);
      mush.quaternion.copy(quat);
      const stem = new THREE.Mesh(stemGeo, stemMat);
      stem.position.y = 1.0;
      const cap = new THREE.Mesh(capGeo, capMat);
      cap.position.y = 1.5;
      mush.add(stem, cap);
      // White polka-dots around the mushroom cap!
      for (let d = 0; d < 6; d++) {
        const a = (d / 6) * Math.PI * 2;
        const spot = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.72, 12, 10)), spotMat);
        spot.position.set(Math.cos(a) * (g.width * 0.42), 2.75, Math.sin(a) * (g.width * 0.42));
        spot.scale.set(1, 0.55, 1);
        mush.add(spot);
      }
      group.add(mush);
      animatedHooks.push((raceTime) => {
        const pulse = 1 + Math.sin(raceTime * 4.5 + g.sFraction * 20) * 0.08;
        mush.scale.set(pulse, 1 / pulse, pulse);
      });
    } else if (g.type === 'slag_geyser') {
      const baseGeo = trackGeo(new THREE.CylinderGeometry(2.8, 3.4, 0.5, 16));
      const colGeo = trackGeo(new THREE.CylinderGeometry(1.7, 2.5, 14, 16));
      const baseMat = trackMat(new THREE.MeshStandardMaterial({ color: '#450a0a', emissive: '#ff4d00', emissiveIntensity: 0.85 }));
      const colMat = trackMat(new THREE.MeshBasicMaterial({ color: '#ff6d00', transparent: true, opacity: 0.85 }));
      const holder = new THREE.Group();
      holder.position.copy(pos).addScaledVector(right, g.lat);
      holder.quaternion.copy(quat);
      const base = new THREE.Mesh(baseGeo, baseMat);
      const col = new THREE.Mesh(colGeo, colMat);
      col.position.y = 7;
      holder.add(base, col);
      group.add(holder);
      const period = g.period ?? 5.0;
      const off = g.phaseOffset ?? 0;
      animatedHooks.push((raceTime) => {
        const phase = ((raceTime + off) % period) / period;
        const active = phase > 0.58;
        const warn = phase > 0.42 && !active;
        col.visible = active || warn;
        col.scale.set(active ? 1 : 0.45, active ? 1.0 : 0.12, active ? 1 : 0.45);
        col.position.y = active ? 7 : 0.9;
        colMat.color.set(active ? '#ff9100' : '#ffea00');
      });
    } else if (g.type === 'crosswind_zone') {
      const endS = (g.sEndFraction ?? g.sFraction + 0.12) * spline.totalLength;
      const streakGeo = trackGeo(new THREE.BoxGeometry(10, 0.22, 0.22));
      const streakMat = trackMat(new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.65 }));
      const streaks: Array<{ mesh: THREE.Mesh; basePos: THREE.Vector3; right: THREE.Vector3; normal: THREE.Vector3; offset: number }> = [];
      for (let i = 0; i < 12; i++) {
        const si = s + ((endS - s) * i) / 12;
        const fr = frameToThree(spline, si);
        const m = new THREE.Mesh(streakGeo, streakMat);
        m.quaternion.copy(fr.quat);
        group.add(m);
        streaks.push({ mesh: m, basePos: fr.pos.clone(), right: fr.right.clone(), normal: fr.normal.clone(), offset: i * 1.7 });
      }
      const dir = (g.strength ?? 15) >= 0 ? 1 : -1;
      const period = g.period ?? 6.0;
      const off = g.phaseOffset ?? 0;
      animatedHooks.push((raceTime) => {
        const gusting = Math.sin(((raceTime + off) / period) * Math.PI * 2) > 0.15;
        streakMat.opacity = gusting ? 0.75 : 0.18;
        for (const st of streaks) {
          const latShift = ((((raceTime * 22 * dir + st.offset) % 24) + 24) % 24) - 12;
          st.mesh.position.copy(st.basePos).addScaledVector(st.right, latShift).addScaledVector(st.normal, 2.5 + (st.offset % 3));
        }
      });
    } else if (g.type === 'falling_icicle') {
      const coneGeo = trackGeo(new THREE.ConeGeometry(2.2, 7.5, 8));
      const coneMat = trackMat(new THREE.MeshPhysicalMaterial({ color: '#bae6fd', emissive: '#38bdf8', emissiveIntensity: 0.45, transparent: true, opacity: 0.88, roughness: 0.1, clearcoat: 1.0 }));
      const holder = new THREE.Group();
      holder.position.copy(pos).addScaledVector(right, g.lat);
      holder.quaternion.copy(quat);
      const icicle = new THREE.Mesh(coneGeo, coneMat);
      holder.add(icicle);
      group.add(holder);
      const period = g.period ?? 6.0;
      const off = g.phaseOffset ?? 0;
      animatedHooks.push((raceTime) => {
        const phase = ((raceTime + off) % period) / period;
        if (phase < 0.35) {
          icicle.position.y = 18;
          icicle.rotation.x = Math.PI;
          icicle.scale.set(0.8, 1, 0.8);
        } else if (phase < 0.45) {
          const t = (phase - 0.35) / 0.1;
          icicle.position.y = 18 * (1 - t) + 3.2 * t;
          icicle.rotation.x = Math.PI;
        } else if (phase < 0.85) {
          icicle.position.y = 2.6;
          icicle.rotation.x = 0;
          icicle.scale.set(1.2, 0.75, 1.2);
        } else {
          const t = 1 - (phase - 0.85) / 0.15;
          icicle.scale.set(t, t, t);
        }
      });
    } else if (g.type === 'water_current') {
      const endS = (g.sEndFraction ?? g.sFraction + 0.1) * spline.totalLength;
      const steps = 10;
      const stripGeo = trackGeo(new THREE.PlaneGeometry(g.width * 0.8, (endS - s) / steps + 0.4));
      const mat = trackMat(new THREE.MeshBasicMaterial({ color: '#00ffd5', transparent: true, opacity: 0.35, side: THREE.DoubleSide }));
      for (let i = 0; i < steps; i++) {
        const si = s + ((endS - s) * (i + 0.5)) / steps;
        const fr = frameToThree(spline, si);
        const m = new THREE.Mesh(stripGeo, mat);
        m.position.copy(fr.pos).addScaledVector(fr.right, g.lat).addScaledVector(fr.normal, 0.15);
        m.quaternion.copy(fr.quat);
        m.rotateX(-Math.PI * 0.5);
        group.add(m);
      }
      const period = g.period ?? 7.0;
      const off = g.phaseOffset ?? 0;
      animatedHooks.push((raceTime) => {
        const boostMode = Math.sin(((raceTime + off) / period) * Math.PI * 2) >= 0;
        mat.color.set(boostMode ? '#00ffd5' : '#9333ea');
        mat.opacity = 0.28 + 0.12 * Math.sin(raceTime * 8);
      });
    } else if (g.type === 'blast_door') {
      const doorGeo = trackGeo(new THREE.BoxGeometry(g.width, 6.5, 1.6));
      const doorMat = trackMat(new THREE.MeshStandardMaterial({ color: '#1e293b', emissive: '#f43f5e', emissiveIntensity: 0.95, metalness: 0.8, roughness: 0.2 }));
      const door = new THREE.Mesh(doorGeo, doorMat);
      const holder = new THREE.Group();
      holder.position.copy(pos);
      holder.quaternion.copy(quat);
      door.position.y = 3.3;
      holder.add(door);
      group.add(holder);
      const period = g.period ?? 5.0;
      const off = g.phaseOffset ?? 0;
      animatedHooks.push((raceTime) => {
        door.position.x = Math.sin(((raceTime + off) / period) * Math.PI * 2) * 7.5;
      });
    } else if (g.type === 'pendulum_blade') {
      const armGeo = trackGeo(new THREE.CylinderGeometry(0.35, 0.35, 16, 10));
      const bladeGeo = trackGeo(new THREE.CylinderGeometry(3.6, 3.6, 0.6, 20));
      const armMat = trackMat(new THREE.MeshStandardMaterial({ color: '#b45309', metalness: 0.85, roughness: 0.25 }));
      const bladeMat = trackMat(new THREE.MeshStandardMaterial({ color: '#fbbf24', emissive: '#f59e0b', emissiveIntensity: 0.65, metalness: 0.9, roughness: 0.2 }));
      const pivot = new THREE.Group();
      pivot.position.copy(pos).addScaledVector(normal, 17);
      pivot.quaternion.copy(quat);
      const arm = new THREE.Mesh(armGeo, armMat);
      arm.position.y = -8;
      const blade = new THREE.Mesh(bladeGeo, bladeMat);
      blade.rotation.x = Math.PI * 0.5;
      blade.position.y = -15.2;
      pivot.add(arm, blade);
      group.add(pivot);
      const period = g.period ?? 3.8;
      const off = g.phaseOffset ?? 0;
      animatedHooks.push((raceTime) => {
        const angle = Math.sin(((raceTime + off) / period) * Math.PI * 2) * 0.72;
        pivot.quaternion.copy(quat);
        pivot.rotateZ(angle);
      });
    } else if (g.type === 'holo_tile_gap') {
      const endS = (g.sEndFraction ?? g.sFraction + 0.05) * spline.totalLength;
      const tileGeo = trackGeo(new THREE.BoxGeometry(g.width, 0.35, Math.max(8, endS - s)));
      const tileMat = trackMat(new THREE.MeshStandardMaterial({ color: '#ff2bd6', emissive: '#ff2bd6', emissiveIntensity: 0.85, transparent: true, opacity: 0.82 }));
      const midFr = frameToThree(spline, (s + endS) * 0.5);
      const tile = new THREE.Mesh(tileGeo, tileMat);
      tile.position.copy(midFr.pos).addScaledVector(midFr.right, g.lat).addScaledVector(midFr.normal, 0.2);
      tile.quaternion.copy(midFr.quat);
      group.add(tile);
      const period = g.period ?? 5.0;
      const off = g.phaseOffset ?? 0;
      animatedHooks.push((raceTime) => {
        const phase = ((raceTime + off) % period) / period;
        if (phase > 0.65) {
          tile.visible = false;
        } else if (phase > 0.45) {
          tile.visible = Math.floor(raceTime * 14) % 2 === 0;
          tileMat.emissive.set('#facc15');
        } else {
          tile.visible = true;
          tileMat.emissive.set('#00f5ff');
        }
      });
    } else if (g.type === 'phase_portal') {
      const outerGeo = trackGeo(new THREE.TorusGeometry(5.6, 0.48, 14, 36));
      const innerGeo = trackGeo(new THREE.CircleGeometry(5.2, 28));
      const outerMat = trackMat(new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#00f5ff', emissiveIntensity: 1.35 }));
      const innerMat = trackMat(new THREE.MeshBasicMaterial({ color: '#ff2bd6', transparent: true, opacity: 0.42, side: THREE.DoubleSide }));
      const portal = new THREE.Group();
      portal.position.copy(pos).addScaledVector(right, g.lat).addScaledVector(normal, 5.2);
      portal.quaternion.copy(quat);
      const ring = new THREE.Mesh(outerGeo, outerMat);
      const disc = new THREE.Mesh(innerGeo, innerMat);
      portal.add(ring, disc);
      group.add(portal);
      animatedHooks.push((raceTime, dt) => {
        ring.rotation.z += dt * 2.5;
        const sc = 1 + Math.sin(raceTime * 5) * 0.06;
        disc.scale.set(sc, sc, 1);
      });
    }
  };

  for (const g of def.gimmicks) addGimmickMesh(g);

  return {
    group,
    textures,
    itemBoxMeshes,
    update: (raceTime: number, dt: number) => {
      for (const fn of animatedHooks) fn(raceTime, dt);
    },
    dispose: () => {
      textures.dispose();
      for (const g of disposableGeos) g.dispose();
      for (const m of disposableMats) m.dispose();
    },
  };
}
