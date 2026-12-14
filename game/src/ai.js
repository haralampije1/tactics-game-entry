// Enemy AI system

import { Grid, Unit } from './grid.js';
import { TEAM, UNIT_TYPES, TERRAIN_COST } from './config.js';

export class EnemyAI {
  constructor(grid, rng = Math.random) {
    this.grid = grid;
    this.rng = rng;
  }

  // Main AI decision function
  getBestAction(unit, allUnits) {
    if (!unit.canAct()) return null;

    const enemies = allUnits.filter(u => u.isAlive() && u.team !== unit.team);
    if (enemies.length === 0) return { type: 'wait', unit, score: 0 };

    // Check if can attack immediately
    const attackTargets = this.grid.getAttackTargets(unit, allUnits);
    if (attackTargets.length > 0) {
      // Pick best attack target
      const target = this.selectAttackTarget(unit, attackTargets);
      return { type: 'attack', unit, targetUnit: target, score: this.scoreAttack(unit, target) };
    }

    // Try to move into attack range
    const moveAction = this.findBestMove(unit, enemies);
    if (moveAction) return moveAction;

    // Wait if nothing else
    return { type: 'wait', unit, score: 0 };
  }

  // Score an attack based on damage potential and target priority
  scoreAttack(attacker, target) {
    const damage = Math.max(1, attacker.atk - this.getDefense(target));
    const killBonus = damage >= target.hp ? 100 : 0;
    const hpRatio = target.hp / target.maxHp;
    const priority = this.getUnitPriority(target);
    return damage * 10 + killBonus + (1 - hpRatio) * 20 + priority * 5;
  }

  getDefense(target) {
    const tile = this.grid.getTile(target.x, target.y);
    return tile ? TERRAIN_COST[tile.terrain] >= 99 ? 0 : 0 : 0;
  }

  getUnitPriority(target) {
    // Priority: Healer > Mage > Archer > Warrior
    switch (target.type) {
      case UNIT_TYPES.HEALER: return 4;
      case UNIT_TYPES.MAGE: return 3;
      case UNIT_TYPES.ARCHER: return 2;
      case UNIT_TYPES.WARRIOR: return 1;
      default: return 0;
    }
  }

  selectAttackTarget(attacker, targets) {
    let best = targets[0];
    let bestScore = -Infinity;
    for (const t of targets) {
      const score = this.scoreAttack(attacker, t);
      if (score > bestScore) {
        bestScore = score;
        best = t;
      }
    }
    return best;
  }

  // Find the best move to get into attack range
  findBestMove(unit, enemies) {
    const reachable = this.grid.getReachableTiles(unit, unit.mov);
    if (reachable.length === 0) return null;

    let bestAction = null;
    let bestScore = -Infinity;

    for (const pos of reachable) {
      // Simulate unit at this position
      const origX = unit.x, origY = unit.y;
      unit.x = pos.x;
      unit.y = pos.y;

      // Check attack targets from this position
      const attackTargets = enemies.filter(e =>
        e.isAlive() && Math.abs(pos.x - e.x) + Math.abs(pos.y - e.y) <= unit.rng
      );

      if (attackTargets.length > 0) {
        for (const target of attackTargets) {
          const score = this.scoreAttack(unit, target) * 0.8; // Slight penalty for moving first
          // Bonus for moving closer to more enemies
          const proximityBonus = enemies.filter(e => e.isAlive() && Math.abs(pos.x - e.x) + Math.abs(pos.y - e.y) <= unit.rng + 2).length * 5;
          const totalScore = score + proximityBonus;
          if (totalScore > bestScore) {
            bestScore = totalScore;
            bestAction = { type: 'move', unit, targetPos: pos, targetUnit: target, score: totalScore };
          }
        }
      } else {
        // No attack possible from here - score based on positioning
        let minDist = Infinity;
        for (const e of enemies) {
          if (e.isAlive()) {
            const d = Math.abs(pos.x - e.x) + Math.abs(pos.y - e.y);
            minDist = Math.min(minDist, d);
          }
        }
        // Prefer getting closer, but not too close without attack
        const posScore = Math.max(0, (unit.rng + 3 - minDist)) * 10;
        // Bonus for staying near allies
        const allies = this.grid.getUnitsByTeam(unit.team);
        let allyBonus = 0;
        for (const a of allies) {
          if (a !== unit && a.isAlive()) {
            const d = Math.abs(pos.x - a.x) + Math.abs(pos.y - a.y);
            if (d <= 3) allyBonus += 3;
          }
        }
        const totalScore = posScore + allyBonus;
        if (totalScore > bestScore && totalScore > 0) {
          bestScore = totalScore;
          bestAction = { type: 'move', unit, targetPos: pos, score: totalScore };
        }
      }

      unit.x = origX;
      unit.y = origY;
    }

    return bestAction;
  }

  // Execute a full turn for all enemy units
  async executeTurn(allUnits, onAction) {
    const enemies = allUnits.filter(u => u.team === TEAM.ENEMY && u.isAlive());
    // Sort by priority: units that can attack first, then by type priority
    enemies.sort((a, b) => {
      const aCanAttack = this.grid.getAttackTargets(a, allUnits).length > 0;
      const bCanAttack = this.grid.getAttackTargets(b, allUnits).length > 0;
      if (aCanAttack !== bCanAttack) return aCanAttack ? -1 : 1;
      return this.getUnitPriority(b) - this.getUnitPriority(a);
    });

    for (const unit of enemies) {
      if (!unit.isAlive()) continue;
      const action = this.getBestAction(unit, allUnits);
      if (action) {
        await onAction(action);
      }
    }
  }
}

// Simple deterministic RNG for reproducible AI (optional)
export function createSeededRNG(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}