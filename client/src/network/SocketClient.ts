import { io, type Socket } from 'socket.io-client';
import type {
  ClientDrivePacket,
  PodiumPayload,
  RaceEventPayload,
  RaceSnapshotPayload,
  RaceStartPayload,
  RoomSettings,
  RoomStatePayload,
  TeamId,
  TrackId,
} from '@shared/types';

export interface SocketListeners {
  onConnect?: (id: string) => void;
  onDisconnect?: () => void;
  onRoomState?: (state: RoomStatePayload) => void;
  onRaceStart?: (payload: RaceStartPayload) => void;
  onRaceSnapshot?: (snapshot: RaceSnapshotPayload) => void;
  onRaceEvent?: (ev: RaceEventPayload) => void;
  onPodium?: (podium: PodiumPayload) => void;
}

class SocketClient {
  private socket: Socket | null = null;
  private listeners: SocketListeners = {};

  public connect(listeners: SocketListeners) {
    this.listeners = listeners;
    if (this.socket) {
      if (this.socket.connected && this.socket.id) {
        listeners.onConnect?.(this.socket.id);
      }
      return;
    }

    // Same-origin io() connection: works on Render production & Vite dev proxy with zero hardcoded localhost URLs
    this.socket = io({
      transports: ['websocket', 'polling'],
      autoConnect: true,
    });

    this.socket.on('connect', () => {
      if (this.socket?.id) this.listeners.onConnect?.(this.socket.id);
    });
    this.socket.on('disconnect', () => {
      this.listeners.onDisconnect?.();
    });
    this.socket.on('room:state', (s: RoomStatePayload) => this.listeners.onRoomState?.(s));
    this.socket.on('race:start', (p: RaceStartPayload) => this.listeners.onRaceStart?.(p));
    this.socket.on('race:snapshot', (s: RaceSnapshotPayload) => this.listeners.onRaceSnapshot?.(s));
    this.socket.on('race:event', (e: RaceEventPayload) => this.listeners.onRaceEvent?.(e));
    this.socket.on('race:podium', (p: PodiumPayload) => this.listeners.onPodium?.(p));
  }

  public get id(): string {
    return this.socket?.id ?? '';
  }

  public createRoom(
    name: string,
    kartId: string,
    soloInstant = false,
    characterId = 'red_ace'
  ): Promise<{ ok: boolean; code?: string; error?: string }> {
    return new Promise((resolve) => {
      if (!this.socket) return resolve({ ok: false, error: 'Not connected' });
      this.socket.emit('room:create', { name, characterId, kartId, soloInstant }, resolve);
    });
  }

  public joinRoom(
    code: string,
    name: string,
    kartId: string,
    characterId = 'green_dash'
  ): Promise<{ ok: boolean; code?: string; error?: string }> {
    return new Promise((resolve) => {
      if (!this.socket) return resolve({ ok: false, error: 'Not connected' });
      this.socket.emit('room:join', { code, name, characterId, kartId }, resolve);
    });
  }

  public updatePlayer(patch: { name?: string; characterId?: string; kartId?: string; team?: TeamId; ready?: boolean }) {
    this.socket?.emit('lobby:update_player', patch);
  }

  public updateSettings(patch: Partial<RoomSettings>) {
    this.socket?.emit('lobby:update_settings', patch);
  }

  public startRace() {
    this.socket?.emit('lobby:start_race');
  }

  public returnToLobby() {
    this.socket?.emit('room:return_lobby');
  }

  public leaveRoom() {
    this.socket?.emit('room:leave');
  }

  public sendDriveState(pkt: ClientDrivePacket) {
    this.socket?.emit('race:state', pkt);
  }

  public pickupBox(boxId: string) {
    this.socket?.emit('race:pickup_box', { boxId });
  }

  public useWeapon(backward: boolean) {
    this.socket?.emit('race:use_weapon', { backward });
  }

  public reportSpinBoost(otherId: string) {
    this.socket?.emit('race:spin_boost', { otherId });
  }

  public voteMap(trackId: TrackId) {
    this.socket?.emit('race:vote_map', { trackId });
  }
}

export const socketClient = new SocketClient();
