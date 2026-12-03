import type { WeaponDefinition, WeaponId, WeaponPreset } from './types.js';

export const WEAPONS: WeaponDefinition[] = [
  {
    id: 'emp_mine',
    index: 1,
    name: 'EMP Pulse Mine',
    category: 'Trap',
    description: 'Drops up to 3 stasis mines behind you; spins victim out & drains 25% boost meter.',
    dropZoneLabel: '1st–4th',
    minPercentile: 0.0,
    maxPercentile: 0.42,
    weight: 1.25,
    charges: 3,
    color: '#00f5ff',
    canFireBackward: true,
  },
  {
    id: 'aegis_shield',
    index: 2,
    name: 'Aegis Holo-Shield',
    category: 'Defense',
    description: '6s energy shield absorbing 1 weapon hit or knocking aside bumped rivals for a mini boost.',
    dropZoneLabel: '1st–5th',
    minPercentile: 0.0,
    maxPercentile: 0.55,
    weight: 1.3,
    charges: 1,
    color: '#38bdf8',
  },
  {
    id: 'homing_orb',
    index: 3,
    name: 'Homing Plasma Orb',
    category: 'Lock-On',
    description: 'Locks onto nearest rival ahead across loops & ceilings; stuns for 1.5s.',
    dropZoneLabel: '2nd–6th',
    minPercentile: 0.1,
    maxPercentile: 0.68,
    weight: 1.35,
    charges: 1,
    color: '#ff2bd6',
  },
  {
    id: 'ricochet_disc',
    index: 4,
    name: 'Ricochet Disc',
    category: 'Skill Shot',
    description: 'High-speed neon disc bouncing up to 4x off track rails; can fire forward or backward.',
    dropZoneLabel: '2nd–7th',
    minPercentile: 0.08,
    maxPercentile: 0.78,
    weight: 1.2,
    charges: 1,
    color: '#22d3ee',
    canFireBackward: true,
  },
  {
    id: 'gravity_bomb',
    index: 5,
    name: 'Gravity Bomb',
    category: 'Area Control',
    description: 'Creates a 3s gravity well pulling nearby karts inward and killing speed.',
    dropZoneLabel: '3rd–8th',
    minPercentile: 0.18,
    maxPercentile: 0.88,
    weight: 1.15,
    charges: 1,
    color: '#a855f7',
    canFireBackward: true,
  },
  {
    id: 'polarity_scrambler',
    index: 6,
    name: 'Polarity Scrambler',
    category: 'Debuff',
    description: 'Radial wave inverting steering controls for nearby opponents for 3.5s.',
    dropZoneLabel: '4th–9th',
    minPercentile: 0.25,
    maxPercentile: 0.92,
    weight: 1.0,
    charges: 1,
    color: '#f59e0b',
  },
  {
    id: 'overdrive_nitro',
    index: 7,
    name: 'Overdrive Nitro',
    category: 'Boost',
    description: '2.5s max-speed plasma surge ignoring off-road drag and unlocking shortcut jumps.',
    dropZoneLabel: '4th–10th',
    minPercentile: 0.28,
    maxPercentile: 1.0,
    weight: 1.4,
    charges: 1,
    color: '#facc15',
  },
  {
    id: 'grapple_tether',
    index: 8,
    name: 'Grapple Tether',
    category: 'Utility',
    description: 'Energy cable latches onto a kart ahead, slingshotting past while sapping 20% speed.',
    dropZoneLabel: '5th–9th',
    minPercentile: 0.35,
    maxPercentile: 0.95,
    weight: 1.15,
    charges: 1,
    color: '#10b981',
  },
  {
    id: 'apex_drone',
    index: 9,
    name: 'Apex Strike Drone',
    category: 'Comeback',
    description: 'Autonomous drone dive-bombs the 1st-place racer with an explosive shockwave.',
    dropZoneLabel: '7th–10th',
    minPercentile: 0.62,
    maxPercentile: 1.0,
    weight: 0.95,
    charges: 1,
    color: '#ef4444',
    isUltimate: true,
  },
  {
    id: 'hyper_warp',
    index: 10,
    name: 'Hyper-Warp Phantom',
    category: 'Ultimate',
    description: '5s autopilot phase-shift at 150% speed; phases through hazards and rams rivals aside.',
    dropZoneLabel: '8th–10th',
    minPercentile: 0.72,
    maxPercentile: 1.0,
    weight: 0.9,
    charges: 1,
    color: '#e0f2fe',
    isUltimate: true,
  },
];

export const WEAPON_MAP: Record<WeaponId, WeaponDefinition> = Object.fromEntries(
  WEAPONS.map((w) => [w.id, w])
) as Record<WeaponId, WeaponDefinition>;

/**
 * Percentile-based item drop scaling:
 * Scales drop table off relative race percentile (0.0 = 1st, 1.0 = last),
 * and excludes 10-player ultimates in small Pure Duel/Squad lobbies (<= 4 racers).
 */
export function rollWeaponForRank(
  rank: number,
  totalRacers: number,
  preset: WeaponPreset,
  pureDuelMode: boolean
): WeaponDefinition | null {
  if (preset === 'no_weapons') return null;
  if (preset === 'gravity_bombs_only') return WEAPON_MAP.gravity_bomb;

  const isSmallDuel = pureDuelMode || totalRacers <= 4;
  // In a 2-player duel, 1st maps to 0.18 and 2nd maps to 0.62 so both roll balanced mid-tier weapons
  const rawPct = totalRacers <= 1 ? 0.45 : (rank - 1) / (totalRacers - 1);
  const pct = isSmallDuel ? 0.14 + rawPct * 0.56 : rawPct;

  const candidates = WEAPONS.filter((w) => {
    if (isSmallDuel && w.isUltimate) return false;
    return pct >= w.minPercentile - 0.04 && pct <= w.maxPercentile + 0.04;
  });

  const pool = candidates.length > 0 ? candidates : WEAPONS.filter((w) => !isSmallDuel || !w.isUltimate);
  let totalW = 0;
  const weights = pool.map((w) => {
    const center = (w.minPercentile + w.maxPercentile) * 0.5;
    const dist = Math.abs(pct - center);
    const val = Math.max(0.2, w.weight * (1.25 - dist));
    totalW += val;
    return val;
  });

  let roll = Math.random() * totalW;
  for (let i = 0; i < pool.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return pool[i];
  }
  return pool[pool.length - 1];
}
