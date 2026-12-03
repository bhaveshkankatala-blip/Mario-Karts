import * as THREE from 'three';

const cachedCheckered: { tex: THREE.CanvasTexture | null } = { tex: null };
const cachedTread: { tex: THREE.CanvasTexture | null } = { tex: null };

export function getCheckeredBadgeTexture(): THREE.CanvasTexture {
  if (cachedCheckered.tex) return cachedCheckered.tex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  // Crisp white racing roundel
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(128, 128, 118, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#111827';
  ctx.stroke();

  // Crossed checkered flags inside
  const drawFlag = (cx: number, cy: number, angle: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    // Pole
    ctx.fillStyle = '#334155';
    ctx.fillRect(-4, -55, 8, 115);
    // Flag checkerboard
    const cols = 4;
    const rows = 3;
    const cell = 14;
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        ctx.fillStyle = (r + col) % 2 === 0 ? '#0f172a' : '#f8fafc';
        ctx.fillRect(4 + col * cell, -52 + r * cell, cell, cell);
      }
    }
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.strokeRect(4, -52, cols * cell, rows * cell);
    ctx.restore();
  };

  drawFlag(128, 132, -0.45);
  drawFlag(128, 132, 0.45);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedCheckered.tex = tex;
  return tex;
}

export function getTireTreadTexture(): THREE.CanvasTexture {
  if (cachedTread.tex) return cachedTread.tex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#181a20';
  ctx.fillRect(0, 0, 256, 256);

  // Chunky chevron rubber treads
  ctx.strokeStyle = '#090a0d';
  ctx.lineWidth = 12;
  for (let y = -32; y < 288; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y + 18);
    ctx.lineTo(128, y);
    ctx.lineTo(256, y + 18);
    ctx.stroke();
  }
  ctx.fillStyle = '#262933';
  for (let y = 8; y < 256; y += 32) {
    ctx.fillRect(114, y, 28, 12);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedTread.tex = tex;
  return tex;
}

export function createTireSidewallTexture(rimColor: string, label = 'HYPER TURBO'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#181a20';
  ctx.fillRect(0, 0, 256, 256);

  // Outer rubber sidewall ring
  ctx.beginPath();
  ctx.arc(128, 128, 122, 0, Math.PI * 2);
  ctx.fillStyle = '#1c1f26';
  ctx.fill();

  // Subtle molded sidewall grooves
  ctx.strokeStyle = '#2c303a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(128, 128, 108, 0, Math.PI * 2);
  ctx.stroke();

  // Crisp arcade sidewall lettering ("HYPER TURBO")
  ctx.save();
  ctx.translate(128, 128);
  ctx.fillStyle = '#facc15';
  ctx.font = '900 18px Orbitron, sans-serif';
  ctx.textAlign = 'center';
  for (let i = 0; i < 2; i++) {
    ctx.rotate(Math.PI);
    ctx.fillText(label, 0, -90);
  }
  ctx.restore();

  // Painted sporty wheel rim ring
  ctx.beginPath();
  ctx.arc(128, 128, 72, 0, Math.PI * 2);
  ctx.fillStyle = rimColor;
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();

  // Inner metallic hub + 5 lug bolts
  ctx.beginPath();
  ctx.arc(128, 128, 36, 0, Math.PI * 2);
  ctx.fillStyle = '#1e293b';
  ctx.fill();
  ctx.fillStyle = '#e2e8f0';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(128 + Math.cos(a) * 20, 128 + Math.sin(a) * 20, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createKartLiveryTexture(
  primaryHex: string,
  accentHex: string,
  kartNumber: number
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle clearcoat sheen gradient
  const sheen = ctx.createLinearGradient(0, 0, 512, 512);
  sheen.addColorStop(0, 'rgba(255,255,255,0.16)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0.0)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.18)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, 512, 512);

  // Bold dual center racing stripes
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(214, 0, 32, 512);
  ctx.fillRect(266, 0, 32, 512);
  ctx.fillStyle = accentHex;
  ctx.fillRect(246, 0, 20, 512);

  // Side accent slashes
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 220, 140, 26);
  ctx.fillRect(372, 220, 140, 26);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 252, 140, 10);
  ctx.fillRect(372, 252, 140, 10);

  // Racing number roundel on hood
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(256, 150, 56, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#0f172a';
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.font = '900 54px Orbitron, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(kartNumber).padStart(2, '0'), 256, 154);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
