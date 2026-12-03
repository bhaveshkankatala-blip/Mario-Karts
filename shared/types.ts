export type GameMode = 'grand_prix' | 'knockout' | 'team_clash' | 'chaos';
export type SpeedClass = '100cc' | '150cc' | '200cc';
export type WeaponPreset = 'balanced' | 'gravity_bombs_only' | 'no_weapons' | 'double_item_boxes';
export type KnockoutRule = 'timer_30s' | 'per_lap';
export type TeamId = 'cyan' | 'magenta' | 'none';
export type KartClass = 'Featherweight' | 'All-Rounder' | 'Heavyweight' | 'Anti-Grav Tech';
export type TrackDifficulty = 'Easy' | 'Medium' | 'Hard' | 'Expert';
export type RoomPhase = 'lobby' | 'countdown' | 'racing' | 'podium' | 'voting';

export type WeaponId =
  | 'emp_mine'
  | 'aegis_shield'
  | 'homing_orb'
  | 'ricochet_disc'
  | 'gravity_bomb'
  | 'polarity_scrambler'
  | 'overdrive_nitro'
  | 'grapple_tether'
  | 'apex_drone'
  | 'hyper_warp';

export type TrackId =
  | 'neon_loopway'
  | 'mirage_solar_canyon'
  | 'bio_dome_canopy'
  | 'magma_foundry'
  | 'cloudburst_spire'
  | 'cryo_glacier_tube'
  | 'sunken_atlantis_trench'
  | 'orbital_ring_station'
  | 'clockwork_citadel'
  | 'quantum_prism_grid';

export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export interface QuatTuple {
  x: number;
  y: number;
  z: number;
  w: number;
}

export interface KartStats {
  spd: number; // 1-10
  acc: number; // 1-10
  drf: number; // 1-10
  wgt: number; // 1-10
}

export interface KartDefinition {
  id: string;
  index: number;
  name: string;
  kartClass: KartClass;
  visualStyle: string;
  stats: KartStats;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  glowColor: string;
  archetype:
    | 'wasp'
    | 'buggy'
    | 'glider'
    | 'scooter'
    | 'dart'
    | 'starbolt'
    | 'apex'
    | 'synth'
    | 'circuit'
    | 'roadster'
    | 'titan'
    | 'rhino'
    | 'magrig'
    | 'bunker'
    | 'goliath'
    | 'flux'
    | 'gyro'
    | 'chopper'
    | 'ufo'
    | 'chrono';
}

export interface WeaponDefinition {
  id: WeaponId;
  index: number;
  name: string;
  category: 'Trap' | 'Defense' | 'Lock-On' | 'Skill Shot' | 'Area Control' | 'Debuff' | 'Boost' | 'Utility' | 'Comeback' | 'Ultimate';
  description: string;
  dropZoneLabel: string;
  minPercentile: number;
  maxPercentile: number;
  weight: number;
  charges: number;
  color: string;
  isUltimate?: boolean;
  canFireBackward?: boolean;
}

export interface RoomSettings {
  mode: GameMode;
  trackId: TrackId;
  botFill: boolean; // true = fill to 10 (or even count in team clash), false = humans only
  knockoutRule: KnockoutRule;
  speedClass: SpeedClass;
  laps: number;
  weaponPreset: WeaponPreset;
}

export interface LobbyPlayer {
  id: string;
  name: string;
  characterId: string;
  kartId: string;
  team: TeamId;
  isHost: boolean;
  isBot: boolean;
  ready: boolean;
  cupPoints: number;
  connected: boolean;
}

export interface RoomStatePayload {
  code: string;
  phase: RoomPhase;
  settings: RoomSettings;
  players: LobbyPlayer[];
  raceNumber: number; // 1..4 for Grand Prix, increments continuously otherwise
  totalCupRaces: number;
  phaseTimer: number; // seconds remaining in countdown/podium/voting
  votes: Record<string, TrackId>;
  selectedTrackId: TrackId;
  votedWinnerTrackId: TrackId | null;
}

export interface RacerState {
  id: string;
  name: string;
  characterId: string;
  kartId: string;
  team: TeamId;
  isBot: boolean;
  s: number;
  lat: number;
  yOff: number;
  lap: number;
  totalProgress: number;
  rank: number;
  pos: [number, number, number];
  quat: [number, number, number, number];
  speed: number; // m/s
  steer: number; // -1..1
  hoverBlend: number; // 0..1
  driftDir: number; // -1, 0, 1
  driftTier: 0 | 1 | 2 | 3;
  boostTier: 0 | 1 | 2 | 3 | 4; // 4 = nitro/phantom
  heldWeapon: WeaponId | null;
  weaponCharges: number;
  shieldTimer: number;
  stunTimer: number;
  scrambleTimer: number;
  phantomTimer: number;
  slipstreamActive: boolean;
  spinBoostTimer: number;
  eliminated: boolean;
  finished: boolean;
  finishTime: number | null;
  hitsLanded: number;
  driftTimeTotal: number;
  lockedOnBy: string | null;
}

export interface ClientDrivePacket {
  s: number;
  lat: number;
  yOff: number;
  lap: number;
  totalProgress: number;
  pos: [number, number, number];
  quat: [number, number, number, number];
  speed: number;
  steer: number;
  hoverBlend: number;
  driftDir: number;
  driftTier: 0 | 1 | 2 | 3;
  boostTier: 0 | 1 | 2 | 3 | 4;
  slipstreamActive: boolean;
  driftTimeTotal: number;
  finished: boolean;
}

export interface ActiveWeaponEntity {
  id: string;
  type: 'emp_mine' | 'homing_orb' | 'ricochet_disc' | 'gravity_well' | 'apex_drone' | 'grapple_beam' | 'polarity_wave';
  ownerId: string;
  ownerTeam: TeamId;
  s: number;
  lat: number;
  yOff: number;
  pos: [number, number, number];
  velS: number;
  velLat: number;
  targetId?: string | null;
  ttl: number;
  maxTtl: number;
  bouncesLeft?: number;
  radius?: number;
}

export interface ItemBoxState {
  id: string;
  s: number;
  lat: number;
  yOff: number;
  active: boolean;
}

export interface RaceStartPayload {
  trackId: TrackId;
  settings: RoomSettings;
  racers: RacerState[];
  itemBoxes: ItemBoxState[];
  countdownSeconds: number;
  serverTime: number;
  raceNumber: number;
  totalCupRaces: number;
}

export interface RaceSnapshotPayload {
  serverTime: number;
  raceTime: number;
  phase: RoomPhase;
  phaseTimer: number;
  knockoutTimer: number;
  racers: RacerState[];
  weapons: ActiveWeaponEntity[];
  inactiveBoxIds: string[];
}

export interface RaceEventPayload {
  type:
    | 'item_awarded'
    | 'weapon_fired'
    | 'weapon_hit'
    | 'shield_block'
    | 'spin_boost'
    | 'scrambled'
    | 'eliminated'
    | 'lap_complete'
    | 'grapple_pull'
    | 'portal_warp'
    | 'finish';
  actorId?: string;
  targetId?: string;
  weaponId?: WeaponId;
  pos?: [number, number, number];
  message?: string;
  lap?: number;
}

export interface PodiumEntry {
  id: string;
  name: string;
  characterId: string;
  kartId: string;
  team: TeamId;
  isBot: boolean;
  rank: number;
  finishTime: number | null;
  eliminated: boolean;
  racePoints: number;
  totalCupPoints: number;
  hitsLanded: number;
  driftTimeTotal: number;
}

export interface PodiumPayload {
  trackId: TrackId;
  mode: GameMode;
  raceNumber: number;
  totalCupRaces: number;
  isCupFinal: boolean;
  entries: PodiumEntry[];
  teamScores: { cyan: number; magenta: number } | null;
  mostHitsPlayer: { name: string; count: number } | null;
  driftKingPlayer: { name: string; seconds: number } | null;
  durationSeconds: number;
}

export interface VoteStatePayload {
  votes: Record<string, TrackId>;
  timeRemaining: number;
  winnerTrackId: TrackId | null;
  candidateOrder: TrackId[];
}

export const GRAND_PRIX_POINTS = [15, 12, 10, 8, 6, 5, 4, 3, 2, 1] as const;

export const SPEED_CLASS_MULTIPLIER: Record<SpeedClass, number> = {
  '100cc': 0.86,
  '150cc': 1.0,
  '200cc': 1.24,
};
