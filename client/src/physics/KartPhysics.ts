import { TrackSpline } from '@shared/spline';
import { getKartDef } from '@shared/kartData';
import {
  clamp,
  deltaS,
  wrapS,
  composeKartQuaternion,
  v3Add,
  v3Scale,
} from '@shared/math';
import {
  SPEED_CLASS_MULTIPLIER,
  type ActiveWeaponEntity,
  type ClientDrivePacket,
  type RacerState,
  type SpeedClass,
} from '@shared/types';
import type { DriveInput } from './InputManager';

export interface LocalPhysicsCallbacks {
  onHop: () => void;
  onBoost: (tier: 1 | 2 | 3 | 4) => void;
  onSpinBoost: (otherId: string) => void;
  onPickupBox: (boxId: string) => void;
  onLapComplete: (lap: number) => void;
  onFinish: () => void;
  onPortalWarp: () => void;
  onHazardHit: (reason: string) => void;
}

export class KartPhysicsController {
  public s = 0;
  public lat = 0;
  public yOff = 0;
  public vy = 0;
  public speed = 0;
  public steer = 0;
  public lap = 1;
  public totalProgress = 0;
  public maxSReachedThisLap = 0;
  public hoverBlend = 0;

  public driftDir = 0; // -1 left, 0 none, +1 right
  public driftCharge = 0;
  public driftTier: 0 | 1 | 2 | 3 = 0;
  public driftTimeTotal = 0;

  public boostTimer = 0;
  public boostStrength = 0;
  public boostTier: 0 | 1 | 2 | 3 | 4 = 0;

  public slipstreamCharge = 0;
  public slipstreamActive = false;
  public spinBoostCooldown = 0;
  public hazardCooldown = 0;
  public portalCooldown = 0;

  public pos: [number, number, number] = [0, 0, 0];
  public quat: [number, number, number, number] = [0, 0, 0, 1];
  public wrongWay = false;
  public finished = false;

  // Authoritative server-replicated status flags mirrored into physics
  public shieldTimer = 0;
  public stunTimer = 0;
  public scrambleTimer = 0;
  public phantomTimer = 0;
  public nitroTimer = 0;
  public sappedTimer = 0;
  public spinBoostTimer = 0;
  public eliminated = false;

  private spline: TrackSpline;
  private kartId: string;
  private speedClass: SpeedClass;
  private totalLaps: number;
  private myId: string;

  constructor(
    myId: string,
    kartId: string,
    spline: TrackSpline,
    speedClass: SpeedClass,
    totalLaps: number,
    startS: number,
    startLat: number
  ) {
    this.myId = myId;
    this.kartId = kartId;
    this.spline = spline;
    this.speedClass = speedClass;
    this.totalLaps = totalLaps;
    this.s = wrapS(startS, spline.totalLength);
    this.lat = startLat;
    this.totalProgress = startS;
    this.syncWorldTransform();
  }

  public syncServerStatus(me: RacerState) {
    this.shieldTimer = me.shieldTimer;
    this.stunTimer = Math.max(this.stunTimer, me.stunTimer);
    this.scrambleTimer = me.scrambleTimer;
    this.phantomTimer = me.phantomTimer;
    this.spinBoostTimer = Math.max(this.spinBoostTimer, me.spinBoostTimer);
    this.eliminated = me.eliminated;
    if (me.finished) this.finished = true;
  }

  public grantExternalBoost(duration: number, strength: number, tier: 1 | 2 | 3 | 4) {
    this.boostTimer = Math.max(this.boostTimer, duration);
    this.boostStrength = Math.max(this.boostStrength, strength);
    this.boostTier = Math.max(this.boostTier, tier) as 0 | 1 | 2 | 3 | 4;
    if (tier === 4) {
      this.nitroTimer = Math.max(this.nitroTimer, duration);
    }
  }

  public applyEmpDrain() {
    this.boostTimer = Math.max(0, this.boostTimer * 0.75);
    this.driftCharge = Math.max(0, this.driftCharge * 0.75);
    this.stunTimer = Math.max(this.stunTimer, 1.2);
    this.speed *= 0.35;
  }

  public applyStun(dur: number) {
    this.stunTimer = Math.max(this.stunTimer, dur);
    this.speed *= 0.3;
    this.driftDir = 0;
    this.driftCharge = 0;
    this.driftTier = 0;
  }

  public applyGrappleSap() {
    this.sappedTimer = Math.max(this.sappedTimer, 2.0);
    this.speed *= 0.8;
  }

  public respawn() {
    this.lat = 0;
    this.yOff = 2.0;
    this.vy = 0;
    this.speed = Math.min(this.speed, 14);
    this.driftDir = 0;
    this.driftCharge = 0;
    this.driftTier = 0;
    this.stunTimer = 0.2;
    this.syncWorldTransform();
  }

  public step(
    dt: number,
    raceTime: number,
    canDrive: boolean,
    input: DriveInput,
    allRacers: RacerState[],
    weapons: ActiveWeaponEntity[],
    activeBoxes: Array<{ id: string; s: number; lat: number; yOff: number }>,
    cb: LocalPhysicsCallbacks
  ) {
    const clampedDt = Math.min(dt, 0.05);
    const kart = getKartDef(this.kartId);
    const classMult = SPEED_CLASS_MULTIPLIER[this.speedClass] ?? 1.0;

    // Cooldowns
    this.spinBoostCooldown = Math.max(0, this.spinBoostCooldown - clampedDt);
    this.hazardCooldown = Math.max(0, this.hazardCooldown - clampedDt);
    this.portalCooldown = Math.max(0, this.portalCooldown - clampedDt);
    this.stunTimer = Math.max(0, this.stunTimer - clampedDt);
    this.nitroTimer = Math.max(0, this.nitroTimer - clampedDt);
    this.sappedTimer = Math.max(0, this.sappedTimer - clampedDt);
    this.spinBoostTimer = Math.max(0, this.spinBoostTimer - clampedDt);
    if (this.boostTimer > 0) {
      this.boostTimer = Math.max(0, this.boostTimer - clampedDt);
      if (this.boostTimer === 0) {
        this.boostStrength = 0;
        this.boostTier = 0;
      }
    }

    const frame = this.spline.sampleAtS(this.s);
    const halfW = frame.width * 0.5 - 1.3;

    // Anti-Gravity Magnetic Tire Flip blend
    const targetHover = frame.antiGrav ? 1 : 0;
    this.hoverBlend += (targetHover - this.hoverBlend) * Math.min(1, clampedDt * 8.5);

    if (!canDrive || this.eliminated) {
      this.speed *= Math.max(0, 1 - clampedDt * 4);
      this.syncWorldTransform();
      return;
    }

    if (input.respawnJustPressed && !this.finished) {
      this.respawn();
      return;
    }

    // Kart stat scaling (1-10)
    const baseTopSpeed = (44 + kart.stats.spd * 1.45) * classMult; // ~50..58.5 m/s at 150cc (~112..132 MPH, up to 190+ boosted!)
    const accelRate = (18 + kart.stats.acc * 2.4) * classMult;
    const driftPower = 0.72 + kart.stats.drf * 0.055; // sharp drift & fast mini-turbo charge
    const weightRatio = 0.45 + kart.stats.wgt * 0.1;

    // Hyper-Warp Phantom or Finished autopilot!
    const isPhantom = this.phantomTimer > 0;
    const isAutopilot = isPhantom || this.finished;

    let throttle = input.throttle;
    let brake = input.brake;
    let rawSteer = input.steer;

    // Polarity Scrambler inverts player steering!
    if (this.scrambleTimer > 0 && !isAutopilot) {
      rawSteer = -rawSteer;
    }

    if (isAutopilot) {
      throttle = 1;
      brake = 0;
      const desiredLat = Math.sin(this.s * 0.015) * 3.0;
      rawSteer = clamp((desiredLat - this.lat) * 0.25, -1, 1);
      this.driftDir = 0;
      this.driftCharge = 0;
      this.driftTier = 0;
    }

    const isStunned = this.stunTimer > 0 && !isPhantom;
    if (isStunned) {
      throttle = 0;
      rawSteer *= 0.2;
    }

    // Hop & 3-Tier Drift Mini-Turbo
    if (!isAutopilot && !isStunned) {
      if (input.hopJustPressed && this.yOff <= 0.08) {
        this.vy = 6.2;
        cb.onHop();
      }
      if (input.driftHeld && this.speed > 18 && this.yOff < 2.2) {
        if (this.driftDir === 0 && Math.abs(rawSteer) > 0.18) {
          this.driftDir = rawSteer > 0 ? 1 : -1;
        }
        if (this.driftDir !== 0) {
          const tighten = rawSteer * this.driftDir > 0 ? 1.35 : 0.75;
          this.driftCharge += clampedDt * driftPower * tighten;
          this.driftTimeTotal += clampedDt;
          if (this.driftCharge >= 2.15) this.driftTier = 3;
          else if (this.driftCharge >= 1.25) this.driftTier = 2;
          else if (this.driftCharge >= 0.55) this.driftTier = 1;
          else this.driftTier = 0;
        }
      } else if (this.driftDir !== 0) {
        // Release Drift Mini-Turbo!
        if (this.driftTier === 3) {
          this.grantExternalBoost(2.2, 1.36, 3);
          cb.onBoost(3);
        } else if (this.driftTier === 2) {
          this.grantExternalBoost(1.4, 1.26, 2);
          cb.onBoost(2);
        } else if (this.driftTier === 1) {
          this.grantExternalBoost(0.7, 1.18, 1);
          cb.onBoost(1);
        }
        this.driftDir = 0;
        this.driftCharge = 0;
        this.driftTier = 0;
      }
    }

    // Effective top speed with boosts, phantom, off-road quicksand, sapped debuff
    let speedMult = 1.0;
    if (isPhantom) {
      speedMult = 1.5;
      this.boostTier = 4;
    } else if (this.boostTimer > 0) {
      speedMult = Math.max(speedMult, this.boostStrength);
    }
    if (this.spinBoostTimer > 0) {
      speedMult = Math.max(speedMult, 1.22);
    }
    if (this.sappedTimer > 0 && !isPhantom) {
      speedMult *= 0.8;
    }

    // Mirage Solar Canyon quicksand edges (ignored when Nitro or Phantom)
    const onQuicksand =
      frame.surface === 'quicksand_edges' &&
      Math.abs(this.lat) > halfW * 0.68 &&
      this.nitroTimer <= 0 &&
      !isPhantom;
    if (onQuicksand) {
      speedMult *= 0.62;
    }

    // Check Boost Pads
    for (const bp of this.spline.def.boostPads) {
      const padS = bp.sFraction * this.spline.totalLength;
      if (Math.abs(deltaS(this.s, padS, this.spline.totalLength)) < bp.length * 0.55 && Math.abs(this.lat - bp.lat) < bp.width * 0.58 && this.yOff < 2.2) {
        // Check Mirage overheating solar flare cycle
        let overheated = false;
        if (bp.overheatCycle) {
          const ph = (raceTime % bp.overheatCycle) / bp.overheatCycle;
          overheated = ph > 0.72;
        }
        if (overheated && !isPhantom && this.shieldTimer <= 0) {
          this.speed *= 0.86;
        } else if (this.boostTimer < 0.75) {
          this.grantExternalBoost(1.15, 1.32, 2);
          cb.onBoost(2);
        }
      }
    }

    // Track Gimmicks Physics (all 10 tracks!)
    let extraLateralForce = 0;
    for (const g of this.spline.def.gimmicks) {
      const gS = g.sFraction * this.spline.totalLength;
      const gEndS = (g.sEndFraction ?? g.sFraction) * this.spline.totalLength;
      const inRangeS =
        g.sEndFraction !== undefined
          ? deltaS(gS, this.s, this.spline.totalLength) >= 0 && deltaS(this.s, gEndS, this.spline.totalLength) >= 0
          : Math.abs(deltaS(this.s, gS, this.spline.totalLength)) < (g.length ?? 8) * 0.55;

      if (!inRangeS) continue;

      if (g.type === 'split_boost_rail' && Math.abs(this.lat - g.lat) < g.width * 0.55) {
        speedMult = Math.max(speedMult, g.strength ?? 1.25);
      } else if (g.type === 'bounce_mushroom' && Math.abs(this.lat - g.lat) < g.width * 0.55 && this.yOff < 3.5) {
        this.vy = g.strength ?? 22;
        this.grantExternalBoost(1.2, 1.28, 2);
        cb.onBoost(2);
      } else if (g.type === 'slag_geyser' && Math.abs(this.lat - g.lat) < g.width * 0.55 && this.yOff < 10) {
        const period = g.period ?? 5.0;
        const ph = ((raceTime + (g.phaseOffset ?? 0)) % period) / period;
        if (ph > 0.58 && !isPhantom && this.shieldTimer <= 0 && this.hazardCooldown <= 0) {
          this.applyStun(1.1);
          this.vy = 11;
          this.hazardCooldown = 1.6;
          cb.onHazardHit('Molten Slag Geyser!');
        }
      } else if (g.type === 'crosswind_zone') {
        const period = g.period ?? 6.0;
        const gust = Math.sin(((raceTime + (g.phaseOffset ?? 0)) / period) * Math.PI * 2);
        if (gust > 0.15 && !isPhantom) {
          // Lightweight karts pushed much more strongly than Heavyweights!
          const resistance = 1 / weightRatio;
          extraLateralForce += (g.strength ?? 15) * gust * resistance * 0.65;
        }
      } else if (g.type === 'falling_icicle' && Math.abs(this.lat - g.lat) < g.width * 0.55 && this.yOff < 4.0) {
        const period = g.period ?? 6.0;
        const ph = ((raceTime + (g.phaseOffset ?? 0)) % period) / period;
        if (ph >= 0.42 && ph <= 0.85 && !isPhantom && this.shieldTimer <= 0 && this.hazardCooldown <= 0) {
          this.applyStun(1.0);
          this.hazardCooldown = 1.5;
          cb.onHazardHit('Shattered Icicle Barrier!');
        }
      } else if (g.type === 'water_current' && Math.abs(this.lat - g.lat) < g.width * 0.55) {
        const period = g.period ?? 7.0;
        const boostMode = Math.sin(((raceTime + (g.phaseOffset ?? 0)) / period) * Math.PI * 2) >= 0;
        if (boostMode) {
          speedMult = Math.max(speedMult, 1.24);
        } else if (this.nitroTimer <= 0 && !isPhantom) {
          speedMult *= 0.8;
        }
      } else if (g.type === 'blast_door' && this.yOff < 6.0) {
        const period = g.period ?? 5.0;
        const doorLat = Math.sin(((raceTime + (g.phaseOffset ?? 0)) / period) * Math.PI * 2) * 7.5;
        if (Math.abs(this.lat - doorLat) < g.width * 0.52 && !isPhantom && this.shieldTimer <= 0 && this.hazardCooldown <= 0) {
          this.applyStun(1.0);
          this.hazardCooldown = 1.4;
          cb.onHazardHit('Orbital Blast Door!');
        }
      } else if (g.type === 'pendulum_blade' && this.yOff < 6.0) {
        const period = g.period ?? 3.8;
        const angle = Math.sin(((raceTime + (g.phaseOffset ?? 0)) / period) * Math.PI * 2) * 0.72;
        const bladeLat = Math.sin(angle) * 15.0;
        if (Math.abs(this.lat - bladeLat) < 3.4 && !isPhantom && this.shieldTimer <= 0 && this.hazardCooldown <= 0) {
          this.applyStun(1.1);
          this.hazardCooldown = 1.4;
          cb.onHazardHit('Clockwork Pendulum!');
        }
      } else if (g.type === 'holo_tile_gap' && Math.abs(this.lat - g.lat) < g.width * 0.5 && this.yOff < 0.8) {
        const period = g.period ?? 5.0;
        const ph = ((raceTime + (g.phaseOffset ?? 0)) % period) / period;
        if (ph > 0.65 && !isPhantom && this.hazardCooldown <= 0) {
          this.respawn();
          this.hazardCooldown = 1.5;
          cb.onHazardHit('Fell through Holo-Tile!');
        }
      } else if (g.type === 'phase_portal' && Math.abs(this.lat - g.lat) < g.width * 0.55 && this.portalCooldown <= 0) {
        if (g.targetSFraction !== undefined) {
          const targetS = g.targetSFraction * this.spline.totalLength;
          const jumpDist = deltaS(this.s, targetS, this.spline.totalLength);
          if (jumpDist > 0) {
            this.s = wrapS(targetS, this.spline.totalLength);
            this.totalProgress += jumpDist;
            this.maxSReachedThisLap = Math.max(this.maxSReachedThisLap, this.s);
          }
          this.portalCooldown = 2.0;
          this.grantExternalBoost(1.1, 1.32, 3);
          cb.onPortalWarp();
        }
      }
    }

    // Active Gravity Well Weapon Pull!
    for (const w of weapons) {
      if (w.type === 'gravity_well' && !isPhantom) {
        const dS = deltaS(this.s, w.s, this.spline.totalLength);
        const dL = w.lat - this.lat;
        const dist = Math.hypot(dS, dL);
        const rad = w.radius ?? 9.5;
        if (dist < rad) {
          const pull = (1 - dist / rad) * 26;
          extraLateralForce += (dL / Math.max(1, dist)) * pull;
          speedMult *= 0.45;
          this.speed = Math.max(8, this.speed - 24 * clampedDt);
        }
      }
    }

    // Acceleration & Braking
    const targetSpeed = throttle > 0 ? baseTopSpeed * speedMult : brake > 0 ? -12 : 0;
    if (throttle > 0) {
      if (this.speed < targetSpeed) {
        this.speed = Math.min(targetSpeed, this.speed + accelRate * (this.boostTimer > 0 ? 2.2 : 1) * clampedDt);
      } else {
        this.speed += (targetSpeed - this.speed) * Math.min(1, clampedDt * 3.5);
      }
    } else if (brake > 0) {
      this.speed = Math.max(-12, this.speed - accelRate * 1.6 * clampedDt);
    } else {
      this.speed *= Math.max(0, 1 - clampedDt * 1.4);
    }

    // Lateral steering + ice slip + drift steering feel
    const iceFactor = frame.surface === 'ice' ? 0.42 : 1.0;
    let desiredSteer = rawSteer;
    if (this.driftDir !== 0) {
      // Drifting pulls toward drift direction while allowing tight/wide modulation
      desiredSteer = this.driftDir * 0.68 + rawSteer * 0.55;
    }
    this.steer += (desiredSteer - this.steer) * Math.min(1, clampedDt * (8.5 * iceFactor + 2.5));

    const lateralSpeed = this.steer * (15 + kart.stats.drf * 1.15) * clamp(Math.abs(this.speed) / 26, 0.25, 1.35);
    this.lat += (lateralSpeed + extraLateralForce) * clampedDt;

    // Track boundary handling (guardrails bounce vs open zero-G fall respawn)
    if (frame.hasRails) {
      if (this.lat < -halfW) {
        this.lat = -halfW;
        this.speed *= 0.96;
      } else if (this.lat > halfW) {
        this.lat = halfW;
        this.speed *= 0.96;
      }
    } else {
      // Open air gap / sky bridge: going too far off edge falls & respawns
      if (Math.abs(this.lat) > halfW + 4.5) {
        this.respawn();
        cb.onHazardHit('Fell off sky rail!');
      }
    }

    // Vertical physics (hops, mushroom launches, zero-G glide ramps, Orbital Ring low-G mega-jumps!)
    const gravity = 30 * frame.gravityScale;
    this.vy -= gravity * clampedDt;
    this.yOff += this.vy * clampedDt;
    if (this.yOff <= 0) {
      this.yOff = 0;
      this.vy = 0;
    }

    // Advance arc-length s & detect accurate lap crossings
    const prevS = this.s;
    const ds = this.speed * clampedDt;
    this.wrongWay = this.speed < -2;
    this.s = wrapS(this.s + ds, this.spline.totalLength);
    this.totalProgress += ds;

    if (ds > 0) {
      if (prevS > this.spline.totalLength * 0.72 && this.s < this.spline.totalLength * 0.28 && this.maxSReachedThisLap > this.spline.totalLength * 0.6) {
        this.lap += 1;
        this.maxSReachedThisLap = this.s;
        if (this.lap > this.totalLaps && !this.finished) {
          this.finished = true;
          this.lap = this.totalLaps;
          cb.onFinish();
        } else if (!this.finished) {
          cb.onLapComplete(this.lap);
        }
      } else {
        this.maxSReachedThisLap = Math.max(this.maxSReachedThisLap, this.s);
      }
    }

    // Slipstream Drafting & Anti-Grav Spin-Boost collisions with other racers
    let draftingNow = false;
    for (const r of allRacers) {
      if (r.id === this.myId || r.eliminated) continue;
      const aheadS = deltaS(this.s, r.s, this.spline.totalLength);
      const dLat = r.lat - this.lat;

      // Slipstream check: directly behind rival within 2 car lengths (~3.5m to 16m)
      if (aheadS > 3.5 && aheadS < 16.5 && Math.abs(dLat) < 2.5 && this.speed > 28) {
        draftingNow = true;
      }

      // Kart-to-kart bump collision
      if (Math.abs(aheadS) < 3.0 && Math.abs(dLat) < 2.2 && Math.abs(r.yOff - this.yOff) < 2.0) {
        const otherKart = getKartDef(r.kartId);
        const pushDir = dLat >= 0 ? -1 : 1;
        const myPush = (otherKart.stats.wgt / (kart.stats.wgt + otherKart.stats.wgt)) * 2.2;
        this.lat = clamp(this.lat + pushDir * myPush, -halfW, halfW);

        // Anti-Grav Spin-Boost!
        if ((this.hoverBlend > 0.35 || r.hoverBlend > 0.35) && this.spinBoostCooldown <= 0) {
          this.spinBoostCooldown = 1.6;
          this.spinBoostTimer = 0.9;
          this.grantExternalBoost(0.9, 1.24, 2);
          cb.onSpinBoost(r.id);
        } else if (this.shieldTimer > 0 && this.spinBoostCooldown <= 0) {
          // Aegis shield bump awards mini boost
          this.spinBoostCooldown = 1.2;
          this.grantExternalBoost(0.75, 1.22, 1);
          cb.onBoost(1);
        }
      }
    }

    if (draftingNow && !isPhantom) {
      this.slipstreamCharge += clampedDt;
      this.slipstreamActive = this.slipstreamCharge > 0.4;
      if (this.slipstreamCharge >= 2.0) {
        this.slipstreamCharge = 0;
        this.grantExternalBoost(1.6, 1.32, 2);
        cb.onBoost(2);
      }
    } else {
      this.slipstreamCharge = Math.max(0, this.slipstreamCharge - clampedDt * 1.5);
      this.slipstreamActive = this.slipstreamCharge > 0.4;
    }

    // Check `?` Item Box pickups
    for (const box of activeBoxes) {
      if (
        Math.abs(deltaS(this.s, box.s, this.spline.totalLength)) < 3.2 &&
        Math.abs(this.lat - box.lat) < 2.5 &&
        Math.abs(this.yOff - box.yOff) < 3.5
      ) {
        cb.onPickupBox(box.id);
        break;
      }
    }

    this.syncWorldTransform();
  }

  public syncWorldTransform() {
    const f = this.spline.sampleAtS(this.s);
    const wp = v3Add(v3Add(f.pos, v3Scale(f.right, this.lat)), v3Scale(f.normal, this.yOff + 0.15));
    this.pos = [wp.x, wp.y, wp.z];

    const yaw = -this.steer * 0.22;
    const pitch = clamp(this.vy * 0.025, -0.25, 0.32);
    const roll = -this.steer * 0.08;
    const q = composeKartQuaternion(f.right, f.normal, f.tangent, yaw, pitch, roll);
    this.quat = [q.x, q.y, q.z, q.w];
  }

  public toPacket(): ClientDrivePacket {
    return {
      s: this.s,
      lat: this.lat,
      yOff: this.yOff,
      lap: this.lap,
      totalProgress: this.totalProgress,
      pos: this.pos,
      quat: this.quat,
      speed: this.speed,
      steer: this.steer,
      hoverBlend: this.hoverBlend,
      driftDir: this.driftDir,
      driftTier: this.driftTier,
      boostTier: this.boostTier,
      slipstreamActive: this.slipstreamActive,
      driftTimeTotal: this.driftTimeTotal,
      finished: this.finished,
    };
  }
}
