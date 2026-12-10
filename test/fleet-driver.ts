import { MOVES, type Fighter } from '../src/core/combat';
import { NEUTRAL, type Input } from '../src/core/input';
import type { Run } from '../src/core/run';

export type Tactic = 'direct' | 'fast' | 'tactical';

function vulnerable(fighter: Fighter) {
  return !['down', 'wake', 'thrown', 'dead'].includes(fighter.state);
}

function scoringSetup(run: Run, enemies: Fighter[]): Input | undefined {
  const hero = run.combat.hero;
  const sword = run.section === 1 && run.wave === 1 && !run.stats.medals[0] &&
    enemies.find(enemy => enemy.role === 'sword');
  if (sword) {
    if (hero.state === 'dash') return NEUTRAL;
    const dx = sword.x - hero.x;
    const dy = sword.y - hero.y;
    return { ...NEUTRAL, x: Math.abs(dx) > 20 || dx * hero.facing < 0 ? Math.sign(dx) : 0,
      y: Math.abs(dy) > 10 ? Math.sign(dy) : 0, j: Math.abs(dx) < 34 && Math.abs(dy) < 17 };
  }

  if (run.section !== 2 || run.wave !== 0 || run.sectionTicks >= 390) return;
  const barrel = run.props.find(prop => prop.kind === 'barrel');
  if (!barrel) return;
  // Jab from the edge of reach so the swords are still on their feet when the barrel bursts.
  const dx = barrel.x - 117 - hero.x;
  const dy = barrel.y - hero.y;
  if (Math.abs(dx) > 5 || Math.abs(dy) > 7) {
    return { ...NEUTRAL, x: Math.abs(dx) > 5 ? Math.sign(dx) : 0, y: Math.abs(dy) > 7 ? Math.sign(dy) : 0 };
  }
  const exposed = enemies.filter(enemy => enemy.x >= barrel.x + 12 && enemy.x <= barrel.x + 156 &&
    Math.abs(enemy.y - barrel.y) < 72);
  if (exposed.length >= 2 && hero.state !== 'dash') return { ...NEUTRAL, x: 1, j: true };
  if (!enemies.some(enemy => enemy.role !== 'archer' && enemy.x < barrel.x + 10)) return NEUTRAL;
}

export function fleetInput(run: Run, tactics: Tactic): Input {
  const hero = run.combat.hero;
  const direct = tactics === 'direct';
  const tactical = tactics === 'tactical';
  const { left, right, back, front } = run.combat.bounds;
  const xGap = (fighter: Fighter) => fighter.x - hero.x;
  const yGap = (fighter: Fighter) => fighter.y - hero.y;

  if (hero.state === 'hold') return { ...NEUTRAL, x: hero.facing, j: true };
  if (hero.state === 'attack') {
    const bossPreparing = run.boss?.move && run.boss.attackTick < MOVES[run.boss.move].startup + MOVES[run.boss.move].active;
    const shortenCombo = tactical && run.boss && run.bossPhase > 0 &&
      (!hero.targets.has(run.boss.id) || hero.move === 'rising');
    return { ...NEUTRAL, j: (direct || !!run.boss) && !shortenCombo && !bossPreparing && run.state !== 'go' &&
      run.activeEnemies.length > 0 && run.elapsed % 4 === 0 };
  }
  if (!vulnerable(hero) || hero.state === 'hit') return NEUTRAL;

  const enemies = run.activeEnemies.filter(vulnerable);
  const evade = (lane: number, padding: number): Input => {
    const up = lane - padding >= back + 6;
    const down = lane + padding <= front - 6;
    if (up || down) return { ...NEUTRAL, y: up && (!down || hero.y <= lane) ? -1 : 1 };
    return { ...NEUTRAL, x: hero.x < (left + right) / 2 ? -1 : 1, k: true };
  };

  const groundWarning = run.warnings.find(warning => warning.ticks < 31 &&
    Math.abs(warning.y - hero.y) < 45 &&
    (warning.kind === 'volley' || Math.abs(warning.x - hero.x) < 225));
  if (groundWarning) return evade(groundWarning.y, 53);
  const fire = run.state !== 'go' && run.deck.fire?.find(([x, y]) => Math.abs(x - hero.x) < 63 && Math.abs(y - hero.y) < 29);
  if (fire) {
    const opposite = Math.sign(541 - fire[1]);
    const close = enemies.find(enemy => Math.abs(xGap(enemy)) < 125 && Math.abs(yGap(enemy)) < 35);
    if (close && hero.z > 26) return { ...NEUTRAL, x: Math.sign(xGap(close)), j: true };
    return { ...NEUTRAL, y: opposite, x: close ? Math.sign(xGap(close)) : 0, k: hero.z === 0 };
  }
  const arrow = run.arrows.find(arrow => Math.abs(arrow.x - hero.x) < 160 &&
    (hero.x - arrow.x) * arrow.speed > 0 && Math.abs(arrow.y - hero.y) < 24);
  if (arrow) return evade(arrow.y, 32);
  const imminent = enemies.find(enemy => {
    if (!enemy.move) return false;
    const move = MOVES[enemy.move];
    const charge = enemy.move === 'charge' || enemy.move === 'turn-charge';
    const reach = charge ? 620 : enemy.move === 'leap' ? 226 : move.reach + 18;
    const time = move.startup - enemy.attackTick;
    const reaction = direct ? (charge ? 33 : 19) : charge || enemy.move === 'leap' ? 34 : enemy.move === 'guard' ? 24 : 21;
    return Math.abs(yGap(enemy)) < move.lane + (charge ? 24 : 4) && Math.abs(xGap(enemy)) <= reach &&
      (xGap(enemy) * enemy.facing <= 0 || enemy.move === 'leap' || enemy.move === 'guard') &&
      time < reaction && time >= -move.active;
  });
  if (imminent) {
    const padding = tactical && imminent.move === 'leap' ? 1 : 23;
    return evade(imminent.y, MOVES[imminent.move!].lane + padding);
  }

  const setup = tactical ? scoringSetup(run, enemies) : undefined;
  if (setup) return setup;

  const food = run.props.find(prop => (prop.kind === 'bun' || prop.kind === 'chicken') &&
    hero.hp <= hero.maxHp - (prop.kind === 'bun' ? 20 : 32) &&
    (run.state === 'go' || hero.hp < (direct ? 49 : 69) && (prop.kind === 'chicken' || Math.abs(prop.x - hero.x) < 210)));
  if (food) {
    const x = food.x - hero.x;
    const y = food.y - hero.y;
    return { ...NEUTRAL, x: Math.abs(x) > 18 ? Math.sign(x) : 0, y: Math.abs(y) > 15 ? Math.sign(y) : 0 };
  }
  if (run.state === 'go') return { ...NEUTRAL, x: 1, y: Math.abs(hero.y - 545) > 20 ? Math.sign(545 - hero.y) : 0 };
  const enemy = enemies.sort((a, b) => {
    const cost = (enemy: Fighter) => Math.abs(xGap(enemy)) + Math.abs(yGap(enemy)) * 1.5 - (enemy.role === 'archer' ? 88 : 0);
    return cost(a) - cost(b);
  })[0];
  if (!enemy) return NEUTRAL;
  const dx = xGap(enemy);
  const dy = yGap(enemy);
  const inLane = Math.abs(dy) < 23;
  const aligned = dx * hero.facing > -8;
  if (enemy.role === 'boss' && enemy.state !== 'hit') {
    const move = enemy.move && MOVES[enemy.move];
    const recovering = move && enemy.attackTick >= move.startup + move.active;
    if (!recovering) {
      if (move) return { ...NEUTRAL, x: !aligned ? Math.sign(dx) : 0 };
      return {
        ...NEUTRAL,
        x: Math.abs(dx) > 147 ? Math.sign(dx) : Math.abs(dx) < 70 ? -Math.sign(dx || hero.facing) : 0,
        y: Math.abs(dy) > 16 ? Math.sign(dy) : 0,
      };
    }
  }
  if (inLane && Math.abs(dx) <= 112 && aligned) {
    const group = enemies.filter(enemy => Math.abs(xGap(enemy)) <= 142 && Math.abs(yGap(enemy)) <= 62).length;
    const canUse = hero.hp > 19 && (group >= (direct ? 2 : 3) || enemy.role === 'brute' && enemy.move &&
      enemy.attackTick < MOVES[enemy.move].startup - 7);
    return { ...NEUTRAL, j: true, k: !!canUse };
  }
  return {
    ...NEUTRAL,
    x: Math.abs(dx) > 84 || !aligned ? Math.sign(dx) : 0,
    y: Math.abs(dy) > 15 ? Math.sign(dy) : 0,
  };
}
