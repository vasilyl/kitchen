/**
 * Procedural Kitchen Layout Generator with BFS reachability guarantee.
 * Every seed creates a unique yet 100% playable festive kitchen layout.
 */

import { createPRNG } from './prng.js';

export const GRID_W = 11;
export const GRID_H = 9;

const STATION_DEFS = [
  { id: 'fridge', kind: 'fridge', label: 'Холодильник' },
  { id: 'board', kind: 'board', label: 'Доска' },
  { id: 'stove', kind: 'stove', label: 'Плита' },
  { id: 'serve', kind: 'serve', label: 'Стол подачи' },
  { id: 'shelf', kind: 'shelf', label: 'Мандарины' },
  { id: 'flowers', kind: 'flowers', label: 'Цветы' },
  { id: 'puzzle', kind: 'puzzle', label: 'Пазл' },
  { id: 'trash', kind: 'trash', label: 'Ведро' },
];

function createEmptyGrid() {
  const grid = [];
  for (let y = 0; y < GRID_H; y++) {
    const row = [];
    for (let x = 0; x < GRID_W; x++) {
      const isBorder = x === 0 || y === 0 || x === GRID_W - 1 || y === GRID_H - 1;
      row.push({
        gx: x,
        gy: y,
        type: isBorder ? 'wall' : 'floor',
        station: null,
      });
    }
    grid.push(row);
  }
  return grid;
}

function isWalkable(tile) {
  return tile && tile.type === 'floor';
}

function verifyConnectivity(grid, spawn, stations) {
  const visited = Array.from({ length: GRID_H }, () => Array(GRID_W).fill(false));
  const queue = [[spawn.gx, spawn.gy]];
  visited[spawn.gy][spawn.gx] = true;

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  while (queue.length > 0) {
    const [cx, cy] = queue.shift();
    for (const [dx, dy] of dirs) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= GRID_W || ny >= GRID_H) continue;
      if (visited[ny][nx]) continue;
      if (isWalkable(grid[ny][nx])) {
        visited[ny][nx] = true;
        queue.push([nx, ny]);
      }
    }
  }

  // Every station must have at least one visited adjacent floor tile
  for (const st of stations) {
    let reachable = false;
    for (const [dx, dy] of dirs) {
      const ax = st.gx + dx;
      const ay = st.gy + dy;
      if (ax >= 0 && ay >= 0 && ax < GRID_W && ay < GRID_H && visited[ay][ax]) {
        reachable = true;
        break;
      }
    }
    if (!reachable) return false;
  }

  // Ensure at least 36 walkable floor tiles so kitchen isn't cramped
  let floorCount = 0;
  for (let y = 1; y < GRID_H - 1; y++) {
    for (let x = 1; x < GRID_W - 1; x++) {
      if (visited[y][x]) floorCount++;
    }
  }
  return floorCount >= 36;
}

export function generateKitchen(seedStr) {
  const prng = createPRNG(seedStr);

  for (let attempt = 0; attempt < 40; attempt++) {
    const grid = createEmptyGrid();

    // Place Christmas tree in top-left or top-right corner
    const treeX = prng.next() < 0.5 ? 1 : GRID_W - 2;
    grid[1][treeX].type = 'tree';

    // Candidate wall-adjacent slots for stations (spread around top, left, right, bottom walls)
    const wallSlots = prng.shuffle([
      { gx: 2, gy: 0 },
      { gx: 4, gy: 0 },
      { gx: 6, gy: 0 },
      { gx: 8, gy: 0 },
      { gx: 0, gy: 2 },
      { gx: 0, gy: 4 },
      { gx: 0, gy: 6 },
      { gx: GRID_W - 1, gy: 2 },
      { gx: GRID_W - 1, gy: 4 },
      { gx: GRID_W - 1, gy: 6 },
      { gx: 2, gy: GRID_H - 1 },
      { gx: 5, gy: GRID_H - 1 },
      { gx: 8, gy: GRID_H - 1 },
    ]);

    const stations = [];
    const shuffledDefs = prng.shuffle(STATION_DEFS);
    for (let i = 0; i < shuffledDefs.length; i++) {
      const def = shuffledDefs[i];
      const slot = wallSlots[i];
      const stationObj = {
        id: def.id,
        kind: def.kind,
        label: def.label,
        gx: slot.gx,
        gy: slot.gy,
        progress: 0,
        busy: false,
        ready: false,
        burnTimer: 0,
        item: null,
        hasBeer: false,
      };
      grid[slot.gy][slot.gx].type = 'station';
      grid[slot.gy][slot.gx].station = stationObj;
      stations.push(stationObj);
    }

    // Place 4-6 random interior kitchen islands / gift boxes (creating fun maze paths!)
    const obstacleCount = prng.int(4, 6);
    const interiorCandidates = [];
    for (let y = 2; y <= GRID_H - 3; y++) {
      for (let x = 2; x <= GRID_W - 3; x++) {
        interiorCandidates.push({ gx: x, gy: y });
      }
    }
    const pickedObstacles = prng.shuffle(interiorCandidates).slice(0, obstacleCount);
    for (const pos of pickedObstacles) {
      grid[pos.gy][pos.gx].type = prng.next() < 0.38 ? 'box' : 'counter';
    }

    // Pick spawns on open floor tiles
    const openFloors = [];
    for (let y = 2; y <= GRID_H - 3; y++) {
      for (let x = 2; x <= GRID_W - 3; x++) {
        if (grid[y][x].type === 'floor') {
          openFloors.push({ gx: x, gy: y });
        }
      }
    }
    if (openFloors.length < 4) continue;

    const shuffledFloors = prng.shuffle(openFloors);
    const playerSpawn = shuffledFloors[0];
    const rubySpawn = shuffledFloors[1];
    const npcSpawn = shuffledFloors[2];

    if (verifyConnectivity(grid, playerSpawn, stations)) {
      return {
        grid,
        stations,
        playerSpawn,
        rubySpawn,
        npcSpawn,
        prng,
      };
    }
  }

  // Fallback safe open kitchen if random attempts ever fail
  const grid = createEmptyGrid();
  grid[1][1].type = 'tree';
  const fallbackSlots = [
    { gx: 3, gy: 0 },
    { gx: 5, gy: 0 },
    { gx: 7, gy: 0 },
    { gx: 5, gy: GRID_H - 1 },
    { gx: 0, gy: 3 },
    { gx: GRID_W - 1, gy: 3 },
    { gx: GRID_W - 1, gy: 5 },
    { gx: 0, gy: 5 },
  ];
  const stations = STATION_DEFS.map((def, i) => {
    const slot = fallbackSlots[i];
    const st = {
      ...def,
      gx: slot.gx,
      gy: slot.gy,
      progress: 0,
      busy: false,
      ready: false,
      burnTimer: 0,
      item: null,
      hasBeer: false,
    };
    grid[slot.gy][slot.gx].type = 'station';
    grid[slot.gy][slot.gx].station = st;
    return st;
  });
  grid[4][4].type = 'counter';
  grid[4][6].type = 'box';

  return {
    grid,
    stations,
    playerSpawn: { gx: 5, gy: 4 },
    rubySpawn: { gx: 3, gy: 4 },
    npcSpawn: { gx: 7, gy: 4 },
    prng,
  };
}
