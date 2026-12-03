import {
  Vec3,
  v3,
  v3Add,
  v3Sub,
  v3Scale,
  v3Dot,
  v3Cross,
  v3Len,
  v3Norm,
  v3Lerp,
  wrapS,
  lerp,
} from './math.js';
import type { TrackId, TrackDifficulty } from './types.js';

export type TrackSurface = 'normal' | 'ice' | 'quicksand_edges' | 'water_tube' | 'holo_grid';

export interface TrackControlNode {
  pos: [number, number, number];
  up?: [number, number, number];
  width?: number;
  antiGrav?: boolean;
  surface?: TrackSurface;
  hasRails?: boolean;
  gravityScale?: number;
}

export interface BoostPadDef {
  sFraction: number; // 0..1 along spline
  lat: number; // meters from center
  width: number;
  length: number;
  overheatCycle?: number; // Mirage Solar Canyon overheating flare pads
}

export interface ItemBoxRowDef {
  sFraction: number;
  count: number;
  spread: number; // lateral spread across track
  yOff?: number;
}

export type TrackGimmickType =
  | 'split_boost_rail' // Neon Loopway: upper glowing speed rail
  | 'solar_flare' // Mirage Solar Canyon: periodic overheating boost / flare
  | 'bounce_mushroom' // Bio-Dome Canopy: launches kart upward onto shortcut
  | 'slag_geyser' // Magma Foundry: timed lava geyser hazard
  | 'crosswind_zone' // Cloudburst Spire: periodic crosswind gusts pushing light karts
  | 'falling_icicle' // Cryo Glacier Tube: periodic falling crystal barrier
  | 'water_current' // Sunken Atlantis Trench: alternating accel/drag currents
  | 'blast_door' // Orbital Ring Station: sliding lane blocker door
  | 'pendulum_blade' // Clockwork Citadel: swinging pendulum hazard
  | 'holo_tile_gap' // Quantum Prism Grid: disappearing blinking holo tiles
  | 'phase_portal'; // Quantum Prism Grid: teleports kart forward & gives burst

export interface TrackGimmickDef {
  id: string;
  type: TrackGimmickType;
  sFraction: number;
  sEndFraction?: number;
  lat: number;
  width: number;
  length?: number;
  period?: number; // cycle seconds
  phaseOffset?: number;
  strength?: number;
  targetSFraction?: number; // for phase_portal
}

export interface TrackTheme {
  skyTop: string;
  skyBottom: string;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  ambientColor: string;
  sunColor: string;
  roadPrimary: string;
  roadGrid: string;
  railPrimary: string;
  railSecondary: string;
  antiGravGlow: string;
  accentColor: string;
  environmentType: TrackId;
}

export interface TrackDefinition {
  id: TrackId;
  index: number;
  name: string;
  subtitle: string;
  themeSummary: string;
  gimmickSummary: string;
  difficulty: TrackDifficulty;
  defaultLaps: number;
  theme: TrackTheme;
  nodes: TrackControlNode[];
  boostPads: BoostPadDef[];
  itemBoxRows: ItemBoxRowDef[];
  gimmicks: TrackGimmickDef[];
}

export interface SplineFrame {
  s: number;
  pos: Vec3;
  tangent: Vec3; // forward
  normal: Vec3; // up (surface normal)
  right: Vec3; // track right
  width: number;
  antiGrav: boolean;
  surface: TrackSurface;
  hasRails: boolean;
  gravityScale: number;
}

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

function catmullRomVec3(p0: Vec3, p1: Vec3, p2: Vec3, p3: Vec3, t: number): Vec3 {
  return {
    x: catmullRom(p0.x, p1.x, p2.x, p3.x, t),
    y: catmullRom(p0.y, p1.y, p2.y, p3.y, t),
    z: catmullRom(p0.z, p1.z, p2.z, p3.z, t),
  };
}

export class TrackSpline {
  public readonly def: TrackDefinition;
  public readonly frames: SplineFrame[];
  public readonly totalLength: number;
  public readonly sampleCount: number;

  constructor(def: TrackDefinition, sampleCount = 500) {
    this.def = def;
    this.sampleCount = sampleCount;
    const nodes = def.nodes;
    const n = nodes.length;

    const rawPositions: Vec3[] = nodes.map((nd) => v3(nd.pos[0], nd.pos[1], nd.pos[2]));
    const rawUps: Vec3[] = nodes.map((nd) =>
      nd.up ? v3Norm(v3(nd.up[0], nd.up[1], nd.up[2])) : v3(0, 1, 0)
    );

    const evalPos = (u: number): Vec3 => {
      const scaled = (((u % 1) + 1) % 1) * n;
      const i1 = Math.floor(scaled) % n;
      const t = scaled - Math.floor(scaled);
      const i0 = (i1 - 1 + n) % n;
      const i2 = (i1 + 1) % n;
      const i3 = (i1 + 2) % n;
      return catmullRomVec3(rawPositions[i0], rawPositions[i1], rawPositions[i2], rawPositions[i3], t);
    };

    const evalUp = (u: number): Vec3 => {
      const scaled = (((u % 1) + 1) % 1) * n;
      const i1 = Math.floor(scaled) % n;
      const t = scaled - Math.floor(scaled);
      const i0 = (i1 - 1 + n) % n;
      const i2 = (i1 + 1) % n;
      const i3 = (i1 + 2) % n;
      return v3Norm(catmullRomVec3(rawUps[i0], rawUps[i1], rawUps[i2], rawUps[i3], t));
    };

    // High-resolution arc-length table for uniform arc-length parameterization
    const denseN = sampleCount * 4;
    const denseU: number[] = [];
    const denseS: number[] = [];
    let accum = 0;
    let prevP = evalPos(0);
    denseU.push(0);
    denseS.push(0);
    for (let i = 1; i <= denseN; i++) {
      const u = i / denseN;
      const p = evalPos(u);
      accum += v3Len(v3Sub(p, prevP));
      denseU.push(u);
      denseS.push(accum);
      prevP = p;
    }
    this.totalLength = accum;

    const uAtArcLength = (targetS: number): number => {
      const s = wrapS(targetS, this.totalLength);
      let lo = 0;
      let hi = denseN;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (denseS[mid] < s) lo = mid + 1;
        else hi = mid;
      }
      if (lo === 0) return 0;
      const s0 = denseS[lo - 1];
      const s1 = denseS[lo];
      const frac = s1 > s0 ? (s - s0) / (s1 - s0) : 0;
      return lerp(denseU[lo - 1], denseU[lo], frac);
    };

    // Build uniform arc-length frames
    this.frames = [];
    let prevNormal: Vec3 | null = null;

    for (let i = 0; i < sampleCount; i++) {
      const s = (i / sampleCount) * this.totalLength;
      const u = uAtArcLength(s);
      const pos = evalPos(u);
      const eps = 1 / denseN;
      const pAhead = evalPos(u + eps);
      const pBehind = evalPos(u - eps);
      const tangent = v3Norm(v3Sub(pAhead, pBehind));

      let upHint = evalUp(u);
      // Project upHint orthogonal to tangent
      const proj = v3Sub(upHint, v3Scale(tangent, v3Dot(upHint, tangent)));
      let normal: Vec3;
      if (v3Len(proj) < 0.05) {
        // Fallback smoothly from previous normal if tangent nearly aligns with upHint
        const fallback = prevNormal ?? v3(0, 1, 0);
        const fProj = v3Sub(fallback, v3Scale(tangent, v3Dot(fallback, tangent)));
        normal = v3Len(fProj) > 1e-4 ? v3Norm(fProj) : v3(0, 1, 0);
      } else {
        normal = v3Norm(proj);
      }

      // Guard against sudden 180-deg flip
      if (prevNormal && v3Dot(normal, prevNormal) < -0.5) {
        normal = v3Scale(normal, -1);
      }
      prevNormal = normal;

      const right = v3Norm(v3Cross(tangent, normal));
      normal = v3Norm(v3Cross(right, tangent));

      // Node attributes interpolation
      const scaled = (((u % 1) + 1) % 1) * n;
      const idx0 = Math.floor(scaled) % n;
      const idx1 = (idx0 + 1) % n;
      const frac = scaled - Math.floor(scaled);
      const n0 = nodes[idx0];
      const n1 = nodes[idx1];

      const width = lerp(n0.width ?? 24, n1.width ?? 24, frac);
      const antiGrav = frac < 0.5 ? !!n0.antiGrav : !!n1.antiGrav;
      const surface: TrackSurface = (frac < 0.5 ? n0.surface : n1.surface) ?? 'normal';
      const hasRails = frac < 0.5 ? n0.hasRails !== false : n1.hasRails !== false;
      const gravityScale = lerp(n0.gravityScale ?? 1.0, n1.gravityScale ?? 1.0, frac);

      this.frames.push({
        s,
        pos,
        tangent,
        normal,
        right,
        width,
        antiGrav,
        surface,
        hasRails,
        gravityScale,
      });
    }
  }

  public sampleAtS(rawS: number): SplineFrame {
    const s = wrapS(rawS, this.totalLength);
    const fIdx = (s / this.totalLength) * this.sampleCount;
    const i0 = Math.floor(fIdx) % this.sampleCount;
    const i1 = (i0 + 1) % this.sampleCount;
    const t = fIdx - Math.floor(fIdx);
    const a = this.frames[i0];
    const b = this.frames[i1];

    const pos = v3Lerp(a.pos, b.pos, t);
    const tangent = v3Norm(v3Lerp(a.tangent, b.tangent, t));
    const normalRaw = v3Lerp(a.normal, b.normal, t);
    const normalProj = v3Sub(normalRaw, v3Scale(tangent, v3Dot(normalRaw, tangent)));
    const normal = v3Len(normalProj) > 1e-4 ? v3Norm(normalProj) : a.normal;
    const right = v3Norm(v3Cross(tangent, normal));

    return {
      s,
      pos,
      tangent,
      normal: v3Norm(v3Cross(right, tangent)),
      right,
      width: lerp(a.width, b.width, t),
      antiGrav: t < 0.5 ? a.antiGrav : b.antiGrav,
      surface: t < 0.5 ? a.surface : b.surface,
      hasRails: t < 0.5 ? a.hasRails : b.hasRails,
      gravityScale: lerp(a.gravityScale, b.gravityScale, t),
    };
  }

  public toWorldPosition(s: number, lat: number, yOff: number): Vec3 {
    const f = this.sampleAtS(s);
    return v3Add(v3Add(f.pos, v3Scale(f.right, lat)), v3Scale(f.normal, yOff));
  }
}
