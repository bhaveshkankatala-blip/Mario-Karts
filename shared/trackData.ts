import type { TrackDefinition, TrackControlNode } from './spline.js';
import type { TrackId } from './types.js';

// 1. NEON LOOPWAY: Twilight cyber-amusement park + giant 360 vertical magnetic loop + split boost rails
function buildNeonLoopwayNodes(): TrackControlNode[] {
  const nodes: TrackControlNode[] = [];
  // Start straight going -Z (0 -> -130)
  nodes.push({ pos: [0, 0, 50], up: [0, 1, 0], width: 26 });
  nodes.push({ pos: [0, 0, -25], up: [0, 1, 0], width: 26 });
  nodes.push({ pos: [0, 0, -95], up: [0, 1, 0], width: 26, antiGrav: true });

  // 360-degree vertical magnetic loop with gentle +X helix shift (0 -> +38) so entry & exit clear cleanly
  const loopR = 52;
  const loopCenterZ = -140;
  const loopSteps = 12;
  for (let i = 0; i <= loopSteps; i++) {
    const t = i / loopSteps;
    const theta = t * Math.PI * 2; // 0 at bottom, pi/2 climbing, pi upside down, 3pi/2 descending
    const x = t * 42;
    const y = loopR * (1 - Math.cos(theta));
    const z = loopCenterZ - loopR * Math.sin(theta);
    // Inward radial normal toward loop axis!
    const upY = Math.cos(theta);
    const upZ = Math.sin(theta);
    nodes.push({
      pos: [x, y, z],
      up: [0, upY, upZ],
      width: 24,
      antiGrav: true,
    });
  }

  // Exit straight into sweeping banked stadium turn (split upper/lower boost rail zone)
  nodes.push({ pos: [46, 4, -225], up: [0, 1, 0], width: 28, antiGrav: true });
  nodes.push({ pos: [115, 16, -265], up: [-0.35, 0.94, 0], width: 28, antiGrav: true });
  nodes.push({ pos: [195, 24, -210], up: [-0.45, 0.89, 0], width: 28, antiGrav: true });
  nodes.push({ pos: [215, 18, -95], up: [-0.3, 0.95, 0], width: 26 });
  // Return straight with wide undulating cyber-chicane
  nodes.push({ pos: [195, 8, 25], up: [0, 1, 0], width: 26 });
  nodes.push({ pos: [155, 14, 125], up: [-0.25, 0.97, 0], width: 26 });
  nodes.push({ pos: [75, 6, 155], up: [0, 1, 0.2], width: 26 });
  nodes.push({ pos: [12, 0, 120], up: [0, 1, 0], width: 26 });
  return nodes;
}

// 2. MIRAGE SOLAR CANYON: Red desert mesas + steeply banked canyon wall-rides + solar flare boost pads + quicksand edges
function buildMirageCanyonNodes(): TrackControlNode[] {
  return [
    { pos: [0, 0, 40], up: [0, 1, 0], width: 26 },
    { pos: [0, 2, -65], up: [0, 1, 0], width: 26 },
    { pos: [-15, 12, -165], up: [0.35, 0.93, 0], width: 26, antiGrav: true },
    // Steep 75-deg banked red canyon wall-ride
    { pos: [-75, 34, -245], up: [0.88, 0.45, 0.1], width: 26, antiGrav: true },
    { pos: [-165, 42, -235], up: [0.92, 0.35, 0.15], width: 26, antiGrav: true },
    { pos: [-225, 28, -155], up: [0.6, 0.8, 0], width: 28, surface: 'quicksand_edges' },
    // Wide desert mesa flats with quicksand outer edges
    { pos: [-200, 10, -45], up: [0, 1, 0], width: 30, surface: 'quicksand_edges' },
    { pos: [-235, 18, 65], up: [0.3, 0.95, 0], width: 30, surface: 'quicksand_edges' },
    { pos: [-175, 26, 165], up: [0.75, 0.65, 0], width: 26, antiGrav: true },
    // Second canyon wall-ride back to finish
    { pos: [-75, 18, 195], up: [0.2, 0.95, -0.25], width: 26, antiGrav: true },
    { pos: [-8, 4, 130], up: [0, 1, 0], width: 26 },
  ];
}

// 3. BIO-DOME CANOPY: Bioluminescent jungle inside glass dome + corkscrew tree-trunk twist + bouncy mushrooms
function buildBioDomeNodes(): TrackControlNode[] {
  const nodes: TrackControlNode[] = [
    { pos: [0, 0, 45], up: [0, 1, 0], width: 26 },
    { pos: [0, 4, -55], up: [0, 1, 0], width: 26 },
    { pos: [25, 14, -145], up: [-0.25, 0.97, 0], width: 25, antiGrav: true },
  ];
  // 360-degree corkscrew roll around a giant bioluminescent tree trunk going roughly +X / -Z
  const corkSteps = 8;
  for (let i = 0; i <= corkSteps; i++) {
    const t = i / corkSteps;
    const roll = t * Math.PI * 2;
    const x = 55 + t * 175;
    const z = -195 - Math.sin(t * Math.PI) * 35;
    const y = 24 + Math.sin(t * Math.PI) * 28;
    // Rotate normal around X-axis (direction of travel)
    const upY = Math.cos(roll);
    const upZ = Math.sin(roll);
    nodes.push({
      pos: [x, y, z],
      up: [0, upY, upZ],
      width: 24,
      antiGrav: true,
    });
  }
  // Forest floor with giant bouncy mushroom shortcut zone
  nodes.push({ pos: [255, 18, -120], up: [-0.3, 0.95, 0], width: 28 });
  nodes.push({ pos: [235, 8, -10], up: [0, 1, 0], width: 28 });
  nodes.push({ pos: [180, 16, 100], up: [-0.2, 0.98, 0], width: 28 });
  nodes.push({ pos: [95, 10, 155], up: [0, 1, -0.15], width: 26 });
  nodes.push({ pos: [15, 2, 125], up: [0, 1, 0], width: 26 });
  return nodes;
}

// 4. MAGMA FOUNDRY: Volcanic smelter + upside-down 180 ceiling tunnel over lava + timed slag geysers
function buildMagmaFoundryNodes(): TrackControlNode[] {
  return [
    { pos: [0, 10, 45], up: [0, 1, 0], width: 25 },
    { pos: [0, 12, -55], up: [0, 1, 0], width: 25 },
    // Twist 0 -> 90 -> 180 into inverted volcanic ceiling tunnel!
    { pos: [30, 28, -145], up: [-0.7, 0.7, 0], width: 24, antiGrav: true },
    { pos: [95, 58, -210], up: [-0.95, 0.1, 0.25], width: 24, antiGrav: true },
    { pos: [175, 68, -215], up: [0, -1, 0], width: 24, antiGrav: true }, // Upside down!
    { pos: [245, 66, -155], up: [0, -1, 0], width: 24, antiGrav: true }, // Upside down ceiling over lava!
    { pos: [255, 52, -65], up: [0.85, -0.5, 0], width: 24, antiGrav: true },
    // Twist back upright onto magma bridge with timed slag geysers
    { pos: [215, 22, 25], up: [0.45, 0.89, 0], width: 26 },
    { pos: [155, 12, 115], up: [0, 1, 0], width: 26 },
    { pos: [70, 14, 150], up: [0, 1, 0], width: 26 },
    { pos: [8, 10, 115], up: [0, 1, 0], width: 25 },
  ];
}

// 5. CLOUDBURST SPIRE: Floating wind-turbine sky islands + zero-G glide ramps + sudden crosswinds
function buildCloudburstNodes(): TrackControlNode[] {
  return [
    { pos: [0, 30, 50], up: [0, 1, 0], width: 26 },
    { pos: [0, 32, -55], up: [0, 1, 0], width: 26 },
    // Zero-G launch glide ramp between floating islands
    { pos: [-15, 48, -145], up: [0, 0.96, 0.28], width: 24, antiGrav: true, hasRails: false, gravityScale: 0.36 },
    { pos: [-65, 58, -225], up: [0.25, 0.96, 0], width: 24, antiGrav: true, hasRails: false, gravityScale: 0.36 },
    // Second sky island + sweeping turbine banking
    { pos: [-155, 44, -240], up: [0.55, 0.83, 0], width: 26, antiGrav: true },
    { pos: [-230, 52, -160], up: [0.65, 0.76, 0], width: 26, antiGrav: true },
    // High-altitude exposed wind bridge (crosswinds!)
    { pos: [-225, 62, -45], up: [0, 1, 0], width: 24, hasRails: true },
    { pos: [-195, 55, 70], up: [0, 1, 0], width: 24, hasRails: false, gravityScale: 0.42 },
    // Final sky-island sweep
    { pos: [-125, 38, 160], up: [0.3, 0.95, 0], width: 26, antiGrav: true },
    { pos: [-35, 32, 155], up: [0.15, 0.98, 0], width: 26 },
    { pos: [-4, 30, 110], up: [0, 1, 0], width: 26 },
  ];
}

// 6. CRYO GLACIER TUBE: Neon ice caverns + low-friction half-pipe ice tunnels + falling icicles
function buildCryoGlacierNodes(): TrackControlNode[] {
  return [
    { pos: [0, 10, 45], up: [0, 1, 0], width: 26, surface: 'ice' },
    { pos: [0, 4, -55], up: [0, 1, 0], width: 26, surface: 'ice' },
    { pos: [35, -8, -155], up: [-0.5, 0.86, 0], width: 28, surface: 'ice', antiGrav: true },
    // Half-pipe sweeping glacier cavern bends
    { pos: [120, -18, -220], up: [-0.75, 0.66, 0], width: 28, surface: 'ice', antiGrav: true },
    { pos: [215, -10, -185], up: [-0.65, 0.76, 0], width: 28, surface: 'ice', antiGrav: true },
    { pos: [250, 8, -85], up: [0.5, 0.86, 0], width: 28, surface: 'ice', antiGrav: true },
    // Frozen waterfall climb with falling icicles
    { pos: [200, 26, 25], up: [0.25, 0.96, 0], width: 26, surface: 'ice' },
    { pos: [145, 32, 125], up: [-0.35, 0.93, 0], width: 26, surface: 'ice' },
    { pos: [55, 22, 155], up: [0, 1, 0], width: 26, surface: 'ice' },
    { pos: [5, 14, 115], up: [0, 1, 0], width: 26, surface: 'ice' },
  ];
}

// 7. SUNKEN ATLANTIS TRENCH: Glass underwater speed tubes + alternating water currents
function buildAtlantisNodes(): TrackControlNode[] {
  return [
    { pos: [0, 0, 45], up: [0, 1, 0], width: 26, surface: 'water_tube' },
    { pos: [0, -10, -55], up: [0, 1, 0], width: 26, surface: 'water_tube', antiGrav: true },
    // Deep trench dive tube with gentle banking
    { pos: [-45, -35, -165], up: [0.45, 0.89, 0], width: 25, surface: 'water_tube', antiGrav: true },
    { pos: [-135, -48, -225], up: [0.7, 0.71, 0], width: 25, surface: 'water_tube', antiGrav: true },
    { pos: [-225, -42, -160], up: [0.85, 0.52, 0], width: 25, surface: 'water_tube', antiGrav: true },
    // Rising past illuminated underwater temple columns
    { pos: [-230, -18, -45], up: [0.2, 0.98, 0], width: 28, surface: 'water_tube' },
    { pos: [-175, -6, 65], up: [-0.25, 0.96, 0], width: 28, surface: 'water_tube' },
    { pos: [-105, 8, 155], up: [0.35, 0.93, 0], width: 26, surface: 'water_tube', antiGrav: true },
    { pos: [-25, 4, 130], up: [0, 1, 0], width: 26, surface: 'water_tube' },
  ];
}

// 8. ORBITAL RING STATION: Space-elevator ring orbiting glowing planet + low-G mega-jumps + sliding blast doors
function buildOrbitalRingNodes(): TrackControlNode[] {
  const nodes: TrackControlNode[] = [];
  const R = 175;
  const count = 16;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    // Slight figure-oval warp + altitude wave + banked orbital segments
    const rx = Math.sin(a) * R * 1.15;
    const rz = -Math.cos(a) * R * 1.05 + 150;
    const y = Math.sin(a * 2) * 32 + Math.cos(a * 3) * 12;
    const isMegaJump = i === 4 || i === 5 || i === 11 || i === 12;
    const isInvertedBank = i >= 7 && i <= 9;
    let up: [number, number, number] = [0, 1, 0];
    if (isInvertedBank) {
      up = [-Math.sin(a) * 0.85, 0.52, Math.cos(a) * 0.3];
    } else if (i === 2 || i === 3) {
      up = [-0.55, 0.83, 0];
    }
    nodes.push({
      pos: [rx, y, rz],
      up,
      width: isMegaJump ? 24 : 26,
      antiGrav: i >= 2 && i <= 13,
      hasRails: !isMegaJump,
      gravityScale: isMegaJump ? 0.3 : 0.78,
    });
  }
  return nodes;
}

// 9. CLOCKWORK CITADEL: Steampunk sky-fortress + sideways interlocking vertical brass gears + swinging pendulums
function buildClockworkNodes(): TrackControlNode[] {
  return [
    { pos: [0, 15, 50], up: [0, 1, 0], width: 25 },
    { pos: [0, 15, -55], up: [0, 1, 0], width: 25 },
    // Twist 90-degrees sideways onto Vertical Gear #1
    { pos: [35, 25, -145], up: [-0.85, 0.52, 0], width: 24, antiGrav: true },
    { pos: [105, 52, -210], up: [-0.98, 0.15, 0], width: 24, antiGrav: true },
    { pos: [185, 68, -195], up: [-0.95, -0.25, 0], width: 24, antiGrav: true },
    // Transfer onto interlocking Vertical Gear #2 (opposite tilt!)
    { pos: [245, 42, -120], up: [0.92, 0.38, 0], width: 24, antiGrav: true },
    { pos: [240, 16, -20], up: [0.95, 0.3, 0], width: 24, antiGrav: true },
    // Straight pendulum hall bridge back to finish
    { pos: [180, 14, 90], up: [0.25, 0.96, 0], width: 26 },
    { pos: [100, 18, 155], up: [0, 1, 0], width: 26 },
    { pos: [20, 15, 130], up: [0, 1, 0], width: 25 },
  ];
}

// 10. QUANTUM PRISM GRID: Abstract neon cyberspace + disappearing holo-tiles + phase-shift portals between inverted layers
function buildQuantumPrismNodes(): TrackControlNode[] {
  return [
    { pos: [0, 0, 50], up: [0, 1, 0], width: 25, surface: 'holo_grid', antiGrav: true },
    { pos: [0, 4, -60], up: [0, 1, 0], width: 25, surface: 'holo_grid', antiGrav: true },
    { pos: [-55, 22, -160], up: [0.45, 0.89, 0], width: 24, surface: 'holo_grid', antiGrav: true },
    // First Phase-Shift Portal twists into inverted prism ceiling layer!
    { pos: [-145, 52, -225], up: [0.88, -0.45, 0], width: 24, surface: 'holo_grid', antiGrav: true },
    { pos: [-235, 64, -155], up: [0, -1, 0], width: 24, surface: 'holo_grid', antiGrav: true },
    { pos: [-240, 58, -35], up: [0, -1, 0], width: 24, surface: 'holo_grid', antiGrav: true },
    // Second Phase-Shift Portal drops back onto lower holographic grid
    { pos: [-190, 26, 75], up: [-0.82, 0.56, 0], width: 24, surface: 'holo_grid', antiGrav: true },
    { pos: [-120, 6, 165], up: [0, 1, 0], width: 25, surface: 'holo_grid', antiGrav: true },
    { pos: [-35, 2, 145], up: [0, 1, 0], width: 25, surface: 'holo_grid', antiGrav: true },
  ];
}

export const TRACKS: TrackDefinition[] = [
  {
    id: 'neon_loopway',
    index: 1,
    name: 'Neon Loopway',
    subtitle: 'Cyber-Amusement Stadium',
    themeSummary: 'Twilight cyber-amusement park surrounded by floating stadiums and holographic banners',
    gimmickSummary: 'Giant 360° vertical magnetic loop with split upper/lower boost rails',
    difficulty: 'Easy',
    defaultLaps: 3,
    theme: {
      skyTop: '#2a3673',
      skyBottom: '#f4a27e',
      fogColor: '#8d6e8f',
      fogNear: 360,
      fogFar: 1350,
      ambientColor: '#ffd6b8',
      sunColor: '#fff2d6',
      roadPrimary: '#363b47',
      roadGrid: '#f8fafc',
      railPrimary: '#00f5ff',
      railSecondary: '#ff2bd6',
      antiGravGlow: '#00e5ff',
      accentColor: '#facc15',
      environmentType: 'neon_loopway',
    },
    nodes: buildNeonLoopwayNodes(),
    boostPads: [
      { sFraction: 0.08, lat: 0, width: 7, length: 16 },
      { sFraction: 0.22, lat: -5, width: 6, length: 18 },
      { sFraction: 0.34, lat: 5, width: 6, length: 18 },
      { sFraction: 0.55, lat: -6, width: 7, length: 20 },
      { sFraction: 0.55, lat: 6, width: 7, length: 20 },
      { sFraction: 0.78, lat: 0, width: 8, length: 18 },
    ],
    itemBoxRows: [
      { sFraction: 0.12, count: 5, spread: 16 },
      { sFraction: 0.45, count: 5, spread: 18 },
      { sFraction: 0.72, count: 5, spread: 16 },
      { sFraction: 0.91, count: 5, spread: 16 },
    ],
    gimmicks: [
      { id: 'nl_rail_1', type: 'split_boost_rail', sFraction: 0.52, sEndFraction: 0.64, lat: -7, width: 7, strength: 1.25 },
      { id: 'nl_rail_2', type: 'split_boost_rail', sFraction: 0.52, sEndFraction: 0.64, lat: 7, width: 7, strength: 1.25 },
    ],
  },
  {
    id: 'mirage_solar_canyon',
    index: 2,
    name: 'Mirage Solar Canyon',
    subtitle: 'Helios Desert Array',
    themeSummary: 'Red desert mesas lined with towering solar mirror arrays',
    gimmickSummary: 'Banked canyon wall-rides; overheating solar flare boost pads and slow quicksand edges',
    difficulty: 'Easy',
    defaultLaps: 3,
    theme: {
      skyTop: '#2498e0',
      skyBottom: '#d9f2f7',
      fogColor: '#e8c8a2',
      fogNear: 380,
      fogFar: 1400,
      ambientColor: '#ffe4b5',
      sunColor: '#fff6db',
      roadPrimary: '#3c3c40',
      roadGrid: '#facc15',
      railPrimary: '#e2e8f0',
      railSecondary: '#f97316',
      antiGravGlow: '#00e5ff',
      accentColor: '#f59e0b',
      environmentType: 'mirage_solar_canyon',
    },
    nodes: buildMirageCanyonNodes(),
    boostPads: [
      { sFraction: 0.14, lat: 0, width: 7, length: 16, overheatCycle: 6.0 },
      { sFraction: 0.31, lat: -5, width: 7, length: 18 },
      { sFraction: 0.52, lat: 0, width: 8, length: 18, overheatCycle: 5.5 },
      { sFraction: 0.76, lat: 4, width: 7, length: 16, overheatCycle: 6.5 },
    ],
    itemBoxRows: [
      { sFraction: 0.18, count: 5, spread: 16 },
      { sFraction: 0.44, count: 5, spread: 18 },
      { sFraction: 0.68, count: 5, spread: 18 },
      { sFraction: 0.89, count: 5, spread: 16 },
    ],
    gimmicks: [
      { id: 'msc_flare_1', type: 'solar_flare', sFraction: 0.14, lat: 0, width: 9, length: 20, period: 6.0, phaseOffset: 0 },
      { id: 'msc_flare_2', type: 'solar_flare', sFraction: 0.52, lat: 0, width: 9, length: 22, period: 5.5, phaseOffset: 2.2 },
      { id: 'msc_flare_3', type: 'solar_flare', sFraction: 0.76, lat: 4, width: 9, length: 18, period: 6.5, phaseOffset: 4.1 },
    ],
  },
  {
    id: 'bio_dome_canopy',
    index: 3,
    name: 'Bio-Dome Canopy',
    subtitle: 'Bioluminescent Jungle',
    themeSummary: 'Bioluminescent jungle inside a massive glass dome',
    gimmickSummary: 'Corkscrew tree-trunk tracks; bouncy giant mushrooms that launch karts to upper shortcuts',
    difficulty: 'Easy',
    defaultLaps: 3,
    theme: {
      skyTop: '#1d8cf8',
      skyBottom: '#bae6fd',
      fogColor: '#a8dff7',
      fogNear: 380,
      fogFar: 1400,
      ambientColor: '#dcfce7',
      sunColor: '#fffbeb',
      roadPrimary: '#3a3f4a',
      roadGrid: '#f8fafc',
      railPrimary: '#ef4444',
      railSecondary: '#3b82f6',
      antiGravGlow: '#00f5ff',
      accentColor: '#22c55e',
      environmentType: 'bio_dome_canopy',
    },
    nodes: buildBioDomeNodes(),
    boostPads: [
      { sFraction: 0.1, lat: 0, width: 7, length: 16 },
      { sFraction: 0.35, lat: 0, width: 7, length: 18 },
      { sFraction: 0.52, lat: -5, width: 7, length: 18 },
      { sFraction: 0.84, lat: 0, width: 8, length: 16 },
    ],
    itemBoxRows: [
      { sFraction: 0.16, count: 5, spread: 16 },
      { sFraction: 0.42, count: 5, spread: 16 },
      { sFraction: 0.67, count: 5, spread: 18 },
      { sFraction: 0.9, count: 5, spread: 16 },
    ],
    gimmicks: [
      { id: 'bd_mush_1', type: 'bounce_mushroom', sFraction: 0.62, lat: -6, width: 7, length: 10, strength: 22 },
      { id: 'bd_mush_2', type: 'bounce_mushroom', sFraction: 0.71, lat: 5, width: 7, length: 10, strength: 24 },
      { id: 'bd_mush_3', type: 'bounce_mushroom', sFraction: 0.79, lat: -4, width: 7, length: 10, strength: 20 },
    ],
  },
  {
    id: 'magma_foundry',
    index: 4,
    name: 'Magma Foundry',
    subtitle: 'Volcanic Smelter Core',
    themeSummary: 'Industrial smelting plant built inside an active volcano',
    gimmickSummary: 'Upside-down ceiling tunnels suspended over lava; timed molten slag geysers',
    difficulty: 'Medium',
    defaultLaps: 3,
    theme: {
      skyTop: '#1b0709',
      skyBottom: '#8c2210',
      fogColor: '#4c120b',
      fogNear: 300,
      fogFar: 1150,
      ambientColor: '#ff8a65',
      sunColor: '#ffd180',
      roadPrimary: '#282224',
      roadGrid: '#ff6d00',
      railPrimary: '#ff5722',
      railSecondary: '#facc15',
      antiGravGlow: '#00e5ff',
      accentColor: '#ff5722',
      environmentType: 'magma_foundry',
    },
    nodes: buildMagmaFoundryNodes(),
    boostPads: [
      { sFraction: 0.12, lat: 0, width: 7, length: 16 },
      { sFraction: 0.36, lat: 0, width: 8, length: 20 },
      { sFraction: 0.48, lat: 0, width: 8, length: 20 },
      { sFraction: 0.82, lat: 5, width: 7, length: 16 },
    ],
    itemBoxRows: [
      { sFraction: 0.19, count: 5, spread: 16 },
      { sFraction: 0.43, count: 5, spread: 16 },
      { sFraction: 0.7, count: 5, spread: 16 },
      { sFraction: 0.91, count: 5, spread: 16 },
    ],
    gimmicks: [
      { id: 'mf_geyser_1', type: 'slag_geyser', sFraction: 0.67, lat: -5, width: 6, length: 9, period: 5.0, phaseOffset: 0 },
      { id: 'mf_geyser_2', type: 'slag_geyser', sFraction: 0.74, lat: 5, width: 6, length: 9, period: 5.0, phaseOffset: 2.5 },
      { id: 'mf_geyser_3', type: 'slag_geyser', sFraction: 0.85, lat: -2, width: 6, length: 9, period: 4.5, phaseOffset: 1.2 },
    ],
  },
  {
    id: 'cloudburst_spire',
    index: 5,
    name: 'Cloudburst Spire',
    subtitle: 'Tempest Sky Islands',
    themeSummary: 'Floating wind-turbine islands suspended in a lightning storm',
    gimmickSummary: 'Zero-G glide ramps between islands; sudden crosswinds pushing lightweight karts off-line',
    difficulty: 'Medium',
    defaultLaps: 3,
    theme: {
      skyTop: '#1565c0',
      skyBottom: '#e0f2fe',
      fogColor: '#bae6fd',
      fogNear: 380,
      fogFar: 1400,
      ambientColor: '#e0f2fe',
      sunColor: '#ffffff',
      roadPrimary: '#344156',
      roadGrid: '#38bdf8',
      railPrimary: '#38bdf8',
      railSecondary: '#facc15',
      antiGravGlow: '#00f5ff',
      accentColor: '#38bdf8',
      environmentType: 'cloudburst_spire',
    },
    nodes: buildCloudburstNodes(),
    boostPads: [
      { sFraction: 0.16, lat: 0, width: 9, length: 20 },
      { sFraction: 0.42, lat: -4, width: 7, length: 16 },
      { sFraction: 0.64, lat: 0, width: 9, length: 20 },
      { sFraction: 0.87, lat: 0, width: 7, length: 16 },
    ],
    itemBoxRows: [
      { sFraction: 0.11, count: 5, spread: 16 },
      { sFraction: 0.36, count: 5, spread: 16 },
      { sFraction: 0.58, count: 5, spread: 16 },
      { sFraction: 0.82, count: 5, spread: 16 },
    ],
    gimmicks: [
      { id: 'cs_wind_1', type: 'crosswind_zone', sFraction: 0.2, sEndFraction: 0.34, lat: 0, width: 28, period: 6.0, phaseOffset: 0, strength: 16 },
      { id: 'cs_wind_2', type: 'crosswind_zone', sFraction: 0.56, sEndFraction: 0.72, lat: 0, width: 28, period: 5.5, phaseOffset: 2.8, strength: -18 },
    ],
  },
  {
    id: 'cryo_glacier_tube',
    index: 6,
    name: 'Cryo Glacier Tube',
    subtitle: 'Sub-Zero Crystal Caverns',
    themeSummary: 'Translucent neon-lit ice caverns and frozen waterfalls',
    gimmickSummary: 'Low-friction half-pipe ice tunnels; falling icicles shattering into temporary barriers',
    difficulty: 'Medium',
    defaultLaps: 3,
    theme: {
      skyTop: '#0c2348',
      skyBottom: '#38bdf8',
      fogColor: '#1e5078',
      fogNear: 320,
      fogFar: 1250,
      ambientColor: '#bae6fd',
      sunColor: '#f0f9ff',
      roadPrimary: '#1f4e6d',
      roadGrid: '#e0f2fe',
      railPrimary: '#67e8f9',
      railSecondary: '#a78bfa',
      antiGravGlow: '#00f5ff',
      accentColor: '#67e8f9',
      environmentType: 'cryo_glacier_tube',
    },
    nodes: buildCryoGlacierNodes(),
    boostPads: [
      { sFraction: 0.13, lat: 0, width: 7, length: 16 },
      { sFraction: 0.34, lat: -6, width: 7, length: 18 },
      { sFraction: 0.58, lat: 6, width: 7, length: 18 },
      { sFraction: 0.85, lat: 0, width: 8, length: 16 },
    ],
    itemBoxRows: [
      { sFraction: 0.18, count: 5, spread: 18 },
      { sFraction: 0.44, count: 5, spread: 18 },
      { sFraction: 0.71, count: 5, spread: 16 },
      { sFraction: 0.91, count: 5, spread: 16 },
    ],
    gimmicks: [
      { id: 'cg_ice_1', type: 'falling_icicle', sFraction: 0.28, lat: -4, width: 5, length: 7, period: 6.5, phaseOffset: 0 },
      { id: 'cg_ice_2', type: 'falling_icicle', sFraction: 0.49, lat: 5, width: 5, length: 7, period: 6.0, phaseOffset: 2.0 },
      { id: 'cg_ice_3', type: 'falling_icicle', sFraction: 0.67, lat: 0, width: 5, length: 7, period: 5.5, phaseOffset: 3.7 },
      { id: 'cg_ice_4', type: 'falling_icicle', sFraction: 0.8, lat: -5, width: 5, length: 7, period: 6.5, phaseOffset: 1.4 },
    ],
  },
  {
    id: 'sunken_atlantis_trench',
    index: 7,
    name: 'Sunken Atlantis Trench',
    subtitle: 'Abyssal Glass Tubes',
    themeSummary: 'Glass-domed underwater ruins with holographic sea creatures',
    gimmickSummary: 'Submerged magnetic speed tubes; alternating water currents that accelerate or drag karts',
    difficulty: 'Medium',
    defaultLaps: 3,
    theme: {
      skyTop: '#03203c',
      skyBottom: '#0e7490',
      fogColor: '#084b68',
      fogNear: 290,
      fogFar: 1150,
      ambientColor: '#67e8f9',
      sunColor: '#a5f3fc',
      roadPrimary: '#123a54',
      roadGrid: '#2dd4bf',
      railPrimary: '#2dd4bf',
      railSecondary: '#facc15',
      antiGravGlow: '#00ffd5',
      accentColor: '#2dd4bf',
      environmentType: 'sunken_atlantis_trench',
    },
    nodes: buildAtlantisNodes(),
    boostPads: [
      { sFraction: 0.11, lat: 0, width: 7, length: 16 },
      { sFraction: 0.37, lat: 0, width: 8, length: 18 },
      { sFraction: 0.64, lat: -5, width: 7, length: 16 },
      { sFraction: 0.86, lat: 5, width: 7, length: 16 },
    ],
    itemBoxRows: [
      { sFraction: 0.17, count: 5, spread: 16 },
      { sFraction: 0.45, count: 5, spread: 16 },
      { sFraction: 0.72, count: 5, spread: 18 },
      { sFraction: 0.91, count: 5, spread: 16 },
    ],
    gimmicks: [
      { id: 'sa_curr_1', type: 'water_current', sFraction: 0.22, sEndFraction: 0.34, lat: -5, width: 11, period: 7.0, phaseOffset: 0, strength: 1.25 },
      { id: 'sa_curr_2', type: 'water_current', sFraction: 0.22, sEndFraction: 0.34, lat: 6, width: 11, period: 7.0, phaseOffset: 3.5, strength: 0.78 },
      { id: 'sa_curr_3', type: 'water_current', sFraction: 0.56, sEndFraction: 0.68, lat: 5, width: 11, period: 6.5, phaseOffset: 1.5, strength: 1.28 },
      { id: 'sa_curr_4', type: 'water_current', sFraction: 0.56, sEndFraction: 0.68, lat: -6, width: 11, period: 6.5, phaseOffset: 4.7, strength: 0.78 },
    ],
  },
  {
    id: 'orbital_ring_station',
    index: 8,
    name: 'Orbital Ring Station',
    subtitle: 'Exosphere Elevator Ring',
    themeSummary: 'Space-elevator ring orbiting a glowing planet',
    gimmickSummary: 'Low-gravity mega-jumps across broken track segments; sliding blast doors shifting lanes',
    difficulty: 'Hard',
    defaultLaps: 3,
    theme: {
      skyTop: '#040615',
      skyBottom: '#181442',
      fogColor: '#0b0a26',
      fogNear: 420,
      fogFar: 1550,
      ambientColor: '#c4b5fd',
      sunColor: '#fef9c3',
      roadPrimary: '#1e1b4b',
      roadGrid: '#facc15',
      railPrimary: '#facc15',
      railSecondary: '#38bdf8',
      antiGravGlow: '#00f5ff',
      accentColor: '#facc15',
      environmentType: 'orbital_ring_station',
    },
    nodes: buildOrbitalRingNodes(),
    boostPads: [
      { sFraction: 0.21, lat: 0, width: 10, length: 20 },
      { sFraction: 0.48, lat: -4, width: 7, length: 18 },
      { sFraction: 0.65, lat: 0, width: 10, length: 20 },
      { sFraction: 0.9, lat: 0, width: 8, length: 16 },
    ],
    itemBoxRows: [
      { sFraction: 0.14, count: 5, spread: 16 },
      { sFraction: 0.4, count: 5, spread: 16 },
      { sFraction: 0.62, count: 5, spread: 16 },
      { sFraction: 0.85, count: 5, spread: 16 },
    ],
    gimmicks: [
      { id: 'or_door_1', type: 'blast_door', sFraction: 0.12, lat: 0, width: 10, length: 5, period: 5.5, phaseOffset: 0 },
      { id: 'or_door_2', type: 'blast_door', sFraction: 0.44, lat: 0, width: 10, length: 5, period: 4.8, phaseOffset: 1.9 },
      { id: 'or_door_3', type: 'blast_door', sFraction: 0.8, lat: 0, width: 10, length: 5, period: 5.0, phaseOffset: 3.3 },
    ],
  },
  {
    id: 'clockwork_citadel',
    index: 9,
    name: 'Clockwork Citadel',
    subtitle: 'Brass Sky-Fortress',
    themeSummary: 'Steampunk sky-fortress made of rotating brass gears',
    gimmickSummary: 'Driving sideways across interlocking vertical gears; swinging pendulum hazards',
    difficulty: 'Hard',
    defaultLaps: 3,
    theme: {
      skyTop: '#2e1d3b',
      skyBottom: '#e58e4c',
      fogColor: '#8d5336',
      fogNear: 340,
      fogFar: 1300,
      ambientColor: '#fde68a',
      sunColor: '#fffbeb',
      roadPrimary: '#352a20',
      roadGrid: '#f59e0b',
      railPrimary: '#f59e0b',
      railSecondary: '#38bdf8',
      antiGravGlow: '#fbbf24',
      accentColor: '#f59e0b',
      environmentType: 'clockwork_citadel',
    },
    nodes: buildClockworkNodes(),
    boostPads: [
      { sFraction: 0.12, lat: 0, width: 7, length: 16 },
      { sFraction: 0.34, lat: 0, width: 8, length: 18 },
      { sFraction: 0.56, lat: 0, width: 8, length: 18 },
      { sFraction: 0.86, lat: 0, width: 8, length: 16 },
    ],
    itemBoxRows: [
      { sFraction: 0.18, count: 5, spread: 16 },
      { sFraction: 0.45, count: 5, spread: 16 },
      { sFraction: 0.72, count: 5, spread: 16 },
      { sFraction: 0.91, count: 5, spread: 16 },
    ],
    gimmicks: [
      { id: 'cc_pend_1', type: 'pendulum_blade', sFraction: 0.69, lat: 0, width: 6, length: 5, period: 3.8, phaseOffset: 0 },
      { id: 'cc_pend_2', type: 'pendulum_blade', sFraction: 0.77, lat: 0, width: 6, length: 5, period: 3.4, phaseOffset: 1.7 },
      { id: 'cc_pend_3', type: 'pendulum_blade', sFraction: 0.84, lat: 0, width: 6, length: 5, period: 4.0, phaseOffset: 0.9 },
    ],
  },
  {
    id: 'quantum_prism_grid',
    index: 10,
    name: 'Quantum Prism Grid',
    subtitle: 'Inverted Holo-Cyberspace',
    themeSummary: 'Abstract neon cyberspace made of shifting geometric polygons',
    gimmickSummary: 'Disappearing holo-tiles; phase-shift portals teleporting racers between inverted track layers',
    difficulty: 'Expert',
    defaultLaps: 3,
    theme: {
      skyTop: '#070a1c',
      skyBottom: '#1a2748',
      fogColor: '#0c1228',
      fogNear: 420,
      fogFar: 1550,
      ambientColor: '#bae6fd',
      sunColor: '#fff7ed',
      roadPrimary: '#1e1b4b',
      roadGrid: '#facc15',
      railPrimary: '#facc15',
      railSecondary: '#00f5ff',
      antiGravGlow: '#00f5ff',
      accentColor: '#ff2bd6',
      environmentType: 'quantum_prism_grid',
    },
    nodes: buildQuantumPrismNodes(),
    boostPads: [
      { sFraction: 0.09, lat: 0, width: 7, length: 16 },
      { sFraction: 0.48, lat: 0, width: 8, length: 18 },
      { sFraction: 0.82, lat: 0, width: 8, length: 18 },
    ],
    itemBoxRows: [
      { sFraction: 0.16, count: 5, spread: 16 },
      { sFraction: 0.43, count: 5, spread: 16 },
      { sFraction: 0.7, count: 5, spread: 16 },
      { sFraction: 0.91, count: 5, spread: 16 },
    ],
    gimmicks: [
      { id: 'qp_portal_1', type: 'phase_portal', sFraction: 0.29, lat: 0, width: 10, length: 7, targetSFraction: 0.36 },
      { id: 'qp_tile_1', type: 'holo_tile_gap', sFraction: 0.51, sEndFraction: 0.56, lat: -5, width: 9, period: 5.0, phaseOffset: 0 },
      { id: 'qp_tile_2', type: 'holo_tile_gap', sFraction: 0.56, sEndFraction: 0.61, lat: 5, width: 9, period: 5.0, phaseOffset: 2.5 },
      { id: 'qp_portal_2', type: 'phase_portal', sFraction: 0.66, lat: 0, width: 10, length: 7, targetSFraction: 0.73 },
      { id: 'qp_tile_3', type: 'holo_tile_gap', sFraction: 0.85, sEndFraction: 0.89, lat: 0, width: 8, period: 4.5, phaseOffset: 1.2 },
    ],
  },
];

export const TRACK_MAP: Record<TrackId, TrackDefinition> = Object.fromEntries(
  TRACKS.map((t) => [t.id, t])
) as Record<TrackId, TrackDefinition>;

export function getTrackDef(trackId: TrackId): TrackDefinition {
  return TRACK_MAP[trackId] ?? TRACKS[0];
}
