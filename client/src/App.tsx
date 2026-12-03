import React, { useEffect, useRef, useState } from 'react';
import type {
  PodiumPayload,
  RaceEventPayload,
  RaceSnapshotPayload,
  RaceStartPayload,
  RoomStatePayload,
} from '@shared/types';
import { socketClient } from './network/SocketClient';
import { TitleScreen } from './ui/TitleScreen';
import { LobbyScreen } from './ui/LobbyScreen';
import { RaceView } from './ui/RaceView';
import { PodiumModal } from './ui/PodiumModal';
import { MapVoteModal } from './ui/MapVoteModal';

export const App: React.FC = () => {
  const [connected, setConnected] = useState(false);
  const [myId, setMyId] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [room, setRoom] = useState<RoomStatePayload | null>(null);
  const [raceStart, setRaceStart] = useState<RaceStartPayload | null>(null);
  const [podium, setPodium] = useState<PodiumPayload | null>(null);

  const latestSnapshotRef = useRef<RaceSnapshotPayload | null>(null);
  const eventQueueRef = useRef<RaceEventPayload[]>([]);

  // Parse ?room=CODE invite URL automatically
  const initialRoomCode = (() => {
    const params = new URLSearchParams(window.location.search);
    return (params.get('room') || '').toUpperCase().slice(0, 6);
  })();

  useEffect(() => {
    socketClient.connect({
      onConnect: (id) => {
        setConnected(true);
        setMyId(id);
      },
      onDisconnect: () => {
        setConnected(false);
      },
      onRoomState: (state) => {
        setRoom(state);
        if (state.phase === 'lobby') {
          setRaceStart(null);
          setPodium(null);
        }
      },
      onRaceStart: (payload) => {
        latestSnapshotRef.current = null;
        eventQueueRef.current = [];
        setPodium(null);
        setRaceStart(payload);
      },
      onRaceSnapshot: (snap) => {
        latestSnapshotRef.current = snap;
      },
      onRaceEvent: (ev) => {
        eventQueueRef.current.push(ev);
      },
      onPodium: (pod) => {
        setPodium(pod);
      },
    });
  }, []);

  const handleCreateRoom = async (name: string, kartId: string, soloInstant: boolean) => {
    setErrorMsg(null);
    const res = await socketClient.createRoom(name, kartId, soloInstant);
    if (!res.ok) {
      setErrorMsg(res.error || 'Could not create room');
    } else if (res.code) {
      window.history.replaceState({}, '', `?room=${res.code}`);
    }
  };

  const handleJoinRoom = async (code: string, name: string, kartId: string) => {
    setErrorMsg(null);
    const res = await socketClient.joinRoom(code, name, kartId);
    if (!res.ok) {
      setErrorMsg(res.error || 'Could not join room');
    } else if (res.code) {
      window.history.replaceState({}, '', `?room=${res.code}`);
    }
  };

  const handleLeaveRoom = () => {
    socketClient.leaveRoom();
    setRoom(null);
    setRaceStart(null);
    setPodium(null);
    window.history.replaceState({}, '', window.location.pathname);
  };

  if (!room) {
    return (
      <TitleScreen
        initialRoomCode={initialRoomCode}
        connected={connected}
        onCreateRoom={handleCreateRoom}
        onJoinRoom={handleJoinRoom}
        errorMsg={errorMsg}
      />
    );
  }

  if ((room.phase === 'countdown' || room.phase === 'racing') && raceStart) {
    return (
      <RaceView
        key={`${room.code}_${room.raceNumber}_${raceStart.trackId}_${raceStart.serverTime}`}
        myId={myId}
        startPayload={raceStart}
        latestSnapshotRef={latestSnapshotRef}
        eventQueueRef={eventQueueRef}
      />
    );
  }

  if (room.phase === 'podium' && podium) {
    const me = room.players.find((p) => p.id === myId);
    return (
      <PodiumModal
        podium={podium}
        myId={myId}
        timeRemaining={room.phaseTimer}
        isHost={!!me?.isHost}
        onReturnLobby={() => socketClient.returnToLobby()}
      />
    );
  }

  if (room.phase === 'voting') {
    return (
      <MapVoteModal
        room={room}
        myId={myId}
        onVoteMap={(trackId) => socketClient.voteMap(trackId)}
        onSwapLoadout={(patch) => socketClient.updatePlayer(patch)}
      />
    );
  }

  return (
    <LobbyScreen
      room={room}
      myId={myId}
      onUpdatePlayer={(patch) => socketClient.updatePlayer(patch)}
      onUpdateSettings={(patch) => socketClient.updateSettings(patch)}
      onStartRace={() => socketClient.startRace()}
      onLeaveRoom={handleLeaveRoom}
    />
  );
};
