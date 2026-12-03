import { TrackSpline } from '../../shared/spline.js';
import { getKartDef } from '../../shared/kartData.js';
import {
  clamp,
  composeKartQuaternion,
  deltaS,
  v3Add,
  v3Scale,
  wrapS,
} from '../../shared/math.js';
import {
  SPEED_CLASS_MULTIPLIER,
  type ActiveWeaponEntity,
  type RacerState,
  type SpeedClass,
} from '../../shared/types.js';

export interface BotBrain {
  id: string;
  skill: number; // 0.88 .. 1.06
  targetLat: number;
  laneTimer: number;
  driftTimer: number;
  driftDir: number;
  boostTimer: number;
  boostStrength: number;
  fireCooldown: number;
  maxSReachedThisLap: number;
  yOff: number;
  vy: number;
}

export const BOT_NAMES = [
  'NOVA-X',
  'VEX-09',
  'KAIRO',
  'LYRA-7',
  'ORION',
  'ECHO-V',
  'ZED-99',
  'PULSE',
  'BLITZ',
  'FLUX-A',
];

export function createBotBrain(id: string, index: number): BotBrain {
  return {
    id,
    skill: 0.9 + ((index * 37) % 15) * 0.011,
    targetLat: ((index % 3) - 1) * 4.2,
    laneTimer: 1.5 + (index % 4) * 0.6,
    driftTimer: 0,
    driftDir: 0,
    boostTimer: 0,
    boostStrength: 1.0,
    fireCooldown: 2.5 + (index % 3),
    maxSReachedThisLap: 0,
    yOff: 0,
    vy: 0,
  };
}

export function stepBotRacer(params: {
  racer: RacerState;
  brain: BotBrain;
  spline: TrackSpline;
  dt: number;
  raceTime: number;
  speedClass: SpeedClass;
  totalLaps: number;
  leaderProgress: number;
  activeWeapons: ActiveWeaponEntity[];
  onUseWeapon: (botId: string, backward: boolean) => void;
  onFinish: (botId: string) => void;
}) {
  const { racer, brain, spline, dt, raceTime, speedClass, totalLaps, leaderProgress, activeWeapons, onUseWeapon, onFinish } = params;

  if (racer.eliminated) return;

  const kart = getKartDef(racer.kartId);
  const classMult = SPEED_CLASS_MULTIPLIER[speedClass] ?? 1.0;
  const frame = spline.sampleAtS(racer.s);
  const halfW = frame.width * 0.5 - 1.6;

  // Anti-grav hover blend
  const targetHover = frame.antiGrav ? 1 : 0;
  racer.hoverBlend += (targetHover - racer.hoverBlend) * Math.min(1, dt * 8);

  // Cooldowns
  brain.laneTimer -= dt;
  brain.fireCooldown -= dt;
  if (brain.boostTimer > 0) {
    brain.boostTimer = Math.max(0, brain.boostTimer - dt);
    if (brain.boostTimer === 0) {
      brain.boostStrength = 1.0;
      racer.boostTier = 0;
    }
  }

  // Choose smart racing line (seek boost pads, dodge blast doors / mines / pendulums)
  if (brain.laneTimer <= 0) {
    brain.laneTimer = 1.6 + Math.random() * 1.8;
    brain.targetLat = (Math.random() - 0.5) * halfW * 1.25;

    // Look ahead for boost pads
    for (const bp of spline.def.boostPads) {
      const ds = deltaS(racer.s, bp.sFraction * spline.totalLength, spline.totalLength);
      if (ds > 8 && ds < 70) {
        brain.targetLat = clamp(bp.lat, -halfW * 0.85, halfW * 0.85);
        break;
      }
    }
  }

  // Dodge nearby EMP mines & gravity wells
  for (const w of activeWeapons) {
    if (w.type === 'emp_mine' || w.type === 'gravity_well') {
      const ds = deltaS(racer.s, w.s, spline.totalLength);
      if (ds > 2 && ds < 36 && Math.abs(w.lat - racer.lat) < 4.5) {
        brain.targetLat = w.lat > 0 ? -halfW * 0.65 : halfW * 0.65;
      }
    }
  }

  // Gentle rubber-banding relative to race leader so packs remain thrilling
  const gapBehind = leaderProgress - racer.totalProgress;
  let rubberBand = 1.0;
  if (gapBehind > 140) rubberBand = 1.11;
  else if (gapBehind > 60) rubberBand = 1.05;
  else if (gapBehind < -90) rubberBand = 0.93;

  const isPhantom = racer.phantomTimer > 0;
  const isStunned = racer.stunTimer > 0 && !isPhantom;

  // Base speed & boost
  const baseTop = (43 + kart.stats.spd * 1.38) * classMult * brain.skill * rubberBand;
  let mult = 1.0;
  if (isPhantom) {
    mult = 1.5;
    racer.boostTier = 4;
  } else if (brain.boostTimer > 0) {
    mult = Math.max(mult, brain.boostStrength);
  }
  if (racer.spinBoostTimer > 0) mult = Math.max(mult, 1.22);

  // Boost pad triggers for bots
  for (const bp of spline.def.boostPads) {
    const padS = bp.sFraction * spline.totalLength;
    if (Math.abs(deltaS(racer.s, padS, spline.totalLength)) < bp.length * 0.5 && Math.abs(racer.lat - bp.lat) < bp.width * 0.55) {
      if (brain.boostTimer < 0.5) {
        brain.boostTimer = 1.05;
        brain.boostStrength = 1.28;
        racer.boostTier = 2;
      }
    }
  }

  // Bounce mushrooms & Phase Portals for bots
  for (const g of spline.def.gimmicks) {
    const gS = g.sFraction * spline.totalLength;
    if (Math.abs(deltaS(racer.s, gS, spline.totalLength)) < (g.length ?? 8) * 0.55) {
      if (g.type === 'bounce_mushroom' && Math.abs(racer.lat - g.lat) < g.width * 0.5 && brain.yOff < 2) {
        brain.vy = g.strength ?? 20;
        brain.boostTimer = 1.1;
        brain.boostStrength = 1.25;
        racer.boostTier = 2;
      } else if (g.type === 'phase_portal' && g.targetSFraction !== undefined && Math.abs(racer.lat - g.lat) < g.width * 0.55) {
        const targetS = g.targetSFraction * spline.totalLength;
        const jumpDist = deltaS(racer.s, targetS, spline.totalLength);
        if (jumpDist > 0) {
          racer.s = wrapS(targetS, spline.totalLength);
          racer.totalProgress += jumpDist;
          brain.maxSReachedThisLap = Math.max(brain.maxSReachedThisLap, racer.s);
          brain.boostTimer = 1.0;
          brain.boostStrength = 1.3;
          racer.boostTier = 3;
        }
      }
    }
  }

  // Gravity well pull on bots
  for (const w of activeWeapons) {
    if (w.type === 'gravity_well' && !isPhantom) {
      const dist = Math.hypot(deltaS(racer.s, w.s, spline.totalLength), w.lat - racer.lat);
      if (dist < (w.radius ?? 9)) {
        mult *= 0.45;
      }
    }
  }

  const targetSpeed = isStunned ? 10 : baseTop * mult;
  const accel = (17 + kart.stats.acc * 2.1) * classMult;
  if (racer.speed < targetSpeed) {
    racer.speed = Math.min(targetSpeed, racer.speed + accel * dt);
  } else {
    racer.speed += (targetSpeed - racer.speed) * Math.min(1, dt * 3.5);
  }

  // Smooth lateral steering & simulated corner drifting
  const latDiff = brain.targetLat - racer.lat;
  let desiredSteer = clamp(latDiff * 0.22, -1, 1);
  if (racer.scrambleTimer > 0 && !isPhantom) {
    desiredSteer = Math.sin(raceTime * 5 + brain.skill * 10) * 0.8;
  }
  racer.steer += (desiredSteer - racer.steer) * Math.min(1, dt * 6);
  racer.lat = clamp(racer.lat + racer.steer * (13 + kart.stats.drf * 0.85) * dt, -halfW, halfW);

  // Corner curvature detection -> bots drift & trigger mini-turbos!
  const aheadFrame = spline.sampleAtS(racer.s + 22);
  const turnDot = frame.tangent.x * aheadFrame.right.x + frame.tangent.y * aheadFrame.right.y + frame.tangent.z * aheadFrame.right.z;
  if (Math.abs(turnDot) > 0.14 && racer.speed > 32 && !isStunned && !isPhantom) {
    brain.driftDir = turnDot > 0 ? 1 : -1;
    brain.driftTimer += dt;
    racer.driftTimeTotal += dt;
    racer.driftDir = brain.driftDir;
    racer.driftTier = brain.driftTimer > 2.0 ? 3 : brain.driftTimer > 1.1 ? 2 : brain.driftTimer > 0.45 ? 1 : 0;
  } else if (brain.driftDir !== 0) {
    if (racer.driftTier >= 1) {
      brain.boostTimer = 0.65 * racer.driftTier;
      brain.boostStrength = 1.14 + racer.driftTier * 0.06;
      racer.boostTier = racer.driftTier;
    }
    brain.driftDir = 0;
    brain.driftTimer = 0;
    racer.driftDir = 0;
    racer.driftTier = 0;
  }

  // Vertical hop/jump gravity
  brain.vy -= 30 * frame.gravityScale * dt;
  brain.yOff += brain.vy * dt;
  if (brain.yOff < 0) {
    brain.yOff = 0;
    brain.vy = 0;
  }
  racer.yOff = brain.yOff;

  // Advance s & laps
  const prevS = racer.s;
  const ds = racer.speed * dt;
  racer.s = wrapS(racer.s + ds, spline.totalLength);
  racer.totalProgress += ds;

  if (prevS > spline.totalLength * 0.72 && racer.s < spline.totalLength * 0.28 && brain.maxSReachedThisLap > spline.totalLength * 0.6) {
    racer.lap += 1;
    brain.maxSReachedThisLap = racer.s;
    if (racer.lap > totalLaps && !racer.finished) {
      racer.finished = true;
      racer.lap = totalLaps;
      onFinish(racer.id);
    }
  } else {
    brain.maxSReachedThisLap = Math.max(brain.maxSReachedThisLap, racer.s);
  }

  // Bot weapon usage
  if (racer.heldWeapon && brain.fireCooldown <= 0 && !racer.finished) {
    brain.fireCooldown = 2.0 + Math.random() * 2.5;
    onUseWeapon(racer.id, racer.heldWeapon === 'emp_mine');
  }

  // Compute exact 3D world pos & quaternion
  const f = spline.sampleAtS(racer.s);
  const wp = v3Add(v3Add(f.pos, v3Scale(f.right, racer.lat)), v3Scale(f.normal, racer.yOff + 0.15));
  racer.pos = [wp.x, wp.y, wp.z];
  const q = composeKartQuaternion(f.right, f.normal, f.tangent, -racer.steer * 0.2, 0, -racer.steer * 0.08);
  racer.quat = [q.x, q.y, q.z, q.w];
}
