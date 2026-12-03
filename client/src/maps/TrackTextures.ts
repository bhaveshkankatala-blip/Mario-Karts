import * as THREE from 'three';
import type { TrackSurface, TrackTheme } from '@shared/spline';

export interface TrackTextureSet {
  roadNormal: THREE.CanvasTexture;
  roadAntiGrav: THREE.CanvasTexture;
  roadBump: THREE.CanvasTexture;
  roadRoughness: THREE.CanvasTexture;
  shoulderTex: THREE.CanvasTexture;
  boostPad: THREE.CanvasTexture;
  antiGravStrip: THREE.CanvasTexture;
  finishLine: THREE.CanvasTexture;
  itemBox: THREE.CanvasTexture;
  marqueeTex: THREE.CanvasTexture;
  crowdTex: THREE.CanvasTexture;
  billboardTex: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

export function createTrackTextures(theme: TrackTheme, surface: TrackSurface): TrackTextureSet {
  const env = theme.environmentType;
  const isRainbow = env === 'orbital_ring_station' || env === 'quantum_prism_grid';
  const isDesertHighway = env === 'mirage_solar_canyon';
  const isGrassland = env === 'bio_dome_canopy' || env === 'neon_loopway' || env === 'cloudburst_spire';

  // 1. High-Res 1024x1024 Track-Specific Road Textures (Asphalt / Desert Highway / Rainbow Glass Tiles / Wet Ice / Caustic Sea)
  const makeRoadTex = (isAntiGrav: boolean) => {
    const [c, ctx] = makeCanvas(1024, 1024);

    if (isRainbow) {
      // Shimmering Rainbow Road Stained-Glass Mosaic Tiles (Images 2, 6, 7!)
      const rainbow = ['#ff3b5c', '#ff922b', '#ffe033', '#38d969', '#22d3ee', '#4c6ef5', '#d946ef'];
      const cols = 7;
      const rows = 8;
      const cw = 944 / cols;
      const rh = 1024 / rows;

      // Metallic gold outer border strips
      ctx.fillStyle = '#eab308';
      ctx.fillRect(0, 0, 1024, 1024);

      for (let col = 0; col < cols; col++) {
        const base = rainbow[col];
        for (let row = 0; row < rows; row++) {
          const x = 40 + col * cw;
          const y = row * rh;
          ctx.fillStyle = base;
          ctx.fillRect(x + 4, y + 4, cw - 8, rh - 8);

          // Inner iridescent stained-glass checker shimmer (Image 6!)
          const g = ctx.createLinearGradient(x, y, x + cw, y + rh);
          g.addColorStop(0, 'rgba(255,255,255,0.42)');
          g.addColorStop(0.5, 'rgba(255,255,255,0.06)');
          g.addColorStop(1, 'rgba(0,0,0,0.22)');
          ctx.fillStyle = g;
          ctx.fillRect(x + 6, y + 6, cw - 12, rh - 12);

          // Inner micro-checker sparkle squares
          const sq = 16;
          ctx.fillStyle = 'rgba(255,255,255,0.16)';
          for (let sy = 14; sy < rh - 20; sy += sq * 2) {
            for (let sx = 14; sx < cw - 20; sx += sq * 2) {
              ctx.fillRect(x + sx, y + sy, sq, sq);
            }
          }

          // Gold bevel divider lines
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 4;
          ctx.strokeRect(x + 2, y + 2, cw - 4, rh - 4);
        }
      }

      // Luminous golden edge border highlights
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(8, 0, 22, 1024);
      ctx.fillRect(994, 0, 22, 1024);
    } else {
      // Rich realistic racing asphalt / highway / ice / underwater base
      ctx.fillStyle = theme.roadPrimary;
      ctx.fillRect(0, 0, 1024, 1024);

      // Authentic multi-scale asphalt aggregate grain (Images 1, 3, 4, 9, 10!)
      for (let i = 0; i < 11000; i++) {
        const x = (i * 223 + (i % 19) * 53) % 1024;
        const y = (i * 617 + (i % 23) * 37) % 1024;
        const bright = i % 3 === 0;
        ctx.fillStyle = bright ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.11)';
        ctx.fillRect(x, y, i % 5 === 0 ? 4 : 2, i % 4 === 0 ? 6 : 3);
      }

      // Tire racing-line specular sheen / worn wheel tracks (Image 9 & 11!)
      const groove = ctx.createLinearGradient(0, 0, 1024, 0);
      groove.addColorStop(0.1, 'rgba(0,0,0,0)');
      groove.addColorStop(0.28, 'rgba(255,255,255,0.065)');
      groove.addColorStop(0.5, 'rgba(0,0,0,0.09)');
      groove.addColorStop(0.72, 'rgba(255,255,255,0.065)');
      groove.addColorStop(0.9, 'rgba(0,0,0,0)');
      ctx.fillStyle = groove;
      ctx.fillRect(0, 0, 1024, 1024);

      if (surface === 'ice') {
        // Mirror glacial ice reflections & crystal fracture lines
        const iceG = ctx.createLinearGradient(0, 0, 1024, 1024);
        iceG.addColorStop(0, 'rgba(186,230,253,0.34)');
        iceG.addColorStop(0.5, 'rgba(240,249,255,0.18)');
        iceG.addColorStop(1, 'rgba(56,189,248,0.3)');
        ctx.fillStyle = iceG;
        ctx.fillRect(0, 0, 1024, 1024);
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.lineWidth = 3;
        for (let i = 0; i < 18; i++) {
          ctx.beginPath();
          const sx = (i * 173) % 900 + 60;
          const sy = (i * 289) % 1024;
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx + 90, sy + 75);
          ctx.lineTo(sx + 40, sy + 160);
          ctx.stroke();
        }
      } else if (surface === 'water_tube') {
        // Sunlit underwater ocean caustics web!
        ctx.strokeStyle = 'rgba(103, 232, 249, 0.34)';
        ctx.lineWidth = 5;
        for (let y = 0; y < 1024; y += 96) {
          for (let x = 64; x < 960; x += 96) {
            ctx.beginPath();
            ctx.ellipse(x + ((y / 96) % 2) * 44, y + 48, 42, 26, 0.3, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
      } else if (isDesertHighway) {
        // Sun-baked sandy shoulder dust + weathered double-yellow highway lines (Image 4!)
        const sandL = ctx.createLinearGradient(0, 0, 150, 0);
        sandL.addColorStop(0, 'rgba(217, 145, 76, 0.72)');
        sandL.addColorStop(1, 'rgba(217, 145, 76, 0)');
        ctx.fillStyle = sandL;
        ctx.fillRect(0, 0, 150, 1024);
        const sandR = ctx.createLinearGradient(1024, 0, 874, 0);
        sandR.addColorStop(0, 'rgba(217, 145, 76, 0.72)');
        sandR.addColorStop(1, 'rgba(217, 145, 76, 0)');
        ctx.fillStyle = sandR;
        ctx.fillRect(874, 0, 150, 1024);

        // Twin painted highway yellow center stripes!
        ctx.fillStyle = '#facc15';
        ctx.fillRect(486, 0, 18, 1024);
        ctx.fillRect(520, 0, 18, 1024);

        // Subtle asphalt cracks
        ctx.strokeStyle = 'rgba(15,15,18,0.45)';
        ctx.lineWidth = 3;
        for (let i = 0; i < 14; i++) {
          const cx = 180 + ((i * 211) % 660);
          const cy = (i * 197) % 1024;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + 28, cy + 40);
          ctx.lineTo(cx - 12, cy + 85);
          ctx.stroke();
        }
      }

      // Vibrant Mario-Kart Painted Red/White (or Cyan/White AG) Apex Rumble Curbs!
      const curbPrimary = isAntiGrav ? '#00e5ff' : env === 'magma_foundry' ? '#f97316' : '#ef4444';
      const curbSecondary = '#f8fafc';
      for (let y = 0; y < 1024; y += 64) {
        ctx.fillStyle = (y / 64) % 2 === 0 ? curbPrimary : curbSecondary;
        ctx.fillRect(0, y, 48, 64);
        ctx.fillRect(976, y, 48, 64);
      }

      // Crisp inner white/amber lane shoulder lines (Images 1, 3, 10, 11!)
      ctx.fillStyle = isDesertHighway ? '#f8fafc' : isAntiGrav ? '#38bdf8' : '#fbbf24';
      ctx.fillRect(62, 0, 12, 1024);
      ctx.fillRect(950, 0, 12, 1024);

      if (!isDesertHighway) {
        // Dashed racing center line (Image 1, 3, 11!)
        ctx.fillStyle = isAntiGrav ? '#00f5ff' : 'rgba(248, 250, 252, 0.85)';
        for (let y = 32; y < 1024; y += 128) {
          ctx.fillRect(504, y, 16, 68);
        }
      }

      // Glowing cyan magnetic anti-grav chevrons & checker ribbons (Image 5!)
      if (isAntiGrav) {
        ctx.fillStyle = 'rgba(0, 245, 255, 0.55)';
        for (let y = 0; y < 1024; y += 64) {
          const shift = (y / 64) % 2 === 0 ? 0 : 20;
          ctx.fillRect(102 + shift, y + 6, 18, 24);
          ctx.fillRect(884 + shift, y + 6, 18, 24);
        }
        ctx.strokeStyle = 'rgba(0, 245, 255, 0.65)';
        ctx.lineWidth = 10;
        for (let y = 140; y < 1024; y += 256) {
          ctx.beginPath();
          ctx.moveTo(230, y + 50);
          ctx.lineTo(310, y);
          ctx.lineTo(390, y + 50);
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(634, y + 50);
          ctx.lineTo(714, y);
          ctx.lineTo(794, y + 50);
          ctx.stroke();
        }
      }
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 16;
    return tex;
  };

  // 2. Real PBR Bump Map & Specular Roughness Map (gives realistic asphalt & wet sheen Reflections like Image 9!)
  const [bumpC, bumpCtx] = makeCanvas(512, 512);
  bumpCtx.fillStyle = '#808080';
  bumpCtx.fillRect(0, 0, 512, 512);
  if (isRainbow) {
    // Beveled glass tile seams in bump map!
    bumpCtx.strokeStyle = '#202020';
    bumpCtx.lineWidth = 6;
    const cw = 472 / 7;
    for (let col = 0; col <= 7; col++) {
      bumpCtx.beginPath();
      bumpCtx.moveTo(20 + col * cw, 0);
      bumpCtx.lineTo(20 + col * cw, 512);
      bumpCtx.stroke();
    }
    for (let row = 0; row <= 8; row++) {
      bumpCtx.beginPath();
      bumpCtx.moveTo(20, row * 64);
      bumpCtx.lineTo(492, row * 64);
      bumpCtx.stroke();
    }
  } else {
    for (let i = 0; i < 9000; i++) {
      const x = (i * 197) % 512;
      const y = (i * 353) % 512;
      const v = i % 2 === 0 ? 155 : 100;
      bumpCtx.fillStyle = `rgb(${v},${v},${v})`;
      bumpCtx.fillRect(x, y, 2, 3);
    }
    // Rumble curb ridges
    for (let y = 0; y < 512; y += 16) {
      bumpCtx.fillStyle = y % 32 === 0 ? '#dcdcdc' : '#555555';
      bumpCtx.fillRect(0, y, 24, 16);
      bumpCtx.fillRect(488, y, 24, 16);
    }
  }
  const roadBump = new THREE.CanvasTexture(bumpC);
  roadBump.wrapS = THREE.RepeatWrapping;
  roadBump.wrapT = THREE.RepeatWrapping;

  const [roughC, roughCtx] = makeCanvas(512, 512);
  // Darker roughness = shinier wet specular reflection (Image 9 & Rainbow Road glass!)
  const baseRough = isRainbow || surface === 'ice' ? 46 : env === 'neon_loopway' ? 105 : 148;
  roughCtx.fillStyle = `rgb(${baseRough},${baseRough},${baseRough})`;
  roughCtx.fillRect(0, 0, 512, 512);
  // Subtle wet tire-track glossy puddles/streaks for realistic light reflections!
  for (let i = 0; i < 45; i++) {
    const x = 64 + ((i * 89) % 384);
    const y = (i * 113) % 512;
    const g = roughCtx.createRadialGradient(x, y, 4, x, y, 48);
    g.addColorStop(0, 'rgba(30,30,30,0.55)');
    g.addColorStop(1, 'rgba(30,30,30,0)');
    roughCtx.fillStyle = g;
    roughCtx.fillRect(x - 50, y - 50, 100, 100);
  }
  const roadRoughness = new THREE.CanvasTexture(roughC);
  roadRoughness.wrapS = THREE.RepeatWrapping;
  roadRoughness.wrapT = THREE.RepeatWrapping;

  // 3. Lush Sculpted Trackside Terrain Shoulder Texture (Checkered Mario Kart Grass / Red Mesa Sand / Snow / Basalt!)
  const [shC, shCtx] = makeCanvas(512, 512);
  if (isGrassland) {
    // Iconic vibrant checkered emerald grass + warm sandy trackside runoff verge (Images 3, 5, 10, 11, 12!)
    const sq = 64;
    for (let y = 0; y < 512; y += sq) {
      for (let x = 0; x < 512; x += sq) {
        const light = (x / sq + y / sq) % 2 === 0;
        shCtx.fillStyle = light ? '#4cd137' : '#38ad2c';
        shCtx.fillRect(x, y, sq, sq);
      }
    }
    // Warm golden sand run-off shoulder hugging road edge (inner U = 0)
    const sandEdge = shCtx.createLinearGradient(0, 0, 128, 0);
    sandEdge.addColorStop(0, '#eab676');
    sandEdge.addColorStop(0.65, '#dfa461');
    sandEdge.addColorStop(1, 'rgba(223,164,97,0)');
    shCtx.fillStyle = sandEdge;
    shCtx.fillRect(0, 0, 128, 512);
  } else if (isDesertHighway) {
    shCtx.fillStyle = '#c97846';
    shCtx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 32) {
      shCtx.fillStyle = y % 64 === 0 ? 'rgba(180,83,9,0.28)' : 'rgba(253,224,71,0.12)';
      shCtx.fillRect(0, y, 512, 18);
    }
  } else if (surface === 'ice') {
    shCtx.fillStyle = '#e0f2fe';
    shCtx.fillRect(0, 0, 512, 512);
    shCtx.fillStyle = 'rgba(125,211,252,0.35)';
    for (let y = 0; y < 512; y += 48) shCtx.fillRect(0, y, 512, 16);
  } else if (env === 'magma_foundry') {
    shCtx.fillStyle = '#291c1c';
    shCtx.fillRect(0, 0, 512, 512);
    shCtx.strokeStyle = '#ff5722';
    shCtx.lineWidth = 4;
    for (let i = 0; i < 14; i++) {
      shCtx.beginPath();
      shCtx.moveTo(0, i * 40);
      shCtx.lineTo(256, i * 40 + 20);
      shCtx.lineTo(512, i * 40 - 12);
      shCtx.stroke();
    }
  } else if (isRainbow) {
    // Gleaming metallic gold galactic veranda rail deck
    const g = shCtx.createLinearGradient(0, 0, 512, 0);
    g.addColorStop(0, '#fde047');
    g.addColorStop(0.5, '#f59e0b');
    g.addColorStop(1, '#b45309');
    shCtx.fillStyle = g;
    shCtx.fillRect(0, 0, 512, 512);
  } else {
    shCtx.fillStyle = '#334155';
    shCtx.fillRect(0, 0, 512, 512);
    shCtx.strokeStyle = theme.railPrimary;
    shCtx.lineWidth = 5;
    for (let y = 0; y < 512; y += 64) {
      shCtx.beginPath();
      shCtx.moveTo(0, y);
      shCtx.lineTo(512, y);
      shCtx.stroke();
    }
  }
  const shoulderTex = new THREE.CanvasTexture(shC);
  shoulderTex.wrapS = THREE.RepeatWrapping;
  shoulderTex.wrapT = THREE.RepeatWrapping;
  shoulderTex.colorSpace = THREE.SRGBColorSpace;
  shoulderTex.anisotropy = 16;

  // 4. Vibrant Rainbow-Neon Directional Speed Boost Chevron Pad
  const [bc, bctx] = makeCanvas(256, 512);
  bctx.fillStyle = '#091229';
  bctx.fillRect(0, 0, 256, 512);
  const grad = bctx.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0, '#00f5ff');
  grad.addColorStop(0.5, '#facc15');
  grad.addColorStop(1, '#ff2bd6');
  bctx.strokeStyle = grad;
  bctx.lineWidth = 28;
  bctx.lineCap = 'round';
  bctx.lineJoin = 'round';
  bctx.shadowColor = '#facc15';
  bctx.shadowBlur = 22;
  for (let y = 80; y <= 460; y += 120) {
    bctx.beginPath();
    bctx.moveTo(32, y + 52);
    bctx.lineTo(128, y - 36);
    bctx.lineTo(224, y + 52);
    bctx.stroke();
  }
  const boostPad = new THREE.CanvasTexture(bc);
  boostPad.wrapS = THREE.RepeatWrapping;
  boostPad.wrapT = THREE.RepeatWrapping;
  boostPad.colorSpace = THREE.SRGBColorSpace;

  // 5. Anti-Gravity Transition Strip (Glowing Blue/Cyan Chevrons!)
  const [ac, actx] = makeCanvas(512, 128);
  const agGrad = actx.createLinearGradient(0, 0, 512, 0);
  agGrad.addColorStop(0, '#00f5ff');
  agGrad.addColorStop(0.5, '#3b82f6');
  agGrad.addColorStop(1, '#00f5ff');
  actx.fillStyle = agGrad;
  actx.fillRect(0, 0, 512, 128);
  actx.fillStyle = 'rgba(255,255,255,0.9)';
  for (let x = 0; x < 512; x += 64) {
    actx.beginPath();
    actx.moveTo(x, 128);
    actx.lineTo(x + 32, 0);
    actx.lineTo(x + 48, 0);
    actx.lineTo(x + 16, 128);
    actx.closePath();
    actx.fill();
  }
  const antiGravStrip = new THREE.CanvasTexture(ac);
  antiGravStrip.colorSpace = THREE.SRGBColorSpace;

  // 6. Crisp Finish Line Checkerboard + Starting Grid Markings
  const [fc, fctx] = makeCanvas(512, 128);
  const sq = 32;
  for (let y = 0; y < 128; y += sq) {
    for (let x = 0; x < 512; x += sq) {
      const white = (x / sq + y / sq) % 2 === 0;
      fctx.fillStyle = white ? '#ffffff' : '#111827';
      fctx.fillRect(x, y, sq, sq);
    }
  }
  fctx.fillStyle = '#ef4444';
  fctx.fillRect(0, 0, 512, 8);
  fctx.fillStyle = '#ef4444';
  fctx.fillRect(0, 120, 512, 8);
  const finishLine = new THREE.CanvasTexture(fc);
  finishLine.colorSpace = THREE.SRGBColorSpace;

  // 7. Rainbow Holographic `?` Item Cube
  const [ic, ictx] = makeCanvas(256, 256);
  const ibg = ictx.createLinearGradient(0, 0, 256, 256);
  ibg.addColorStop(0, 'rgba(0, 245, 255, 0.85)');
  ibg.addColorStop(0.5, 'rgba(168, 85, 247, 0.85)');
  ibg.addColorStop(1, 'rgba(255, 43, 214, 0.88)');
  ictx.fillStyle = ibg;
  ictx.fillRect(0, 0, 256, 256);
  ictx.strokeStyle = '#ffffff';
  ictx.lineWidth = 16;
  ictx.strokeRect(10, 10, 236, 236);
  ictx.font = '900 168px Orbitron, sans-serif';
  ictx.textAlign = 'center';
  ictx.textBaseline = 'middle';
  ictx.shadowColor = '#ffffff';
  ictx.shadowBlur = 18;
  ictx.fillStyle = '#ffffff';
  ictx.fillText('?', 128, 138);
  const itemBox = new THREE.CanvasTexture(ic);
  itemBox.colorSpace = THREE.SRGBColorSpace;

  // 8. Grand Start Gantry LED Marquee Sign ("HYPERDRIFT AG" — styled after Images 1 & 2!)
  const [mc, mctx] = makeCanvas(1024, 256);
  if (isRainbow) {
    mctx.fillStyle = '#0f172a';
    mctx.fillRect(0, 0, 1024, 256);
    mctx.strokeStyle = '#facc15';
    mctx.lineWidth = 18;
    mctx.strokeRect(12, 12, 1000, 232);
    const word = 'HYPERDRIFT AG';
    const colors = ['#ff3b5c', '#ff922b', '#ffe033', '#38d969', '#22d3ee', '#60a5fa', '#e879f9'];
    mctx.font = '900 104px Orbitron, Arial Black, sans-serif';
    mctx.textAlign = 'center';
    mctx.textBaseline = 'middle';
    const startX = 95;
    const step = 70;
    for (let i = 0; i < word.length; i++) {
      mctx.fillStyle = colors[i % colors.length];
      mctx.fillText(word[i], startX + i * step, 134);
    }
  } else {
    // Vibrant glowing green/lime stadium LED marquee just like Mario Kart Stadium (Image 1)!
    const mg = mctx.createLinearGradient(0, 0, 0, 256);
    mg.addColorStop(0, '#4ade80');
    mg.addColorStop(0.5, '#22c55e');
    mg.addColorStop(1, '#15803d');
    mctx.fillStyle = mg;
    mctx.fillRect(0, 0, 1024, 256);
    mctx.strokeStyle = '#fde047';
    mctx.lineWidth = 14;
    mctx.strokeRect(12, 12, 1000, 232);
    mctx.fillStyle = '#052e16';
    mctx.font = '900 106px Orbitron, Arial Black, sans-serif';
    mctx.textAlign = 'center';
    mctx.textBaseline = 'middle';
    mctx.fillText('HYPERDRIFT AG', 512, 134);
  }
  const marqueeTex = new THREE.CanvasTexture(mc);
  marqueeTex.colorSpace = THREE.SRGBColorSpace;

  // 9. Packed Colorful Stadium Crowd Grandstand Texture (Image 11 & 12!)
  const [cc, cctx] = makeCanvas(512, 256);
  cctx.fillStyle = '#1e293b';
  cctx.fillRect(0, 0, 512, 256);
  const crowdColors = ['#ef4444', '#3b82f6', '#facc15', '#22c55e', '#f472b6', '#ffffff', '#fb923c', '#38bdf8'];
  for (let row = 0; row < 10; row++) {
    cctx.fillStyle = 'rgba(15,23,42,0.6)';
    cctx.fillRect(0, row * 26 + 18, 512, 8);
    for (let col = 0; col < 32; col++) {
      cctx.fillStyle = crowdColors[(row * 7 + col * 13) % crowdColors.length];
      cctx.beginPath();
      cctx.arc(col * 16 + 8, row * 26 + 12, 5.5, 0, Math.PI * 2);
      cctx.fill();
    }
  }
  const crowdTex = new THREE.CanvasTexture(cc);
  crowdTex.wrapS = THREE.RepeatWrapping;
  crowdTex.colorSpace = THREE.SRGBColorSpace;

  // 10. Vibrant Racing Sponsor Billboard Texture (Image 1, 9, 11!)
  const [bbc, bbctx] = makeCanvas(512, 256);
  const bg = bbctx.createLinearGradient(0, 0, 512, 256);
  bg.addColorStop(0, '#dc2626');
  bg.addColorStop(0.5, '#f97316');
  bg.addColorStop(1, '#eab308');
  bbctx.fillStyle = bg;
  bbctx.fillRect(0, 0, 512, 256);
  bbctx.strokeStyle = '#ffffff';
  bbctx.lineWidth = 14;
  bbctx.strokeRect(10, 10, 492, 236);
  bbctx.fillStyle = '#ffffff';
  bbctx.font = '900 68px Orbitron, sans-serif';
  bbctx.textAlign = 'center';
  bbctx.textBaseline = 'middle';
  bbctx.fillText('TURBO CUP', 256, 106);
  bbctx.font = '800 34px Orbitron, sans-serif';
  bbctx.fillStyle = '#fef08a';
  bbctx.fillText('GRAND PRIX CIRCUIT', 256, 178);
  const billboardTex = new THREE.CanvasTexture(bbc);
  billboardTex.colorSpace = THREE.SRGBColorSpace;

  const roadNormal = makeRoadTex(false);
  const roadAntiGrav = makeRoadTex(true);

  return {
    roadNormal,
    roadAntiGrav,
    roadBump,
    roadRoughness,
    shoulderTex,
    boostPad,
    antiGravStrip,
    finishLine,
    itemBox,
    marqueeTex,
    crowdTex,
    billboardTex,
    dispose: () => {
      roadNormal.dispose();
      roadAntiGrav.dispose();
      roadBump.dispose();
      roadRoughness.dispose();
      shoulderTex.dispose();
      boostPad.dispose();
      antiGravStrip.dispose();
      finishLine.dispose();
      itemBox.dispose();
      marqueeTex.dispose();
      crowdTex.dispose();
      billboardTex.dispose();
    },
  };
}
