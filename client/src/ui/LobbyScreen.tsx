import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Copy,
  Check,
  Crown,
  Play,
  LogOut,
  Users,
  Cpu,
  Sliders,
  Sparkles,
  Trophy,
  Skull,
  Swords,
  Car,
  Smile,
} from 'lucide-react';
import { KARTS, getKartDef } from '@shared/kartData';
import { CHARACTERS, getCharacterDef } from '@shared/characterData';
import { TRACKS } from '@shared/trackData';
import type {
  GameMode,
  KartClass,
  KnockoutRule,
  RoomSettings,
  RoomStatePayload,
  SpeedClass,
  TeamId,
  TrackId,
  WeaponPreset,
} from '@shared/types';
import { GaragePreview } from '../engine/GaragePreview';
import { renderAllCharacterPortraits } from '../characters/CharacterPortraits';
import { soundEngine } from '../audio/SoundEngine';

interface LobbyScreenProps {
  room: RoomStatePayload;
  myId: string;
  onUpdatePlayer: (patch: { name?: string; characterId?: string; kartId?: string; team?: TeamId }) => void;
  onUpdateSettings: (patch: Partial<RoomSettings>) => void;
  onStartRace: () => void;
  onLeaveRoom: () => void;
}

const STAT_COLORS = {
  spd: '#00f5ff',
  acc: '#10b981',
  drf: '#ff2bd6',
  wgt: '#facc15',
};

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  room,
  myId,
  onUpdatePlayer,
  onUpdateSettings,
  onStartRace,
  onLeaveRoom,
}) => {
  const me = room.players.find((p) => p.id === myId);
  const isHost = !!me?.isHost;
  const selectedKart = getKartDef(me?.kartId ?? 'starbolt_gt');
  const selectedChar = getCharacterDef(me?.characterId ?? 'red_ace');

  const [garageTab, setGarageTab] = useState<'drivers' | 'karts'>('drivers');
  const [classFilter, setClassFilter] = useState<'All' | KartClass>('All');
  const [hoverDemo, setHoverDemo] = useState(false);
  const [copied, setCopied] = useState(false);
  const [portraits, setPortraits] = useState<Record<string, string>>({});

  const previewContainerRef = useRef<HTMLDivElement | null>(null);
  const garageRef = useRef<GaragePreview | null>(null);

  useEffect(() => {
    setPortraits(renderAllCharacterPortraits());
  }, []);

  useEffect(() => {
    if (!previewContainerRef.current) return;
    const gp = new GaragePreview(
      previewContainerRef.current,
      selectedKart.id,
      room.settings.mode === 'team_clash' ? me?.team ?? 'cyan' : 'none',
      selectedChar.id
    );
    gp.setHoverDemo(hoverDemo);
    garageRef.current = gp;
    return () => {
      gp.dispose();
      garageRef.current = null;
    };
    // Mount once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    garageRef.current?.setKart(
      selectedKart.id,
      room.settings.mode === 'team_clash' ? me?.team ?? 'cyan' : 'none',
      selectedChar.id
    );
  }, [selectedKart.id, selectedChar.id, me?.team, room.settings.mode]);

  useEffect(() => {
    garageRef.current?.setHoverDemo(hoverDemo);
  }, [hoverDemo]);

  const filteredKarts = useMemo(
    () => (classFilter === 'All' ? KARTS : KARTS.filter((k) => k.kartClass === classFilter)),
    [classFilter]
  );

  const inviteUrl = `${window.location.origin}${window.location.pathname}?room=${room.code}`;

  const copyInvite = () => {
    navigator.clipboard?.writeText(inviteUrl).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const humanCount = room.players.filter((p) => !p.isBot).length;

  return (
    <div
      className="cyber-bg"
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        padding: 14,
        gap: 12,
        overflow: 'hidden',
      }}
    >
      {/* Top Header Bar */}
      <div
        className="cyber-panel"
        style={{
          padding: '10px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          zIndex: 2,
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <span className="font-display" style={{ fontSize: 20, fontWeight: 900, color: '#00f5ff', letterSpacing: '0.08em' }}>
            HYPERDRIFT GARAGE
          </span>
          <div
            style={{
              padding: '5px 12px',
              borderRadius: 8,
              background: 'rgba(255,43,214,0.16)',
              border: '1px solid #ff2bd6',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <span style={{ fontSize: 11, color: '#f9a8d4' }} className="font-display">
              ROOM CODE
            </span>
            <span className="font-display" style={{ fontSize: 18, fontWeight: 900, letterSpacing: '0.18em', color: '#fff' }} data-testid="room-code">
              {room.code}
            </span>
          </div>
          <button className="cyber-btn" style={{ padding: '6px 12px', fontSize: 11 }} onClick={copyInvite}>
            {copied ? <Check size={14} color="#10b981" /> : <Copy size={14} />}
            {copied ? 'COPIED INVITE URL!' : 'COPY INVITE URL'}
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ fontSize: 13, color: '#cbd5e1', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Users size={15} color="#00f5ff" /> {humanCount}/10 HUMANS
            {room.settings.botFill ? ' (+ AI FILL TO 10)' : ' (PURE HUMANS)'}
          </span>
          <button
            className="cyber-btn"
            style={{ padding: '6px 12px', fontSize: 11, borderColor: 'rgba(239,68,68,0.55)' }}
            onClick={onLeaveRoom}
          >
            <LogOut size={14} /> LEAVE
          </button>
        </div>
      </div>

      {/* Main 3-Column Garage + Settings Grid */}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          display: 'grid',
          gridTemplateColumns: '1.35fr 1.05fr 0.92fr',
          gap: 12,
          zIndex: 2,
        }}
      >
        {/* Column 1: Live 3D Character+Kart Showcase + 18 Drivers / 20 Karts Selector */}
        <div className="cyber-panel" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 9, minHeight: 0 }}>
          {/* 3D Studio PBR Pedestal Canvas */}
          <div
            style={{
              height: 220,
              borderRadius: 10,
              background: 'radial-gradient(circle at 50% 45%, rgba(56,189,248,0.22), rgba(7,12,30,0.92))',
              border: '1px solid rgba(0,245,255,0.34)',
              position: 'relative',
              flexShrink: 0,
              overflow: 'hidden',
            }}
          >
            <div ref={previewContainerRef} style={{ width: '100%', height: '100%' }} />
            <div style={{ position: 'absolute', top: 8, left: 10 }}>
              <div className="font-display" style={{ fontSize: 15, fontWeight: 900, color: '#fff', textShadow: '0 2px 10px rgba(0,0,0,0.75)' }} data-testid="selected-kart-name">
                {selectedChar.name} × {selectedKart.name}
              </div>
              <div style={{ fontSize: 11, color: '#00f5ff', fontWeight: 700 }}>
                {selectedChar.weightClass} Driver • {selectedKart.kartClass} Kart
              </div>
            </div>
            <button
              className="cyber-btn"
              style={{ position: 'absolute', top: 8, right: 8, padding: '4px 10px', fontSize: 10 }}
              onClick={() => setHoverDemo((h) => !h)}
            >
              <Sparkles size={12} /> {hoverDemo ? 'ANTI-GRAV ON' : 'WHEELS MODE'}
            </button>
            <div style={{ position: 'absolute', bottom: 8, left: 10, right: 10, fontSize: 11, color: '#e2e8f0', background: 'rgba(5,8,22,0.7)', padding: '3px 8px', borderRadius: 6 }}>
              {selectedKart.visualStyle}
            </div>
          </div>

          {/* Stat Bars (SPD / ACC / DRF / WGT) */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '5px 14px', padding: '2px 4px' }}>
            {(['spd', 'acc', 'drf', 'wgt'] as const).map((k) => {
              const val = selectedKart.stats[k];
              return (
                <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className="font-display" style={{ width: 32, fontSize: 10, color: STAT_COLORS[k], fontWeight: 800 }}>
                    {k.toUpperCase()}
                  </span>
                  <div style={{ flex: 1, height: 7, borderRadius: 4, background: 'rgba(255,255,255,0.1)', overflow: 'hidden' }}>
                    <div
                      style={{
                        width: `${val * 10}%`,
                        height: '100%',
                        background: STAT_COLORS[k],
                        boxShadow: `0 0 8px ${STAT_COLORS[k]}`,
                        transition: 'width 0.2s ease',
                      }}
                    />
                  </div>
                  <span className="font-display" style={{ width: 18, textAlign: 'right', fontSize: 10, color: '#fff' }}>
                    {val}
                  </span>
                </div>
              );
            })}
          </div>

          {/* DRIVERS (18) vs KARTS (20) Switcher Tabs */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <button
              className="cyber-btn"
              style={{
                padding: '7px 10px',
                fontSize: 12,
                borderColor: garageTab === 'drivers' ? '#00f5ff' : 'rgba(255,255,255,0.15)',
                background: garageTab === 'drivers' ? 'rgba(0,245,255,0.26)' : 'rgba(15,23,42,0.6)',
              }}
              onClick={() => setGarageTab('drivers')}
            >
              <Smile size={15} /> DRIVERS (18)
            </button>
            <button
              className="cyber-btn cyber-btn-magenta"
              style={{
                padding: '7px 10px',
                fontSize: 12,
                borderColor: garageTab === 'karts' ? '#ff2bd6' : 'rgba(255,255,255,0.15)',
                background: garageTab === 'karts' ? 'rgba(255,43,214,0.28)' : 'rgba(15,23,42,0.6)',
              }}
              onClick={() => setGarageTab('karts')}
            >
              <Car size={15} /> KARTS (20)
            </button>
          </div>

          {garageTab === 'drivers' ? (
            /* 6x3 Glossy Reflective Cartoon Character Roster Grid (matching Reference Image 1!) */
            <div
              style={{
                flex: 1,
                minHeight: 0,
                overflowY: 'auto',
                display: 'grid',
                gridTemplateColumns: 'repeat(6, 1fr)',
                gap: 6,
                padding: 6,
                borderRadius: 10,
                background: 'linear-gradient(180deg, rgba(224,242,254,0.14), rgba(15,23,42,0.72))',
                border: '1px solid rgba(125,211,252,0.28)',
              }}
            >
              {CHARACTERS.map((ch) => {
                const active = ch.id === selectedChar.id;
                const imgSrc = portraits[ch.id];
                return (
                  <button
                    key={ch.id}
                    onClick={() => {
                      soundEngine.unlock();
                      onUpdatePlayer({ characterId: ch.id });
                    }}
                    title={`${ch.name} (${ch.weightClass})`}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '4px 3px 5px',
                      borderRadius: 9,
                      cursor: 'pointer',
                      border: active ? '2px solid #00f5ff' : '1px solid rgba(186,230,253,0.26)',
                      background: active
                        ? 'linear-gradient(180deg, rgba(0,245,255,0.34) 0%, rgba(14,116,144,0.5) 100%)'
                        : 'linear-gradient(180deg, rgba(240,249,255,0.2) 0%, rgba(30,41,59,0.72) 64%, rgba(15,23,42,0.88) 100%)',
                      boxShadow: active ? '0 0 14px rgba(0,245,255,0.65)' : 'none',
                      color: '#fff',
                      overflow: 'hidden',
                    }}
                  >
                    <div style={{ width: '100%', aspectRatio: '1 / 1', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      {imgSrc ? (
                        <img
                          src={imgSrc}
                          alt={ch.name}
                          style={{ width: '96%', height: '96%', objectFit: 'contain', filter: 'drop-shadow(0 4px 5px rgba(0,0,0,0.45))' }}
                        />
                      ) : (
                        <span style={{ width: 28, height: 28, borderRadius: '50%', background: ch.primaryColor }} />
                      )}
                    </div>
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 800,
                        lineHeight: 1.1,
                        textAlign: 'center',
                        color: active ? '#ffffff' : '#e2e8f0',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        maxWidth: '100%',
                      }}
                    >
                      {ch.name}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <>
              {/* Class Filter Tabs */}
              <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                {(['All', 'Featherweight', 'All-Rounder', 'Heavyweight', 'Anti-Grav Tech'] as const).map((cls) => (
                  <button
                    key={cls}
                    onClick={() => setClassFilter(cls)}
                    style={{
                      padding: '4px 8px',
                      fontSize: 11,
                      fontWeight: 700,
                      borderRadius: 6,
                      cursor: 'pointer',
                      border: classFilter === cls ? '1px solid #ff2bd6' : '1px solid rgba(255,255,255,0.12)',
                      background: classFilter === cls ? 'rgba(255,43,214,0.22)' : 'rgba(15,23,42,0.6)',
                      color: classFilter === cls ? '#f9a8d4' : '#94a3b8',
                    }}
                  >
                    {cls}
                  </button>
                ))}
              </div>

              {/* Scrollable 20-Kart Roster */}
              <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, paddingRight: 4 }}>
                {filteredKarts.map((kart) => {
                  const active = kart.id === selectedKart.id;
                  return (
                    <button
                      key={kart.id}
                      onClick={() => {
                        soundEngine.unlock();
                        onUpdatePlayer({ kartId: kart.id });
                      }}
                      style={{
                        textAlign: 'left',
                        padding: '7px 9px',
                        borderRadius: 8,
                        cursor: 'pointer',
                        border: active ? '1px solid #00f5ff' : '1px solid rgba(255,255,255,0.1)',
                        background: active ? 'rgba(0,245,255,0.18)' : 'rgba(15,23,42,0.65)',
                        boxShadow: active ? '0 0 12px rgba(0,245,255,0.35)' : 'none',
                        color: '#fff',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span
                          style={{
                            width: 10,
                            height: 10,
                            borderRadius: '50%',
                            background: kart.primaryColor,
                            boxShadow: `0 0 8px ${kart.glowColor}`,
                            flexShrink: 0,
                          }}
                        />
                        <span className="font-display" style={{ fontSize: 11, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {kart.name}
                        </span>
                      </div>
                      <div style={{ fontSize: 10, color: '#94a3b8', marginTop: 2 }}>
                        SPD {kart.stats.spd} • ACC {kart.stats.acc} • DRF {kart.stats.drf} • WGT {kart.stats.wgt}
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Column 2: 4 Game Modes + Chaos Customizer + All 10 Tracks */}
        <div className="cyber-panel" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10, minHeight: 0 }}>
          <div className="font-display" style={{ fontSize: 12, color: '#00f5ff', letterSpacing: '0.1em' }}>
            GAME MODE {!isHost && '(HOST CONTROLS)'}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            {(
              [
                { id: 'grand_prix', label: 'Grand Prix Cup', sub: '4 Races • 15→1 pts', icon: Trophy },
                { id: 'knockout', label: 'Knockout Elim', sub: 'Last out + Drone Cam', icon: Skull },
                { id: 'team_clash', label: 'Team Clash', sub: 'Cyan vs Magenta', icon: Swords },
                { id: 'chaos', label: 'Chaos Customizer', sub: '200cc • Weapons • Laps', icon: Sliders },
              ] as Array<{ id: GameMode; label: string; sub: string; icon: React.ComponentType<{ size?: number }> }>
            ).map((m) => {
              const Icon = m.icon;
              const active = room.settings.mode === m.id;
              return (
                <button
                  key={m.id}
                  disabled={!isHost}
                  onClick={() => onUpdateSettings({ mode: m.id })}
                  style={{
                    padding: '8px 10px',
                    borderRadius: 8,
                    textAlign: 'left',
                    cursor: isHost ? 'pointer' : 'default',
                    border: active ? '1px solid #ff2bd6' : '1px solid rgba(255,255,255,0.12)',
                    background: active ? 'rgba(255,43,214,0.2)' : 'rgba(15,23,42,0.65)',
                    color: '#fff',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 12 }} className="font-display">
                    <Icon size={14} /> {m.label}
                  </div>
                  <div style={{ fontSize: 11, color: '#cbd5e1', marginTop: 2 }}>{m.sub}</div>
                </button>
              );
            })}
          </div>

          {/* Dynamic Grid & Mode-Specific Controls */}
          <div style={{ padding: 10, borderRadius: 8, background: 'rgba(15,23,42,0.72)', border: '1px solid rgba(0,245,255,0.2)', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <span style={{ fontSize: 12, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Cpu size={14} color="#00f5ff" /> Grid Fill:
              </span>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  disabled={!isHost}
                  onClick={() => onUpdateSettings({ botFill: true })}
                  style={{
                    padding: '4px 8px',
                    fontSize: 11,
                    fontWeight: 700,
                    borderRadius: 6,
                    cursor: isHost ? 'pointer' : 'default',
                    border: room.settings.botFill ? '1px solid #00f5ff' : '1px solid rgba(255,255,255,0.15)',
                    background: room.settings.botFill ? 'rgba(0,245,255,0.22)' : 'transparent',
                    color: '#fff',
                  }}
                >
                  Fill to 10 (Bots)
                </button>
                <button
                  disabled={!isHost}
                  onClick={() => onUpdateSettings({ botFill: false })}
                  style={{
                    padding: '4px 8px',
                    fontSize: 11,
                    fontWeight: 700,
                    borderRadius: 6,
                    cursor: isHost ? 'pointer' : 'default',
                    border: !room.settings.botFill ? '1px solid #ff2bd6' : '1px solid rgba(255,255,255,0.15)',
                    background: !room.settings.botFill ? 'rgba(255,43,214,0.22)' : 'transparent',
                    color: '#fff',
                  }}
                >
                  Pure Duel/Squad
                </button>
              </div>
            </div>

            {room.settings.mode === 'knockout' && (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12 }}>
                <span>Elimination Rule:</span>
                <div style={{ display: 'flex', gap: 6 }}>
                  {([
                    ['timer_30s', 'Every 30s'],
                    ['per_lap', 'Per Lap Gate'],
                  ] as Array<[KnockoutRule, string]>).map(([val, lbl]) => (
                    <button
                      key={val}
                      disabled={!isHost}
                      onClick={() => onUpdateSettings({ knockoutRule: val })}
                      style={{
                        padding: '3px 8px',
                        fontSize: 11,
                        borderRadius: 5,
                        cursor: isHost ? 'pointer' : 'default',
                        border: room.settings.knockoutRule === val ? '1px solid #ef4444' : '1px solid rgba(255,255,255,0.15)',
                        background: room.settings.knockoutRule === val ? 'rgba(239,68,68,0.25)' : 'transparent',
                        color: '#fff',
                      }}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 0.85fr 1.25fr', gap: 6, fontSize: 11 }}>
              <div>
                <div style={{ color: '#94a3b8', marginBottom: 3 }}>SPEED</div>
                <select
                  disabled={!isHost}
                  value={room.settings.speedClass}
                  onChange={(e) => onUpdateSettings({ speedClass: e.target.value as SpeedClass })}
                  className="cyber-input"
                  style={{ padding: '5px 7px', fontSize: 11 }}
                >
                  <option value="100cc">100cc</option>
                  <option value="150cc">150cc Pro</option>
                  <option value="200cc">200cc Hyper</option>
                </select>
              </div>
              <div>
                <div style={{ color: '#94a3b8', marginBottom: 3 }}>LAPS</div>
                <select
                  disabled={!isHost}
                  value={room.settings.laps}
                  onChange={(e) => onUpdateSettings({ laps: Number(e.target.value) })}
                  className="cyber-input"
                  style={{ padding: '5px 7px', fontSize: 11 }}
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                    <option key={n} value={n}>
                      {n}L
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <div style={{ color: '#94a3b8', marginBottom: 3 }}>WEAPONS</div>
                <select
                  disabled={!isHost}
                  value={room.settings.weaponPreset}
                  onChange={(e) => onUpdateSettings({ weaponPreset: e.target.value as WeaponPreset })}
                  className="cyber-input"
                  style={{ padding: '5px 7px', fontSize: 11 }}
                >
                  <option value="balanced">Balanced (10)</option>
                  <option value="gravity_bombs_only">Gravity Bombs</option>
                  <option value="no_weapons">No Weapons</option>
                  <option value="double_item_boxes">Double ? Boxes</option>
                </select>
              </div>
            </div>
          </div>

          {/* All 10 Anti-Gravity Race Tracks */}
          <div className="font-display" style={{ fontSize: 12, color: '#00f5ff', letterSpacing: '0.1em' }}>
            SELECT STARTING TRACK (10 MAPS)
          </div>
          <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6, paddingRight: 4 }}>
            {TRACKS.map((t) => {
              const active = room.settings.trackId === t.id;
              const diffColor =
                t.difficulty === 'Easy'
                  ? '#10b981'
                  : t.difficulty === 'Medium'
                    ? '#facc15'
                    : t.difficulty === 'Hard'
                      ? '#f97316'
                      : '#ff2bd6';
              return (
                <button
                  key={t.id}
                  disabled={!isHost}
                  onClick={() => onUpdateSettings({ trackId: t.id as TrackId })}
                  style={{
                    textAlign: 'left',
                    padding: '7px 10px',
                    borderRadius: 8,
                    cursor: isHost ? 'pointer' : 'default',
                    border: active ? `1px solid ${t.theme.railPrimary}` : '1px solid rgba(255,255,255,0.1)',
                    background: active ? 'rgba(0,245,255,0.15)' : 'rgba(15,23,42,0.62)',
                    color: '#fff',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="font-display" style={{ fontSize: 12, fontWeight: 800 }}>
                      {t.index}. {t.name}
                    </span>
                    <span style={{ fontSize: 10, fontWeight: 800, color: diffColor, border: `1px solid ${diffColor}`, borderRadius: 4, padding: '1px 6px' }}>
                      {t.difficulty.toUpperCase()}
                    </span>
                  </div>
                  <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>{t.gimmickSummary}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Column 3: Player Roster + Team Clash Toggle + Launch Button */}
        <div className="cyber-panel" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10, minHeight: 0 }}>
          <div className="font-display" style={{ fontSize: 12, color: '#00f5ff', letterSpacing: '0.1em' }}>
            STARTING GRID ROSTER ({room.players.length}/10)
          </div>

          {room.settings.mode === 'team_clash' && (
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                className="cyber-btn"
                style={{
                  flex: 1,
                  padding: '7px 10px',
                  fontSize: 11,
                  borderColor: me?.team === 'cyan' ? '#00f5ff' : 'rgba(255,255,255,0.18)',
                  background: me?.team === 'cyan' ? 'rgba(0,245,255,0.3)' : 'rgba(15,23,42,0.6)',
                }}
                onClick={() => onUpdatePlayer({ team: 'cyan' })}
              >
                CYAN TEAM
              </button>
              <button
                className="cyber-btn cyber-btn-magenta"
                style={{
                  flex: 1,
                  padding: '7px 10px',
                  fontSize: 11,
                  borderColor: me?.team === 'magenta' ? '#ff2bd6' : 'rgba(255,255,255,0.18)',
                  background: me?.team === 'magenta' ? 'rgba(255,43,214,0.32)' : 'rgba(15,23,42,0.6)',
                }}
                onClick={() => onUpdatePlayer({ team: 'magenta' })}
              >
                MAGENTA TEAM
              </button>
            </div>
          )}

          <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
            {room.players.map((p, idx) => {
              const kd = getKartDef(p.kartId);
              const ch = getCharacterDef(p.characterId);
              const isMe = p.id === myId;
              const borderCol =
                room.settings.mode === 'team_clash'
                  ? p.team === 'cyan'
                    ? '#00f5ff'
                    : '#ff2bd6'
                  : isMe
                    ? '#00f5ff'
                    : 'rgba(255,255,255,0.12)';
              return (
                <div
                  key={p.id}
                  style={{
                    padding: '6px 9px',
                    borderRadius: 8,
                    border: `1px solid ${borderCol}`,
                    background: isMe ? 'rgba(0,245,255,0.14)' : 'rgba(15,23,42,0.65)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 9,
                  }}
                >
                  {portraits[ch.id] && (
                    <img
                      src={portraits[ch.id]}
                      alt={ch.name}
                      style={{
                        width: 38,
                        height: 38,
                        borderRadius: 8,
                        background: 'rgba(255,255,255,0.1)',
                        border: '1px solid rgba(255,255,255,0.2)',
                        objectFit: 'contain',
                        flexShrink: 0,
                      }}
                    />
                  )}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontWeight: 700, fontSize: 13 }}>
                      <span className="font-display" style={{ fontSize: 10, color: '#94a3b8' }}>
                        P{idx + 1}
                      </span>
                      {p.isHost && <Crown size={13} color="#facc15" />}
                      <span style={{ color: isMe ? '#00f5ff' : '#fff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {p.name}
                      </span>
                    </div>
                    <div style={{ fontSize: 11, color: '#94a3b8', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {ch.name} • {kd.name}
                    </div>
                  </div>
                  {room.settings.mode === 'team_clash' && (
                    <span
                      className="font-display"
                      style={{
                        fontSize: 9,
                        padding: '2px 6px',
                        borderRadius: 4,
                        background: p.team === 'cyan' ? 'rgba(0,245,255,0.22)' : 'rgba(255,43,214,0.22)',
                        color: p.team === 'cyan' ? '#00f5ff' : '#ff2bd6',
                      }}
                    >
                      {p.team.toUpperCase()}
                    </span>
                  )}
                </div>
              );
            })}

            {room.settings.botFill &&
              Array.from({ length: Math.max(0, 10 - room.players.length) }).map((_, i) => (
                <div
                  key={`bot_slot_${i}`}
                  style={{
                    padding: '6px 10px',
                    borderRadius: 8,
                    border: '1px dashed rgba(148,163,184,0.25)',
                    color: '#64748b',
                    fontSize: 12,
                    display: 'flex',
                    justifyContent: 'space-between',
                  }}
                >
                  <span>AI RACER SLOT #{room.players.length + i + 1}</span>
                  <span>AUTO-FILL</span>
                </div>
              ))}
          </div>

          <div style={{ padding: 8, borderRadius: 8, background: 'rgba(0,0,0,0.34)', fontSize: 11, color: '#94a3b8', lineHeight: 1.45 }}>
            <strong style={{ color: '#00f5ff' }}>CONTROLS:</strong> WASD/Arrows Drive • Space/Shift Hop &amp; Drift • E/F Fire • S+E Drop Back • R Respawn
          </div>

          {isHost ? (
            <button
              className="cyber-btn cyber-btn-magenta"
              style={{ width: '100%', padding: '14px 18px', fontSize: 16 }}
              data-testid="launch-race-btn"
              onClick={() => {
                soundEngine.unlock();
                onStartRace();
              }}
            >
              <Play size={18} /> LAUNCH RACE
            </button>
          ) : (
            <div
              className="font-display"
              style={{
                width: '100%',
                padding: '13px 16px',
                borderRadius: 10,
                textAlign: 'center',
                fontSize: 12,
                color: '#00f5ff',
                background: 'rgba(0,245,255,0.1)',
                border: '1px solid rgba(0,245,255,0.35)',
              }}
            >
              READY — WAITING FOR HOST TO LAUNCH...
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
