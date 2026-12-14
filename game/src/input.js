// Input handling system

import { Renderer } from './render.js';
import { Grid, Unit } from './grid.js';
import { TEAM } from './config.js';

export class InputHandler {
  constructor(canvas, renderer, grid, gameState, callbacks) {
    this.canvas = canvas;
    this.renderer = renderer;
    this.grid = grid;
    this.gameState = gameState;
    this.onEndTurn = callbacks.onEndTurn;
    this.onRestart = callbacks.onRestart;
    this.onLog = callbacks.onLog;

    this.inputState = {
      mousePos: null,
      mouseDown: false,
      keys: new Set()
    };

    this.bindEvents();
  }

  bindEvents() {
    // Mouse move
    this.canvas.addEventListener('mousemove', (e) => {
      this.inputState.mousePos = this.renderer.screenToGrid(e.clientX, e.clientY);
    });

    // Mouse down
    this.canvas.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      this.inputState.mouseDown = true;
      this.handleClick(e);
    });

    // Mouse up
    window.addEventListener('mouseup', () => {
      this.inputState.mouseDown = false;
    });

    // Keyboard
    window.addEventListener('keydown', (e) => {
      this.inputState.keys.add(e.code);
      this.handleKeyDown(e);
    });

    window.addEventListener('keyup', (e) => {
      this.inputState.keys.delete(e.code);
    });

    // Context menu prevention
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  handleKeyDown(e) {
    if (this.gameState.mode === 'game_over' || this.gameState.mode === 'victory') {
      if (e.code === 'KeyR' || e.code === 'Space' || e.code === 'Enter') {
        this.onRestart();
      }
      return;
    }

    if (this.gameState.mode !== 'player_turn') return;

    switch (e.code) {
      case 'Space':
        e.preventDefault();
        this.onEndTurn();
        break;
      case 'KeyR':
        this.onRestart();
        break;
      case 'Escape':
        this.gameState.clearSelection();
        break;
    }
  }

  handleClick(e) {
    if (this.gameState.mode !== 'player_turn') return;

    const gridPos = this.inputState.mousePos;
    if (!gridPos) return;

    const { selectedUnit, currentUnit } = this.gameState;

    // Click on a unit
    const clickedUnit = this.grid.getUnit(gridPos.x, gridPos.y);

    if (clickedUnit && clickedUnit.team === TEAM.PLAYER && clickedUnit.isAlive()) {
      if (selectedUnit === clickedUnit) {
        // Deselect
        this.gameState.clearSelection();
      } else if (clickedUnit === currentUnit || !currentUnit) {
        // Select this unit (if it's the current unit or no current unit yet)
        this.gameState.selectUnit(clickedUnit);
      }
      return;
    }

    // Click on empty tile or enemy
    if (selectedUnit) {
      // Check if it's a valid move
      const moveRange = this.gameState.moveRange;
      const canMove = moveRange?.some(p => p.x === gridPos.x && p.y === gridPos.y);

      // Check if it's a valid attack
      const attackTargets = this.grid.getAttackTargets(selectedUnit, this.grid.getAllUnits());
      const targetUnit = attackTargets.find(u => u.x === gridPos.x && u.y === gridPos.y);

      if (canMove && !selectedUnit.hasMoved) {
        this.gameState.moveUnit(selectedUnit, gridPos);
      } else if (targetUnit && !selectedUnit.hasAttacked) {
        this.gameState.attackUnit(selectedUnit, targetUnit);
      } else if (clickedUnit && clickedUnit.team === TEAM.ENEMY) {
        // Show attack preview on enemy hover
        this.gameState.showAttackPreview(selectedUnit, clickedUnit);
      }
    }
  }

  // Get current input state for external use
  getState() {
    return this.inputState;
  }
}

// Game state management
export class GameState {
  constructor(grid, renderer, callbacks) {
    this.grid = grid;
    this.renderer = renderer;
    this.onLog = callbacks.onLog;
    this.onModeChange = callbacks.onModeChange;

    this.renderState = {
      selectedUnit: null,
      currentUnit: null,
      moveRange: null,
      attackRange: null,
      hoverTile: null,
      hoverPath: null,
      attackPreview: null
    };

    this.mode = 'player_turn';
    this.turnNumber = 1;
    this.currentTeam = TEAM.PLAYER;
    this.currentUnitIndex = 0;
    this.currentUnit = null;
    this.selectedUnit = null;
    this.mapIndex = 0;

    this.moveRange = null;
    this.attackRange = null;

    this.initUnits();
    this.startTurn();
  }

  initUnits() {
    // Units are already placed by the map loader
  }

  startTurn() {
    const units = this.getCurrentTeamUnits();
    if (units.length === 0) {
      this.endTurn();
      return;
    }

    // Find next unit that can act
    for (let i = 0; i < units.length; i++) {
      const idx = (this.currentUnitIndex + i) % units.length;
      if (units[idx].canAct()) {
        this.currentUnitIndex = idx;
        this.currentUnit = units[idx];
        this.selectUnit(this.currentUnit);
        return;
      }
    }

    // No units can act
    this.endTurn();
  }

  endTurn() {
    this.clearSelection();
    this.currentTeam = this.currentTeam === TEAM.PLAYER ? TEAM.ENEMY : TEAM.PLAYER;

    if (this.currentTeam === TEAM.PLAYER) {
      this.turnNumber++;
      this.onModeChange('player_turn');
      this.mode = 'player_turn';
      this.currentUnitIndex = 0;
      // Reset all player units
      for (const u of this.grid.getUnitsByTeam(TEAM.PLAYER)) u.resetTurn();
      this.startTurn();
    } else {
      this.mode = 'enemy_turn';
      this.onModeChange('enemy_turn');
      // Reset all enemy units
      for (const u of this.grid.getUnitsByTeam(TEAM.ENEMY)) u.resetTurn();
      // Enemy turn will be handled by game loop
    }
  }

  getCurrentTeamUnits() {
    return this.grid.getUnitsByTeam(this.currentTeam);
  }

  selectUnit(unit) {
    if (unit.team !== TEAM.PLAYER || this.mode !== 'player_turn') return;
    if (!unit.canAct()) return;

    this.selectedUnit = unit;
    this.moveRange = this.grid.getReachableTiles(unit, unit.mov);
    this.attackRange = this.grid.getAttackRangeTiles(unit);

    this.updateRenderState();
    this.onLog(`Selected ${unit.type} at (${unit.x}, ${unit.y})`, 'player');
  }

  clearSelection() {
    this.selectedUnit = null;
    this.moveRange = null;
    this.attackRange = null;
    this.renderState.hoverPath = null;
    this.renderState.attackPreview = null;
    this.updateRenderState();
  }

  moveUnit(unit, target) {
    if (unit.hasMoved) return;
    if (!this.moveRange?.some(p => p.x === target.x && p.y === target.y)) return;

    // Find path for animation
    const path = this.grid.findPath({ x: unit.x, y: unit.y }, target);
    if (path) {
      this.renderState.hoverPath = path;
      // Animate movement
      this.animateMove(unit, path, () => {
        this.grid.moveUnit(unit, target.x, target.y);
        unit.hasMoved = true;
        this.renderState.hoverPath = null;
        this.updateRenderState();
        // Auto-select if can still attack
        if (!unit.hasAttacked) {
          this.selectUnit(unit);
        } else {
          this.clearSelection();
          this.nextUnit();
        }
      });
    }
  }

  animateMove(unit, path, onComplete) {
    let step = 1;
    const animate = () => {
      if (step >= path.length) {
        onComplete();
        return;
      }
      unit.x = path[step].x;
      unit.y = path[step].y;
      step++;
      requestAnimationFrame(animate);
    };
    animate();
  }

  attackUnit(attacker, target) {
    if (attacker.hasAttacked) return;
    const targets = this.grid.getAttackTargets(attacker, this.grid.getAllUnits());
    if (!targets.includes(target)) return;

    // Calculate damage
    const defense = this.getDefense(target);
    const damage = Math.max(1, attacker.atk - defense);
    target.hp = Math.max(0, target.hp - damage);

    this.onLog(`${attacker.type} attacks ${target.type} for ${damage} damage!`, 'player');

    attacker.hasAttacked = true;

    if (target.hp <= 0) {
      this.onLog(`${target.type} defeated!`, 'player');
      this.grid.removeUnit(target);
      this.checkVictory();
    }

    this.clearSelection();
    this.nextUnit();
  }

  getDefense(target) {
    const tile = this.grid.getTile(target.x, target.y);
    if (!tile) return 0;
    // Terrain defense bonus
    const terrainDefense = { 0: 0, 1: 2, 2: 3, 3: 0, 4: 0 };
    return terrainDefense[tile.terrain] || 0;
  }

  showAttackPreview(attacker, target) {
    this.renderState.attackPreview = { from: { x: attacker.x, y: attacker.y }, to: { x: target.x, y: target.y } };
    this.updateRenderState();
  }

  nextUnit() {
    const units = this.getCurrentTeamUnits();
    for (let i = 1; i <= units.length; i++) {
      const idx = (this.currentUnitIndex + i) % units.length;
      if (units[idx].canAct()) {
        this.currentUnitIndex = idx;
        this.currentUnit = units[idx];
        this.selectUnit(this.currentUnit);
        return;
      }
    }
    // No more units can act
    this.endTurn();
  }

  checkVictory() {
    const playerUnits = this.grid.getUnitsByTeam(TEAM.PLAYER);
    const enemyUnits = this.grid.getUnitsByTeam(TEAM.ENEMY);

    if (playerUnits.length === 0) {
      this.mode = 'game_over';
      this.onModeChange('game_over');
      this.onLog('Defeat! All your units have fallen.', 'system');
    } else if (enemyUnits.length === 0) {
      this.mapIndex++;
      if (this.mapIndex >= 4) { // 4 maps total
        this.mode = 'victory';
        this.onModeChange('victory');
        this.onLog('Victory! You have conquered all maps!', 'system');
      } else {
        this.mode = 'map_transition';
        this.onModeChange('map_transition');
        this.onLog(`Map ${this.mapIndex} cleared! Advancing to next map...`, 'system');
        setTimeout(() => this.loadNextMap(), 1500);
      }
    }
  }

  loadNextMap() {
    // This will be handled by main.js to reload the map
    this.onModeChange('map_transition');
  }

  restartMap() {
    // Handled by main.js
  }

  restartGame() {
    this.mapIndex = 0;
    this.turnNumber = 1;
    // Handled by main.js
  }

  updateRenderState() {
    this.renderState.selectedUnit = this.selectedUnit;
    this.renderState.currentUnit = this.currentUnit;
    this.renderState.moveRange = this.moveRange;
    this.renderState.attackRange = this.attackRange;
  }

  updateHover(pos) {
    this.renderState.hoverTile = pos;
    // Update path preview
    if (this.selectedUnit && pos && this.moveRange?.some(p => p.x === pos.x && p.y === pos.y)) {
      this.renderState.hoverPath = this.grid.findPath({ x: this.selectedUnit.x, y: this.selectedUnit.y }, pos);
    } else {
      this.renderState.hoverPath = null;
    }
    // Clear attack preview if not hovering enemy
    if (this.renderState.attackPreview) {
      const target = this.grid.getUnit(this.renderState.attackPreview.to.x, this.renderState.attackPreview.to.y);
      if (!target || target.team !== TEAM.ENEMY) {
        this.renderState.attackPreview = null;
      }
    }
  }

  render() {
    this.renderer.render(this.grid, this.renderState);
  }
}