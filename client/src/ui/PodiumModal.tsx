import React from 'react';
import { Trophy, Crosshair, Flame, ArrowLeft } from 'lucide-react';
import { getKartDef } from '@shared/kartData';
import { getCharacterDef } from '@shared/characterData';
import { getTrackDef } from '@shared/trackData';
import type { PodiumPayload } from '@shared/types';

interface PodiumModalProps {
  podium: PodiumPayload;
  myId: string;
  timeRemaining: number;
  isHost: boolean;
  onReturnLobby: () => void;
}

export const PodiumModal: React.FC<PodiumModalProps> = ({
  podium,
  myId,
  timeRemaining,
  isHost,
  onReturnLobby,
}) => {
  const track = getTrackDef(podium.trackId);
  const top3 = podium.entries.slice(0, 3);
  const podiumOrder = [top3[1], top3[0], top3[2]].filter(Boolean);

  return (
    <div
      className="cyber-bg"
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
      data-testid="podium-screen"
    >
      <div className="cyber-panel" style={{ width: '100%', maxWidth: 1020, padding: 24, display: 'flex', flexDirection: 'column', gap: 16, zIndex: 2 }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <div className="font-display" style={{ fontSize: 12, color: '#ff2bd6', letterSpacing: '0.14em' }}>
              {podium.mode === 'grand_prix'
                ? `GRAND PRIX CUP — RACE ${podium.raceNumber} / ${podium.totalCupRaces}${podium.isCupFinal ? ' (CUP FINALE!)' : ''}`
                : `${podium.mode.replace('_', ' ').toUpperCase()} RESULTS`}
            </div>
            <h2 className="font-display" style={{ fontSize: 28, fontWeight: 900, color: '#fff' }}>
              {track.name} — FINAL PODIUM
            </h2>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div
              className="font-display"
              style={{
                padding: '8px 16px',
                borderRadius: 10,
                background: 'rgba(0,245,255,0.16)',
                border: '1px solid #00f5ff',
                color: '#00f5ff',
                fontSize: 14,
                fontWeight: 800,
              }}
            >
              MAP VOTE IN {Math.max(0, timeRemaining)}s
            </div>
            {isHost && (
              <button className="cyber-btn" style={{ padding: '8px 14px', fontSize: 11 }} onClick={onReturnLobby}>
                <ArrowLeft size={14} /> LOBBY
              </button>
            )}
          </div>
        </div>

        {/* Team Clash Banner */}
        {podium.teamScores && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div
              className="font-display"
              style={{
                padding: '12px 18px',
                borderRadius: 10,
                background: 'rgba(0,245,255,0.18)',
                border: `2px solid ${podium.teamScores.cyan >= podium.teamScores.magenta ? '#00f5ff' : 'rgba(0,245,255,0.35)'}`,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <span style={{ color: '#00f5ff', fontWeight: 900 }}>CYAN TEAM {podium.teamScores.cyan >= podium.teamScores.magenta ? '🏆' : ''}</span>
              <span style={{ fontSize: 22, fontWeight: 900 }}>{podium.teamScores.cyan} PTS</span>
            </div>
            <div
              className="font-display"
              style={{
                padding: '12px 18px',
                borderRadius: 10,
                background: 'rgba(255,43,214,0.18)',
                border: `2px solid ${podium.teamScores.magenta > podium.teamScores.cyan ? '#ff2bd6' : 'rgba(255,43,214,0.35)'}`,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <span style={{ color: '#ff2bd6', fontWeight: 900 }}>MAGENTA TEAM {podium.teamScores.magenta > podium.teamScores.cyan ? '🏆' : ''}</span>
              <span style={{ fontSize: 22, fontWeight: 900 }}>{podium.teamScores.magenta} PTS</span>
            </div>
          </div>
        )}

        {/* Top 3 Pedestals + Superlative Awards */}
        <div style={{ display: 'grid', gridTemplateColumns: '1.35fr 1fr', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 14, paddingTop: 12 }}>
            {podiumOrder.map((entry) => {
              const is1st = entry.rank === 1;
              const is2nd = entry.rank === 2;
              const h = is1st ? 128 : is2nd ? 96 : 74;
              const col = is1st ? '#facc15' : is2nd ? '#38bdf8' : '#f97316';
              const kart = getKartDef(entry.kartId);
              return (
                <div key={entry.id} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  <Trophy size={is1st ? 28 : 20} color={col} style={{ marginBottom: 4 }} />
                  <div className="font-display" style={{ fontSize: 13, fontWeight: 900, color: entry.id === myId ? '#00f5ff' : '#fff', textAlign: 'center' }}>
                    {entry.name}
                  </div>
                  <div style={{ fontSize: 11, color: '#94a3b8', marginBottom: 6 }}>
                    {getCharacterDef(entry.characterId).name} • {kart.name}
                  </div>
                  <div
                    className="font-display"
                    style={{
                      width: '100%',
                      height: h,
                      borderRadius: '10px 10px 0 0',
                      background: `linear-gradient(180deg, ${col}33, rgba(15,23,42,0.9))`,
                      borderTop: `3px solid ${col}`,
                      borderLeft: `1px solid ${col}66`,
                      borderRight: `1px solid ${col}66`,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <div style={{ fontSize: 24, fontWeight: 900, color: col }}>#{entry.rank}</div>
                    <div style={{ fontSize: 12, color: '#e2e8f0' }}>+{entry.racePoints} PTS</div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Match Superlative Awards */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, justifyContent: 'center' }}>
            <div style={{ padding: 14, borderRadius: 10, background: 'rgba(255,43,214,0.14)', border: '1px solid #ff2bd6' }}>
              <div className="font-display" style={{ fontSize: 11, color: '#ff2bd6', display: 'flex', alignItems: 'center', gap: 6 }}>
                <Crosshair size={15} /> SUPERLATIVE: MOST HITS LANDED
              </div>
              <div className="font-display" style={{ fontSize: 19, fontWeight: 900, marginTop: 4 }}>
                {podium.mostHitsPlayer ? `${podium.mostHitsPlayer.name} (${podium.mostHitsPlayer.count} hits)` : '—'}
              </div>
            </div>

            <div style={{ padding: 14, borderRadius: 10, background: 'rgba(0,245,255,0.14)', border: '1px solid #00f5ff' }}>
              <div className="font-display" style={{ fontSize: 11, color: '#00f5ff', display: 'flex', alignItems: 'center', gap: 6 }}>
                <Flame size={15} /> SUPERLATIVE: DRIFT KING
              </div>
              <div className="font-display" style={{ fontSize: 19, fontWeight: 900, marginTop: 4 }}>
                {podium.driftKingPlayer ? `${podium.driftKingPlayer.name} (${podium.driftKingPlayer.seconds.toFixed(1)}s drift)` : '—'}
              </div>
            </div>
          </div>
        </div>

        {/* Full Standings Table */}
        <div style={{ maxHeight: 230, overflowY: 'auto', borderRadius: 8, border: '1px solid rgba(255,255,255,0.1)' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ background: 'rgba(15,23,42,0.9)', color: '#94a3b8', textAlign: 'left' }} className="font-display">
                <th style={{ padding: '7px 12px', fontSize: 10 }}>POS</th>
                <th style={{ padding: '7px 12px', fontSize: 10 }}>PILOT</th>
                <th style={{ padding: '7px 12px', fontSize: 10 }}>KART</th>
                <th style={{ padding: '7px 12px', fontSize: 10 }}>STATUS / TIME</th>
                <th style={{ padding: '7px 12px', fontSize: 10 }}>RACE PTS</th>
                <th style={{ padding: '7px 12px', fontSize: 10 }}>CUP TOTAL</th>
              </tr>
            </thead>
            <tbody>
              {podium.entries.map((e) => {
                const isMe = e.id === myId;
                return (
                  <tr
                    key={e.id}
                    style={{
                      background: isMe ? 'rgba(0,245,255,0.18)' : 'rgba(5,8,22,0.45)',
                      borderTop: '1px solid rgba(255,255,255,0.06)',
                      color: isMe ? '#00f5ff' : '#f8fafc',
                      fontWeight: isMe ? 800 : 600,
                    }}
                  >
                    <td className="font-display" style={{ padding: '6px 12px' }}>
                      #{e.rank}
                    </td>
                    <td style={{ padding: '6px 12px' }}>
                      {e.name} {isMe && '(YOU)'} {e.isBot && <span style={{ color: '#64748b', fontSize: 11 }}>[AI]</span>}
                    </td>
                    <td style={{ padding: '6px 12px', color: '#cbd5e1' }}>
                      {getCharacterDef(e.characterId).name} • {getKartDef(e.kartId).name}
                    </td>
                    <td style={{ padding: '6px 12px', color: e.eliminated ? '#ef4444' : '#10b981' }}>
                      {e.eliminated ? 'ELIMINATED' : e.finishTime ? `${e.finishTime.toFixed(2)}s` : 'DNF'}
                    </td>
                    <td className="font-display" style={{ padding: '6px 12px', color: '#facc15' }}>
                      +{e.racePoints}
                    </td>
                    <td className="font-display" style={{ padding: '6px 12px', color: '#00f5ff' }}>
                      {e.totalCupPoints}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
