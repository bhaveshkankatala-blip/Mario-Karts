import type { KartClass } from './types.js';

export type CharacterArchetype =
  | 'baby_red'
  | 'baby_princess'
  | 'ghost_boo'
  | 'koopa_turtle'
  | 'shroom_red'
  | 'shroom_pink'
  | 'hero_red'
  | 'hero_green'
  | 'princess_pink'
  | 'princess_amber'
  | 'dino_green'
  | 'dragon_jr'
  | 'bruiser_gold'
  | 'sly_purple'
  | 'kong_gorilla'
  | 'dragon_king'
  | 'ghost_king'
  | 'chomp_plant';

export interface CharacterDefinition {
  id: string;
  index: number;
  name: string;
  weightClass: KartClass;
  archetype: CharacterArchetype;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  skinColor: string;
  emblem?: string;
}

export const CHARACTERS: CharacterDefinition[] = [
  // Row 1 — Lightweights / Featherweights
  {
    id: 'baby_turbo',
    index: 1,
    name: 'Baby Turbo',
    weightClass: 'Featherweight',
    archetype: 'baby_red',
    primaryColor: '#e52521',
    secondaryColor: '#1d4ed8',
    accentColor: '#ffffff',
    skinColor: '#ffcca8',
    emblem: 'T',
  },
  {
    id: 'baby_tiara',
    index: 2,
    name: 'Baby Tiara',
    weightClass: 'Featherweight',
    archetype: 'baby_princess',
    primaryColor: '#f472b6',
    secondaryColor: '#fde047',
    accentColor: '#38bdf8',
    skinColor: '#ffd9c2',
  },
  {
    id: 'spooky_boo',
    index: 3,
    name: 'Spooky Boo',
    weightClass: 'Featherweight',
    archetype: 'ghost_boo',
    primaryColor: '#f8fafc',
    secondaryColor: '#e2e8f0',
    accentColor: '#ef4444',
    skinColor: '#ffffff',
  },
  {
    id: 'shell_hopper',
    index: 4,
    name: 'Shell Hopper',
    weightClass: 'Featherweight',
    archetype: 'koopa_turtle',
    primaryColor: '#22c55e',
    secondaryColor: '#facc15',
    accentColor: '#ffffff',
    skinColor: '#fde047',
  },
  {
    id: 'shroomie',
    index: 5,
    name: 'Shroomie',
    weightClass: 'Featherweight',
    archetype: 'shroom_red',
    primaryColor: '#ffffff',
    secondaryColor: '#ef4444',
    accentColor: '#2563eb',
    skinColor: '#ffcca8',
  },
  {
    id: 'berry_cap',
    index: 6,
    name: 'Berry Cap',
    weightClass: 'Featherweight',
    archetype: 'shroom_pink',
    primaryColor: '#f472b6',
    secondaryColor: '#ffffff',
    accentColor: '#ec4899',
    skinColor: '#ffd4b8',
  },

  // Row 2 — Middleweights / All-Rounders
  {
    id: 'red_ace',
    index: 7,
    name: 'Red Ace',
    weightClass: 'All-Rounder',
    archetype: 'hero_red',
    primaryColor: '#e52521',
    secondaryColor: '#1d4ed8',
    accentColor: '#facc15',
    skinColor: '#ffcca8',
    emblem: 'M',
  },
  {
    id: 'green_dash',
    index: 8,
    name: 'Green Dash',
    weightClass: 'All-Rounder',
    archetype: 'hero_green',
    primaryColor: '#16a34a',
    secondaryColor: '#1e3a8a',
    accentColor: '#facc15',
    skinColor: '#ffcca8',
    emblem: 'L',
  },
  {
    id: 'princess_aura',
    index: 9,
    name: 'Princess Aura',
    weightClass: 'All-Rounder',
    archetype: 'princess_pink',
    primaryColor: '#f472b6',
    secondaryColor: '#fde047',
    accentColor: '#0ea5e9',
    skinColor: '#ffd9c2',
  },
  {
    id: 'princess_ember',
    index: 10,
    name: 'Princess Ember',
    weightClass: 'All-Rounder',
    archetype: 'princess_amber',
    primaryColor: '#f59e0b',
    secondaryColor: '#b45309',
    accentColor: '#10b981',
    skinColor: '#ffd4b8',
  },
  {
    id: 'dino_hop',
    index: 11,
    name: 'Dino Hop',
    weightClass: 'All-Rounder',
    archetype: 'dino_green',
    primaryColor: '#4ade80',
    secondaryColor: '#ffffff',
    accentColor: '#ef4444',
    skinColor: '#4ade80',
  },
  {
    id: 'spike_jr',
    index: 12,
    name: 'Spike Jr.',
    weightClass: 'All-Rounder',
    archetype: 'dragon_jr',
    primaryColor: '#84cc16',
    secondaryColor: '#ef4444',
    accentColor: '#ffffff',
    skinColor: '#fde047',
  },

  // Row 3 — Heavyweights / Powerhouse
  {
    id: 'gold_wrek',
    index: 13,
    name: 'Gold Wrek',
    weightClass: 'Heavyweight',
    archetype: 'bruiser_gold',
    primaryColor: '#facc15',
    secondaryColor: '#7e22ce',
    accentColor: '#2563eb',
    skinColor: '#ffcca8',
    emblem: 'W',
  },
  {
    id: 'violet_sly',
    index: 14,
    name: 'Violet Sly',
    weightClass: 'Heavyweight',
    archetype: 'sly_purple',
    primaryColor: '#7c3aed',
    secondaryColor: '#1e1b4b',
    accentColor: '#facc15',
    skinColor: '#ffd0b0',
    emblem: 'Γ',
  },
  {
    id: 'kong_smash',
    index: 15,
    name: 'Kong Smash',
    weightClass: 'Heavyweight',
    archetype: 'kong_gorilla',
    primaryColor: '#78350f',
    secondaryColor: '#ef4444',
    accentColor: '#facc15',
    skinColor: '#d6a272',
  },
  {
    id: 'king_draco',
    index: 16,
    name: 'King Draco',
    weightClass: 'Heavyweight',
    archetype: 'dragon_king',
    primaryColor: '#15803d',
    secondaryColor: '#dc2626',
    accentColor: '#facc15',
    skinColor: '#facc15',
  },
  {
    id: 'phantom_king',
    index: 17,
    name: 'Phantom King',
    weightClass: 'Heavyweight',
    archetype: 'ghost_king',
    primaryColor: '#f8fafc',
    secondaryColor: '#facc15',
    accentColor: '#a855f7',
    skinColor: '#ffffff',
  },
  {
    id: 'chomp_bloom',
    index: 18,
    name: 'Chomp Bloom',
    weightClass: 'Heavyweight',
    archetype: 'chomp_plant',
    primaryColor: '#dc2626',
    secondaryColor: '#facc15',
    accentColor: '#16a34a',
    skinColor: '#22c55e',
  },
];

export const CHARACTER_MAP: Record<string, CharacterDefinition> = Object.fromEntries(
  CHARACTERS.map((c) => [c.id, c])
);

export function getCharacterDef(characterId?: string): CharacterDefinition {
  if (!characterId) return CHARACTERS[6]; // Default Red Ace
  return CHARACTER_MAP[characterId] ?? CHARACTERS[6];
}
