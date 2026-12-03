import React, { useEffect, useRef, useState } from 'react';
import { MapPin, Wrench, Sparkles, X } from 'lucide-react';
import { TRACKS } from '@shared/trackData';
import { KARTS, getKartDef } from '@shared/kartData';
import { CHARACTERS, getCharacterDef } from '@shared/characterData';
import type { RoomStatePayload, TrackId } from '@shared/types';
import { GaragePreview } from '../engine/GaragePreview';
import { renderAllCharacterPortraits } from '../characters/CharacterPortraits';
import { soundEngine } from '../audio/SoundEngine';

interface MapVoteModalProps {
  room: RoomStatePayload;
  myId: string;
  onVoteMap: (trackId: TrackId) => void;
  onSwapLoadout: (patch: { characterId?: string; kartId?: string }) => void;
}

export const MapVoteModal: React.FC<MapVoteModalProps> = ({
  room,
  myId,
  onVoteMap,
  onSwapLoadout,
}) => {
  const myVote = room.votes[myId];
  const me = room.players.find((p) => p.id === myId);
  const myKart = getKartDef(me?.kartId ?? 'starbolt_gt');
  const myChar = getCharacterDef(me?.characterId ?? 'red_ace');

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'drivers' | 'karts'>('karts');
  const [portraits, setPortraits] = useState<Record<string, string>>({});
  const [rouletteIdx, setRouletteIdx] = useState<number | null>(null);
  const drawerPreviewRef = useRef<HTMLDivElement | null>(null);
  const drawerGarageRef = useRef<GaragePreview | null>(null);

  useEffect(() => {
    if (drawerOpen) setPortraits(renderAllCharacterPortraits());
  }, [drawerOpen]);

  // Animated roulette spin when winner is locked at final 3 seconds!
  useEffect(() => {
    if (!room.votedWinnerTrackId) {
      setRouletteIdx(null);
      return;
    }
    const winIdx = TRACKS.findIndex((t) => t.id === room.votedWinnerTrackId);
    let step = 0;
    const totalSpins = 14;
    const iv = setInterval(() => {
      step++;
      if (step >= totalSpins) {
        setRouletteIdx(winIdx);
        soundEngine.playItemLocked();
        clearInterval(iv);
      } else {
        setRouletteIdx((winIdx + totalSpins - step) % TRACKS.length);
        soundEngine.playRouletteTick(step);
      }
    }, 110);
    return () => clearInterval(iv);
  }, [room.votedWinnerTrackId]);

  useEffect(() => {
    if (!drawerOpen || !drawerPreviewRef.current) return;
    const gp = new GaragePreview(drawerPreviewRef.current, myKart.id, 'none', myChar.id);
    gp.setHoverDemo(false);
    drawerGarageRef.current = gp;
    return () => {
      gp.dispose();
      drawerGarageRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawerOpen]);

  useEffect(() => {
    drawerGarageRef.current?.setKart(myKart.id, 'none', myChar.id);
  }, [myKart.id, myChar.id]);

  // Map trackId -> voter names
  const votersByTrack: Record<string, string[]> = {};
  for (const [pid, tid] of Object.entries(room.votes)) {
    const pName = room.players.find((p) => p.id === pid)?.name ?? 'PILOT';
    if (!votersByTrack[tid]) votersByTrack[tid] = [];
    votersByTrack[tid].push(pName);
  }

  return (
    <div
      className="cyber-bg"
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 18,
        position: 'relative',
      }}
      data-testid="map-vote-screen"
    >
      <div className="cyber-panel" style={{ width: '100%', maxWidth: 1120, padding: 20, display: 'flex', flexDirection: 'column', gap: 14, zIndex: 2 }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <div className="font-display" style={{ fontSize: 12, color: '#00f5ff', letterSpacing: '0.14em' }}>
              NEXT RACE SELECTION — SIMULTANEOUS MAP VOTE ROULETTE
            </div>
            <h2 className="font-display" style={{ fontSize: 26, fontWeight: 900 }}>
              {room.votedWinnerTrackId
                ? `SELECTED: ${TRACKS.find((t) => t.id === room.votedWinnerTrackId)?.name.toUpperCase()}!`
                : 'VOTE FOR THE NEXT ANTI-GRAVITY TRACK'}
            </h2>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button className="cyber-btn cyber-btn-magenta" style={{ padding: '8px 14px', fontSize: 12 }} onClick={() => setDrawerOpen((o) => !o)}>
              <Wrench size={15} /> QUICK KART SWAP ({myKart.name})
            </button>
            <div
              className="font-display"
              style={{
                padding: '8px 16px',
                borderRadius: 10,
                background: room.votedWinnerTrackId ? 'rgba(16,185,129,0.22)' : 'rgba(255,43,214,0.2)',
                border: `2px solid ${room.votedWinnerTrackId ? '#10b981' : '#ff2bd6'}`,
                color: '#fff',
                fontSize: 16,
                fontWeight: 900,
              }}
            >
              {room.votedWinnerTrackId ? `GRID IN ${room.phaseTimer}s` : `${room.phaseTimer}s LEFT`}
            </div>
          </div>
        </div>

        {/* All 10 Tracks Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10, maxHeight: '64vh', overflowY: 'auto', paddingRight: 4 }}>
          {TRACKS.map((t, idx) => {
            const voters = votersByTrack[t.id] ?? [];
            const isMyVote = myVote === t.id;
            const isRouletteHighlight = rouletteIdx === idx;
            const isFinalWinner = room.votedWinnerTrackId === t.id && rouletteIdx === idx;
            return (
              <button
                key={t.id}
                disabled={!!room.votedWinnerTrackId}
                onClick={() => onVoteMap(t.id)}
                style={{
                  textAlign: 'left',
                  padding: '11px 14px',
                  borderRadius: 10,
                  cursor: room.votedWinnerTrackId ? 'default' : 'pointer',
                  border: isFinalWinner
                    ? '2px solid #facc15'
                    : isRouletteHighlight
                      ? '2px solid #ff2bd6'
                      : isMyVote
                        ? '2px solid #00f5ff'
                        : '1px solid rgba(255,255,255,0.12)',
                  background: isFinalWinner
                    ? 'rgba(250,204,21,0.22)'
                    : isRouletteHighlight
                      ? 'rgba(255,43,214,0.24)'
                      : isMyVote
                        ? 'rgba(0,245,255,0.16)'
                        : 'rgba(15,23,42,0.68)',
                  boxShadow: isRouletteHighlight || isFinalWinner ? '0 0 22px rgba(255,43,214,0.55)' : 'none',
                  color: '#fff',
                  transition: 'all 0.12s ease',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="font-display" style={{ fontSize: 14, fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <MapPin size={14} color={t.theme.railPrimary} /> {t.index}. {t.name}
                  </span>
                  <span className="font-display" style={{ fontSize: 10, color: t.theme.accentColor }}>
                    {t.difficulty.toUpperCase()}
                  </span>
                </div>
                <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 3 }}>{t.gimmickSummary}</div>
                {voters.length > 0 && (
                  <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: 6 }}>
                    {voters.map((v, vi) => (
                      <span
                        key={`${v}_${vi}`}
                        className="font-display"
                        style={{
                          fontSize: 10,
                          padding: '2px 7px',
                          borderRadius: 999,
                          background: 'rgba(0,245,255,0.22)',
                          border: '1px solid #00f5ff',
                          color: '#00f5ff',
                        }}
                      >
                        ✓ {v}
                      </span>
                    ))}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Quick Kart Swap Slide-Out Drawer */}
      {drawerOpen && (
        <div
          className="cyber-panel"
          style={{
            position: 'fixed',
            top: 16,
            right: 16,
            bottom: 16,
            width: 390,
            padding: 16,
            zIndex: 25,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            borderColor: '#ff2bd6',
            boxShadow: '0 0 40px rgba(0,0,0,0.85)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="font-display" style={{ fontSize: 14, fontWeight: 900, color: '#00f5ff', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Sparkles size={15} /> QUICK KART SWAP (20 KARTS)
            </span>
            <button className="cyber-btn" style={{ padding: '4px 8px' }} onClick={() => setDrawerOpen(false)}>
              <X size={15} />
            </button>
          </div>
          <div style={{ height: 170, borderRadius: 8, overflow: 'hidden', background: 'rgba(5,8,22,0.88)', border: '1px solid rgba(0,245,255,0.3)' }}>
            <div ref={drawerPreviewRef} style={{ width: '100%', height: '100%' }} />
          </div>
          <div className="font-display" style={{ fontSize: 13, fontWeight: 800, color: '#fff' }}>
            {myChar.name} × <span style={{ color: '#00f5ff' }}>{myKart.name}</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            <button
              className="cyber-btn"
              style={{ padding: '5px 8px', fontSize: 11, background: drawerTab === 'drivers' ? 'rgba(0,245,255,0.28)' : 'rgba(15,23,42,0.6)' }}
              onClick={() => setDrawerTab('drivers')}
            >
              DRIVERS (18)
            </button>
            <button
              className="cyber-btn cyber-btn-magenta"
              style={{ padding: '5px 8px', fontSize: 11, background: drawerTab === 'karts' ? 'rgba(255,43,214,0.28)' : 'rgba(15,23,42,0.6)' }}
              onClick={() => setDrawerTab('karts')}
            >
              KARTS (20)
            </button>
          </div>
          {drawerTab === 'drivers' ? (
            <div style={{ flex: 1, overflowY: 'auto', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
              {CHARACTERS.map((ch) => {
                const active = ch.id === myChar.id;
                return (
                  <button
                    key={ch.id}
                    onClick={() => onSwapLoadout({ characterId: ch.id })}
                    style={{
                      padding: 5,
                      borderRadius: 7,
                      cursor: 'pointer',
                      border: active ? '1px solid #00f5ff' : '1px solid rgba(255,255,255,0.12)',
                      background: active ? 'rgba(0,245,255,0.22)' : 'rgba(15,23,42,0.7)',
                      color: '#fff',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 3,
                    }}
                  >
                    {portraits[ch.id] && <img src={portraits[ch.id]} alt={ch.name} style={{ width: 48, height: 48, objectFit: 'contain' }} />}
                    <span style={{ fontSize: 10, fontWeight: 700 }}>{ch.name}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div style={{ flex: 1, overflowY: 'auto', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
              {KARTS.map((k) => {
                const active = k.id === myKart.id;
                return (
                  <button
                    key={k.id}
                    onClick={() => onSwapLoadout({ kartId: k.id })}
                    style={{
                      textAlign: 'left',
                      padding: '6px 8px',
                      borderRadius: 7,
                      cursor: 'pointer',
                      border: active ? '1px solid #00f5ff' : '1px solid rgba(255,255,255,0.1)',
                      background: active ? 'rgba(0,245,255,0.2)' : 'rgba(15,23,42,0.7)',
                      color: '#fff',
                    }}
                  >
                    <div className="font-display" style={{ fontSize: 11, fontWeight: 700 }}>
                      {k.name}
                    </div>
                    <div style={{ fontSize: 10, color: '#94a3b8' }}>
                      S{k.stats.spd} A{k.stats.acc} D{k.stats.drf} W{k.stats.wgt}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
