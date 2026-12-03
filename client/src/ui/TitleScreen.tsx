import React, { useEffect, useRef, useState } from 'react';
import { Play, Users, Zap, Sparkles, Gamepad2 } from 'lucide-react';
import { GaragePreview } from '../engine/GaragePreview';
import { soundEngine } from '../audio/SoundEngine';

interface TitleScreenProps {
  initialRoomCode: string;
  connected: boolean;
  onCreateRoom: (name: string, kartId: string, soloInstant: boolean) => Promise<void>;
  onJoinRoom: (code: string, name: string, kartId: string) => Promise<void>;
  errorMsg: string | null;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  initialRoomCode,
  connected,
  onCreateRoom,
  onJoinRoom,
  errorMsg,
}) => {
  const [name, setName] = useState(() => localStorage.getItem('hd_player_name') || 'CYBER_PILOT');
  const [roomCode, setRoomCode] = useState(initialRoomCode);
  const [busy, setBusy] = useState(false);
  const previewRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (initialRoomCode) setRoomCode(initialRoomCode);
  }, [initialRoomCode]);

  useEffect(() => {
    if (!previewRef.current) return;
    const preview = new GaragePreview(previewRef.current, 'starbolt_gt', 'none', 'red_ace');
    preview.setHoverDemo(false);
    return () => preview.dispose();
  }, []);

  const persistName = (n: string) => {
    const clean = n.trim() || 'RACER';
    localStorage.setItem('hd_player_name', clean);
    return clean;
  };

  const handleCreate = async (soloInstant: boolean) => {
    soundEngine.unlock();
    setBusy(true);
    await onCreateRoom(persistName(name), 'starbolt_gt', soloInstant);
    setBusy(false);
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomCode.trim()) return;
    soundEngine.unlock();
    setBusy(true);
    await onJoinRoom(roomCode.trim().toUpperCase(), persistName(name), 'apex_striker');
    setBusy(false);
  };

  return (
    <div className="cyber-bg" style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <div
        style={{
          width: '100%',
          maxWidth: 1120,
          display: 'grid',
          gridTemplateColumns: '1.15fr 1fr',
          gap: 28,
          position: 'relative',
          zIndex: 2,
          alignItems: 'center',
        }}
      >
        {/* Left: Hero Showcase + 3D Spinning Kart */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '6px 14px', borderRadius: 999, background: 'rgba(0,245,255,0.12)', border: '1px solid rgba(0,245,255,0.45)', width: 'fit-content' }}>
            <Sparkles size={15} color="#00f5ff" />
            <span className="font-display" style={{ fontSize: 11, letterSpacing: '0.14em', color: '#00f5ff' }}>
              2–10 PLAYERS ONLINE • 10 AG TRACKS • 20 KARTS • 10 WEAPONS
            </span>
          </div>

          <h1
            className="font-display"
            style={{
              fontSize: 52,
              lineHeight: 1.05,
              fontWeight: 900,
              background: 'linear-gradient(90deg, #00f5ff 0%, #ffffff 48%, #ff2bd6 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              textShadow: '0 0 38px rgba(0,245,255,0.28)',
            }}
          >
            HYPERDRIFT AG
          </h1>

          <p style={{ fontSize: 17, color: '#cbd5e1', maxWidth: 520, lineHeight: 1.45 }}>
            Flip your wheels into anti-gravity thrusters, tear upside-down across 360° neon loops, chain 3-tier drift mini-turbos, and unleash 10 high-voltage combat weapons with up to 10 racers.
          </p>

          <div
            className="cyber-panel"
            style={{ height: 270, position: 'relative', overflow: 'hidden', borderColor: 'rgba(255,43,214,0.4)' }}
          >
            <div ref={previewRef} style={{ width: '100%', height: '100%' }} />
            <div
              style={{
                position: 'absolute',
                bottom: 10,
                left: 14,
                fontSize: 12,
                color: '#00f5ff',
                letterSpacing: '0.1em',
              }}
              className="font-display"
            >
              RED ACE × STARBOLT GT • 18 DRIVERS &amp; 20 SCULPTED KARTS
            </div>
          </div>

          <div style={{ display: 'flex', gap: 16, fontSize: 13, color: '#94a3b8', flexWrap: 'wrap' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Gamepad2 size={15} color="#00f5ff" /> Keyboard (WASD/Arrows + Space Drift + E Fire) &amp; Gamepad API
            </span>
            <span style={{ color: connected ? '#10b981' : '#f59e0b', fontWeight: 700 }}>
              ● {connected ? 'SERVER ONLINE' : 'CONNECTING TO SERVER...'}
            </span>
          </div>
        </div>

        {/* Right: Play Controls */}
        <div className="cyber-panel" style={{ padding: 26, display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div>
            <label className="font-display" style={{ fontSize: 11, color: '#00f5ff', letterSpacing: '0.12em', display: 'block', marginBottom: 6 }}>
              PILOT CALLSIGN
            </label>
            <input
              className="cyber-input"
              maxLength={16}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="ENTER CALLSIGN..."
            />
          </div>

          {errorMsg && (
            <div style={{ padding: '10px 14px', borderRadius: 8, background: 'rgba(239,68,68,0.2)', border: '1px solid #ef4444', color: '#fecaca', fontSize: 14, fontWeight: 600 }}>
              {errorMsg}
            </div>
          )}

          {/* Create Private Lobby */}
          <button
            className="cyber-btn"
            style={{ width: '100%', padding: '15px 20px', fontSize: 15 }}
            disabled={!connected || busy}
            onClick={() => handleCreate(false)}
          >
            <Users size={18} /> CREATE PRIVATE LOBBY (2–10P)
          </button>

          {/* Join by 5-char Room Code */}
          <form onSubmit={handleJoin} style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: 14, borderRadius: 10, background: 'rgba(15,23,42,0.7)', border: '1px solid rgba(255,43,214,0.35)' }}>
            <label className="font-display" style={{ fontSize: 11, color: '#ff2bd6', letterSpacing: '0.12em' }}>
              JOIN FRIEND&apos;S ROOM CODE
            </label>
            <div style={{ display: 'flex', gap: 10 }}>
              <input
                className="cyber-input"
                maxLength={6}
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                placeholder="E.G. DRIFT"
                style={{ textTransform: 'uppercase', letterSpacing: '0.2em', textAlign: 'center', fontSize: 16 }}
              />
              <button
                type="submit"
                className="cyber-btn cyber-btn-magenta"
                disabled={!connected || busy || !roomCode.trim()}
                style={{ whiteSpace: 'nowrap', padding: '10px 22px' }}
              >
                <Play size={16} /> JOIN
              </button>
            </div>
          </form>

          {/* Solo Practice / Instant Bot Race */}
          <button
            className="cyber-btn cyber-btn-gold"
            style={{ width: '100%', padding: '13px 18px', fontSize: 14 }}
            disabled={!connected || busy}
            onClick={() => handleCreate(true)}
          >
            <Zap size={17} /> SOLO INSTANT BOT RACE (10-KART GRID)
          </button>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, fontSize: 12, color: '#94a3b8', paddingTop: 4 }}>
            <div style={{ padding: 10, borderRadius: 8, background: 'rgba(0,0,0,0.28)' }}>
              <strong style={{ color: '#00f5ff', display: 'block' }}>4 MULTIPLAYER MODES</strong>
              Grand Prix Cup, Knockout, Team Clash, Chaos Customizer
            </div>
            <div style={{ padding: 10, borderRadius: 8, background: 'rgba(0,0,0,0.28)' }}>
              <strong style={{ color: '#ff2bd6', display: 'block' }}>30s BETWEEN-RACE LOOP</strong>
              10s Podium &amp; Awards → 15s Map Vote Roulette → 5s Grid
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
