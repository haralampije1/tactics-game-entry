// Game configuration and constants

export const TILE_SIZE = 32;
export const GRID_W = 20;
export const GRID_H = 15;
export const CANVAS_W = GRID_W * TILE_SIZE;
export const CANVAS_H = GRID_H * TILE_SIZE;

export const TEAM = {
  PLAYER: 0,
  ENEMY: 1,
};

export const UNIT_TYPES = {
  WARRIOR: 'warrior',
  ARCHER: 'archer',
  MAGE: 'mage',
  HEALER: 'healer',
};

export const UNIT_STATS = {
  [UNIT_TYPES.WARRIOR]: { hp: 30, atk: 8, mov: 3, rng: 1 },
  [UNIT_TYPES.ARCHER]: { hp: 18, atk: 6, mov: 4, rng: 4 },
  [UNIT_TYPES.MAGE]: { hp: 14, atk: 10, mov: 3, rng: 3 },
  [UNIT_TYPES.HEALER]: { hp: 16, atk: 3, mov: 3, rng: 2 },
};

export const TERRAIN = {
  PLAIN: 0,
  FOREST: 1,
  MOUNTAIN: 2,
  WATER: 3,
  WALL: 4,
};

export const TERRAIN_COST = {
  [TERRAIN.PLAIN]: 1,
  [TERRAIN.FOREST]: 2,
  [TERRAIN.MOUNTAIN]: 3,
  [TERRAIN.WATER]: 99, // impassable
  [TERRAIN.WALL]: 99,  // impassable
};

export const TERRAIN_DEFENSE = {
  [TERRAIN.PLAIN]: 0,
  [TERRAIN.FOREST]: 2,
  [TERRAIN.MOUNTAIN]: 3,
  [TERRAIN.WATER]: 0,
  [TERRAIN.WALL]: 0,
};

export const COLORS = {
  bg: '#0f0f1a',
  grid: '#2a2a4a',
  highlight: {
    move: 'rgba(74, 170, 255, 0.3)',
    attack: 'rgba(255, 68, 68, 0.3)',
    both: 'rgba(255, 170, 68, 0.3)',
    selected: 'rgba(255, 255, 100, 0.5)',
    path: 'rgba(74, 255, 170, 0.4)',
  },
  team: {
    [TEAM.PLAYER]: '#4a88ff',
    [TEAM.ENEMY]: '#ff4444',
  },
  teamDark: {
    [TEAM.PLAYER]: '#2a55aa',
    [TEAM.ENEMY]: '#aa2222',
  },
  hpBar: '#00cc44',
  hpBarLow: '#ffaa00',
  hpBarCritical: '#ff3333',
  text: '#eeeeee',
  textDark: '#888888',
  uiBg: 'rgba(20, 20, 40, 0.95)',
  uiBorder: '#333333',
};

export const Z_ORDER = {
  TERRAIN: 0,
  GRID: 1,
  HIGHLIGHT: 2,
  UNIT: 3,
  UI: 4,
  EFFECT: 5,
};

export const MAPS = [
  // Map 0: Tutorial
  {
    name: 'Training Grounds',
    width: 12,
    height: 9,
    playerStart: [
      { type: UNIT_TYPES.WARRIOR, x: 1, y: 1 },
      { type: UNIT_TYPES.ARCHER, x: 1, y: 2 },
      { type: UNIT_TYPES.MAGE, x: 1, y: 3 },
    ],
    enemyStart: [
      { type: UNIT_TYPES.WARRIOR, x: 10, y: 5 },
      { type: UNIT_TYPES.ARCHER, x: 10, y: 6 },
    ],
    terrain: [],
  },
  // Map 1: Forest Ambush
  {
    name: 'Whispering Woods',
    width: 16,
    height: 12,
    playerStart: [
      { type: UNIT_TYPES.WARRIOR, x: 1, y: 2 },
      { type: UNIT_TYPES.ARCHER, x: 1, y: 5 },
      { type: UNIT_TYPES.MAGE, x: 2, y: 3 },
      { type: UNIT_TYPES.HEALER, x: 2, y: 4 },
    ],
    enemyStart: [
      { type: UNIT_TYPES.WARRIOR, x: 13, y: 4 },
      { type: UNIT_TYPES.ARCHER, x: 14, y: 6 },
      { type: UNIT_TYPES.MAGE, x: 13, y: 7 },
    ],
    terrain: [
      [4, 2, TERRAIN.FOREST], [5, 2, TERRAIN.FOREST], [6, 2, TERRAIN.FOREST],
      [4, 3, TERRAIN.FOREST], [5, 3, TERRAIN.FOREST], [6, 3, TERRAIN.FOREST],
      [4, 4, TERRAIN.FOREST], [5, 4, TERRAIN.FOREST], [6, 4, TERRAIN.FOREST],
      [10, 5, TERRAIN.FOREST], [11, 5, TERRAIN.FOREST], [12, 5, TERRAIN.FOREST],
      [10, 6, TERRAIN.FOREST], [11, 6, TERRAIN.FOREST], [12, 6, TERRAIN.FOREST],
      [10, 7, TERRAIN.FOREST], [11, 7, TERRAIN.FOREST], [12, 7, TERRAIN.FOREST],
      [7, 0, TERRAIN.MOUNTAIN], [7, 1, TERRAIN.MOUNTAIN], [8, 1, TERRAIN.MOUNTAIN],
      [8, 10, TERRAIN.MOUNTAIN], [9, 10, TERRAIN.MOUNTAIN], [9, 11, TERRAIN.MOUNTAIN],
    ],
  },
  // Map 2: Mountain Pass
  {
    name: 'Iron Pass',
    width: 18,
    height: 14,
    playerStart: [
      { type: UNIT_TYPES.WARRIOR, x: 1, y: 3 },
      { type: UNIT_TYPES.WARRIOR, x: 2, y: 5 },
      { type: UNIT_TYPES.ARCHER, x: 1, y: 7 },
      { type: UNIT_TYPES.MAGE, x: 2, y: 9 },
      { type: UNIT_TYPES.HEALER, x: 1, y: 11 },
    ],
    enemyStart: [
      { type: UNIT_TYPES.WARRIOR, x: 15, y: 2 },
      { type: UNIT_TYPES.WARRIOR, x: 16, y: 4 },
      { type: UNIT_TYPES.ARCHER, x: 15, y: 6 },
      { type: UNIT_TYPES.MAGE, x: 16, y: 8 },
      { type: UNIT_TYPES.HEALER, x: 15, y: 10 },
    ],
    terrain: [
      [5, 0, TERRAIN.MOUNTAIN], [6, 0, TERRAIN.MOUNTAIN], [7, 0, TERRAIN.MOUNTAIN], [8, 0, TERRAIN.MOUNTAIN],
      [5, 1, TERRAIN.MOUNTAIN], [6, 1, TERRAIN.MOUNTAIN], [7, 1, TERRAIN.MOUNTAIN], [8, 1, TERRAIN.MOUNTAIN],
      [9, 1, TERRAIN.WATER], [10, 1, TERRAIN.WATER], [11, 1, TERRAIN.WATER], [12, 1, TERRAIN.WATER],
      [5, 12, TERRAIN.MOUNTAIN], [6, 12, TERRAIN.MOUNTAIN], [7, 12, TERRAIN.MOUNTAIN], [8, 12, TERRAIN.MOUNTAIN],
      [5, 13, TERRAIN.MOUNTAIN], [6, 13, TERRAIN.MOUNTAIN], [7, 13, TERRAIN.MOUNTAIN], [8, 13, TERRAIN.MOUNTAIN],
      [9, 12, TERRAIN.WATER], [10, 12, TERRAIN.WATER], [11, 12, TERRAIN.WATER], [12, 12, TERRAIN.WATER],
    ],
  },
  // Map 3: Final Battle
  {
    name: 'Throne Room',
    width: 16,
    height: 12,
    playerStart: [
      { type: UNIT_TYPES.WARRIOR, x: 1, y: 2 },
      { type: UNIT_TYPES.WARRIOR, x: 1, y: 5 },
      { type: UNIT_TYPES.ARCHER, x: 2, y: 3 },
      { type: UNIT_TYPES.ARCHER, x: 2, y: 4 },
      { type: UNIT_TYPES.MAGE, x: 2, y: 6 },
      { type: UNIT_TYPES.HEALER, x: 1, y: 8 },
    ],
    enemyStart: [
      { type: UNIT_TYPES.WARRIOR, x: 13, y: 2 },
      { type: UNIT_TYPES.WARRIOR, x: 13, y: 5 },
      { type: UNIT_TYPES.ARCHER, x: 14, y: 3 },
      { type: UNIT_TYPES.ARCHER, x: 14, y: 4 },
      { type: UNIT_TYPES.MAGE, x: 14, y: 6 },
      { type: UNIT_TYPES.HEALER, x: 13, y: 8 },
      { type: UNIT_TYPES.WARRIOR, x: 7, y: 5 }, // Boss
    ],
    terrain: [
      [7, 2, TERRAIN.WALL], [7, 3, TERRAIN.WALL], [7, 4, TERRAIN.WALL],
      [8, 2, TERRAIN.WALL], [8, 3, TERRAIN.WALL], [8, 4, TERRAIN.WALL],
      [3, 5, TERRAIN.FOREST], [4, 5, TERRAIN.FOREST], [11, 5, TERRAIN.FOREST], [12, 5, TERRAIN.FOREST],
    ],
  },
];