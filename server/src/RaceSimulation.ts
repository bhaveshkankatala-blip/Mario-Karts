import { TrackSpline } from '../../shared/spline.js';
import { getTrackDef } from '../../shared/trackData.js';
import { KARTS } from '../../shared/kartData.js';
import { CHARACTERS } from '../../shared/characterData.js';
import { WEAPON_MAP, rollWeaponForRank } from '../../shared/weaponData.js';
import { clamp, composeKartQuaternion, deltaS, v3Add, v3Scale, wrapS } from '../../shared/math.js';
import {
  GRAND_PRIX_POINTS,
  type ActiveWeaponEntity,
  type ClientDrivePacket,
  type ItemBoxState,
  type LobbyPlayer,
  type PodiumEntry,
  type PodiumPayload,
  type RaceEventPayload,
  type RaceSnapshotPayload,
  type RaceStartPayload,
  type RacerState,
  type RoomSettings,
  type TeamId,
  type TrackId,
} from '../../shared/types.js';
import { BOT_NAMES, createBotBrain, stepBotRacer, type BotBrain } from './BotController.js';

export interface RaceSimCallbacks {
  emitStart: (payload: RaceStartPayload) => void;
  emitSnapshot: (payload: RaceSnapshotPayload) => void;
  emitEvent: (payload: RaceEventPayload) => void;
  onRaceFinished: (podium: PodiumPayload) => void;
}

export class RaceSimulation {
  public readonly trackId: TrackId;
  public readonly spline: TrackSpline;
  public readonly settings: RoomSettings;
  public readonly raceNumber: number;
  public readonly totalCupRaces: number;

  public phase: 'countdown' | 'racing' | 'done' = 'countdown';
  public countdownTimer = 5.0;
  public raceTime = 0;
  public knockoutTimer = 30.0;
  private finishGraceTimer: number | null = null;
  private lastLapEliminated = 1;

  public racers = new Map<string, RacerState>();
  private bots = new Map<string, BotBrain>();
  private itemBoxes: Array<ItemBoxState & { respawnTimer: number }> = [];
  private weapons = new Map<string, ActiveWeaponEntity>();
  private weaponSeq = 1;
  private pureDuelMode = false;

  private tickHandle: ReturnType<typeof setInterval> | null = null;
  private lastTickMs = Date.now();
  private cb: RaceSimCallbacks;
  private cupPointsBefore: Map<string, number>;

  constructor(params: {
    trackId: TrackId;
    settings: RoomSettings;
    lobbyPlayers: LobbyPlayer[];
    raceNumber: number;
    totalCupRaces: number;
    cb: RaceSimCallbacks;
  }) {
    this.trackId = params.trackId;
    this.settings = { ...params.settings };
    this.raceNumber = params.raceNumber;
    this.totalCupRaces = params.totalCupRaces;
    this.cb = params.cb;
    this.spline = new TrackSpline(getTrackDef(this.trackId), 600);
    this.cupPointsBefore = new Map(params.lobbyPlayers.map((p) => [p.id, p.cupPoints]));

    // Build racer roster: humans + AI bots according to mode & botFill
    const humans = params.lobbyPlayers.filter((p) => !p.isBot && p.connected);
    const totalTarget = this.computeGridSize(humans.length);
    this.pureDuelMode = !this.settings.botFill && humans.length <= 4;

    const allSlots: Array<{ id: string; name: string; characterId: string; kartId: string; team: TeamId; isBot: boolean }> = [];
    humans.forEach((h, idx) => {
      let team: TeamId = 'none';
      if (this.settings.mode === 'team_clash') {
        team = h.team === 'cyan' || h.team === 'magenta' ? h.team : idx % 2 === 0 ? 'cyan' : 'magenta';
      }
      allSlots.push({ id: h.id, name: h.name, characterId: h.characterId || 'red_ace', kartId: h.kartId, team, isBot: false });
    });

    // Balance Team Clash teams & add AI bots if needed
    const usedKarts = new Set(allSlots.map((s) => s.kartId));
    const usedChars = new Set(allSlots.map((s) => s.characterId));
    let botIdx = 0;
    while (allSlots.length < totalTarget) {
      const botId = `bot_${botIdx + 1}`;
      const availKarts = KARTS.filter((k) => !usedKarts.has(k.id));
      const pickedKart = availKarts[botIdx % Math.max(1, availKarts.length)] ?? KARTS[botIdx % KARTS.length];
      usedKarts.add(pickedKart.id);

      const availChars = CHARACTERS.filter((c) => !usedChars.has(c.id));
      const pickedChar = availChars[botIdx % Math.max(1, availChars.length)] ?? CHARACTERS[botIdx % CHARACTERS.length];
      usedChars.add(pickedChar.id);

      let team: TeamId = 'none';
      if (this.settings.mode === 'team_clash') {
        const cyanCount = allSlots.filter((s) => s.team === 'cyan').length;
        const magCount = allSlots.filter((s) => s.team === 'magenta').length;
        team = cyanCount <= magCount ? 'cyan' : 'magenta';
      }

      allSlots.push({
        id: botId,
        name: pickedChar.name.toUpperCase(),
        characterId: pickedChar.id,
        kartId: pickedKart.id,
        team,
        isBot: true,
      });
      this.bots.set(botId, createBotBrain(botId, botIdx));
      botIdx++;
    }

    // Place racers on 2x5 staggered starting grid just behind start/finish line
    allSlots.forEach((slot, idx) => {
      const row = Math.floor(idx / 2);
      const col = idx % 2 === 0 ? -1 : 1;
      const startOffset = -(6 + row * 6.5);
      const startS = wrapS(startOffset, this.spline.totalLength);
      const startLat = col * 3.8;
      const f = this.spline.sampleAtS(startS);
      const wp = v3Add(v3Add(f.pos, v3Scale(f.right, startLat)), v3Scale(f.normal, 0.15));
      const q = composeKartQuaternion(f.right, f.normal, f.tangent, 0, 0, 0);

      this.racers.set(slot.id, {
        id: slot.id,
        name: slot.name,
        characterId: slot.characterId,
        kartId: slot.kartId,
        team: slot.team,
        isBot: slot.isBot,
        s: startS,
        lat: startLat,
        yOff: 0,
        lap: 1,
        totalProgress: startOffset,
        rank: idx + 1,
        pos: [wp.x, wp.y, wp.z],
        quat: [q.x, q.y, q.z, q.w],
        speed: 0,
        steer: 0,
        hoverBlend: f.antiGrav ? 1 : 0,
        driftDir: 0,
        driftTier: 0,
        boostTier: 0,
        heldWeapon: null,
        weaponCharges: 0,
        shieldTimer: 0,
        stunTimer: 0,
        scrambleTimer: 0,
        phantomTimer: 0,
        slipstreamActive: false,
        spinBoostTimer: 0,
        eliminated: false,
        finished: false,
        finishTime: null,
        hitsLanded: 0,
        driftTimeTotal: 0,
        lockedOnBy: null,
      });
    });

    // Generate `?` Item Boxes (double rows if Chaos preset = double_item_boxes)
    if (this.settings.weaponPreset !== 'no_weapons') {
      const rows = this.spline.def.itemBoxRows;
      const passes = this.settings.weaponPreset === 'double_item_boxes' ? [0, 0.018] : [0];
      let boxCounter = 1;
      for (const sOffset of passes) {
        for (const row of rows) {
          const sPos = wrapS((row.sFraction + sOffset) * this.spline.totalLength, this.spline.totalLength);
          for (let i = 0; i < row.count; i++) {
            const frac = row.count === 1 ? 0 : i / (row.count - 1) - 0.5;
            const lat = frac * row.spread;
            this.itemBoxes.push({
              id: `box_${boxCounter++}`,
              s: sPos,
              lat,
              yOff: row.yOff ?? 0,
              active: true,
              respawnTimer: 0,
            });
          }
        }
      }
    }
  }

  private computeGridSize(humanCount: number): number {
    if (humanCount <= 1) return 10; // Solo instant race fills 10
    if (this.settings.botFill) return 10;
    if (this.settings.mode === 'team_clash') {
      // Ensure even grid (minimum 4) for Team Clash
      const minEven = Math.max(4, humanCount % 2 === 0 ? humanCount : humanCount + 1);
      return Math.min(10, minEven);
    }
    if (this.settings.mode === 'knockout' && humanCount < 4) {
      return 6; // Ensure enough racers for Knockout eliminations
    }
    return humanCount;
  }

  public start() {
    this.cb.emitStart({
      trackId: this.trackId,
      settings: this.settings,
      racers: Array.from(this.racers.values()),
      itemBoxes: this.itemBoxes.map(({ id, s, lat, yOff, active }) => ({ id, s, lat, yOff, active })),
      countdownSeconds: this.countdownTimer,
      serverTime: Date.now(),
      raceNumber: this.raceNumber,
      totalCupRaces: this.totalCupRaces,
    });

    this.lastTickMs = Date.now();
    // 28 Hz (~35.7ms) authoritative simulation & network snapshot broadcast
    this.tickHandle = setInterval(() => this.tick(), 36);
  }

  public stop() {
    if (this.tickHandle) {
      clearInterval(this.tickHandle);
      this.tickHandle = null;
    }
  }

  public handlePlayerPacket(playerId: string, pkt: ClientDrivePacket) {
    const r = this.racers.get(playerId);
    if (!r || r.isBot || r.eliminated) return;

    r.s = pkt.s;
    r.lat = pkt.lat;
    r.yOff = pkt.yOff;
    r.lap = pkt.lap;
    r.totalProgress = pkt.totalProgress;
    r.pos = pkt.pos;
    r.quat = pkt.quat;
    r.speed = pkt.speed;
    r.steer = pkt.steer;
    r.hoverBlend = pkt.hoverBlend;
    r.driftDir = pkt.driftDir;
    r.driftTier = pkt.driftTier;
    r.boostTier = pkt.boostTier;
    r.slipstreamActive = pkt.slipstreamActive;
    r.driftTimeTotal = Math.max(r.driftTimeTotal, pkt.driftTimeTotal);

    if (pkt.finished && !r.finished) {
      r.finished = true;
      r.finishTime = this.raceTime;
      this.cb.emitEvent({ type: 'finish', actorId: r.id, message: `${r.name} finished!` });
      this.checkRaceEndTrigger();
    }
  }

  public handlePickupBox(playerId: string, boxId: string) {
    if (this.phase !== 'racing') return;
    const r = this.racers.get(playerId);
    if (!r || r.eliminated || r.finished || r.heldWeapon) return;
    const box = this.itemBoxes.find((b) => b.id === boxId && b.active);
    if (!box) return;

    // Validate proximity
    if (Math.abs(deltaS(r.s, box.s, this.spline.totalLength)) > 14) return;

    box.active = false;
    box.respawnTimer = 4.5;

    const rolled = rollWeaponForRank(r.rank, this.racers.size, this.settings.weaponPreset, this.pureDuelMode);
    if (!rolled) return;

    r.heldWeapon = rolled.id;
    r.weaponCharges = rolled.charges;
    this.cb.emitEvent({
      type: 'item_awarded',
      actorId: r.id,
      weaponId: rolled.id,
    });
  }

  public handleSpinBoost(playerId: string, otherId: string) {
    const a = this.racers.get(playerId);
    const b = this.racers.get(otherId);
    if (!a || !b || a.eliminated || b.eliminated) return;

    a.spinBoostTimer = Math.max(a.spinBoostTimer, 0.9);
    b.spinBoostTimer = Math.max(b.spinBoostTimer, 0.9);

    // Team Clash: bumping a shielded teammate shares protective shield!
    if (this.settings.mode === 'team_clash' && a.team === b.team && a.team !== 'none') {
      if (a.shieldTimer > 0 && b.shieldTimer <= 0) b.shieldTimer = 2.2;
      if (b.shieldTimer > 0 && a.shieldTimer <= 0) a.shieldTimer = 2.2;
    }

    this.cb.emitEvent({
      type: 'spin_boost',
      actorId: a.id,
      targetId: b.id,
      pos: a.pos,
      message: 'ANTI-GRAV SPIN BOOST!',
    });
  }

  private isFriendly(a: RacerState, b: RacerState): boolean {
    if (a.id === b.id) return true;
    return this.settings.mode === 'team_clash' && a.team !== 'none' && a.team === b.team;
  }

  public handleUseWeapon(playerId: string, backward: boolean) {
    if (this.phase !== 'racing') return;
    const r = this.racers.get(playerId);
    if (!r || r.eliminated || r.finished || !r.heldWeapon) return;

    const wid = r.heldWeapon;
    const def = WEAPON_MAP[wid];

    // Decrement charges
    r.weaponCharges = Math.max(0, r.weaponCharges - 1);
    if (r.weaponCharges <= 0) {
      r.heldWeapon = null;
    }

    this.cb.emitEvent({ type: 'weapon_fired', actorId: r.id, weaponId: wid, pos: r.pos });

    if (wid === 'aegis_shield') {
      r.shieldTimer = 6.0;
      return;
    }

    if (wid === 'overdrive_nitro') {
      r.boostTier = 4;
      return;
    }

    if (wid === 'hyper_warp') {
      r.phantomTimer = 5.0;
      r.boostTier = 4;
      return;
    }

    if (wid === 'emp_mine') {
      const sDrop = wrapS(r.s - 4.5, this.spline.totalLength);
      const wp = this.spline.toWorldPosition(sDrop, r.lat, 0.9);
      const id = `w_${this.weaponSeq++}`;
      this.weapons.set(id, {
        id,
        type: 'emp_mine',
        ownerId: r.id,
        ownerTeam: r.team,
        s: sDrop,
        lat: r.lat,
        yOff: 0.9,
        pos: [wp.x, wp.y, wp.z],
        velS: 0,
        velLat: 0,
        ttl: 22,
        maxTtl: 22,
      });
      return;
    }

    if (wid === 'ricochet_disc') {
      const dir = backward ? -1 : 1;
      const startS = wrapS(r.s + dir * 4.0, this.spline.totalLength);
      const wp = this.spline.toWorldPosition(startS, r.lat, 1.0);
      const id = `w_${this.weaponSeq++}`;
      this.weapons.set(id, {
        id,
        type: 'ricochet_disc',
        ownerId: r.id,
        ownerTeam: r.team,
        s: startS,
        lat: r.lat,
        yOff: 1.0,
        pos: [wp.x, wp.y, wp.z],
        velS: dir * (dir > 0 ? 96 : 68),
        velLat: (r.steer * 14) + (Math.abs(r.steer) < 0.15 ? 8 : 0),
        ttl: 5.5,
        maxTtl: 5.5,
        bouncesLeft: 4,
      });
      return;
    }

    if (wid === 'homing_orb') {
      const target = this.findNearestEnemyAhead(r, 220);
      const startS = wrapS(r.s + 4.5, this.spline.totalLength);
      const wp = this.spline.toWorldPosition(startS, r.lat, 1.3);
      const id = `w_${this.weaponSeq++}`;
      this.weapons.set(id, {
        id,
        type: 'homing_orb',
        ownerId: r.id,
        ownerTeam: r.team,
        s: startS,
        lat: r.lat,
        yOff: 1.3,
        pos: [wp.x, wp.y, wp.z],
        velS: 92,
        velLat: 0,
        targetId: target?.id ?? null,
        ttl: 6.5,
        maxTtl: 6.5,
      });
      if (target) target.lockedOnBy = r.id;
      return;
    }

    if (wid === 'gravity_bomb') {
      const offset = backward ? -8 : 26;
      const targetS = wrapS(r.s + offset, this.spline.totalLength);
      const wp = this.spline.toWorldPosition(targetS, r.lat, 1.6);
      const id = `w_${this.weaponSeq++}`;
      this.weapons.set(id, {
        id,
        type: 'gravity_well',
        ownerId: r.id,
        ownerTeam: r.team,
        s: targetS,
        lat: r.lat,
        yOff: 1.6,
        pos: [wp.x, wp.y, wp.z],
        velS: 0,
        velLat: 0,
        ttl: 3.2,
        maxTtl: 3.2,
        radius: 9.5,
      });
      return;
    }

    if (wid === 'polarity_scrambler') {
      const id = `w_${this.weaponSeq++}`;
      this.weapons.set(id, {
        id,
        type: 'polarity_wave',
        ownerId: r.id,
        ownerTeam: r.team,
        s: r.s,
        lat: r.lat,
        yOff: 1.2,
        pos: [...r.pos],
        velS: 0,
        velLat: 0,
        ttl: 0.7,
        maxTtl: 0.7,
      });

      for (const other of this.racers.values()) {
        if (this.isFriendly(r, other) || other.eliminated || other.phantomTimer > 0) continue;
        const dist = Math.hypot(deltaS(r.s, other.s, this.spline.totalLength), other.lat - r.lat);
        if (dist <= 30) {
          if (other.shieldTimer > 0) {
            other.shieldTimer = 0;
            this.cb.emitEvent({ type: 'shield_block', targetId: other.id, actorId: r.id, pos: other.pos });
          } else {
            other.scrambleTimer = 3.5;
            r.hitsLanded += 1;
            this.cb.emitEvent({
              type: 'scrambled',
              actorId: r.id,
              targetId: other.id,
              pos: other.pos,
              message: `${other.name} polarity scrambled!`,
            });
          }
        }
      }
      return;
    }

    if (wid === 'grapple_tether') {
      const target = this.findNearestEnemyAhead(r, 52);
      if (target) {
        const id = `w_${this.weaponSeq++}`;
        this.weapons.set(id, {
          id,
          type: 'grapple_beam',
          ownerId: r.id,
          ownerTeam: r.team,
          s: r.s,
          lat: r.lat,
          yOff: 1.2,
          pos: [...r.pos],
          velS: 0,
          velLat: 0,
          targetId: target.id,
          ttl: 0.9,
          maxTtl: 0.9,
        });
        if (target.shieldTimer > 0) {
          target.shieldTimer = 0;
          this.cb.emitEvent({ type: 'shield_block', targetId: target.id, actorId: r.id, pos: target.pos });
        } else {
          target.speed *= 0.8;
          r.hitsLanded += 1;
          this.cb.emitEvent({
            type: 'grapple_pull',
            actorId: r.id,
            targetId: target.id,
            pos: target.pos,
            message: `${r.name} grappled ${target.name}!`,
          });
        }
      } else {
        // Still grant a small utility boost if nobody in range
        this.cb.emitEvent({ type: 'grapple_pull', actorId: r.id, pos: r.pos });
      }
      return;
    }

    if (wid === 'apex_drone') {
      // Targets 1st place (or 2nd if shooter is 1st!)
      const sorted = this.getSortedRacers();
      const target = sorted.find((x) => !this.isFriendly(r, x) && !x.eliminated && !x.finished) ?? null;
      const startS = wrapS(r.s + 5, this.spline.totalLength);
      const wp = this.spline.toWorldPosition(startS, r.lat, 5.5);
      const id = `w_${this.weaponSeq++}`;
      this.weapons.set(id, {
        id,
        type: 'apex_drone',
        ownerId: r.id,
        ownerTeam: r.team,
        s: startS,
        lat: r.lat,
        yOff: 5.5,
        pos: [wp.x, wp.y, wp.z],
        velS: 118,
        velLat: 0,
        targetId: target?.id ?? null,
        ttl: 11.0,
        maxTtl: 11.0,
      });
      if (target) target.lockedOnBy = r.id;
      void def;
    }
  }

  private findNearestEnemyAhead(shooter: RacerState, maxDist: number): RacerState | null {
    let best: RacerState | null = null;
    let bestDs = maxDist;
    for (const r of this.racers.values()) {
      if (this.isFriendly(shooter, r) || r.eliminated || r.finished) continue;
      const ds = deltaS(shooter.s, r.s, this.spline.totalLength);
      if (ds > 2 && ds < bestDs) {
        bestDs = ds;
        best = r;
      }
    }
    return best;
  }

  private getSortedRacers(): RacerState[] {
    return Array.from(this.racers.values()).sort((a, b) => {
      if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
      if (a.finished && b.finished) return (a.finishTime ?? 9999) - (b.finishTime ?? 9999);
      if (a.finished !== b.finished) return a.finished ? -1 : 1;
      return b.totalProgress - a.totalProgress;
    });
  }

  private applyWeaponHit(attackerId: string, victim: RacerState, weaponId: ActiveWeaponEntity['type'], stunDur: number) {
    const attacker = this.racers.get(attackerId);
    if (victim.phantomTimer > 0) return;

    if (victim.shieldTimer > 0) {
      victim.shieldTimer = 0;
      this.cb.emitEvent({
        type: 'shield_block',
        actorId: attackerId,
        targetId: victim.id,
        pos: victim.pos,
        message: `${victim.name}'s Aegis Shield blocked the hit!`,
      });
      return;
    }

    victim.stunTimer = Math.max(victim.stunTimer, stunDur);
    victim.speed *= 0.32;
    if (attacker && attacker.id !== victim.id) {
      attacker.hitsLanded += 1;
    }

    const mapWeaponId =
      weaponId === 'emp_mine'
        ? 'emp_mine'
        : weaponId === 'homing_orb'
          ? 'homing_orb'
          : weaponId === 'ricochet_disc'
            ? 'ricochet_disc'
            : weaponId === 'apex_drone'
              ? 'apex_drone'
              : 'gravity_bomb';

    this.cb.emitEvent({
      type: 'weapon_hit',
      actorId: attackerId,
      targetId: victim.id,
      weaponId: mapWeaponId,
      pos: victim.pos,
      message: attacker ? `${attacker.name} hit ${victim.name}!` : `${victim.name} was hit!`,
    });
  }

  private tick() {
    const now = Date.now();
    const dt = Math.min(0.06, (now - this.lastTickMs) / 1000);
    this.lastTickMs = now;

    if (this.phase === 'countdown') {
      this.countdownTimer -= dt;
      if (this.countdownTimer <= 0) {
        this.countdownTimer = 0;
        this.phase = 'racing';
      }
      this.broadcastSnapshot();
      return;
    }

    if (this.phase !== 'racing') return;

    this.raceTime += dt;

    // 1. Decay racer timers & clear lock-on flags before recomputing
    for (const r of this.racers.values()) {
      r.shieldTimer = Math.max(0, r.shieldTimer - dt);
      r.stunTimer = Math.max(0, r.stunTimer - dt);
      r.scrambleTimer = Math.max(0, r.scrambleTimer - dt);
      r.phantomTimer = Math.max(0, r.phantomTimer - dt);
      r.spinBoostTimer = Math.max(0, r.spinBoostTimer - dt);
      r.lockedOnBy = null;
    }

    // 2. Respawn item boxes
    for (const box of this.itemBoxes) {
      if (!box.active) {
        box.respawnTimer -= dt;
        if (box.respawnTimer <= 0) box.active = true;
      }
    }

    // 3. Step AI bots
    const sortedBefore = this.getSortedRacers();
    const leaderProgress = sortedBefore[0]?.totalProgress ?? 0;
    const weaponArray = Array.from(this.weapons.values());

    for (const [botId, brain] of this.bots) {
      const r = this.racers.get(botId);
      if (!r) continue;
      stepBotRacer({
        racer: r,
        brain,
        spline: this.spline,
        dt,
        raceTime: this.raceTime,
        speedClass: this.settings.speedClass,
        totalLaps: this.settings.laps,
        leaderProgress,
        activeWeapons: weaponArray,
        onUseWeapon: (id, bwd) => this.handleUseWeapon(id, bwd),
        onFinish: (id) => {
          const b = this.racers.get(id);
          if (b) {
            b.finishTime = this.raceTime;
            this.checkRaceEndTrigger();
          }
        },
      });

      // Bot `?` box pickup
      if (!r.heldWeapon && !r.eliminated && !r.finished) {
        for (const box of this.itemBoxes) {
          if (
            box.active &&
            Math.abs(deltaS(r.s, box.s, this.spline.totalLength)) < 3.4 &&
            Math.abs(r.lat - box.lat) < 2.6
          ) {
            this.handlePickupBox(botId, box.id);
            break;
          }
        }
      }
    }

    // 4. Hyper-Warp Phantom ramming check
    for (const attacker of this.racers.values()) {
      if (attacker.phantomTimer <= 0 || attacker.eliminated) continue;
      for (const victim of this.racers.values()) {
        if (this.isFriendly(attacker, victim) || victim.eliminated || victim.stunTimer > 0.2) continue;
        const d = Math.hypot(deltaS(attacker.s, victim.s, this.spline.totalLength), victim.lat - attacker.lat);
        if (d < 3.2) {
          this.applyWeaponHit(attacker.id, victim, 'emp_mine', 1.1);
        }
      }
    }

    // 5. Step active weapon projectiles & hit detection
    for (const [wid, w] of this.weapons) {
      w.ttl -= dt;
      if (w.ttl <= 0) {
        this.weapons.delete(wid);
        continue;
      }

      const owner = this.racers.get(w.ownerId);
      const frame = this.spline.sampleAtS(w.s);
      const halfW = frame.width * 0.5 - 1.0;

      if (w.type === 'ricochet_disc') {
        w.s = wrapS(w.s + w.velS * dt, this.spline.totalLength);
        w.lat += w.velLat * dt;
        if (w.lat < -halfW || w.lat > halfW) {
          w.lat = clamp(w.lat, -halfW, halfW);
          w.velLat = -w.velLat;
          w.bouncesLeft = (w.bouncesLeft ?? 4) - 1;
          if (w.bouncesLeft < 0) {
            this.weapons.delete(wid);
            continue;
          }
        }
        const wp = this.spline.toWorldPosition(w.s, w.lat, w.yOff);
        w.pos = [wp.x, wp.y, wp.z];
      } else if (w.type === 'homing_orb') {
        let target = w.targetId ? this.racers.get(w.targetId) : undefined;
        if (!target || target.eliminated || target.finished) {
          target = owner ? (this.findNearestEnemyAhead(owner, 180) ?? undefined) : undefined;
          w.targetId = target?.id ?? null;
        }
        w.s = wrapS(w.s + w.velS * dt, this.spline.totalLength);
        if (target) {
          target.lockedOnBy = w.ownerId;
          w.lat += (target.lat - w.lat) * Math.min(1, dt * 8);
          w.yOff += (target.yOff + 1.1 - w.yOff) * Math.min(1, dt * 8);
        }
        const wp = this.spline.toWorldPosition(w.s, w.lat, w.yOff);
        w.pos = [wp.x, wp.y, wp.z];
      } else if (w.type === 'apex_drone') {
        let target = w.targetId ? this.racers.get(w.targetId) : undefined;
        if (!target || target.eliminated || target.finished) {
          const sorted = this.getSortedRacers();
          target = sorted.find((x) => !x.eliminated && !x.finished && (!owner || !this.isFriendly(owner, x)));
          w.targetId = target?.id ?? null;
        }
        if (target) {
          target.lockedOnBy = w.ownerId;
          const ds = deltaS(w.s, target.s, this.spline.totalLength);
          const stepDist = Math.sign(ds || 1) * Math.min(Math.abs(ds), w.velS * dt);
          w.s = wrapS(w.s + stepDist, this.spline.totalLength);
          w.lat += (target.lat - w.lat) * Math.min(1, dt * 9);
          w.yOff = Math.abs(ds) < 18 ? Math.max(1.2, w.yOff - dt * 16) : 5.5;
          const wp = this.spline.toWorldPosition(w.s, w.lat, w.yOff);
          w.pos = [wp.x, wp.y, wp.z];

          if (Math.abs(ds) < 3.6 && Math.abs(w.lat - target.lat) < 3.4) {
            this.applyWeaponHit(w.ownerId, target, 'apex_drone', 2.0);
            this.weapons.delete(wid);
            continue;
          }
        }
      }

      // Collision check for mines, discs, homing orbs
      if (w.type === 'emp_mine' || w.type === 'ricochet_disc' || w.type === 'homing_orb') {
        let hit = false;
        for (const victim of this.racers.values()) {
          if (victim.eliminated || victim.finished) continue;
          if (owner && this.isFriendly(owner, victim)) continue;
          // Small spawn grace on mines
          if (w.type === 'emp_mine' && victim.id === w.ownerId && w.maxTtl - w.ttl < 1.0) continue;

          const ds = Math.abs(deltaS(w.s, victim.s, this.spline.totalLength));
          const dl = Math.abs(w.lat - victim.lat);
          if (ds < 3.0 && dl < 2.6 && Math.abs(victim.yOff - w.yOff) < 3.2) {
            const stun = w.type === 'homing_orb' ? 1.5 : w.type === 'ricochet_disc' ? 1.3 : 1.2;
            this.applyWeaponHit(w.ownerId, victim, w.type, stun);
            hit = true;
            break;
          }
        }
        if (hit) {
          this.weapons.delete(wid);
        }
      }
    }

    // 6. Update Live Rankings (`1st` to `10th`)
    const ranked = this.getSortedRacers();
    ranked.forEach((r, i) => {
      r.rank = i + 1;
    });

    // 7. Knockout Elimination Logic
    if (this.settings.mode === 'knockout') {
      const alive = ranked.filter((r) => !r.eliminated);
      if (alive.length <= 1) {
        this.finalizeRace();
        return;
      }

      if (this.settings.knockoutRule === 'timer_30s') {
        this.knockoutTimer -= dt;
        if (this.knockoutTimer <= 0) {
          this.knockoutTimer = 30.0;
          const last = alive[alive.length - 1];
          if (last) {
            last.eliminated = true;
            this.cb.emitEvent({
              type: 'eliminated',
              targetId: last.id,
              message: `${last.name} ELIMINATED!`,
            });
            if (alive.length - 1 <= 1) {
              this.finalizeRace();
              return;
            }
          }
        }
      } else {
        // Per-lap elimination: when leader enters next lap, eliminate last place
        const leaderLap = alive[0]?.lap ?? 1;
        if (leaderLap > this.lastLapEliminated) {
          this.lastLapEliminated = leaderLap;
          const last = alive[alive.length - 1];
          if (last) {
            last.eliminated = true;
            this.cb.emitEvent({
              type: 'eliminated',
              targetId: last.id,
              message: `LAP GATE ELIMINATION: ${last.name} OUT!`,
            });
          }
        }
      }
    }

    // 8. Finish Grace Timer
    if (this.finishGraceTimer !== null) {
      this.finishGraceTimer -= dt;
      if (this.finishGraceTimer <= 0) {
        this.finalizeRace();
        return;
      }
    }

    this.broadcastSnapshot();
  }

  private checkRaceEndTrigger() {
    const activeHumans = Array.from(this.racers.values()).filter((r) => !r.isBot && !r.eliminated);
    if (activeHumans.length > 0 && activeHumans.every((h) => h.finished)) {
      this.finalizeRace();
      return;
    }
    if (this.finishGraceTimer === null) {
      this.finishGraceTimer = 12.0; // 12s after 1st place crosses line
    }
  }

  private finalizeRace() {
    if (this.phase === 'done') return;
    this.phase = 'done';
    this.stop();

    const sorted = this.getSortedRacers();
    const entries: PodiumEntry[] = sorted.map((r, idx) => {
      const rank = idx + 1;
      const racePoints = GRAND_PRIX_POINTS[idx] ?? 1;
      const prevCup = this.cupPointsBefore.get(r.id) ?? 0;
      return {
        id: r.id,
        name: r.name,
        characterId: r.characterId,
        kartId: r.kartId,
        team: r.team,
        isBot: r.isBot,
        rank,
        finishTime: r.finishTime,
        eliminated: r.eliminated,
        racePoints,
        totalCupPoints: prevCup + racePoints,
        hitsLanded: r.hitsLanded,
        driftTimeTotal: Number(r.driftTimeTotal.toFixed(1)),
      };
    });

    let teamScores: { cyan: number; magenta: number } | null = null;
    if (this.settings.mode === 'team_clash') {
      teamScores = { cyan: 0, magenta: 0 };
      for (const e of entries) {
        if (e.team === 'cyan') teamScores.cyan += e.racePoints;
        else if (e.team === 'magenta') teamScores.magenta += e.racePoints;
      }
    }

    // Superlatives: "Most Hits Landed" and "Drift King"
    const topHits = [...entries].sort((a, b) => b.hitsLanded - a.hitsLanded)[0];
    const topDrift = [...entries].sort((a, b) => b.driftTimeTotal - a.driftTimeTotal)[0];

    const podium: PodiumPayload = {
      trackId: this.trackId,
      mode: this.settings.mode,
      raceNumber: this.raceNumber,
      totalCupRaces: this.totalCupRaces,
      isCupFinal: this.settings.mode === 'grand_prix' && this.raceNumber >= this.totalCupRaces,
      entries,
      teamScores,
      mostHitsPlayer: topHits ? { name: topHits.name, count: topHits.hitsLanded } : null,
      driftKingPlayer: topDrift ? { name: topDrift.name, seconds: topDrift.driftTimeTotal } : null,
      durationSeconds: 10,
    };

    this.cb.onRaceFinished(podium);
  }

  private broadcastSnapshot() {
    this.cb.emitSnapshot({
      serverTime: Date.now(),
      raceTime: this.raceTime,
      phase: this.phase === 'countdown' ? 'countdown' : 'racing',
      phaseTimer: this.countdownTimer,
      knockoutTimer: this.knockoutTimer,
      racers: Array.from(this.racers.values()),
      weapons: Array.from(this.weapons.values()),
      inactiveBoxIds: this.itemBoxes.filter((b) => !b.active).map((b) => b.id),
    });
  }
}
