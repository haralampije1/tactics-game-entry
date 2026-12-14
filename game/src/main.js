// Main game entry point

import { Grid, Unit } from './grid.js';
import { Renderer } from './render.js';
import { InputHandler, GameState } from './input.js';
import { EnemyAI } from './ai.js';
import { MAPS, TERRAIN, UNIT_TYPES, UNIT_STATS, TEAM } from './config.js';

const canvas = document.getElementById('gameCanvas');
const turnNumEl = document.getElementById('turnNum');
const turnTeamEl = document.getElementById('turnTeam');
const unitNameEl = document.getElementById('unitName');
const unitHpEl = document.getElementById('unitHp');
const unitAtkEl = document.getElementById('unitAtk');
const unitMovEl = document.getElementById('unitMov');
const unitRngEl = document.getElementById('unitRng');
const logEl = document.getElementById('log');
const overlayEl = document.getElementById('overlay');
const overlayTitle = overlayEl.querySelector('h1');
const overlayText = overlayEl.querySelector('p');
const btnEndTurn = document.getElementById('btnEndTurn');
const btnRestart = document.getElementById('btnRestart');
const btnPlayAgain = document.getElementById('btnPlayAgain');

let grid;
let renderer;
let gameState;
let inputHandler;
let enemyAI;
let currentMap;
let unitIdCounter = 0;
let animationFrameId;

function log(msg, type = 'system') {
  const entry = document.createElement('div');
  entry.className = `log-entry log-${type}`;
  entry.textContent = `[Turn ${gameState?.turnNumber ?? 1}] ${msg}`;
  logEl.appendChild(entry);
  logEl.scrollTop = logEl.scrollHeight;
  // Limit log entries
  while (logEl.children.length > 50) logEl.removeChild(logEl.firstChild);
}

function updateUI() {
  turnNumEl.textContent = String(gameState.turnNumber);
  turnTeamEl.textContent = gameState.currentTeam === TEAM.PLAYER ? 'Player' : 'Enemy';
  turnTeamEl.className = gameState.currentTeam === TEAM.PLAYER ? 'team-player' : 'team-enemy';

  if (gameState.selectedUnit) {
    const u = gameState.selectedUnit;
    unitNameEl.textContent = u.type.charAt(0).toUpperCase() + u.type.slice(1);
    unitNameEl.className = u.team === TEAM.PLAYER ? 'team-player' : 'team-enemy';
    unitHpEl.textContent = `${u.hp}/${u.maxHp}`;
    unitAtkEl.textContent = String(u.atk);
    unitMovEl.textContent = String(u.mov);
    unitRngEl.textContent = String(u.rng);
  } else if (gameState.currentUnit) {
    const u = gameState.currentUnit;
    unitNameEl.textContent = u.type.charAt(0).toUpperCase() + u.type.slice(1);
    unitNameEl.className = u.team === TEAM.PLAYER ? 'team-player' : 'team-enemy';
    unitHpEl.textContent = `${u.hp}/${u.maxHp}`;
    unitAtkEl.textContent = String(u.atk);
    unitMovEl.textContent = String(u.mov);
    unitRngEl.textContent = String(u.rng);
  } else {
    unitNameEl.textContent = '—';
    unitNameEl.className = '';
    unitHpEl.textContent = '—';
    unitAtkEl.textContent = '—';
    unitMovEl.textContent = '—';
    unitRngEl.textContent = '—';
  }

  btnEndTurn.disabled = gameState.mode !== 'player_turn';
}

function showOverlay(mode) {
  overlayEl.className = 'show ' + (mode === 'victory' ? 'victory' : mode === 'game_over' ? 'defeat' : '');
  if (mode === 'victory') {
    overlayTitle.textContent = 'VICTORY!';
    overlayText.textContent = `You conquered all maps in ${gameState.turnNumber} turns!`;
  } else if (mode === 'game_over') {
    overlayTitle.textContent = 'DEFEAT';
    overlayText.textContent = 'All your units have fallen. Try again?';
  } else {
    overlayEl.classList.remove('show');
  }
}

function loadMap(mapIndex) {
  currentMap = MAPS[mapIndex];
  unitIdCounter = 0;

  grid = Grid.fromMapData(currentMap);

  // Place player units
  for (const start of currentMap.playerStart) {
    const stats = UNIT_STATS[start.type];
    const unit = new Unit(unitIdCounter++, start.type, TEAM.PLAYER, start.x, start.y, stats);
    grid.setUnit(start.x, start.y, unit);
  }

  // Place enemy units
  for (const start of currentMap.enemyStart) {
    const stats = UNIT_STATS[start.type];
    // Boss unit gets bonus stats
    const isBoss = start.type === UNIT_TYPES.WARRIOR && mapIndex === 3 && start.x === 7 && start.y === 5;
    const unit = new Unit(unitIdCounter++, isBoss ? 'boss' : start.type, TEAM.ENEMY, start.x, start.y, {
      hp: isBoss ? stats.hp * 2 : stats.hp,
      atk: isBoss ? stats.atk + 3 : stats.atk,
      mov: stats.mov,
      rng: stats.rng
    });
    grid.setUnit(start.x, start.y, unit);
  }

  // Initialize systems
  renderer = new Renderer(canvas);
  gameState = new GameState(grid, renderer, {
    onLog: log,
    onModeChange: (mode) => {
      gameState.mode = mode;
      updateUI();
      showOverlay(mode);
      if (mode === 'enemy_turn') {
        runEnemyTurn();
      } else if (mode === 'map_transition') {
        setTimeout(() => loadMap(gameState.mapIndex), 100);
      }
    }
  });
  inputHandler = new InputHandler(canvas, renderer, grid, gameState, {
    onEndTurn: () => gameState.endTurn(),
    onRestart: () => restartGame(),
    onLog: log
  });
  enemyAI = new EnemyAI(grid);

  gameState.mapIndex = mapIndex;
  gameState.turnNumber = mapIndex === 0 ? 1 : gameState.turnNumber;
  updateUI();
  showOverlay('player_turn');
  gameLoop();
}

function runEnemyTurn() {
  const allUnits = grid.getAllUnits();
  enemyAI.executeTurn(allUnits, async (action) => {
    await executeEnemyAction(action);
  }).then(() => {
    // Small delay before ending turn
    setTimeout(() => {
      if (gameState.mode === 'enemy_turn') {
        gameState.endTurn();
      }
    }, 500);
  });
}

async function executeEnemyAction(action) {
  const { unit, type, targetPos, targetUnit } = action;

  if (!unit.isAlive()) return;

  if (type === 'move' && targetPos) {
    const path = grid.findPath({ x: unit.x, y: unit.y }, targetPos);
    if (path) {
      await animateUnitMove(unit, path);
      grid.moveUnit(unit, targetPos.x, targetPos.y);
      unit.hasMoved = true;
      log(`Enemy ${unit.type} moves to (${targetPos.x}, ${targetPos.y})`, 'enemy');
    }
  } else if (type === 'attack' && targetUnit) {
    if (!targetUnit.isAlive()) return;
    const defense = getDefense(targetUnit);
    const damage = Math.max(1, unit.atk - defense);
    targetUnit.hp = Math.max(0, targetUnit.hp - damage);
    unit.hasAttacked = true;
    log(`Enemy ${unit.type} attacks ${targetUnit.type} for ${damage} damage!`, 'enemy');
    if (targetUnit.hp <= 0) {
      log(`${targetUnit.type} defeated!`, 'enemy');
      grid.removeUnit(targetUnit);
      gameState.checkVictory();
    }
    // Small delay for visual feedback
    await new Promise(r => setTimeout(r, 300));
  }
  // wait action does nothing
}

function animateUnitMove(unit, path) {
  return new Promise((resolve) => {
    let step = 1;
    const animate = () => {
      if (step >= path.length) {
        resolve();
        return;
      }
      unit.x = path[step].x;
      unit.y = path[step].y;
      step++;
      render();
      requestAnimationFrame(animate);
    };
    animate();
  });
}

function getDefense(target) {
  const tile = grid.getTile(target.x, target.y);
  if (!tile) return 0;
  const terrainDefense = { 0: 0, 1: 2, 2: 3, 3: 0, 4: 0 };
  return terrainDefense[tile.terrain] || 0;
}

function render() {
  if (gameState && renderer) {
    // Update hover
    const inputState = inputHandler.getState();
    gameState.updateHover(inputState.mousePos);
    gameState.render();
  }
}

function gameLoop() {
  render();
  animationFrameId = requestAnimationFrame(gameLoop);
}

function restartGame() {
  cancelAnimationFrame(animationFrameId);
  logEl.innerHTML = '';
  loadMap(0);
}

function restartMap() {
  cancelAnimationFrame(animationFrameId);
  logEl.innerHTML = '';
  loadMap(gameState.mapIndex);
}

// Button handlers
btnEndTurn.addEventListener('click', () => gameState.endTurn());
btnRestart.addEventListener('click', () => restartGame());
btnPlayAgain.addEventListener('click', () => restartGame());

// Start game
loadMap(0);

// Handle visibility change
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    cancelAnimationFrame(animationFrameId);
  } else {
    gameLoop();
  }
});