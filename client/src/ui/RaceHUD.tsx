import React, { useEffect, useRef } from 'react';
import { Volume2, VolumeX, RotateCcw, Eye, Compass } from 'lucide-react';
import type { TrackSpline } from '@shared/spline';
import { WEAPON_MAP } from '@shared/weaponData';
import type { RacerState, RoomSettings, WeaponId } from '@shared/types';
import { WEAPON_ICON_GLYPHS } from '../weapons/WeaponVisuals';
import type { ProjectedLabel } from '../engine/RaceScene';

interface RaceHUDProps {
  spline: TrackSpline;
  settings: RoomSettings;
  myId: string;
  racers: RacerState[];
  labels: ProjectedLabel[];
  mph: number;
  lap: number;
  totalLaps: number;
  hoverBlend: number;
  driftTier: 0 | 1 | 2 | 3;
  driftCharge: number; // 0..2.2
  boostTier: 0 | 1 | 2 | 3 | 4;
  boostTimer: number;
  heldWeapon: WeaponId | null;
  weaponCharges: number;
  rouletteWeapon: WeaponId | null; // non-null while spinning roulette
  countdownValue: number; // >0 during countdown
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
  muted: boolean;
  onToggleMute: () => void;
  onRespawn: () => void;
  onSpectatePrev: () => void;
  onSpectateNext: () => void;
  onSpectateToggleOrbit: () => void;
}

function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
}

export const RaceHUD: React.FC<RaceHUDProps> = ({
  spline,
  settings,
  myId,
  racers,
  labels,
  mph,
  lap,
  totalLaps,
  hoverBlend,
  driftTier,
  driftCharge,
  boostTier,
  boostTimer,
  heldWeapon,
  weaponCharges,
  rouletteWeapon,
  countdownValue,
  goFlash,
  knockoutTimer,
  scrambled,
  incomingLockOn,
  wrongWay,
  eliminated,
  finished,
  spectateName,
  spectateOrbit,
  bannerText,
  muted,
  onToggleMute,
  onRespawn,
  onSpectatePrev,
  onSpectateNext,
  onSpectateToggleOrbit,
}) => {
  const minimapRef = useRef<HTMLCanvasElement | null>(null);

  // Render glowing 2D/3D projected spline minimap (Bottom-Left)
  useEffect(() => {
    const canvas = minimapRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Compute XZ bounds with subtle Y tilt so vertical loops read cleanly on the minimap!
    let minX = Infinity,
      maxX = -Infinity,
      minZ = Infinity,
      maxZ = -Infinity;
    const projected = spline.frames.map((f) => {
      const px = f.pos.x + f.pos.y * 0.25;
      const pz = f.pos.z - f.pos.y * 0.28;
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (pz < minZ) minZ = pz;
      if (pz > maxZ) maxZ = pz;
      return { px, pz, ag: f.antiGrav };
    });

    const pad = 18;
    const scale = Math.min((w - pad * 2) / Math.max(1, maxX - minX), (h - pad * 2) / Math.max(1, maxZ - minZ));
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    const toScreen = (x: number, y: number, z: number) => {
      const px = x + y * 0.25;
      const pz = z - y * 0.28;
      return [(px - cx) * scale + w * 0.5, (pz - cz) * scale + h * 0.5] as const;
    };

    // Draw dark backing track stroke
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 7;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.beginPath();
    projected.forEach((p, i) => {
      const sx = (p.px - cx) * scale + w * 0.5;
      const sy = (p.pz - cz) * scale + h * 0.5;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    });
    ctx.closePath();
    ctx.stroke();

    // Draw glowing neon track segments (cyan normal, magenta anti-grav)
    for (let i = 0; i < projected.length; i += 2) {
      const a = projected[i];
      const b = projected[(i + 2) % projected.length];
      const ax = (a.px - cx) * scale + w * 0.5;
      const ay = (a.pz - cz) * scale + h * 0.5;
      const bx = (b.px - cx) * scale + w * 0.5;
      const by = (b.pz - cz) * scale + h * 0.5;
      ctx.strokeStyle = a.ag ? '#ff2bd6' : '#00f5ff';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
    }

    // Finish line marker
    const f0 = spline.frames[0];
    const [fx, fy] = toScreen(f0.pos.x, f0.pos.y, f0.pos.z);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(fx - 4, fy - 4, 8, 8);

    // Draw color-coded player dots
    for (const r of racers) {
      if (r.eliminated) continue;
      const [rx, ry] = toScreen(r.pos[0], r.pos[1], r.pos[2]);
      const isMe = r.id === myId;
      ctx.beginPath();
      ctx.arc(rx, ry, isMe ? 5.5 : 3.6, 0, Math.PI * 2);
      ctx.fillStyle = isMe
        ? '#00f5ff'
        : r.team === 'cyan'
          ? '#38bdf8'
          : r.team === 'magenta'
            ? '#ff2bd6'
            : r.isBot
              ? '#facc15'
              : '#ff2bd6';
      ctx.fill();
      if (isMe) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
  }, [spline, racers, myId]);

  const activeWeaponId = rouletteWeapon ?? heldWeapon;
  const activeWeaponDef = activeWeaponId ? WEAPON_MAP[activeWeaponId] : null;
  const activeGlyph = activeWeaponId ? WEAPON_ICON_GLYPHS[activeWeaponId] : null;

  // Curved speedometer & boost meter math
  const clampedMph = Math.max(0, Math.min(240, Math.round(mph)));
  const speedFrac = Math.min(1, clampedMph / 210);
  const arcTotal = 188;
  const arcOffset = arcTotal * (1 - speedFrac);

  const chargeFrac = boostTier > 0 ? Math.min(1, boostTimer / 2.2) : Math.min(1, driftCharge / 2.15);
  const segments = 12;
  const litSegments = Math.round(chargeFrac * segments);
  const barColor =
    boostTier >= 4
      ? '#facc15'
      : boostTier === 3 || driftTier === 3
        ? '#ff2bd6'
        : boostTier === 2 || driftTier === 2
          ? '#ff9100'
          : '#00f5ff';

  const sortedRacers = [...racers].sort((a, b) => a.rank - b.rank);

  return (
    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden', zIndex: 10 }}>
      {/* Polarity Scrambler Glitch Fullscreen Overlay */}
      {scrambled && (
        <div
          className="glitch-overlay"
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'center',
            paddingTop: 95,
          }}
        >
          <div
            className="font-display"
            style={{
              padding: '8px 20px',
              borderRadius: 8,
              background: 'rgba(245,158,11,0.32)',
              border: '2px solid #f59e0b',
              color: '#fef08a',
              fontSize: 18,
              fontWeight: 900,
              letterSpacing: '0.14em',
            }}
          >
            ⚡ POLARITY SCRAMBLED — STEERING INVERTED! ⚡
          </div>
        </div>
      )}

      {/* In-World Projected Overhead Player Nameplates (`P1: NAME`) & Lock-On Reticles */}
      {labels.map((lbl) =>
        lbl.visible ? (
          <div
            key={lbl.id}
            style={{
              position: 'absolute',
              left: lbl.x,
              top: lbl.y,
              transform: 'translate(-50%, -100%)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 2,
            }}
          >
            <div
              className="font-display"
              style={{
                padding: '2px 8px',
                borderRadius: 6,
                fontSize: 10,
                fontWeight: 800,
                whiteSpace: 'nowrap',
                background: 'rgba(5, 8, 22, 0.78)',
                border: `1px solid ${lbl.team === 'cyan' ? '#00f5ff' : lbl.team === 'magenta' ? '#ff2bd6' : lbl.isBot ? '#facc15' : '#00f5ff'}`,
                color: lbl.team === 'magenta' ? '#f9a8d4' : '#ffffff',
                boxShadow: '0 0 10px rgba(0,245,255,0.28)',
              }}
            >
              P{lbl.rank}: {lbl.name}
            </div>
            {lbl.lockedOn && (
              <div
                className="lock-reticle"
                style={{
                  position: 'absolute',
                  top: 34,
                  left: '50%',
                  width: 44,
                  height: 44,
                  border: '2px solid #ef4444',
                  borderRadius: 6,
                  boxShadow: '0 0 16px #ef4444',
                }}
              />
            )}
          </div>
        ) : null
      )}

      {/* ============================================================ */}
      {/* TOP-LEFT: GLOWING SQUARE ITEM FRAME + SPINNING ROULETTE      */}
      {/* ============================================================ */}
      <div style={{ position: 'absolute', top: 18, left: 18, display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div
          data-testid="hud-item-frame"
          className={rouletteWeapon ? 'roulette-spinning' : ''}
          style={{
            width: 108,
            height: 108,
            borderRadius: 16,
            background: 'rgba(7, 11, 28, 0.84)',
            border: `2px solid ${activeWeaponDef ? activeWeaponDef.color : '#00f5ff'}`,
            boxShadow: `0 0 24px ${activeWeaponDef ? activeWeaponDef.color : 'rgba(0,245,255,0.45)'}, inset 0 0 18px rgba(0,245,255,0.16)`,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            position: 'relative',
          }}
        >
          {/* Neon corner brackets */}
          <div style={{ position: 'absolute', top: -3, left: -3, width: 14, height: 14, borderTop: '3px solid #ff2bd6', borderLeft: '3px solid #ff2bd6', borderTopLeftRadius: 6 }} />
          <div style={{ position: 'absolute', bottom: -3, right: -3, width: 14, height: 14, borderBottom: '3px solid #00f5ff', borderRight: '3px solid #00f5ff', borderBottomRightRadius: 6 }} />

          {activeWeaponDef && activeGlyph ? (
            <>
              <div
                style={{
                  fontSize: 44,
                  lineHeight: 1,
                  color: activeWeaponDef.color,
                  textShadow: `0 0 18px ${activeWeaponDef.color}`,
                }}
              >
                {activeGlyph.symbol}
              </div>
              <div className="font-display" style={{ fontSize: 10, fontWeight: 900, color: '#fff', marginTop: 4, letterSpacing: '0.06em' }}>
                {activeGlyph.short}
              </div>
              {weaponCharges > 1 && !rouletteWeapon && (
                <div
                  className="font-display"
                  style={{
                    position: 'absolute',
                    top: 6,
                    right: 8,
                    fontSize: 12,
                    fontWeight: 900,
                    color: '#facc15',
                    textShadow: '0 0 8px #facc15',
                  }}
                >
                  x{weaponCharges}
                </div>
              )}
            </>
          ) : (
            <div className="font-display" style={{ fontSize: 28, color: 'rgba(0,245,255,0.3)' }}>
              ?
            </div>
          )}
        </div>

        <div
          className="font-display"
          style={{
            fontSize: 10,
            color: activeWeaponDef ? activeWeaponDef.color : '#94a3b8',
            background: 'rgba(5,8,22,0.72)',
            padding: '3px 8px',
            borderRadius: 6,
            border: '1px solid rgba(255,255,255,0.1)',
            maxWidth: 165,
          }}
        >
          {rouletteWeapon
            ? 'ROLLING ITEM...'
            : activeWeaponDef
              ? `${activeWeaponDef.name} [E]`
              : 'HIT ? BOX FOR ITEM'}
        </div>

        {hoverBlend > 0.35 && (
          <div
            className="font-display"
            style={{
              fontSize: 10,
              fontWeight: 900,
              color: '#ff2bd6',
              background: 'rgba(255,43,214,0.16)',
              border: '1px solid #ff2bd6',
              borderRadius: 6,
              padding: '3px 8px',
              width: 'fit-content',
              letterSpacing: '0.1em',
            }}
          >
            ✦ ANTI-GRAV HOVER
          </div>
        )}
      </div>

      {/* ============================================================ */}
      {/* TOP-RIGHT: LAP X/Y + LIVE 1ST–10TH RACE STANDINGS            */}
      {/* ============================================================ */}
      <div style={{ position: 'absolute', top: 18, right: 18, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            style={{
              pointerEvents: 'auto',
              width: 34,
              height: 34,
              borderRadius: 8,
              border: '1px solid rgba(0,245,255,0.45)',
              background: 'rgba(7,11,28,0.84)',
              color: '#00f5ff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
            title="Respawn on Track [R]"
            onClick={onRespawn}
          >
            <RotateCcw size={16} />
          </button>
          <button
            style={{
              pointerEvents: 'auto',
              width: 34,
              height: 34,
              borderRadius: 8,
              border: '1px solid rgba(0,245,255,0.45)',
              background: 'rgba(7,11,28,0.84)',
              color: muted ? '#ef4444' : '#00f5ff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
            title={muted ? 'Unmute Audio' : 'Mute Audio'}
            onClick={onToggleMute}
          >
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>

          <div
            data-testid="hud-lap"
            className="font-display"
            style={{
              padding: '6px 16px',
              borderRadius: 10,
              background: 'rgba(7, 11, 28, 0.86)',
              border: '2px solid #00f5ff',
              boxShadow: '0 0 18px rgba(0,245,255,0.35)',
              fontSize: 18,
              fontWeight: 900,
              letterSpacing: '0.1em',
            }}
          >
            LAP <span style={{ color: '#00f5ff' }}>{Math.min(lap, totalLaps)}</span>/{totalLaps}
          </div>
        </div>

        {settings.mode === 'knockout' && (
          <div
            className="font-display"
            style={{
              padding: '4px 12px',
              borderRadius: 8,
              background: 'rgba(239,68,68,0.22)',
              border: '1px solid #ef4444',
              color: '#fecaca',
              fontSize: 11,
              fontWeight: 800,
            }}
          >
            {settings.knockoutRule === 'timer_30s'
              ? `KNOCKOUT IN ${Math.ceil(knockoutTimer)}s`
              : 'KNOCKOUT: PER-LAP GATE'}
          </div>
        )}

        {/* Live 1st to 10th Standings Leaderboard highlighting YOU in cyan */}
        <div
          data-testid="hud-standings"
          className="cyber-panel"
          style={{
            width: 215,
            padding: '8px 10px',
            display: 'flex',
            flexDirection: 'column',
            gap: 3,
          }}
        >
          {sortedRacers.map((r) => {
            const isMe = r.id === myId;
            return (
              <div
                key={r.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '3px 7px',
                  borderRadius: 6,
                  fontSize: 12,
                  fontWeight: isMe ? 800 : 600,
                  background: isMe ? 'rgba(0, 245, 255, 0.25)' : 'rgba(15, 23, 42, 0.45)',
                  border: isMe ? '1px solid #00f5ff' : '1px solid transparent',
                  color: r.eliminated ? '#64748b' : isMe ? '#00f5ff' : '#e2e8f0',
                  textDecoration: r.eliminated ? 'line-through' : 'none',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, overflow: 'hidden' }}>
                  <span className="font-display" style={{ width: 28, fontSize: 10, color: r.rank === 1 ? '#facc15' : isMe ? '#00f5ff' : '#94a3b8' }}>
                    {ordinal(r.rank)}
                  </span>
                  {r.team !== 'none' && (
                    <span
                      style={{
                        width: 7,
                        height: 7,
                        borderRadius: '50%',
                        background: r.team === 'cyan' ? '#00f5ff' : '#ff2bd6',
                        flexShrink: 0,
                      }}
                    />
                  )}
                  <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 112 }}>
                    {isMe ? 'YOU' : r.name}
                  </span>
                </div>
                <span className="font-display" style={{ fontSize: 9, color: r.finished ? '#10b981' : '#94a3b8' }}>
                  {r.eliminated ? 'OUT' : r.finished ? 'FIN' : `L${r.lap}`}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* ============================================================ */}
      {/* BOTTOM-LEFT: GLOWING 2D/3D SPLINE MINIMAP                    */}
      {/* ============================================================ */}
      <div
        data-testid="hud-minimap"
        className="cyber-panel"
        style={{
          position: 'absolute',
          bottom: 18,
          left: 18,
          width: 196,
          height: 168,
          padding: 6,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
        }}
      >
        <div className="font-display" style={{ fontSize: 9, color: '#00f5ff', letterSpacing: '0.12em', marginBottom: 2 }}>
          {spline.def.name.toUpperCase()}
        </div>
        <canvas ref={minimapRef} width={182} height={142} />
      </div>

      {/* ============================================================ */}
      {/* BOTTOM-RIGHT: CURVED DIGITAL SPEEDOMETER (MPH) + BOOST BAR   */}
      {/* ============================================================ */}
      <div
        data-testid="hud-speedometer"
        className="cyber-panel"
        style={{
          position: 'absolute',
          bottom: 18,
          right: 18,
          width: 230,
          padding: '10px 14px 12px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          borderColor: boostTier > 0 ? barColor : 'rgba(0,245,255,0.45)',
          boxShadow: `0 0 24px ${boostTier > 0 ? barColor : 'rgba(0,245,255,0.22)'}`,
        }}
      >
        <div style={{ position: 'relative', width: 190, height: 102 }}>
          <svg viewBox="0 0 200 115" width="190" height="108">
            <defs>
              <linearGradient id="speedGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#00f5ff" />
                <stop offset="55%" stopColor="#a855f7" />
                <stop offset="100%" stopColor="#ff2bd6" />
              </linearGradient>
            </defs>
            {/* Background track arc */}
            <path
              d="M 22 98 A 78 78 0 0 1 178 98"
              fill="none"
              stroke="rgba(255,255,255,0.12)"
              strokeWidth="12"
              strokeLinecap="round"
            />
            {/* Active curved speed arc */}
            <path
              d="M 22 98 A 78 78 0 0 1 178 98"
              fill="none"
              stroke="url(#speedGrad)"
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={arcTotal}
              strokeDashoffset={arcOffset}
            />
          </svg>
          <div
            style={{
              position: 'absolute',
              bottom: 6,
              left: 0,
              right: 0,
              textAlign: 'center',
            }}
          >
            <div className="font-display" style={{ fontSize: 36, fontWeight: 900, lineHeight: 1, color: '#fff', textShadow: '0 0 16px rgba(0,245,255,0.65)' }}>
              {clampedMph}
            </div>
            <div className="font-display" style={{ fontSize: 11, color: '#00f5ff', letterSpacing: '0.18em' }}>
              MPH • {settings.speedClass.toUpperCase()}
            </div>
          </div>
        </div>

        {/* Segmented Glowing Boost / 3-Tier Drift Charge Bar */}
        <div style={{ width: '100%', marginTop: 4 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 9, marginBottom: 3 }} className="font-display">
            <span style={{ color: barColor }}>
              {boostTier >= 4
                ? 'OVERDRIVE BOOST'
                : boostTier > 0
                  ? `TURBO TIER ${boostTier}`
                  : driftTier > 0
                    ? `DRIFT TIER ${driftTier}`
                    : 'DRIFT / BOOST'}
            </span>
            <span style={{ color: '#94a3b8' }}>
              {driftTier === 3 ? 'MAGENTA' : driftTier === 2 ? 'ORANGE' : driftTier === 1 ? 'BLUE' : ''}
            </span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${segments}, 1fr)`, gap: 3 }}>
            {Array.from({ length: segments }).map((_, i) => {
              const lit = i < litSegments;
              const segCol = i >= 9 ? '#ff2bd6' : i >= 5 ? '#ff9100' : '#00f5ff';
              return (
                <div
                  key={i}
                  style={{
                    height: 9,
                    borderRadius: 2,
                    background: lit ? (boostTier >= 4 ? '#facc15' : segCol) : 'rgba(255,255,255,0.1)',
                    boxShadow: lit ? `0 0 8px ${boostTier >= 4 ? '#facc15' : segCol}` : 'none',
                  }}
                />
              );
            })}
          </div>
        </div>
      </div>

      {/* ============================================================ */}
      {/* CENTER OVERLAYS: COUNTDOWN / ALERTS / SPECTATOR DRONE CAM    */}
      {/* ============================================================ */}
      {(countdownValue > 0 || goFlash) && (
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div
            key={goFlash ? 'GO' : Math.ceil(countdownValue)}
            className="font-display countdown-pop"
            style={{
              fontSize: goFlash ? 92 : 112,
              fontWeight: 900,
              color: goFlash ? '#10b981' : countdownValue <= 1 ? '#facc15' : '#00f5ff',
              textShadow: `0 0 40px ${goFlash ? '#10b981' : '#00f5ff'}`,
            }}
          >
            {goFlash ? 'GO!' : Math.min(3, Math.ceil(countdownValue))}
          </div>
        </div>
      )}

      {incomingLockOn && (
        <div style={{ position: 'absolute', top: 24, left: '50%', transform: 'translateX(-50%)' }}>
          <div
            className="font-display"
            style={{
              padding: '6px 18px',
              borderRadius: 8,
              background: 'rgba(239,68,68,0.28)',
              border: '2px solid #ef4444',
              color: '#fecaca',
              fontSize: 14,
              fontWeight: 900,
              letterSpacing: '0.12em',
            }}
          >
            ⚠ WARNING: INCOMING LOCK-ON!
          </div>
        </div>
      )}

      {wrongWay && (
        <div style={{ position: 'absolute', top: 82, left: '50%', transform: 'translateX(-50%)' }}>
          <div className="font-display" style={{ padding: '6px 18px', borderRadius: 8, background: 'rgba(239,68,68,0.8)', fontSize: 18, fontWeight: 900 }}>
            WRONG WAY!
          </div>
        </div>
      )}

      {bannerText && !countdownValue && (
        <div style={{ position: 'absolute', top: 120, left: '50%', transform: 'translateX(-50%)' }}>
          <div
            className="font-display"
            style={{
              padding: '7px 20px',
              borderRadius: 999,
              background: 'rgba(7, 11, 28, 0.85)',
              border: '1px solid #ff2bd6',
              boxShadow: '0 0 22px rgba(255,43,214,0.45)',
              color: '#ffffff',
              fontSize: 15,
              fontWeight: 800,
              letterSpacing: '0.08em',
            }}
          >
            {bannerText}
          </div>
        </div>
      )}

      {finished && !eliminated && (
        <div style={{ position: 'absolute', top: '38%', left: '50%', transform: 'translateX(-50%)' }}>
          <div
            className="font-display"
            style={{
              padding: '12px 32px',
              borderRadius: 14,
              background: 'rgba(5, 8, 22, 0.88)',
              border: '2px solid #facc15',
              boxShadow: '0 0 32px rgba(250,204,21,0.55)',
              fontSize: 32,
              fontWeight: 900,
              color: '#facc15',
            }}
          >
            FINISH!
          </div>
        </div>
      )}

      {eliminated && (
        <div
          style={{
            position: 'absolute',
            bottom: 24,
            left: '50%',
            transform: 'translateX(-50%)',
            pointerEvents: 'auto',
          }}
        >
          <div className="cyber-panel" style={{ padding: '10px 16px', display: 'flex', alignItems: 'center', gap: 12, borderColor: '#ef4444' }}>
            <span className="font-display" style={{ fontSize: 12, color: '#ef4444', fontWeight: 900 }}>
              ELIMINATED — DRONE CAM:
            </span>
            <span className="font-display" style={{ fontSize: 12, color: '#00f5ff' }}>
              <Eye size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
              {spectateName}
            </span>
            <button className="cyber-btn" style={{ padding: '4px 10px', fontSize: 11 }} onClick={onSpectatePrev}>
              ◀ PREV
            </button>
            <button className="cyber-btn" style={{ padding: '4px 10px', fontSize: 11 }} onClick={onSpectateNext}>
              NEXT ▶
            </button>
            <button className="cyber-btn cyber-btn-magenta" style={{ padding: '4px 10px', fontSize: 11 }} onClick={onSpectateToggleOrbit}>
              <Compass size={13} /> {spectateOrbit ? 'FOLLOW CAM' : 'FREE ORBIT'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
