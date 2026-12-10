import { expect, test } from 'vitest';
import { MOVES } from '../src/core/combat';
import { NEUTRAL } from '../src/core/input';
import { Records } from '../src/core/records';
import { Run, VOLLEY_LANE } from '../src/core/run';
import { DECKS, route } from '../src/core/stage';

function step(run: Run, count: number) {
  for (let i = 0; i < count; i++) run.step(NEUTRAL);
}

function advanceTo(run: Run, section: number) {
  for (let i = 0; i < 9500 && run.section < section; i++) {
    if (run.state === 'go') run.combat.hero.x = 1201;
    for (const enemy of run.activeEnemies) run.combat.hurt(enemy, 1000, 'hazard', 'test progression');
    run.step(NEUTRAL);
  }
  expect(run.section).toBe(section);
}

test('fixed layout has 37 regular opponents before Yu Jin and Remix preserves role counts', () => {
  const units = (route: typeof DECKS) => route.flatMap(deck => deck.waves.flat()).map(entry => entry[0]);
  expect(units(DECKS)).toHaveLength(37);
  expect(route(1729)).toEqual(route(1729));
  expect(route(1729)).not.toEqual(route(5020));
  expect(route(1729)[0]).toEqual(DECKS[0]);
  expect(route(1729)[5]).toEqual(DECKS[5]);
  expect(units(route(5020))).toEqual(units(DECKS));
  expect(route(19)[4].props.filter(prop => prop[0] === 'chicken')).toHaveLength(1);
});

test('clear time is rewarded at the six-minute target and no-Continue clears earn an extra bonus', () => {
  const finish = (seconds: number, continues: number) => {
    const run = new Run();
    advanceTo(run, 5);
    run.continues = continues;
    run.elapsed = seconds * 60 - 1;
    run.combat.hurt(run.boss!, 1000, 'hazard');
    step(run, 1);
    expect(run.state).toBe('victory');
    return run.stats.clear;
  };
  expect(finish(360, 1)).toBe(400);
  expect(finish(360, 0)).toBe(900);
  expect(finish(480, 1)).toBe(0);
  expect(finish(300, 0)).toBeGreaterThan(finish(360, 0));
});

test('hazard defeats open each locked deck and a large hit latches both boss thresholds', () => {
  const run = new Run();
  advanceTo(run, 5);
  const boss = run.boss!;
  run.combat.hurt(boss, 280, 'hero', 'test');
  run.step(NEUTRAL);
  expect(run.bossPhase).toBe(2);
  expect(run.cues.filter(cue => cue.kind === 'phase').map(cue => cue.value)).toEqual([2, 3]);
  step(run, 205);
  expect(run.combat.enemies.map(enemy => enemy.role)).toEqual(['boss', 'sword', 'spear']);
  run.combat.hurt(boss, 500, 'hazard');
  run.step(NEUTRAL);
  expect(run.state).toBe('victory');
  expect(run.arrows).toHaveLength(0);
  const clean = new Run();
  advanceTo(clean, 5);
  clean.combat.hurt(clean.boss!, 1000, 'hazard');
  step(clean, 1);
  expect(clean.stats.medals[2]).toBe(true);
});

test.each(['stay', 'sidestep', 'interrupt'])('Yu Jin locks and resolves an arrow volley when the player chooses to %s', (response) => {
  const run = new Run();
  advanceTo(run, 5);
  const boss = run.boss!;
  const hero = run.combat.hero;
  boss.hp = Math.floor(boss.maxHp * 0.6);
  hero.x = boss.x - 216;
  hero.y = boss.y;
  for (let i = 0; i < 260 && boss.move !== 'volley'; i++) step(run, 1);
  expect(boss.move).toBe('volley');
  expect(boss.attackTick).toBe(0);
  expect(run.warnings).toEqual([
    { kind: 'volley', x: hero.x, y: hero.y, total: MOVES.volley.startup, ticks: MOVES.volley.startup },
  ]);
  expect(run.cues).toContainEqual(expect.objectContaining({ kind: 'warning', y: hero.y }));
  const hp = hero.hp;
  const lane = hero.y;
  if (response === 'interrupt') {
    run.combat.hurt(boss, 9, 'hero', 'jab');
    step(run, 1);
    expect(run.warnings).toHaveLength(0);
    step(run, MOVES.volley.startup);
    expect(hero.hp).toBe(hp);
    return;
  }

  run.combat.freeze = 7;
  step(run, 7);
  expect(run.warnings[0].ticks).toBe(MOVES.volley.startup);
  if (response === 'sidestep') hero.y += VOLLEY_LANE;
  step(run, MOVES.volley.startup - 1);
  expect(hero.hp).toBe(hp);
  expect(run.warnings[0]).toMatchObject({ y: lane, ticks: 1 });
  step(run, 1);
  expect(run.cues).toContainEqual(expect.objectContaining({ kind: 'volley', y: lane }));
  expect(run.warnings).toHaveLength(0);
  expect(hero.hp).toBe(hp - (response === 'stay' ? 21 : 0));
  if (response === 'stay') expect(hero.state).toBe('down');
  step(run, 1);
  expect(run.cues.some(cue => cue.kind === 'volley')).toBe(false);
});

test('a single barrel can earn the Deck Tactician medal; continue rolls back rewards', () => {
  const run = new Run();
  advanceTo(run, 2);
  const barrel = run.props.find(prop => prop.kind === 'barrel')!;
  const hero = run.combat.hero;
  hero.x = barrel.x - 100;
  hero.y = barrel.y;
  run.combat.spawn('sword', barrel.x + 50, barrel.y).entered = Infinity;
  run.combat.spawn('spear', barrel.x + 83, barrel.y + 18).entered = Infinity;
  const scoreBefore = run.score;
  run.step({ ...NEUTRAL, j: true });
  step(run, 21);
  expect(run.stats.medals[1]).toBe(true);
  expect(run.score).toBeGreaterThan(scoreBefore);
  expect(run.props.some(prop => prop.kind === 'barrel')).toBe(false);
  step(run, 68);
  hero.invulnerable = 0;
  run.combat.hurt(hero, 1000, 'hazard');
  run.step(NEUTRAL);
  expect(run.state).toBe('defeat');
  expect(run.continue()).toBe(true);
  expect(run.section).toBe(2);
  expect(run.score).toBe(scoreBefore);
  expect(run.stats.medals[1]).toBe(false);
  expect(run.continues).toBe(1);
  expect(run.props.some(prop => prop.kind === 'barrel')).toBe(true);
  expect(run.combat.hero.hp).toBe(run.combat.hero.maxHp);
});

test('two secondary throw hits earn Line Breaker once and command deck damage forfeits Steady Nerve', () => {
  const run = new Run();
  const hero = run.combat.hero;
  for (const x of [hero.x + 26, hero.x + 111, hero.x + 210]) {
    run.combat.spawn('sword', x, hero.y).entered = Infinity;
  }
  run.step({ ...NEUTRAL, j: true });
  run.step({ ...NEUTRAL, x: 1, j: true });
  step(run, 42);
  expect(run.stats.medals[0]).toBe(true);
  expect(run.stats.throws).toBe(180);
  advanceTo(run, 5);
  run.arrows.push({ x: run.combat.hero.x + 10, y: run.combat.hero.y, speed: -10 });
  step(run, 1);
  expect(run.combat.hero.hp).toBe(110);
  run.combat.hurt(run.boss!, 1000, 'hazard');
  step(run, 1);
  expect(run.state).toBe('victory');
  expect(run.stats.medals[2]).toBe(false);
});

test('storage accepts valid separate bests and survives disabled or corrupt local storage', () => {
  let data = '{corrupt';
  const records = new Records({
    getItem: () => data,
    setItem: (_key, value) => { data = value; },
  });
  const score = { score: 7800, ticks: 8150 };
  expect(records.finish(score, [true, false, true], 1)).toBe(false);
  expect(records.best()).toBeUndefined();
  expect(records.finish(score, [false, true, false], 0)).toBe(true);
  expect(records.finish({ score: 7900, ticks: 8700 }, [false, false, false], 0, 79)).toBe(true);
  expect(records.best(79)?.score).toBe(7900);
  expect(records.best()).toEqual(score);
  records.toggleMute();
  expect(new Records({ getItem: () => data, setItem: () => {} }).muted).toBe(true);
  expect(records.medals).toEqual([true, true, true]);
  const offline = new Records({ getItem: () => { throw new Error(); }, setItem: () => { throw new Error(); } });
  expect(offline.toggleMute()).toBe(true);
  expect(offline.finish(score, [true, false, true], 0)).toBe(true);
  expect(offline.best()).toEqual(score);
});
