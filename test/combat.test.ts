import { expect, test } from 'vitest';
import { Combat, MOVES, type CombatEvent } from '../src/core/combat';
import { ActionBuffer, FixedClock, NEUTRAL, type Input } from '../src/core/input';

const J = { ...NEUTRAL, j: true };
const K = { ...NEUTRAL, k: true };
const CLEAVE = { ...NEUTRAL, j: true, k: true };
const RIGHT = { ...NEUTRAL, x: 1 };

function ticks(combat: Combat, count: number, input: Input = NEUTRAL) {
  const events: CombatEvent[] = [];
  for (let i = 0; i < count; i++) {
    combat.step(input);
    events.push(...combat.events);
  }
  return events;
}

function target(combat: Combat, x: number, y = combat.hero.y) {
  const enemy = combat.spawn('sword', x, y);
  enemy.entered = Infinity;
  return enemy;
}

test('J + K wins over either buffered single key including at the edge of the chord window', () => {
  const buffer = new ActionBuffer();
  buffer.push(true, false, 7);
  expect(buffer.read(9, 0, 0)).toEqual(NEUTRAL);
  buffer.push(false, true, 11);
  expect(buffer.read(11, 0, 0)).toEqual(CLEAVE);
  expect(buffer.read(12, 0, 0)).toEqual(NEUTRAL);
  buffer.push(false, true, 14);
  expect(buffer.read(18, 0, 0)).toEqual(K);
});

test('a confirmed attack chains while a whiff recovers and strikes nobody', () => {
  const combat = new Combat();
  const close = target(combat, 290);
  const otherLane = target(combat, 290, combat.hero.y + 83);
  combat.step(J);
  const first = ticks(combat, 10);
  expect(first.filter(event => event.type === 'hit' && event.target === close.id)).toHaveLength(1);
  expect(close.hp).toBe(close.maxHp - MOVES.jab.damage);
  expect(otherLane.hp).toBe(otherLane.maxHp);
  combat.step(J);
  ticks(combat, 33);
  expect(close.hp).toBeLessThan(close.maxHp - MOVES.jab.damage);
  combat.reset(200, 532);
  combat.step(J);
  ticks(combat, 9);
  combat.step(J);
  expect(combat.hero.move).toBe('jab');
  expect(ticks(combat, 36).filter(event => event.type === 'hit')).toHaveLength(0);
  expect(combat.hero.state).toBe('idle');
});

test('hit-stop holds attack time and movement; a jump is subject to height as well as depth', () => {
  const combat = new Combat();
  const grounded = target(combat, 300);
  combat.step(J);
  ticks(combat, MOVES.jab.startup - 1);
  expect(combat.freeze).toBeGreaterThan(0);
  const attackTick = combat.hero.attackTick;
  const x = combat.hero.x;
  combat.step(RIGHT);
  expect(combat.hero.attackTick).toBe(attackTick);
  expect(combat.hero.x).toBe(x);
  expect(grounded.hp).toBeLessThan(grounded.maxHp);

  combat.reset(200, 532);
  const sameLane = target(combat, 292);
  const deep = target(combat, 292, 624);
  combat.step(K);
  ticks(combat, 9);
  expect(combat.hero.z).toBeGreaterThan(65);
  combat.step(J);
  expect(combat.hero.move).toBe('jumpChop');
  expect(ticks(combat, 7).some(event => event.type === 'hit')).toBe(false);
  expect(ticks(combat, 36).some(event => event.type === 'hit' && event.target === sameLane.id)).toBe(true);
  expect(deep.hp).toBe(deep.maxHp);
});

test('throws strike each secondary target once; heavy enemies resist being grabbed', () => {
  const combat = new Combat();
  const held = target(combat, 225);
  const first = target(combat, 303);
  const second = target(combat, 397);
  combat.step(J);
  expect(combat.hero.grip).toBe(held.id);
  combat.step({ ...J, x: 1 });
  expect(held.state).toBe('thrown');
  const hits = ticks(combat, 55).filter(event => event.type === 'hit' && event.cause.startsWith('throw-through:'));
  expect(hits.map(hit => hit.target)).toEqual([first.id, second.id]);
  expect(new Set(hits.map(hit => hit.cause)).size).toBe(1);
  combat.reset(200, 532);
  const brute = combat.spawn('brute', 226, 532);
  combat.step(J);
  expect(combat.hero.grip).toBeNull();
  expect(combat.events).toContainEqual(expect.objectContaining({ type: 'blocked', target: brute.id, cause: 'grab' }));
});

test('a moving victim attaches immediately and releases before flight advances', () => {
  for (const facing of [1, -1]) {
    const combat = new Combat();
    combat.hero.facing = facing === 1 ? 1 : -1;
    const victim = combat.spawn('sword', combat.hero.x + 28 * facing, combat.hero.y + 28);
    const startY = victim.y;
    ticks(combat, 2, { ...NEUTRAL, y: 1 });
    expect(victim.y).toBeLessThan(startY);
    combat.step(J);
    expect(combat.hero.grip).toBe(victim.id);
    expect(victim.state).toBe('grabbed');
    expect(victim.y).toBe(combat.hero.y);
    expect(Math.sign(victim.x - combat.hero.x)).toBe(facing);
    combat.step(J);
    expect(victim.hp).toBe(victim.maxHp - 8);
    expect(combat.hero.grip).toBe(victim.id);
    while (combat.freeze || combat.hero.cooldown) combat.step(NEUTRAL);

    combat.step({ ...J, x: facing });
    const release = combat.events.find(event => event.type === 'throw');
    expect(release).toMatchObject({ target: victim.id, x: victim.x, y: victim.y, facing });
    expect(combat.hero.grip).toBeNull();
    expect(victim.state).toBe('thrown');
    expect(victim.stateTick).toBe(1);
    const launchX = victim.x;
    combat.step(NEUTRAL);
    expect((victim.x - launchX) * facing).toBeGreaterThan(0);
    expect(victim.z).toBeGreaterThan(1);
  }
});

test('an external hit and a finishing pummel each free the grip', () => {
  const combat = new Combat();
  const interrupted = target(combat, combat.hero.x + 27);
  combat.step(J);
  expect(combat.hurt(interrupted, 6, 'hazard', 'fire')).toBe(true);
  expect(combat.hero.grip).toBeNull();
  expect(combat.hero.state).toBe('idle');
  expect(interrupted.state).toBe('hit');

  combat.reset(200, 532);
  const defeated = target(combat, combat.hero.x + 27);
  defeated.hp = 8;
  combat.step(J);
  combat.step(J);
  expect(combat.hero.grip).toBeNull();
  expect(combat.hero.state).toBe('idle');
  expect(defeated.state).toBe('dead');
});

test('Dragon Cleave costs health once per damaging sweep, floors at 1, and costs nothing on a miss', () => {
  const combat = new Combat();
  target(combat, 253);
  target(combat, 290);
  combat.step(CLEAVE);
  expect(combat.hero.invulnerable).toBeGreaterThan(0);
  expect(ticks(combat, 22).filter(event => event.type === 'hit')).toHaveLength(2);
  expect(combat.hero.hp).toBe(combat.hero.maxHp - 8);
  combat.reset(200, 532);
  combat.hero.hp = 3;
  target(combat, 250);
  combat.step(CLEAVE);
  ticks(combat, 40);
  expect(combat.hero.hp).toBe(1);
  combat.reset(200, 532);
  combat.step(CLEAVE);
  ticks(combat, 55);
  expect(combat.hero.hp).toBe(combat.hero.maxHp);
});

test('melee and ranged caps include Yu Jin and no attacks start against a downed player', () => {
  const combat = new Combat();
  const boss = combat.spawn('boss', 300, 532);
  const sword = combat.spawn('sword', 350, 532);
  const spear = combat.spawn('spear', 380, 532);
  const first = combat.spawn('archer', 500, 532);
  const second = combat.spawn('archer', 600, 532);
  expect(combat.request(boss, 'sabre')).toBe(true);
  expect(combat.request(sword, 'sword')).toBe(true);
  expect(combat.request(spear, 'thrust')).toBe(false);
  expect(combat.request(first, 'aim')).toBe(true);
  expect(combat.request(second, 'aim')).toBe(false);
  combat.hurt(combat.hero, 20, 'enemy', 'test', true);
  expect(combat.request(second, 'aim')).toBe(false);
  expect(combat.hero.state).toBe('down');
});

test('fixed-tick movement agrees across rendering refresh rates', () => {
  const result = (hz: number) => {
    const combat = new Combat();
    const clock = new FixedClock();
    for (let frame = 0; frame < hz * 2; frame++) clock.advance(1000 / hz, () => combat.step(RIGHT));
    return { ticks: combat.tick, x: combat.hero.x, state: combat.hero.state };
  };
  expect(result(30)).toEqual(result(60));
  expect(result(144)).toEqual(result(60));
  expect(result(144).ticks).toBe(120);
});
