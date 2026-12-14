// Canvas rendering system

import { Grid, Unit } from './grid.js';
import { TILE_SIZE, GRID_W, GRID_H, CANVAS_W, CANVAS_H, TEAM, TERRAIN, UNIT_TYPES, COLORS, Z_ORDER } from './config.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context not supported');
    this.ctx = ctx;
    this.generateUnitSprites();
  }

  // Generate simple geometric unit sprites
  generateUnitSprites() {
    this.unitSprites = new Map();
    const types = [UNIT_TYPES.WARRIOR, UNIT_TYPES.ARCHER, UNIT_TYPES.MAGE, UNIT_TYPES.HEALER];
    const teams = [TEAM.PLAYER, TEAM.ENEMY];

    for (const type of types) {
      for (const team of teams) {
        const key = `${type}_${team}`;
        const oc = new OffscreenCanvas(TILE_SIZE, TILE_SIZE);
        const octx = oc.getContext('2d');
        this.drawUnitSprite(octx, type, team);
        this.unitSprites.set(key, oc);
      }
    }
  }

  drawUnitSprite(ctx, type, team) {
    const cx = TILE_SIZE / 2;
    const cy = TILE_SIZE / 2;
    const color = COLORS.team[team];
    const darkColor = COLORS.teamDark[team];

    ctx.save();
    ctx.translate(cx, cy);

    // Base circle
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = darkColor;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Type indicator
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let symbol = '?';
    switch (type) {
      case UNIT_TYPES.WARRIOR: symbol = '⚔'; break;
      case UNIT_TYPES.ARCHER: symbol = '🏹'; break;
      case UNIT_TYPES.MAGE: symbol = '🔮'; break;
      case UNIT_TYPES.HEALER: symbol = '✚'; break;
    }
    ctx.fillText(symbol, 0, 1);

    ctx.restore();
  }

  // Main render function
  render(grid, state) {
    this.ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    this.ctx.fillStyle = COLORS.bg;
    this.ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Draw terrain
    this.drawTerrain(grid);

    // Draw grid lines
    this.drawGrid();

    // Draw highlights
    this.drawHighlights(state);

    // Draw units
    this.drawUnits(grid, state);

    // Draw path preview
    if (state.hoverPath) this.drawPath(state.hoverPath);

    // Draw attack preview line
    if (state.attackPreview) this.drawAttackLine(state.attackPreview);
  }

  drawTerrain(grid) {
    for (let y = 0; y < grid.height; y++) {
      for (let x = 0; x < grid.width; x++) {
        const tile = grid.tiles[y][x];
        const px = x * TILE_SIZE;
        const py = y * TILE_SIZE;

        let color;
        switch (tile.terrain) {
          case TERRAIN.PLAIN: color = '#1a1a2e'; break;
          case TERRAIN.FOREST: color = '#1a2e1a'; break;
          case TERRAIN.MOUNTAIN: color = '#2e2a1a'; break;
          case TERRAIN.WATER: color = '#1a1a3e'; break;
          case TERRAIN.WALL: color = '#2a1a1a'; break;
          default: color = '#1a1a2e';
        }

        this.ctx.fillStyle = color;
        this.ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);

        // Terrain texture
        if (tile.terrain === TERRAIN.FOREST) {
          this.ctx.fillStyle = 'rgba(34, 100, 34, 0.3)';
          for (let i = 0; i < 3; i++) {
            const tx = px + 4 + (i * 8) + (y % 2) * 4;
            const ty = py + 4 + (x % 3) * 8;
            this.ctx.beginPath();
            this.ctx.arc(tx, ty, 3, 0, Math.PI * 2);
            this.ctx.fill();
          }
        } else if (tile.terrain === TERRAIN.MOUNTAIN) {
          this.ctx.fillStyle = 'rgba(100, 80, 34, 0.4)';
          this.ctx.beginPath();
          this.ctx.moveTo(px + TILE_SIZE/2, py + 2);
          this.ctx.lineTo(px + TILE_SIZE - 2, py + TILE_SIZE - 2);
          this.ctx.lineTo(px + 2, py + TILE_SIZE - 2);
          this.ctx.fill();
        } else if (tile.terrain === TERRAIN.WATER) {
          this.ctx.strokeStyle = 'rgba(68, 68, 200, 0.3)';
          this.ctx.lineWidth = 1;
          for (let i = 0; i < 3; i++) {
            const ty = py + 6 + i * 8;
            this.ctx.beginPath();
            this.ctx.moveTo(px + 2, ty);
            this.ctx.quadraticCurveTo(px + TILE_SIZE/2, ty - 3, px + TILE_SIZE - 2, ty);
            this.ctx.stroke();
          }
        } else if (tile.terrain === TERRAIN.WALL) {
          this.ctx.fillStyle = 'rgba(80, 40, 40, 0.6)';
          this.ctx.fillRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);
          this.ctx.strokeStyle = 'rgba(120, 60, 60, 0.8)';
          this.ctx.lineWidth = 2;
          this.ctx.strokeRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);
        }
      }
    }
  }

  drawGrid() {
    this.ctx.strokeStyle = COLORS.grid;
    this.ctx.lineWidth = 0.5;
    this.ctx.beginPath();
    for (let x = 0; x <= CANVAS_W; x += TILE_SIZE) {
      this.ctx.moveTo(x, 0);
      this.ctx.lineTo(x, CANVAS_H);
    }
    for (let y = 0; y <= CANVAS_H; y += TILE_SIZE) {
      this.ctx.moveTo(0, y);
      this.ctx.lineTo(CANVAS_W, y);
    }
    this.ctx.stroke();
  }

  drawHighlights(state) {
    // Movement range
    if (state.moveRange) {
      for (const pos of state.moveRange) {
        const px = pos.x * TILE_SIZE;
        const py = pos.y * TILE_SIZE;
        this.ctx.fillStyle = COLORS.highlight.move;
        this.ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
      }
    }

    // Attack range
    if (state.attackRange) {
      for (const pos of state.attackRange) {
        const px = pos.x * TILE_SIZE;
        const py = pos.y * TILE_SIZE;
        this.ctx.fillStyle = COLORS.highlight.attack;
        this.ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
      }
    }

    // Both (overlap)
    if (state.moveRange && state.attackRange) {
      const moveSet = new Set(state.moveRange.map(p => `${p.x},${p.y}`));
      for (const pos of state.attackRange) {
        if (moveSet.has(`${pos.x},${pos.y}`)) {
          const px = pos.x * TILE_SIZE;
          const py = pos.y * TILE_SIZE;
          this.ctx.fillStyle = COLORS.highlight.both;
          this.ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
        }
      }
    }

    // Selected unit highlight
    if (state.selectedUnit) {
      const px = state.selectedUnit.x * TILE_SIZE;
      const py = state.selectedUnit.y * TILE_SIZE;
      this.ctx.strokeStyle = COLORS.highlight.selected;
      this.ctx.lineWidth = 3;
      this.ctx.strokeRect(px + 1, py + 1, TILE_SIZE - 2, TILE_SIZE - 2);
    }

    // Hovered tile
    if (state.hoverTile && (!state.selectedUnit || state.hoverTile.x !== state.selectedUnit.x || state.hoverTile.y !== state.selectedUnit.y)) {
      const px = state.hoverTile.x * TILE_SIZE;
      const py = state.hoverTile.y * TILE_SIZE;
      this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
      this.ctx.lineWidth = 2;
      this.ctx.setLineDash([4, 4]);
      this.ctx.strokeRect(px + 1, py + 1, TILE_SIZE - 2, TILE_SIZE - 2);
      this.ctx.setLineDash([]);
    }
  }

  drawUnits(grid, state) {
    const units = grid.getAllUnits().filter(u => u.isAlive());
    // Sort by Y for proper overlap, then by team (enemies behind)
    units.sort((a, b) => {
      if (a.y !== b.y) return a.y - b.y;
      return a.team - b.team;
    });

    for (const unit of units) {
      this.drawUnit(unit, state);
    }
  }

  drawUnit(unit, state) {
    const px = unit.x * TILE_SIZE;
    const py = unit.y * TILE_SIZE;
    const key = `${unit.type}_${unit.team}`;
    const sprite = this.unitSprites.get(key);

    if (sprite) {
      this.ctx.drawImage(sprite, px, py);
    } else {
      // Fallback
      this.ctx.fillStyle = COLORS.team[unit.team];
      this.ctx.fillRect(px + 4, py + 4, TILE_SIZE - 8, TILE_SIZE - 8);
    }

    // HP bar
    this.drawHPBar(unit, px, py - 6);

    // Action indicators
    if (unit.hasMoved) {
      this.ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
      this.ctx.fillRect(px + 2, py + 2, 8, 8);
    }
    if (unit.hasAttacked) {
      this.ctx.fillStyle = 'rgba(255, 100, 100, 0.5)';
      this.ctx.fillRect(px + TILE_SIZE - 10, py + 2, 8, 8);
    }

    // Turn indicator for current unit
    if (state.currentUnit === unit) {
      const time = Date.now() / 300;
      const pulse = Math.sin(time) * 0.3 + 0.7;
      this.ctx.strokeStyle = `rgba(255, 255, 100, ${pulse})`;
      this.ctx.lineWidth = 3;
      this.ctx.strokeRect(px, py, TILE_SIZE, TILE_SIZE);
    }
  }

  drawHPBar(unit, x, y) {
    const w = TILE_SIZE - 4;
    const h = 4;
    const ratio = Math.max(0, unit.hp / unit.maxHp);

    this.ctx.fillStyle = '#333';
    this.ctx.fillRect(x + 2, y, w, h);

    let color = COLORS.hpBar;
    if (ratio < 0.3) color = COLORS.hpBarCritical;
    else if (ratio < 0.6) color = COLORS.hpBarLow;

    this.ctx.fillStyle = color;
    this.ctx.fillRect(x + 2, y, w * ratio, h);

    this.ctx.strokeStyle = '#000';
    this.ctx.lineWidth = 1;
    this.ctx.strokeRect(x + 2, y, w, h);
  }

  drawPath(path) {
    if (path.length < 2) return;
    this.ctx.strokeStyle = COLORS.highlight.path;
    this.ctx.lineWidth = 3;
    this.ctx.lineCap = 'round';
    this.ctx.lineJoin = 'round';
    this.ctx.beginPath();
    this.ctx.moveTo(path[0].x * TILE_SIZE + TILE_SIZE/2, path[0].y * TILE_SIZE + TILE_SIZE/2);
    for (let i = 1; i < path.length; i++) {
      this.ctx.lineTo(path[i].x * TILE_SIZE + TILE_SIZE/2, path[i].y * TILE_SIZE + TILE_SIZE/2);
    }
    this.ctx.stroke();

    // Arrow at end
    const last = path[path.length - 1];
    const prev = path[path.length - 2];
    const dx = last.x - prev.x;
    const dy = last.y - prev.y;
    const cx = last.x * TILE_SIZE + TILE_SIZE/2;
    const cy = last.y * TILE_SIZE + TILE_SIZE/2;
    this.ctx.fillStyle = COLORS.highlight.path;
    this.ctx.save();
    this.ctx.translate(cx, cy);
    this.ctx.rotate(Math.atan2(dy, dx));
    this.ctx.beginPath();
    this.ctx.moveTo(8, 0);
    this.ctx.lineTo(-4, -4);
    this.ctx.lineTo(-4, 4);
    this.ctx.fill();
    this.ctx.restore();
  }

  drawAttackLine(preview) {
    const fx = preview.from.x * TILE_SIZE + TILE_SIZE/2;
    const fy = preview.from.y * TILE_SIZE + TILE_SIZE/2;
    const tx = preview.to.x * TILE_SIZE + TILE_SIZE/2;
    const ty = preview.to.y * TILE_SIZE + TILE_SIZE/2;

    this.ctx.strokeStyle = 'rgba(255, 68, 68, 0.6)';
    this.ctx.lineWidth = 2;
    this.ctx.setLineDash([6, 4]);
    this.ctx.beginPath();
    this.ctx.moveTo(fx, fy);
    this.ctx.lineTo(tx, ty);
    this.ctx.stroke();
    this.ctx.setLineDash([]);

    // Target marker
    this.ctx.fillStyle = 'rgba(255, 68, 68, 0.8)';
    this.ctx.beginPath();
    this.ctx.arc(tx, ty, 8, 0, Math.PI * 2);
    this.ctx.fill();
  }

  // Screen to grid coordinate conversion
  screenToGrid(screenX, screenY) {
    const rect = this.canvas.getBoundingClientRect();
    const x = Math.floor((screenX - rect.left) / rect.width * CANVAS_W / TILE_SIZE);
    const y = Math.floor((screenY - rect.top) / rect.height * CANVAS_H / TILE_SIZE);
    if (x >= 0 && x < GRID_W && y >= 0 && y < GRID_H) {
      return { x, y };
    }
    return null;
  }
}