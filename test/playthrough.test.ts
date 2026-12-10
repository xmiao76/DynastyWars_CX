import { expect, test } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { Input } from '../src/core/input';
import { Run } from '../src/core/run';
import { fleetInput, type Tactic } from './fleet-driver';

function play(seed: number | undefined, tactics: Tactic) {
  const run = new Run(seed);
  const visited = new Set<number>();
  const phases = new Set<number>();
  const damage: Record<string, number> = {};
  const splits: number[] = [];
  const commandEntryHp: number[] = [];
  const replay: (Input | 'continue')[] = [];
  for (let tick = 0; tick < 52_000 && run.state !== 'victory'; tick++) {
    visited.add(run.section);
    if (run.boss) phases.add(run.bossPhase + 1);
    if (run.boss && run.sectionTicks === 0) commandEntryHp.push(run.combat.hero.hp);
    if (run.state === 'defeat') {
      if (run.continues >= 3) break;
      run.continue();
      replay.push('continue');
    }
    const input = fleetInput(run, tactics);
    replay.push(input);
    splits[run.section] = (splits[run.section] ?? 0) + 1;
    run.step(input);
    for (const event of run.combat.events) {
      const tag = run.section + ':' + event.cause.split(':')[0];
      if (event.type === 'hit' && event.target === 0) damage[tag] = (damage[tag] ?? 0) + (event.damage ?? 0);
    }
  }
  const { hero } = run.combat;
  console.log({
    mode: seed === undefined ? 'Arcade' : 'Remix ' + seed,
    tactics, deckSeconds: splits.map(ticks => Number((ticks / 60).toFixed(1))), phases: [...phases], outcome: run.state,
    seconds: Math.round(run.elapsed / 60), score: run.score, rank: run.result.rank, continues: run.continues,
    commandEntryHp, hp: hero.hp, medals: run.stats.medals, bonuses: run.result.stats, damage,
  });
  const output = process.env.FLEET_REPLAY_OUTPUT;
  if (output && seed === undefined && tactics === 'tactical' && run.state === 'victory') {
    mkdirSync(dirname(output), { recursive: true });
    writeFileSync(output, JSON.stringify(replay));
  }
  const directory = process.env.FLEET_REPLAY_DIR;
  if (directory && run.state === 'victory') {
    mkdirSync(directory, { recursive: true });
    const name = seed === undefined ? `arcade-${tactics}` : `remix-${seed}`;
    writeFileSync(join(directory, name + '.json'), JSON.stringify({ seed, inputs: replay, result: run.result }));
  }
  return { run, visited, phases };
}

test('ordinary combat inputs clear Arcade and two Remix formations', () => {
  const cleared = [[undefined, 'direct'], [1729, 'direct'], [5020, 'direct']] as const;
  for (const { run, visited, phases } of cleared.map(([seed, tactic]) => play(seed, tactic))) {
    expect(visited.size).toBe(6);
    expect(phases.size).toBe(3);
    expect(run.state).toBe('victory');
  }
});

test('a tactical clear can improve on a fast clear with the authored throw and barrel setups', () => {
  const fast = play(undefined, 'fast').run;
  const tactical = play(undefined, 'tactical').run;
  expect(fast.state).toBe('victory');
  expect(tactical.state).toBe('victory');
  expect(fast.continues).toBe(0);
  expect(tactical.continues).toBe(0);
  expect(tactical.stats.medals).toEqual([true, true, true]);
  expect(fast.stats.medals[0]).toBe(false);
  expect(tactical.score).toBeGreaterThan(fast.score);
  expect(fast.result.rank).toBe('A');
  expect(tactical.result.rank).toBe('S');
});

test('the opening Prow soldier lasts through the four-hit combo', () => {
  const run = new Run();
  const soldier = run.activeEnemies[0];
  const strikes: string[] = [];
  for (let tick = 0; tick < 300 && soldier.hp > 0; tick++) {
    run.step(fleetInput(run, 'direct'));
    for (const event of run.combat.events) {
      if (event.type === 'hit' && event.target === soldier.id) strikes.push(event.cause);
    }
  }
  expect(soldier.hp).toBe(0);
  expect(strikes).toEqual(['jab', 'slash', 'rising', 'heavy']);
});
