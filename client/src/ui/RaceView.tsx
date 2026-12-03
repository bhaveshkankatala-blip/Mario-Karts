import React, { useEffect, useMemo, useRef, useState } from 'react';
import { TrackSpline } from '@shared/spline';
import { getTrackDef } from '@shared/trackData';
import { WEAPONS } from '@shared/weaponData';
import type {
  RaceEventPayload,
  RaceSnapshotPayload,
  RaceStartPayload,
  RacerState,
  WeaponId,
} from '@shared/types';
import { RaceScene, type ProjectedLabel } from '../engine/RaceScene';
import { InputManager } from '../physics/InputManager';
import { KartPhysicsController } from '../physics/KartPhysics';
import { soundEngine } from '../audio/SoundEngine';
import { socketClient } from '../network/SocketClient';
import { RaceHUD } from './RaceHUD';

interface RaceViewProps {
  myId: string;
  startPayload: RaceStartPayload;
  latestSnapshotRef: React.MutableRefObject<RaceSnapshotPayload | null>;
  eventQueueRef: React.MutableRefObject<RaceEventPayload[]>;
}

export const RaceView: React.FC<RaceViewProps> = ({
  myId,
  startPayload,
  latestSnapshotRef,
  eventQueueRef,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<RaceScene | null>(null);
  const physRef = useRef<KartPhysicsController | null>(null);

  const spline = useMemo(() => new TrackSpline(getTrackDef(startPayload.trackId), 600), [startPayload.trackId]);

  const [hudState, setHudState] = useState<{
    racers: RacerState[];
    labels: ProjectedLabel[];
    mph: number;
    lap: number;
    hoverBlend: number;
    driftTier: 0 | 1 | 2 | 3;
    driftCharge: number;
    boostTier: 0 | 1 | 2 | 3 | 4;
    boostTimer: number;
    heldWeapon: WeaponId | null;
    weaponCharges: number;
    rouletteWeapon: WeaponId | null;
    countdownValue: number;
    goFlash: boolean;
    knockoutTimer: number;
    scrambled: boolean;
    incomingLockOn: boolean;
    wrongWay: boolean;
    eliminated: boolean;
    finished: boolean;
    spectateName: string;
    spectateOrbit: boolean;
    bannerText: string | null;
  }>({
    racers: startPayload.racers,
    labels: [],
    mph: 0,
    lap: 1,
    hoverBlend: 0,
    driftTier: 0,
    driftCharge: 0,
    boostTier: 0,
    boostTimer: 0,
    heldWeapon: null,
    weaponCharges: 0,
    rouletteWeapon: null,
    countdownValue: startPayload.countdownSeconds,
    goFlash: false,
    knockoutTimer: 30,
    scrambled: false,
    incomingLockOn: false,
    wrongWay: false,
    eliminated: false,
    finished: false,
    spectateName: '',
    spectateOrbit: false,
    bannerText: null,
  });

  const [muted, setMuted] = useState(() => soundEngine.isMuted());

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new RaceScene(container, spline, startPayload.itemBoxes);
    sceneRef.current = scene;

    const myStart = startPayload.racers.find((r) => r.id === myId) ?? startPayload.racers[0];
    const phys = new KartPhysicsController(
      myId,
      myStart.kartId,
      spline,
      startPayload.settings.speedClass,
      startPayload.settings.laps,
      myStart.totalProgress,
      myStart.lat
    );
    physRef.current = phys;

    const input = new InputManager();
    input.attach();

    let rafId = 0;
    let lastMs = performance.now();
    let lastNetSend = 0;
    let lastHudSync = 0;
    let lastSnapSeen: RaceSnapshotPayload | null = null;
    let lastBeepInt = 4;
    let goFlashUntil = 0;
    let bannerMsg: string | null = null;
    let bannerUntil = 0;

    // Roulette state
    let rouletteEndTime = 0;
    let rouletteStep = 0;
    let lastRouletteTick = 0;
    let rouletteDisplay: WeaponId | null = null;
    const pickupCooldowns = new Map<string, number>();

    const showBanner = (text: string, durMs = 1800) => {
      bannerMsg = text;
      bannerUntil = performance.now() + durMs;
    };

    const cycleSpectate = (delta: number) => {
      const snap = latestSnapshotRef.current;
      const alive = (snap?.racers ?? startPayload.racers).filter((r) => !r.eliminated);
      if (alive.length === 0) return;
      const curIdx = alive.findIndex((r) => r.id === scene.spectateTargetId);
      const nextIdx = (curIdx + delta + alive.length) % alive.length;
      scene.spectateTargetId = alive[nextIdx].id;
    };

    const tick = () => {
      rafId = requestAnimationFrame(tick);
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastMs) / 1000);
      lastMs = now;

      const snap = latestSnapshotRef.current;
      if (snap && snap !== lastSnapSeen) {
        lastSnapSeen = snap;
        scene.pushSnapshotForInterpolation(snap.racers, myId);
        const meInSnap = snap.racers.find((r) => r.id === myId);
        if (meInSnap) {
          phys.syncServerStatus(meInSnap);
        }
      }

      // Process discrete server race events
      while (eventQueueRef.current.length > 0) {
        const ev = eventQueueRef.current.shift()!;
        if (ev.type === 'item_awarded' && ev.actorId === myId && ev.weaponId) {
          rouletteEndTime = now + 1050;
          rouletteStep = 0;
          lastRouletteTick = now;
          rouletteDisplay = WEAPONS[0].id;
        } else if (ev.type === 'weapon_fired' && ev.actorId === myId && ev.weaponId) {
          soundEngine.playWeaponFire(ev.weaponId);
          if (ev.weaponId === 'overdrive_nitro') {
            phys.grantExternalBoost(2.5, 1.44, 4);
            showBanner('OVERDRIVE NITRO!', 1600);
          } else if (ev.weaponId === 'hyper_warp') {
            phys.grantExternalBoost(5.0, 1.5, 4);
            showBanner('HYPER-WARP PHANTOM ENGAGED!', 2000);
          } else if (ev.weaponId === 'aegis_shield') {
            showBanner('AEGIS HOLO-SHIELD ACTIVE', 1500);
          }
        } else if (ev.type === 'weapon_hit') {
          if (ev.pos) scene.spawnBurst(ev.pos, '#ff2bd6', 18);
          if (ev.targetId === myId) {
            soundEngine.playHit();
            if (ev.weaponId === 'emp_mine') phys.applyEmpDrain();
            else phys.applyStun(ev.weaponId === 'apex_drone' ? 2.0 : 1.4);
            showBanner(ev.message || 'HIT!', 1500);
          } else if (ev.actorId === myId) {
            soundEngine.playItemLocked();
            showBanner(`DIRECT HIT! ${ev.message || ''}`, 1500);
          }
        } else if (ev.type === 'shield_block') {
          if (ev.pos) scene.spawnBurst(ev.pos, '#00f5ff', 14);
          if (ev.targetId === myId || ev.actorId === myId) {
            soundEngine.playShieldBlock();
            showBanner('AEGIS SHIELD BLOCKED HIT!', 1500);
          }
        } else if (ev.type === 'spin_boost') {
          if (ev.pos) scene.spawnBurst(ev.pos, '#00f5ff', 14);
          if (ev.actorId === myId || ev.targetId === myId) {
            soundEngine.playSpinBoost();
            phys.grantExternalBoost(0.9, 1.24, 2);
            showBanner('⚡ ANTI-GRAV SPIN BOOST! ⚡', 1400);
          }
        } else if (ev.type === 'scrambled' && ev.targetId === myId) {
          soundEngine.playWeaponFire('polarity_scrambler');
          showBanner('POLARITY SCRAMBLED!', 1800);
        } else if (ev.type === 'grapple_pull') {
          if (ev.actorId === myId) {
            phys.grantExternalBoost(1.5, 1.38, 3);
            soundEngine.playBoost(3);
            showBanner('GRAPPLE SLINGSHOT!', 1400);
          } else if (ev.targetId === myId) {
            phys.applyGrappleSap();
            showBanner('SPEED SAPPED BY GRAPPLE!', 1400);
          }
        } else if (ev.type === 'eliminated') {
          showBanner(ev.message || 'RACER ELIMINATED!', 2400);
          if (ev.targetId === myId) {
            soundEngine.playHit();
          }
        }
      }

      // Roulette animation ticks
      if (rouletteEndTime > 0) {
        if (now >= rouletteEndTime) {
          rouletteEndTime = 0;
          rouletteDisplay = null;
          soundEngine.playItemLocked();
        } else if (now - lastRouletteTick >= 85) {
          lastRouletteTick = now;
          rouletteStep++;
          rouletteDisplay = WEAPONS[rouletteStep % WEAPONS.length].id;
          soundEngine.playRouletteTick(rouletteStep);
        }
      }

      const phase = snap?.phase ?? 'countdown';
      const countdownLeft = phase === 'countdown' ? (snap?.phaseTimer ?? 3) : 0;
      const raceTime = snap?.raceTime ?? 0;

      // Countdown 3-2-1-GO beeps
      if (phase === 'countdown') {
        const cInt = Math.ceil(countdownLeft);
        if (cInt <= 3 && cInt >= 1 && cInt < lastBeepInt) {
          lastBeepInt = cInt;
          soundEngine.playCountdownBeep(false);
        }
      } else if (lastBeepInt !== 0) {
        lastBeepInt = 0;
        goFlashUntil = now + 900;
        soundEngine.playCountdownBeep(true);
      }

      const driveInput = input.poll();

      // Spectator Drone Cam controls when eliminated in Knockout
      if (phys.eliminated) {
        if (driveInput.spectatePrevPressed) cycleSpectate(-1);
        if (driveInput.spectateNextPressed) cycleSpectate(1);
        if (driveInput.spectateOrbitToggle) scene.spectateFreeOrbit = !scene.spectateFreeOrbit;
      }

      const racers = snap?.racers ?? startPayload.racers;
      const meServer = racers.find((r) => r.id === myId);
      const inactiveSet = new Set(snap?.inactiveBoxIds ?? []);

      // Fire weapon when pressing E / F (or Gamepad X/Y)
      if (driveInput.fireJustPressed && phase === 'racing' && !phys.eliminated && !phys.finished && meServer?.heldWeapon && rouletteEndTime === 0) {
        socketClient.useWeapon(driveInput.fireBackward);
      }

      // Active boxes for pickup collision
      const activeBoxes = startPayload.itemBoxes.filter((b) => {
        if (inactiveSet.has(b.id)) return false;
        const cd = pickupCooldowns.get(b.id) ?? 0;
        return now > cd;
      });

      // Step local predicted anti-gravity physics
      phys.step(dt, raceTime, phase === 'racing', driveInput, racers, snap?.weapons ?? [], activeBoxes, {
        onHop: () => soundEngine.playHop(),
        onBoost: (tier) => {
          soundEngine.playBoost(tier);
          scene.spawnBurst(phys.pos, tier === 3 ? '#ff2bd6' : tier === 2 ? '#ff9100' : '#00f5ff', 8);
        },
        onSpinBoost: (otherId) => {
          soundEngine.playSpinBoost();
          scene.spawnBurst(phys.pos, '#00f5ff', 14);
          socketClient.reportSpinBoost(otherId);
          showBanner('⚡ ANTI-GRAV SPIN BOOST! ⚡', 1300);
        },
        onPickupBox: (boxId) => {
          if (meServer?.heldWeapon || rouletteEndTime > 0) return;
          pickupCooldowns.set(boxId, now + 1800);
          socketClient.pickupBox(boxId);
        },
        onLapComplete: (newLap) => {
          const isFinal = newLap === startPayload.settings.laps;
          soundEngine.playLapFanfare(isFinal);
          showBanner(isFinal ? '🔥 FINAL LAP! 🔥' : `LAP ${newLap} / ${startPayload.settings.laps}`, 1800);
        },
        onFinish: () => {
          soundEngine.playFinishFanfare();
          showBanner('RACE FINISHED!', 3000);
        },
        onPortalWarp: () => {
          soundEngine.playWeaponFire('hyper_warp');
          scene.spawnBurst(phys.pos, '#ff2bd6', 20);
          showBanner('✦ PHASE PORTAL WARP! ✦', 1400);
        },
        onHazardHit: (reason) => {
          soundEngine.playHit();
          scene.spawnBurst(phys.pos, '#ff9100', 14);
          showBanner(reason, 1300);
        },
      });

      // Continuous procedural engine/hover/drift audio
      soundEngine.updateDriving(
        phys.speed,
        phys.hoverBlend,
        phys.driftDir,
        phys.driftTier,
        phase === 'racing' && !phys.eliminated
      );

      // Transmit client state at ~28 Hz (36ms)
      if (now - lastNetSend >= 35) {
        lastNetSend = now;
        socketClient.sendDriveState(phys.toPacket());
      }

      // Render 3D scene & get projected overhead nameplates
      const labels = scene.renderFrame({
        dt,
        raceTime,
        localId: myId,
        localState: {
          pos: phys.pos,
          quat: phys.quat,
          s: phys.s,
          speed: phys.speed,
          steer: phys.steer,
          hoverBlend: phys.hoverBlend,
          driftDir: phys.driftDir,
          driftTier: phys.driftTier,
          boostTier: phys.boostTier,
          shielded: phys.shieldTimer > 0,
          scrambled: phys.scrambleTimer > 0,
          phantom: phys.phantomTimer > 0,
          slipstream: phys.slipstreamActive,
          spinBoost: phys.spinBoostTimer > 0,
          stunned: phys.stunTimer > 0,
          eliminated: phys.eliminated,
        },
        racers,
        weapons: snap?.weapons ?? [],
        inactiveBoxIds: inactiveSet,
      });

      // Throttle React HUD updates to ~20 Hz (50ms) for ultra-smooth 60 FPS WebGL canvas
      if (now - lastHudSync >= 50) {
        lastHudSync = now;
        const specRacer = racers.find((r) => r.id === scene.spectateTargetId);
        // Merge local lap/pos into local entry so minimap & standings feel instantaneous
        const mergedRacers = racers.map((r) =>
          r.id === myId ? { ...r, pos: phys.pos, lap: phys.lap } : r
        );

        setHudState({
          racers: mergedRacers,
          labels,
          mph: Math.abs(phys.speed) * 2.55,
          lap: phys.lap,
          hoverBlend: phys.hoverBlend,
          driftTier: phys.driftTier,
          driftCharge: phys.driftCharge,
          boostTier: phys.boostTier,
          boostTimer: phys.boostTimer,
          heldWeapon: meServer?.heldWeapon ?? null,
          weaponCharges: meServer?.weaponCharges ?? 0,
          rouletteWeapon: rouletteDisplay,
          countdownValue: countdownLeft,
          goFlash: now < goFlashUntil,
          knockoutTimer: snap?.knockoutTimer ?? 30,
          scrambled: phys.scrambleTimer > 0,
          incomingLockOn: meServer?.lockedOnBy !== null && meServer?.lockedOnBy !== undefined,
          wrongWay: phys.wrongWay,
          eliminated: phys.eliminated,
          finished: phys.finished,
          spectateName: specRacer?.name ?? 'LEADER',
          spectateOrbit: scene.spectateFreeOrbit,
          bannerText: now < bannerUntil ? bannerMsg : null,
        });
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      input.detach();
      soundEngine.updateDriving(0, 0, 0, 0, false);
      scene.dispose();
      sceneRef.current = null;
      physRef.current = null;
    };
  }, [myId, spline, startPayload, latestSnapshotRef, eventQueueRef]);

  const toggleMute = () => {
    soundEngine.unlock();
    const next = !muted;
    soundEngine.setMuted(next);
    setMuted(next);
  };

  const handleSpectateCycle = (delta: number) => {
    const scene = sceneRef.current;
    if (!scene) return;
    const alive = hudState.racers.filter((r) => !r.eliminated);
    if (alive.length === 0) return;
    const idx = alive.findIndex((r) => r.id === scene.spectateTargetId);
    scene.spectateTargetId = alive[(idx + delta + alive.length) % alive.length].id;
  };

  const handleSpectateOrbit = () => {
    const scene = sceneRef.current;
    if (!scene) return;
    scene.spectateFreeOrbit = !scene.spectateFreeOrbit;
  };

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden', background: '#040612' }}>
      <div ref={mountRef} style={{ width: '100%', height: '100%' }} data-testid="race-canvas-container" />
      <RaceHUD
        spline={spline}
        settings={startPayload.settings}
        myId={myId}
        racers={hudState.racers}
        labels={hudState.labels}
        mph={hudState.mph}
        lap={hudState.lap}
        totalLaps={startPayload.settings.laps}
        hoverBlend={hudState.hoverBlend}
        driftTier={hudState.driftTier}
        driftCharge={hudState.driftCharge}
        boostTier={hudState.boostTier}
        boostTimer={hudState.boostTimer}
        heldWeapon={hudState.heldWeapon}
        weaponCharges={hudState.weaponCharges}
        rouletteWeapon={hudState.rouletteWeapon}
        countdownValue={hudState.countdownValue}
        goFlash={hudState.goFlash}
        knockoutTimer={hudState.knockoutTimer}
        scrambled={hudState.scrambled}
        incomingLockOn={hudState.incomingLockOn}
        wrongWay={hudState.wrongWay}
        eliminated={hudState.eliminated}
        finished={hudState.finished}
        spectateName={hudState.spectateName}
        spectateOrbit={hudState.spectateOrbit}
        bannerText={hudState.bannerText}
        muted={muted}
        onToggleMute={toggleMute}
        onRespawn={() => physRef.current?.respawn()}
        onSpectatePrev={() => handleSpectateCycle(-1)}
        onSpectateNext={() => handleSpectateCycle(1)}
        onSpectateToggleOrbit={handleSpectateOrbit}
      />
    </div>
  );
};
