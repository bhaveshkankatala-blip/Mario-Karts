import type { Server, Socket } from 'socket.io';
import { TRACKS } from '../../shared/trackData.js';
import type {
  ClientDrivePacket,
  LobbyPlayer,
  PodiumPayload,
  RoomPhase,
  RoomSettings,
  RoomStatePayload,
  TeamId,
  TrackId,
} from '../../shared/types.js';
import { RaceSimulation } from './RaceSimulation.js';

interface Room {
  code: string;
  phase: RoomPhase;
  settings: RoomSettings;
  players: Map<string, LobbyPlayer>;
  raceNumber: number;
  totalCupRaces: number;
  phaseTimer: number;
  votes: Record<string, TrackId>;
  selectedTrackId: TrackId;
  votedWinnerTrackId: TrackId | null;
  sim: RaceSimulation | null;
  phaseInterval: ReturnType<typeof setInterval> | null;
}

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRoomCode(existing: Set<string>): string {
  for (let tries = 0; tries < 50; tries++) {
    let code = '';
    for (let i = 0; i < 5; i++) {
      code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    }
    if (!existing.has(code)) return code;
  }
  return `AG${Math.floor(100 + Math.random() * 899)}`;
}

export class RoomManager {
  private io: Server;
  private rooms = new Map<string, Room>();
  private socketToRoom = new Map<string, string>();

  constructor(io: Server) {
    this.io = io;
  }

  public registerSocket(socket: Socket) {
    socket.on(
      'room:create',
      (
        payload: { name: string; characterId?: string; kartId?: string; soloInstant?: boolean },
        ack?: (res: { ok: boolean; code?: string; error?: string }) => void
      ) => {
        this.leaveCurrentRoom(socket);
        const code = generateRoomCode(new Set(this.rooms.keys()));
        const cleanName = (payload?.name || 'RACER 1').trim().slice(0, 16) || 'RACER 1';
        const characterId = payload?.characterId || 'red_ace';
        const kartId = payload?.kartId || 'starbolt_gt';

        const room: Room = {
          code,
          phase: 'lobby',
          settings: {
            mode: 'grand_prix',
            trackId: 'neon_loopway',
            botFill: true,
            knockoutRule: 'timer_30s',
            speedClass: '150cc',
            laps: 3,
            weaponPreset: 'balanced',
          },
          players: new Map(),
          raceNumber: 1,
          totalCupRaces: 4,
          phaseTimer: 0,
          votes: {},
          selectedTrackId: 'neon_loopway',
          votedWinnerTrackId: null,
          sim: null,
          phaseInterval: null,
        };

        room.players.set(socket.id, {
          id: socket.id,
          name: cleanName,
          characterId,
          kartId,
          team: 'cyan',
          isHost: true,
          isBot: false,
          ready: true,
          cupPoints: 0,
          connected: true,
        });

        this.rooms.set(code, room);
        this.socketToRoom.set(socket.id, code);
        socket.join(code);

        ack?.({ ok: true, code });
        this.broadcastRoomState(room);

        if (payload?.soloInstant) {
          room.settings.botFill = true;
          this.startRace(room, room.settings.trackId);
        }
      }
    );

    socket.on(
      'room:join',
      (
        payload: { code: string; name: string; characterId?: string; kartId?: string },
        ack?: (res: { ok: boolean; code?: string; error?: string }) => void
      ) => {
        const code = (payload?.code || '').trim().toUpperCase();
        const room = this.rooms.get(code);
        if (!room) {
          ack?.({ ok: false, error: `Room "${code}" not found.` });
          return;
        }
        const activeCount = Array.from(room.players.values()).filter((p) => p.connected).length;
        if (activeCount >= 10) {
          ack?.({ ok: false, error: 'Room is full (10/10 players).' });
          return;
        }
        if (room.phase !== 'lobby' && room.phase !== 'voting' && room.phase !== 'podium') {
          ack?.({ ok: false, error: 'Race in progress — join during lobby or between races!' });
          return;
        }

        this.leaveCurrentRoom(socket);
        const cleanName = (payload?.name || `RACER ${activeCount + 1}`).trim().slice(0, 16) || 'RACER';
        const cyanCount = Array.from(room.players.values()).filter((p) => p.team === 'cyan').length;
        const magCount = Array.from(room.players.values()).filter((p) => p.team === 'magenta').length;

        room.players.set(socket.id, {
          id: socket.id,
          name: cleanName,
          characterId: payload?.characterId || 'green_dash',
          kartId: payload?.kartId || 'apex_striker',
          team: cyanCount <= magCount ? 'cyan' : 'magenta',
          isHost: false,
          isBot: false,
          ready: true,
          cupPoints: 0,
          connected: true,
        });

        // Dynamic grid scaling: 5-10 humans defaults AI bots OFF unless host toggles back on
        const newHumanCount = Array.from(room.players.values()).filter((p) => !p.isBot && p.connected).length;
        if (newHumanCount === 5) {
          room.settings.botFill = false;
        }

        this.socketToRoom.set(socket.id, code);
        socket.join(code);
        ack?.({ ok: true, code });
        this.broadcastRoomState(room);
      }
    );

    socket.on(
      'lobby:update_player',
      (patch: { name?: string; characterId?: string; kartId?: string; team?: TeamId; ready?: boolean }) => {
        const room = this.getRoomForSocket(socket.id);
        if (!room) return;
        const p = room.players.get(socket.id);
        if (!p) return;
        if (typeof patch.name === 'string' && patch.name.trim()) p.name = patch.name.trim().slice(0, 16);
        if (typeof patch.characterId === 'string') p.characterId = patch.characterId;
        if (typeof patch.kartId === 'string') p.kartId = patch.kartId;
        if (patch.team === 'cyan' || patch.team === 'magenta') p.team = patch.team;
        if (typeof patch.ready === 'boolean') p.ready = patch.ready;
        this.broadcastRoomState(room);
      }
    );

    socket.on('lobby:update_settings', (patch: Partial<RoomSettings>) => {
      const room = this.getRoomForSocket(socket.id);
      if (!room || room.phase !== 'lobby') return;
      const p = room.players.get(socket.id);
      if (!p?.isHost) return;

      room.settings = {
        ...room.settings,
        ...patch,
        laps: Math.max(1, Math.min(9, patch.laps ?? room.settings.laps)),
      };
      room.selectedTrackId = room.settings.trackId;
      this.broadcastRoomState(room);
    });

    socket.on('lobby:start_race', () => {
      const room = this.getRoomForSocket(socket.id);
      if (!room || room.phase !== 'lobby') return;
      const p = room.players.get(socket.id);
      if (!p?.isHost) return;

      // Reset cup points at start of new session
      room.raceNumber = 1;
      for (const pl of room.players.values()) pl.cupPoints = 0;
      this.startRace(room, room.settings.trackId);
    });

    socket.on('room:return_lobby', () => {
      const room = this.getRoomForSocket(socket.id);
      if (!room) return;
      const p = room.players.get(socket.id);
      if (!p?.isHost) return;
      this.clearTimers(room);
      room.sim?.stop();
      room.sim = null;
      room.phase = 'lobby';
      room.phaseTimer = 0;
      this.broadcastRoomState(room);
    });

    socket.on('race:state', (pkt: ClientDrivePacket) => {
      const room = this.getRoomForSocket(socket.id);
      room?.sim?.handlePlayerPacket(socket.id, pkt);
    });

    socket.on('race:pickup_box', (payload: { boxId: string }) => {
      const room = this.getRoomForSocket(socket.id);
      if (payload?.boxId) room?.sim?.handlePickupBox(socket.id, payload.boxId);
    });

    socket.on('race:use_weapon', (payload: { backward?: boolean }) => {
      const room = this.getRoomForSocket(socket.id);
      room?.sim?.handleUseWeapon(socket.id, !!payload?.backward);
    });

    socket.on('race:spin_boost', (payload: { otherId: string }) => {
      const room = this.getRoomForSocket(socket.id);
      if (payload?.otherId) room?.sim?.handleSpinBoost(socket.id, payload.otherId);
    });

    socket.on('race:vote_map', (payload: { trackId: TrackId }) => {
      const room = this.getRoomForSocket(socket.id);
      if (!room || room.phase !== 'voting' || room.votedWinnerTrackId) return;
      if (TRACKS.some((t) => t.id === payload?.trackId)) {
        room.votes[socket.id] = payload.trackId;
        this.broadcastRoomState(room);
      }
    });

    socket.on('room:leave', () => {
      this.leaveCurrentRoom(socket);
    });

    socket.on('disconnect', () => {
      this.leaveCurrentRoom(socket);
    });
  }

  private getRoomForSocket(socketId: string): Room | undefined {
    const code = this.socketToRoom.get(socketId);
    return code ? this.rooms.get(code) : undefined;
  }

  private clearTimers(room: Room) {
    if (room.phaseInterval) {
      clearInterval(room.phaseInterval);
      room.phaseInterval = null;
    }
  }

  private startRace(room: Room, trackId: TrackId) {
    this.clearTimers(room);
    room.sim?.stop();
    room.phase = 'countdown';
    room.selectedTrackId = trackId;
    room.votedWinnerTrackId = null;
    room.votes = {};
    room.phaseTimer = 5;

    const sim = new RaceSimulation({
      trackId,
      settings: room.settings,
      lobbyPlayers: Array.from(room.players.values()),
      raceNumber: room.raceNumber,
      totalCupRaces: room.totalCupRaces,
      cb: {
        emitStart: (payload) => {
          this.io.to(room.code).emit('race:start', payload);
          this.broadcastRoomState(room);
        },
        emitSnapshot: (snapshot) => {
          if (room.phase === 'countdown' && snapshot.phase === 'racing') {
            room.phase = 'racing';
          }
          this.io.to(room.code).emit('race:snapshot', snapshot);
        },
        emitEvent: (ev) => {
          this.io.to(room.code).emit('race:event', ev);
        },
        onRaceFinished: (podium) => {
          this.beginPodiumPhase(room, podium);
        },
      },
    });

    room.sim = sim;
    sim.start();
  }

  /**
   * 30-Second Between-Race Loop:
   * 10s Podium & Scoreboard -> 15s Simultaneous Map Vote Roulette (+ Quick Kart Swap) -> 5s Starting Grid Countdown!
   */
  private beginPodiumPhase(room: Room, podium: PodiumPayload) {
    this.clearTimers(room);
    room.sim?.stop();
    room.sim = null;
    room.phase = 'podium';
    room.phaseTimer = 10;

    // Persist cumulative Grand Prix Cup points onto players
    for (const entry of podium.entries) {
      const p = room.players.get(entry.id);
      if (p) p.cupPoints = entry.totalCupPoints;
    }

    this.io.to(room.code).emit('race:podium', podium);
    this.broadcastRoomState(room);

    room.phaseInterval = setInterval(() => {
      room.phaseTimer -= 1;
      if (room.phaseTimer <= 0) {
        this.clearTimers(room);
        // Reset points if a 4-race Grand Prix Cup just completed
        if (podium.isCupFinal) {
          room.raceNumber = 1;
          for (const pl of room.players.values()) pl.cupPoints = 0;
        } else {
          room.raceNumber += 1;
        }
        this.beginVotingPhase(room);
      } else {
        this.broadcastRoomState(room);
      }
    }, 1000);
  }

  private beginVotingPhase(room: Room) {
    this.clearTimers(room);
    room.phase = 'voting';
    room.phaseTimer = 15;
    room.votes = {};
    room.votedWinnerTrackId = null;
    this.broadcastRoomState(room);

    room.phaseInterval = setInterval(() => {
      room.phaseTimer -= 1;

      // At 3s left, lock votes and run roulette selection among voted tracks!
      if (room.phaseTimer === 3 && !room.votedWinnerTrackId) {
        const votedList = Object.values(room.votes);
        let winner: TrackId;
        if (votedList.length > 0) {
          winner = votedList[Math.floor(Math.random() * votedList.length)];
        } else {
          // Next track in order if nobody voted
          const curIdx = TRACKS.findIndex((t) => t.id === room.selectedTrackId);
          winner = TRACKS[(curIdx + 1) % TRACKS.length].id;
        }
        room.votedWinnerTrackId = winner;
        room.selectedTrackId = winner;
      }

      if (room.phaseTimer <= 0) {
        this.clearTimers(room);
        const nextTrack = room.votedWinnerTrackId ?? TRACKS[0].id;
        this.startRace(room, nextTrack);
      } else {
        this.broadcastRoomState(room);
      }
    }, 1000);
  }

  private leaveCurrentRoom(socket: Socket) {
    const code = this.socketToRoom.get(socket.id);
    if (!code) return;
    this.socketToRoom.delete(socket.id);
    socket.leave(code);

    const room = this.rooms.get(code);
    if (!room) return;

    const departing = room.players.get(socket.id);
    room.players.delete(socket.id);
    delete room.votes[socket.id];

    if (room.players.size === 0) {
      this.clearTimers(room);
      room.sim?.stop();
      this.rooms.delete(code);
      return;
    }

    // Host migration if host left
    if (departing?.isHost) {
      const nextHost = Array.from(room.players.values())[0];
      if (nextHost) nextHost.isHost = true;
    }

    this.broadcastRoomState(room);
  }

  private broadcastRoomState(room: Room) {
    const payload: RoomStatePayload = {
      code: room.code,
      phase: room.phase,
      settings: room.settings,
      players: Array.from(room.players.values()),
      raceNumber: room.raceNumber,
      totalCupRaces: room.totalCupRaces,
      phaseTimer: room.phaseTimer,
      votes: room.votes,
      selectedTrackId: room.selectedTrackId,
      votedWinnerTrackId: room.votedWinnerTrackId,
    };
    this.io.to(room.code).emit('room:state', payload);
  }
}
