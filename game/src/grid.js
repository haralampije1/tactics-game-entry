// Grid system, pathfinding, and tile utilities

import { GRID_W, GRID_H, TILE_SIZE, TERRAIN, TERRAIN_COST, TEAM } from './config.js';

export class Unit {
  constructor(id, type, team, x, y, stats) {
    this.id = id;
    this.type = type;
    this.team = team;
    this.x = x;
    this.y = y;
    this.maxHp = stats.hp;
    this.hp = stats.hp;
    this.atk = stats.atk;
    this.mov = stats.mov;
    this.rng = stats.rng;
    this.hasMoved = false;
    this.hasAttacked = false;
  }

  isAlive() { return this.hp > 0; }
  canAct() { return this.isAlive() && (!this.hasMoved || !this.hasAttacked); }
  resetTurn() { this.hasMoved = false; this.hasAttacked = false; }
  distanceTo(other) {
    return Math.abs(this.x - other.x) + Math.abs(this.y - other.y);
  }
  clone() {
    const u = new Unit(this.id, this.type, this.team, this.x, this.y, {
      hp: this.maxHp, atk: this.atk, mov: this.mov, rng: this.rng
    });
    u.hp = this.hp;
    u.hasMoved = this.hasMoved;
    u.hasAttacked = this.hasAttacked;
    return u;
  }
}

export class Grid {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.tiles = Array.from({ length: height }, () =>
      Array.from({ length: width }, () => ({ terrain: TERRAIN.PLAIN, unit: null }))
    );
  }

  inBounds(x, y) {
    return x >= 0 && x < this.width && y >= 0 && y < this.height;
  }

  getTile(x, y) {
    if (!this.inBounds(x, y)) return null;
    return this.tiles[y][x];
  }

  getTerrain(x, y) {
    const t = this.getTile(x, y);
    return t ? t.terrain : TERRAIN.WALL;
  }

  setTerrain(x, y, terrain) {
    if (this.inBounds(x, y)) this.tiles[y][x].terrain = terrain;
  }

  getUnit(x, y) {
    const t = this.getTile(x, y);
    return t ? t.unit : null;
  }

  setUnit(x, y, unit) {
    if (this.inBounds(x, y)) this.tiles[y][x].unit = unit;
  }

  moveUnit(unit, x, y) {
    if (!this.inBounds(x, y)) return false;
    if (this.tiles[y][x].unit !== null) return false;
    if (TERRAIN_COST[this.tiles[y][x].terrain] >= 99) return false;
    this.tiles[unit.y][unit.x].unit = null;
    unit.x = x;
    unit.y = y;
    this.tiles[y][x].unit = unit;
    return true;
  }

  removeUnit(unit) {
    if (this.inBounds(unit.x, unit.y) && this.tiles[unit.y][unit.x].unit === unit) {
      this.tiles[unit.y][unit.x].unit = null;
    }
  }

  // A* pathfinding for movement range
  getReachableTiles(unit, maxCost) {
    const start = { x: unit.x, y: unit.y };
    const open = [{ pos: start, cost: 0, f: 0, parent: null }];
    const closed = new Map();
    const key = (p) => `${p.x},${p.y}`;
    const reachable = [];

    const dirs = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];

    while (open.length > 0) {
      open.sort((a, b) => a.f - b.f);
      const current = open.shift();
      const k = key(current.pos);
      if (closed.has(k) && closed.get(k) <= current.cost) continue;
      closed.set(k, current.cost);
      if (current.cost > 0) reachable.push(current.pos);
      if (current.cost >= maxCost) continue;

      for (const d of dirs) {
        const nx = current.pos.x + d.x;
        const ny = current.pos.y + d.y;
        if (!this.inBounds(nx, ny)) continue;
        const tile = this.tiles[ny][nx];
        if (tile.unit !== null && (nx !== unit.x || ny !== unit.y)) continue;
        const moveCost = TERRAIN_COST[tile.terrain];
        if (moveCost >= 99) continue;
        const newCost = current.cost + moveCost;
        if (newCost > maxCost) continue;
        const nk = key({ x: nx, y: ny });
        if (closed.has(nk) && closed.get(nk) <= newCost) continue;
        open.push({ pos: { x: nx, y: ny }, cost: newCost, f: newCost, parent: current.pos });
      }
    }
    return reachable;
  }

  // Get attackable targets for a unit
  getAttackTargets(unit, allUnits) {
    return allUnits.filter(u =>
      u.isAlive() &&
      u.team !== unit.team &&
      unit.distanceTo(u) <= unit.rng
    );
  }

  // Get all tiles in attack range (for highlighting)
  getAttackRangeTiles(unit) {
    const tiles = [];
    for (let dx = -unit.rng; dx <= unit.rng; dx++) {
      for (let dy = -(unit.rng - Math.abs(dx)); dy <= unit.rng - Math.abs(dx); dy++) {
        const x = unit.x + dx;
        const y = unit.y + dy;
        if (this.inBounds(x, y)) tiles.push({ x, y });
      }
    }
    return tiles;
  }

  // Find path from start to goal
  findPath(start, goal, ignoreUnitAtGoal = false) {
    const open = [{ pos: start, cost: 0, f: 0, parent: null }];
    const closed = new Map();
    const key = (p) => `${p.x},${p.y}`;
    const dirs = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];

    while (open.length > 0) {
      open.sort((a, b) => a.f - b.f);
      const current = open.shift();
      const k = key(current.pos);
      if (current.pos.x === goal.x && current.pos.y === goal.y) {
        // Reconstruct path
        const path = [];
        let p = current.pos;
        while (p) {
          path.unshift(p);
          const ck = key(p);
          const c = closed.get(ck);
          p = c ? c.parent : null;
        }
        return path;
      }
      if (closed.has(k) && closed.get(k).cost <= current.cost) continue;
      closed.set(k, { cost: current.cost, parent: current.parent });

      for (const d of dirs) {
        const nx = current.pos.x + d.x;
        const ny = current.pos.y + d.y;
        if (!this.inBounds(nx, ny)) continue;
        const tile = this.tiles[ny][nx];
        if (tile.unit !== null && !(nx === goal.x && ny === goal.y && ignoreUnitAtGoal)) continue;
        const moveCost = TERRAIN_COST[tile.terrain];
        if (moveCost >= 99) continue;
        const newCost = current.cost + moveCost;
        const nk = key({ x: nx, y: ny });
        if (closed.has(nk) && closed.get(nk).cost <= newCost) continue;
        const h = Math.abs(nx - goal.x) + Math.abs(ny - goal.y);
        open.push({ pos: { x: nx, y: ny }, cost: newCost, f: newCost + h, parent: current.pos });
      }
    }
    return null;
  }

  // Get all units on the grid
  getAllUnits() {
    const units = [];
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const u = this.tiles[y][x].unit;
        if (u) units.push(u);
      }
    }
    return units;
  }

  getUnitsByTeam(team) {
    return this.getAllUnits().filter(u => u.team === team && u.isAlive());
  }

  clone() {
    const g = new Grid(this.width, this.height);
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        g.tiles[y][x].terrain = this.tiles[y][x].terrain;
        if (this.tiles[y][x].unit) {
          g.tiles[y][x].unit = this.tiles[y][x].unit.clone();
        }
      }
    }
    return g;
  }

  static fromMapData(map) {
    const grid = new Grid(map.width, map.height);
    for (const [x, y, terrain] of map.terrain) {
      grid.setTerrain(x, y, terrain);
    }
    return grid;
  }
}