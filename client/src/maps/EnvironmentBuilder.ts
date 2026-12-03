import * as THREE from 'three';
import type { TrackSpline } from '@shared/spline';
import type { TrackTextureSet } from './TrackTextures';

export interface BuiltEnvironment {
  group: THREE.Group;
  update: (time: number, dt: number) => void;
  dispose: () => void;
}

function createPaintedSkyDome(
  topHex: string,
  bottomHex: string,
  mode: 'day_clouds' | 'sunset_clouds' | 'cosmos' | 'underwater'
): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, topHex);
  grad.addColorStop(0.52, bottomHex);
  grad.addColorStop(0.75, mode === 'day_clouds' ? '#e0f2fe' : bottomHex);
  grad.addColorStop(1, topHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  if (mode === 'day_clouds' || mode === 'sunset_clouds') {
    // Glowing sun disc & soft atmospheric sun halo (Images 1, 3, 4!)
    const sunX = 680;
    const sunY = mode === 'sunset_clouds' ? 235 : 155;
    const sunG = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, 175);
    sunG.addColorStop(0, 'rgba(255,252,235,0.95)');
    sunG.addColorStop(0.28, mode === 'sunset_clouds' ? 'rgba(255,190,120,0.55)' : 'rgba(255,250,220,0.45)');
    sunG.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sunG;
    ctx.fillRect(0, 0, 1024, 512);

    // Painted wispy & cumulus cloud layers across horizon
    const cloudCol = mode === 'sunset_clouds' ? 'rgba(255,220,200,0.42)' : 'rgba(255,255,255,0.68)';
    const shadowCol = mode === 'sunset_clouds' ? 'rgba(130,90,145,0.28)' : 'rgba(186,230,253,0.35)';
    for (let i = 0; i < 42; i++) {
      const cx = (i * 193) % 1024;
      const cy = 110 + ((i * 71) % 155);
      const rx = 42 + (i % 5) * 26;
      const ry = 14 + (i % 4) * 9;
      ctx.fillStyle = shadowCol;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 8, rx * 1.05, ry * 0.85, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = cloudCol;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cx - rx * 0.45, cy + 4, rx * 0.65, ry * 0.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cx + rx * 0.42, cy + 3, rx * 0.6, ry * 0.78, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (mode === 'cosmos') {
    // Rich nebula clouds + bright colorful starfield (Images 2 & 6!)
    const nebColors = ['rgba(124,58,237,0.25)', 'rgba(14,165,233,0.22)', 'rgba(236,72,153,0.2)'];
    for (let i = 0; i < 9; i++) {
      const nx = (i * 217) % 1024;
      const ny = 80 + ((i * 89) % 210);
      const ng = ctx.createRadialGradient(nx, ny, 10, nx, ny, 160);
      ng.addColorStop(0, nebColors[i % nebColors.length]);
      ng.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = ng;
      ctx.fillRect(0, 0, 1024, 512);
    }
    for (let i = 0; i < 650; i++) {
      const x = (i * 313 + (i % 17) * 41) % 1024;
      const y = (i * 197 + (i % 13) * 29) % 340;
      const r = (i % 7 === 0 ? 2.4 : 1.0) + (i % 3) * 0.4;
      ctx.fillStyle = i % 9 === 0 ? '#7dd3fc' : i % 11 === 0 ? '#f472b6' : i % 13 === 0 ? '#fde047' : '#ffffff';
      ctx.globalAlpha = 0.45 + (i % 6) * 0.09;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (mode === 'underwater') {
    // Sunbeams filtering down from ocean surface!
    for (let i = 0; i < 14; i++) {
      const x = i * 78 + 20;
      const rg = ctx.createLinearGradient(x, 0, x + 60, 320);
      rg.addColorStop(0, 'rgba(165,243,252,0.28)');
      rg.addColorStop(1, 'rgba(165,243,252,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.moveTo(x - 18, 0);
      ctx.lineTo(x + 28, 0);
      ctx.lineTo(x + 95, 320);
      ctx.lineTo(x + 18, 320);
      ctx.closePath();
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.SphereGeometry(1650, 36, 24);
  const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false });
  return new THREE.Mesh(geo, mat);
}

export function buildTrackEnvironment(spline: TrackSpline, textures?: TrackTextureSet): BuiltEnvironment {
  const group = new THREE.Group();
  const def = spline.def;
  const theme = def.theme;
  const envType = theme.environmentType;

  const anims: Array<(time: number, dt: number) => void> = [];
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const g = <T extends THREE.BufferGeometry>(geo: T): T => {
    geos.push(geo);
    return geo;
  };
  const m = <T extends THREE.Material>(mat: T): T => {
    mats.push(mat);
    return mat;
  };

  const skyMode =
    envType === 'bio_dome_canopy' || envType === 'mirage_solar_canyon' || envType === 'cloudburst_spire' || envType === 'cryo_glacier_tube'
      ? 'day_clouds'
      : envType === 'neon_loopway' || envType === 'clockwork_citadel'
        ? 'sunset_clouds'
        : envType === 'sunken_atlantis_trench'
          ? 'underwater'
          : 'cosmos';

  const sky = createPaintedSkyDome(theme.skyTop, theme.skyBottom, skyMode);
  group.add(sky);

  const center = new THREE.Vector3();
  for (const f of spline.frames) {
    center.x += f.pos.x;
    center.y += f.pos.y;
    center.z += f.pos.z;
  }
  center.divideScalar(spline.frames.length);

  // Helper: Animated 3D Bursting Fireworks (for Quantum Prism Grid Rainbow Metropolis & Neon Loopway — Image 6!)
  const addFireworksCluster = (positions: Array<[number, number, number]>) => {
    const fwColors = ['#ff3b8d', '#a855f7', '#00f5ff', '#facc15', '#34d399', '#fb923c'];
    const rayGeo = g(new THREE.SphereGeometry(1.1, 6, 6));
    const bursts: Array<{ grp: THREE.Group; phase: number; period: number; baseY: number }> = [];

    positions.forEach(([x, y, z], idx) => {
      const grp = new THREE.Group();
      grp.position.set(x, y, z);
      const col = fwColors[idx % fwColors.length];
      const mat = m(new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.9 }));
      const pts = 26;
      for (let p = 0; p < pts; p++) {
        const phi = Math.acos(1 - (2 * (p + 0.5)) / pts);
        const theta = Math.PI * (1 + Math.sqrt(5)) * p;
        const spark = new THREE.Mesh(rayGeo, mat);
        spark.position.set(Math.sin(phi) * Math.cos(theta) * 26, Math.cos(phi) * 26, Math.sin(phi) * Math.sin(theta) * 26);
        grp.add(spark);
      }
      group.add(grp);
      bursts.push({ grp, phase: idx * 0.72, period: 3.4 + (idx % 3) * 0.6, baseY: y });
    });

    anims.push((t) => {
      for (const b of bursts) {
        const p = ((t + b.phase) % b.period) / b.period;
        const sc = p < 0.15 ? p / 0.15 : 0.35 + Math.pow(p, 0.55) * 1.45;
        b.grp.scale.setScalar(sc);
        b.grp.position.y = b.baseY - p * p * 14;
        b.grp.visible = p < 0.92;
      }
    });
  };

  // Helper: Floating Cute Racing Blimps with Hanging Banners (Image 1!)
  const addFloatingBlimps = (positions: Array<[number, number, number]>) => {
    const blimpBodyMat = m(new THREE.MeshPhysicalMaterial({ color: '#ef4444', roughness: 0.25, clearcoat: 0.7 }));
    const blimpBellyMat = m(new THREE.MeshPhysicalMaterial({ color: '#f8fafc', roughness: 0.3, clearcoat: 0.5 }));
    const bannerMat = m(new THREE.MeshStandardMaterial({ map: textures?.billboardTex, side: THREE.DoubleSide }));
    const blimps: Array<{ grp: THREE.Group; baseY: number; phase: number }> = [];

    positions.forEach(([x, y, z], idx) => {
      const grp = new THREE.Group();
      grp.position.set(x, y, z);
      const hull = new THREE.Mesh(g(new THREE.SphereGeometry(11, 22, 16)), idx % 2 === 0 ? blimpBodyMat : blimpBellyMat);
      hull.scale.set(1.0, 0.85, 1.55);
      const finL = new THREE.Mesh(g(new THREE.BoxGeometry(8, 0.8, 5)), blimpBellyMat);
      finL.position.set(-10, 0, 6);
      const finR = new THREE.Mesh(g(new THREE.BoxGeometry(8, 0.8, 5)), blimpBellyMat);
      finR.position.set(10, 0, 6);
      const banner = new THREE.Mesh(g(new THREE.PlaneGeometry(11, 22)), bannerMat);
      banner.position.set(0, -20, 0);
      grp.add(hull, finL, finR, banner);
      group.add(grp);
      blimps.push({ grp, baseY: y, phase: idx * 1.9 });
    });

    anims.push((t) => {
      for (const b of blimps) {
        b.grp.position.y = b.baseY + Math.sin(t * 1.2 + b.phase) * 3.8;
        b.grp.rotation.y = Math.sin(t * 0.4 + b.phase) * 0.25;
      }
    });
  };

  if (envType === 'neon_loopway') {
    // 1. GRAND PRIX STADIUM & TWILIGHT CITY (Images 1, 9, 11, 12!)
    // Lush emerald infield ground
    const turf = new THREE.Mesh(
      g(new THREE.CircleGeometry(1100, 48)),
      m(new THREE.MeshStandardMaterial({ color: '#2f8a36', roughness: 0.92 }))
    );
    turf.rotation.x = -Math.PI * 0.5;
    turf.position.set(center.x, -16, center.z);
    turf.receiveShadow = true;
    group.add(turf);

    // Multi-tier Stadium Grandstands packed with cheering spectators + Pit Building!
    const standMat = m(new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.5 }));
    const roofMat = m(new THREE.MeshPhysicalMaterial({ color: '#2563eb', roughness: 0.3, clearcoat: 0.5 }));
    const trimMat = m(new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.35 }));
    const crowdMat = m(new THREE.MeshStandardMaterial({ map: textures?.crowdTex, roughness: 0.8 }));
    const floodMat = m(new THREE.MeshStandardMaterial({ color: '#fffbeb', emissive: '#fef08a', emissiveIntensity: 1.5 }));

    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const dist = 250 + (i % 2) * 35;
      const st = new THREE.Group();
      st.position.set(center.x + Math.cos(a) * dist, -16, center.z + Math.sin(a) * dist);
      st.lookAt(center.x, -16, center.z);

      const base = new THREE.Mesh(g(new THREE.BoxGeometry(68, 22, 22)), standMat);
      base.position.y = 11;
      const crowd = new THREE.Mesh(g(new THREE.PlaneGeometry(64, 18)), crowdMat);
      crowd.position.set(0, 13, 11.4);
      crowd.rotation.x = -0.35;
      const roof = new THREE.Mesh(g(new THREE.BoxGeometry(72, 2.5, 26)), roofMat);
      roof.position.set(0, 26, 2);
      const stripe = new THREE.Mesh(g(new THREE.BoxGeometry(72.5, 1.8, 26.5)), trimMat);
      stripe.position.set(0, 23.8, 2);
      const lightBar = new THREE.Mesh(g(new THREE.BoxGeometry(26, 4.5, 1.2)), floodMat);
      lightBar.position.set(0, 32, 8);
      st.add(base, crowd, roof, stripe, lightBar);
      group.add(st);
    }

    // Iconic 2-story Pit Garage alongside start straight (Image 1!)
    const pit = new THREE.Group();
    pit.position.set(-34, -14, 10);
    const pBody = new THREE.Mesh(g(new THREE.BoxGeometry(24, 24, 95)), standMat);
    pBody.position.y = 12;
    const pWin = new THREE.Mesh(g(new THREE.BoxGeometry(24.6, 5, 88)), floodMat);
    pWin.position.y = 17;
    const pRoof = new THREE.Mesh(g(new THREE.BoxGeometry(27, 2.4, 98)), trimMat);
    pRoof.position.y = 25;
    pit.add(pBody, pWin, pRoof);
    group.add(pit);

    // Distant twilight city skyscrapers & floating blimps + fireworks!
    const bldgMat = m(new THREE.MeshStandardMaterial({ color: '#1e293b', emissive: '#334155', emissiveIntensity: 0.35, roughness: 0.5 }));
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const dist = 420 + (i % 4) * 75;
      const h = 95 + (i % 5) * 42;
      const b = new THREE.Mesh(g(new THREE.BoxGeometry(24, h, 24)), bldgMat);
      b.position.set(center.x + Math.cos(a) * dist, -16 + h * 0.5, center.z + Math.sin(a) * dist);
      group.add(b);
    }

    addFloatingBlimps([
      [-12, 54, -45],
      [42, 62, -60],
      [140, 68, -190],
    ]);
    addFireworksCluster([
      [center.x - 160, 120, center.z - 220],
      [center.x + 190, 130, center.z - 160],
      [center.x + 120, 115, center.z + 175],
    ]);
  } else if (envType === 'mirage_solar_canyon') {
    // 2. SUN-DRENCHED RED MESA DESERT HIGHWAY (Images 4 & 8!)
    const floor = new THREE.Mesh(
      g(new THREE.CircleGeometry(1250, 48)),
      m(new THREE.MeshStandardMaterial({ color: '#d6955b', roughness: 0.92 }))
    );
    floor.rotation.x = -Math.PI * 0.5;
    floor.position.set(center.x, -20, center.z);
    floor.receiveShadow = true;
    group.add(floor);

    // Multi-tiered stepped Red-Rock Mesas & Sandstone Buttes (exact Image 4 & 8 silhouette!)
    const mesaMat1 = m(new THREE.MeshStandardMaterial({ color: '#b8532a', roughness: 0.88 }));
    const mesaMat2 = m(new THREE.MeshStandardMaterial({ color: '#d47342', roughness: 0.85 }));
    const cactusMat = m(new THREE.MeshStandardMaterial({ color: '#2e7d32', roughness: 0.82 }));
    const solarMat = m(new THREE.MeshPhysicalMaterial({ color: '#38bdf8', emissive: '#0284c7', emissiveIntensity: 0.35, metalness: 0.8, roughness: 0.12, clearcoat: 0.9 }));

    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const dist = 280 + (i % 4) * 90;
      const mx = center.x + Math.cos(a) * dist;
      const mz = center.z + Math.sin(a) * dist;
      const mesa = new THREE.Group();
      mesa.position.set(mx, -20, mz);
      const tier1 = new THREE.Mesh(g(new THREE.CylinderGeometry(42, 58, 34, 9)), mesaMat1);
      tier1.position.y = 17;
      const tier2 = new THREE.Mesh(g(new THREE.CylinderGeometry(28, 38, 32, 9)), mesaMat2);
      tier2.position.y = 48;
      const tier3 = new THREE.Mesh(g(new THREE.CylinderGeometry(18, 24, 24, 8)), mesaMat1);
      tier3.position.y = 74;
      mesa.scale.set(1 + (i % 3) * 0.45, 0.8 + (i % 4) * 0.35, 1 + (i % 2) * 0.4);
      mesa.add(tier1, tier2, tier3);
      group.add(mesa);
    }

    // Saguaro Cacti & Solar Collector Array Towers!
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2 + 0.15;
      const dist = 165 + (i % 5) * 45;
      const cx = center.x + Math.cos(a) * dist;
      const cz = center.z + Math.sin(a) * dist;
      if (i % 3 === 0) {
        // Towering solar reflector tower
        const mast = new THREE.Mesh(g(new THREE.CylinderGeometry(2.5, 4, 65, 8)), mesaMat1);
        mast.position.set(cx, 12, cz);
        const panel = new THREE.Mesh(g(new THREE.BoxGeometry(24, 14, 1.5)), solarMat);
        panel.position.set(cx, 48, cz);
        panel.lookAt(center.x, 90, center.z);
        group.add(mast, panel);
      } else {
        // Desert Saguaro Cactus
        const cac = new THREE.Group();
        cac.position.set(cx, -20, cz);
        const trunk = new THREE.Mesh(g(new THREE.CapsuleGeometry(1.4, 11, 6, 10)), cactusMat);
        trunk.position.y = 7;
        const armL = new THREE.Mesh(g(new THREE.CapsuleGeometry(1.0, 4.5, 6, 8)), cactusMat);
        armL.position.set(-2.6, 8.5, 0);
        armL.rotation.z = 0.6;
        const armR = new THREE.Mesh(g(new THREE.CapsuleGeometry(1.0, 4.0, 6, 8)), cactusMat);
        armR.position.set(2.5, 6.5, 0);
        armR.rotation.z = -0.6;
        cac.add(trunk, armL, armR);
        group.add(cac);
      }
    }
  } else if (envType === 'bio_dome_canopy') {
    // 3. MARIO CIRCUIT GRASSLANDS, FAIRYTALE ROYAL CASTLE, WATERFALL & GIANT MUSHROOMS (Images 3, 5, 10, 11!)
    const meadow = new THREE.Mesh(
      g(new THREE.CircleGeometry(1200, 48)),
      m(new THREE.MeshStandardMaterial({ color: '#45b83b', roughness: 0.9 }))
    );
    meadow.rotation.x = -Math.PI * 0.5;
    meadow.position.set(center.x, -18, center.z);
    meadow.receiveShadow = true;
    group.add(meadow);

    // Iconic smooth rolling green Mario-Kart hills around the horizon (Image 10!)
    const hillMat = m(new THREE.MeshStandardMaterial({ color: '#3ca332', roughness: 0.85 }));
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const dist = 340 + (i % 3) * 90;
      const hill = new THREE.Mesh(g(new THREE.SphereGeometry(85 + (i % 4) * 32, 24, 16)), hillMat);
      hill.scale.set(1.2, 1.35, 1.2);
      hill.position.set(center.x + Math.cos(a) * dist, -35, center.z + Math.sin(a) * dist);
      group.add(hill);
    }

    // GRAND WHITE-AND-PINK FAIRYTALE ROYAL CASTLE in the heart of the track (exact Image 3 & 5 centerpiece!)
    const castle = new THREE.Group();
    castle.position.set(center.x - 10, -16, center.z - 5);
    const whiteStone = m(new THREE.MeshPhysicalMaterial({ color: '#f8fafc', roughness: 0.42, clearcoat: 0.18 }));
    const pinkRoof = m(new THREE.MeshPhysicalMaterial({ color: '#e11d48', roughness: 0.3, clearcoat: 0.5 }));
    const goldTrim = m(new THREE.MeshPhysicalMaterial({ color: '#facc15', metalness: 0.8, roughness: 0.2 }));

    const keep = new THREE.Mesh(g(new THREE.BoxGeometry(46, 36, 38)), whiteStone);
    keep.position.y = 18;
    const centerTower = new THREE.Mesh(g(new THREE.CylinderGeometry(11, 12, 58, 20)), whiteStone);
    centerTower.position.y = 29;
    const centerSpire = new THREE.Mesh(g(new THREE.ConeGeometry(13.5, 26, 20)), pinkRoof);
    centerSpire.position.y = 70;
    const finial = new THREE.Mesh(g(new THREE.SphereGeometry(2.4, 12, 10)), goldTrim);
    finial.position.y = 83;
    castle.add(keep, centerTower, centerSpire, finial);

    const turretCoords: Array<[number, number, number]> = [
      [-23, 22, -19],
      [23, 22, -19],
      [-23, 22, 19],
      [23, 22, 19],
    ];
    for (const [tx, ty, tz] of turretCoords) {
      const tw = new THREE.Mesh(g(new THREE.CylinderGeometry(6.8, 7.6, 44, 16)), whiteStone);
      tw.position.set(tx, ty, tz);
      const rf = new THREE.Mesh(g(new THREE.ConeGeometry(8.6, 18, 16)), pinkRoof);
      rf.position.set(tx, ty + 30, tz);
      castle.add(tw, rf);
    }
    group.add(castle);

    // Towering Giant Red-and-White Spotted Mushrooms & Fluffy Round Trees (Images 3 & 11!)
    const trunkMat = m(new THREE.MeshStandardMaterial({ color: '#854d0e', roughness: 0.85 }));
    const leafMat = m(new THREE.MeshStandardMaterial({ color: '#22c55e', roughness: 0.72 }));
    const mushRed = m(new THREE.MeshPhysicalMaterial({ color: '#ef4444', roughness: 0.25, clearcoat: 0.7 }));
    const mushCream = m(new THREE.MeshStandardMaterial({ color: '#fef3c7', roughness: 0.65 }));

    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const dist = 175 + (i % 4) * 48;
      const tx = center.x + Math.cos(a) * dist;
      const tz = center.z + Math.sin(a) * dist;
      if (i % 3 === 0) {
        // Giant Spotted Mushroom Landmark!
        const stem = new THREE.Mesh(g(new THREE.CylinderGeometry(5.5, 7.5, 28, 16)), mushCream);
        stem.position.set(tx, -4, tz);
        const cap = new THREE.Mesh(g(new THREE.SphereGeometry(18, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.54)), mushRed);
        cap.position.set(tx, 10, tz);
        group.add(stem, cap);
      } else {
        // Fluffy round Mario tree!
        const tr = new THREE.Mesh(g(new THREE.CylinderGeometry(2.6, 3.6, 18, 10)), trunkMat);
        tr.position.set(tx, -9, tz);
        const cr = new THREE.Mesh(g(new THREE.SphereGeometry(11, 16, 14)), leafMat);
        cr.position.set(tx, 6, tz);
        group.add(tr, cr);
      }
    }

    // Translucent Rainbow Arc spanning the sunlit sky (Image 3!)
    const rbColors = ['#ef4444', '#f97316', '#facc15', '#22c55e', '#38bdf8', '#8b5cf6'];
    rbColors.forEach((col, idx) => {
      const arc = new THREE.Mesh(
        g(new THREE.TorusGeometry(195 - idx * 4.5, 2.2, 8, 48, Math.PI)),
        m(new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.36 }))
      );
      arc.position.set(center.x, -10, center.z - 60);
      group.add(arc);
    });
  } else if (envType === 'magma_foundry') {
    // 4. VOLCANIC CALDERA & INDUSTRIAL LAVA FORTRESS
    const lavaMat = m(new THREE.MeshBasicMaterial({ color: '#e64000' }));
    const lava = new THREE.Mesh(g(new THREE.CircleGeometry(1050, 40)), lavaMat);
    lava.rotation.x = -Math.PI * 0.5;
    lava.position.set(center.x, -34, center.z);
    group.add(lava);

    const basaltMat = m(new THREE.MeshStandardMaterial({ color: '#271c1b', roughness: 0.85, metalness: 0.2 }));
    const glowRingMat = m(new THREE.MeshStandardMaterial({ color: '#ff9100', emissive: '#ff5722', emissiveIntensity: 1.25 }));

    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const dist = 230 + (i % 3) * 85;
      const px = center.x + Math.cos(a) * dist;
      const pz = center.z + Math.sin(a) * dist;
      const spire = new THREE.Mesh(g(new THREE.ConeGeometry(28, 165, 7)), basaltMat);
      spire.position.set(px, 45, pz);
      const r = new THREE.Mesh(g(new THREE.TorusGeometry(16, 1.8, 10, 20)), glowRingMat);
      r.position.set(px, 38, pz);
      r.rotation.x = Math.PI * 0.5;
      group.add(spire, r);
    }
    anims.push((t) => {
      const p = 0.88 + Math.sin(t * 2.2) * 0.12;
      lavaMat.color.setRGB(0.92 * p, 0.24 * p, 0.02);
    });
  } else if (envType === 'cloudburst_spire') {
    // 5. SUNLIT FLOATING SKY ISLANDS, BILLOWING 3D CLOUDS & GIANT WINDMILLS!
    const cloudMat = m(new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.88 }));
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      const dist = 140 + (i % 5) * 85;
      const puff = new THREE.Mesh(g(new THREE.SphereGeometry(28 + (i % 3) * 14, 16, 12)), cloudMat);
      puff.scale.set(1.8, 0.72, 1.4);
      puff.position.set(center.x + Math.cos(a) * dist, -28 + (i % 4) * 12, center.z + Math.sin(a) * dist);
      group.add(puff);
    }

    const rockMat = m(new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.85 }));
    const grassTopMat = m(new THREE.MeshStandardMaterial({ color: '#4ade80', roughness: 0.85 }));
    const turbMat = m(new THREE.MeshPhysicalMaterial({ color: '#f8fafc', roughness: 0.25, clearcoat: 0.5 }));
    const rotors: THREE.Group[] = [];

    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const dist = 215 + (i % 3) * 65;
      const x = center.x + Math.cos(a) * dist;
      const y = 14 + (i % 4) * 18;
      const z = center.z + Math.sin(a) * dist;
      const isl = new THREE.Mesh(g(new THREE.ConeGeometry(36, 48, 8)), rockMat);
      isl.rotation.x = Math.PI;
      isl.position.set(x, y - 24, z);
      const cap = new THREE.Mesh(g(new THREE.CylinderGeometry(36, 34, 5, 12)), grassTopMat);
      cap.position.set(x, y + 1, z);
      const mast = new THREE.Mesh(g(new THREE.CylinderGeometry(1.6, 2.6, 58, 10)), turbMat);
      mast.position.set(x, y + 30, z);
      const rotor = new THREE.Group();
      rotor.position.set(x, y + 58, z);
      rotor.lookAt(center.x, y + 58, center.z);
      for (let b = 0; b < 3; b++) {
        const blade = new THREE.Mesh(g(new THREE.BoxGeometry(2.4, 34, 0.7)), turbMat);
        blade.rotation.z = (b / 3) * Math.PI * 2;
        blade.position.set(-Math.sin(blade.rotation.z) * 16, Math.cos(blade.rotation.z) * 16, 2);
        rotor.add(blade);
      }
      rotors.push(rotor);
      group.add(isl, cap, mast, rotor);
    }
    anims.push((_t, dt) => {
      for (const r of rotors) r.rotation.z += dt * 1.85;
    });
  } else if (envType === 'cryo_glacier_tube') {
    // 6. CRYSTAL GLACIER ALPINE PEAKS & SHIMMERING AURORA BOREALIS
    const snowFloor = new THREE.Mesh(
      g(new THREE.CircleGeometry(1100, 40)),
      m(new THREE.MeshStandardMaterial({ color: '#dbeafe', roughness: 0.8 }))
    );
    snowFloor.rotation.x = -Math.PI * 0.5;
    snowFloor.position.set(center.x, -42, center.z);
    group.add(snowFloor);

    const spireMat = m(
      new THREE.MeshPhysicalMaterial({ color: '#bae6fd', roughness: 0.14, clearcoat: 0.9, transparent: true, opacity: 0.86 })
    );
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const dist = 225 + (i % 4) * 60;
      const sp = new THREE.Mesh(g(new THREE.ConeGeometry(22, 130, 6)), spireMat);
      sp.position.set(center.x + Math.cos(a) * dist, 18 + (i % 3) * 16, center.z + Math.sin(a) * dist);
      sp.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.12;
      group.add(sp);
    }

    // Waving Translucent Aurora Curtains overhead
    const auroraMat = m(new THREE.MeshBasicMaterial({ color: '#34d399', transparent: true, opacity: 0.22, side: THREE.DoubleSide }));
    const aurora = new THREE.Mesh(g(new THREE.CylinderGeometry(360, 380, 95, 40, 1, true)), auroraMat);
    aurora.position.set(center.x, 165, center.z);
    group.add(aurora);
    anims.push((t, dt) => {
      aurora.rotation.y += dt * 0.06;
      auroraMat.opacity = 0.18 + Math.sin(t * 1.4) * 0.06;
    });
  } else if (envType === 'sunken_atlantis_trench') {
    // 7. CLASSICAL MARBLE UNDERWATER RUINS, CORAL REEFS & SWIMMING MANTA RAYS
    const seabed = new THREE.Mesh(
      g(new THREE.CircleGeometry(1050, 40)),
      m(new THREE.MeshStandardMaterial({ color: '#0d4f6b', roughness: 0.9 }))
    );
    seabed.rotation.x = -Math.PI * 0.5;
    seabed.position.set(center.x, -68, center.z);
    group.add(seabed);

    const marbleMat = m(new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.55 }));
    const mantaMat = m(new THREE.MeshStandardMaterial({ color: '#00ffd5', emissive: '#06b6d4', emissiveIntensity: 0.8, transparent: true, opacity: 0.85 }));

    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const dist = 210 + (i % 3) * 60;
      const col = new THREE.Mesh(g(new THREE.CylinderGeometry(5.5, 6.5, 95, 14)), marbleMat);
      col.position.set(center.x + Math.cos(a) * dist, -20, center.z + Math.sin(a) * dist);
      group.add(col);
    }

    const mantas: Array<{ mesh: THREE.Mesh; radius: number; speed: number; y: number; phase: number }> = [];
    for (let i = 0; i < 10; i++) {
      const msh = new THREE.Mesh(g(new THREE.ConeGeometry(13, 22, 3)), mantaMat);
      msh.scale.set(1.65, 1, 0.25);
      group.add(msh);
      mantas.push({ mesh: msh, radius: 135 + i * 24, speed: 0.22 + i * 0.03, y: 12 + (i % 4) * 18, phase: i * 1.1 });
    }
    anims.push((t) => {
      for (const mn of mantas) {
        const ang = t * mn.speed + mn.phase;
        mn.mesh.position.set(center.x + Math.cos(ang) * mn.radius, mn.y + Math.sin(t * 2 + mn.phase) * 8, center.z + Math.sin(ang) * mn.radius);
        mn.mesh.rotation.y = -ang;
        mn.mesh.rotation.x = Math.PI * 0.5;
      }
    });
  } else if (envType === 'orbital_ring_station') {
    // 8. COSMIC RAINBOW HIGHWAY & RINGED PLANET SPACE STATION (Images 2 & 7!)
    const planet = new THREE.Mesh(
      g(new THREE.SphereGeometry(250, 36, 28)),
      m(new THREE.MeshPhysicalMaterial({ color: '#2563eb', emissive: '#1e3a8a', emissiveIntensity: 0.45, roughness: 0.45, clearcoat: 0.4 }))
    );
    planet.position.set(center.x, -365, center.z - 220);
    const pRing = new THREE.Mesh(
      g(new THREE.RingGeometry(300, 440, 64)),
      m(new THREE.MeshBasicMaterial({ color: '#7dd3fc', transparent: true, opacity: 0.36, side: THREE.DoubleSide }))
    );
    pRing.position.copy(planet.position);
    pRing.rotation.set(Math.PI * 0.42, 0.28, 0);

    // Floating iridescent orbital station ring overhead
    const stationRing = new THREE.Mesh(
      g(new THREE.TorusGeometry(285, 3.2, 12, 72)),
      m(new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#f59e0b', emissiveIntensity: 0.85, metalness: 0.8 }))
    );
    stationRing.position.set(center.x, 120, center.z);
    stationRing.rotation.x = Math.PI * 0.48;
    group.add(planet, pRing, stationRing);
    anims.push((_t, dt) => {
      planet.rotation.y += dt * 0.035;
      pRing.rotation.z += dt * 0.015;
      stationRing.rotation.z -= dt * 0.04;
    });
  } else if (envType === 'clockwork_citadel') {
    // 9. GOLDEN SUNSET STEAMPUNK SKY-FORTRESS & INTERLOCKING BRASS GEARS
    const gearMat = m(
      new THREE.MeshPhysicalMaterial({ color: '#d97706', metalness: 0.88, roughness: 0.22, clearcoat: 0.5 })
    );
    const toothGeo = g(new THREE.BoxGeometry(10, 12, 8));
    const wheelGeo = g(new THREE.TorusGeometry(62, 7, 12, 32));
    const spokeGeo = g(new THREE.BoxGeometry(122, 6, 5));

    const gears: Array<{ grp: THREE.Group; speed: number }> = [];
    const positions: Array<[number, number, number, number, number]> = [
      [110, 45, -185, 0, 0.35],
      [225, 30, -80, 0.4, -0.45],
      [center.x - 160, 15, center.z - 60, 1.1, 0.3],
      [center.x + 120, -25, center.z + 180, -0.5, -0.32],
    ];
    for (const [x, y, z, ry, spd] of positions) {
      const grp = new THREE.Group();
      grp.position.set(x, y, z);
      grp.rotation.y = ry;
      grp.add(new THREE.Mesh(wheelGeo, gearMat));
      for (let s = 0; s < 3; s++) {
        const sp = new THREE.Mesh(spokeGeo, gearMat);
        sp.rotation.z = (s / 3) * Math.PI;
        grp.add(sp);
      }
      for (let t = 0; t < 16; t++) {
        const a = (t / 16) * Math.PI * 2;
        const tooth = new THREE.Mesh(toothGeo, gearMat);
        tooth.position.set(Math.cos(a) * 70, Math.sin(a) * 70, 0);
        tooth.rotation.z = a;
        grp.add(tooth);
      }
      group.add(grp);
      gears.push({ grp, speed: spd });
    }
    anims.push((_t, dt) => {
      for (const item of gears) item.grp.rotation.z += dt * item.speed;
    });
  } else if (envType === 'quantum_prism_grid') {
    // 10. FIREWORKS RAINBOW METROPOLIS OVER TWINKLING HARBOR CITY (EXACT IMAGE 6!)
    // Moonlit ocean bay below
    const bay = new THREE.Mesh(
      g(new THREE.CircleGeometry(1350, 48)),
      m(new THREE.MeshPhysicalMaterial({ color: '#0b2540', roughness: 0.22, metalness: 0.4, clearcoat: 0.8 }))
    );
    bay.rotation.x = -Math.PI * 0.5;
    bay.position.set(center.x, -120, center.z);
    group.add(bay);

    // Twinkling golden-lit harbor metropolis skyline spread across the ground far below!
    const cityGeo = g(new THREE.BoxGeometry(1, 1, 1));
    const darkTowerMat = m(new THREE.MeshStandardMaterial({ color: '#0f172a', emissive: '#f59e0b', emissiveIntensity: 0.42, roughness: 0.5 }));
    const warmLightMat = m(new THREE.MeshBasicMaterial({ color: '#fde68a' }));

    for (let i = 0; i < 90; i++) {
      const a = (i / 90) * Math.PI * 2;
      const dist = 80 + ((i * 53) % 420);
      const h = 16 + ((i * 29) % 58);
      const w = 10 + (i % 4) * 5;
      const bx = center.x + Math.cos(a) * dist;
      const bz = center.z + Math.sin(a) * dist;
      const bldg = new THREE.Mesh(cityGeo, darkTowerMat);
      bldg.scale.set(w, h, w);
      bldg.position.set(bx, -120 + h * 0.5, bz);
      const roofLight = new THREE.Mesh(cityGeo, warmLightMat);
      roofLight.scale.set(w * 0.75, 1.4, w * 0.75);
      roofLight.position.set(bx, -120 + h + 0.8, bz);
      group.add(bldg, roofLight);
    }

    // Iconic illuminated Harbor Lighthouse/Festival Tower & 8 Bursting Multi-Color Fireworks!
    addFireworksCluster([
      [center.x - 165, 95, center.z - 190],
      [center.x + 150, 110, center.z - 150],
      [center.x - 230, 70, center.z + 60],
      [center.x + 175, 85, center.z + 135],
      [center.x - 60, 125, center.z + 210],
      [center.x + 40, 115, center.z - 260],
      [center.x - 280, 90, center.z - 70],
      [center.x + 240, 95, center.z + 10],
    ]);
  }

  return {
    group,
    update: (time, dt) => {
      for (const fn of anims) fn(time, dt);
    },
    dispose: () => {
      sky.geometry.dispose();
      (sky.material as THREE.MeshBasicMaterial).map?.dispose();
      (sky.material as THREE.Material).dispose();
      for (const geo of geos) geo.dispose();
      for (const mat of mats) mat.dispose();
    },
  };
}
