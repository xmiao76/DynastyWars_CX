import type { Input } from './input';

export type Role = 'hero' | 'sword' | 'spear' | 'archer' | 'brute' | 'boss';
export type State = 'idle' | 'walk' | 'dash' | 'jump' | 'attack' | 'hold' | 'grabbed' | 'thrown' | 'hit' | 'down' | 'wake' | 'dead';
export type Source = 'hero' | 'enemy' | 'hazard';
type Direction = -1 | 1;

interface Strike {
  startup: number;
  active: number;
  recover: number;
  reach: number;
  lane: number;
  damage: number;
  push: number;
  stop: number;
  knockdown?: boolean;
  armor?: boolean;
  sweep?: boolean;
  travel?: number;
}

function strike(startup: number, active: number, recover: number, reach: number, lane: number, damage: number, push: number, stop: number): Strike {
  return { startup, active, recover, reach, lane, damage, push, stop };
}

export const MOVES = {
  jab: strike(6, 4, 15, 120, 30, 9, 8, 4),
  slash: strike(8, 5, 16, 131, 35, 13, 9, 5),
  rising: strike(10, 5, 16, 132, 38, 17, 10, 6),
  heavy: { ...strike(13, 7, 24, 150, 42, 24, 40, 8), knockdown: true },
  dashStrike: { ...strike(7, 9, 23, 136, 34, 20, 39, 7), knockdown: true, travel: 5.2 },
  jumpChop: { ...strike(6, 15, 15, 111, 32, 18, 25, 6), knockdown: true },
  jumpSlash: strike(6, 13, 18, 139, 35, 15, 24, 5),
  cleave: { ...strike(8, 8, 27, 158, 79, 28, 44, 8), knockdown: true, sweep: true },
  sword: strike(28, 6, 25, 76, 29, 9, 12, 3),
  thrust: strike(35, 8, 32, 138, 21, 12, 20, 5),
  aim: strike(58, 1, 44, 0, 0, 0, 0, 0),
  smash: { ...strike(53, 12, 51, 111, 43, 23, 48, 7), knockdown: true, armor: true },
  sabre: strike(29, 23, 32, 112, 36, 12, 12, 4),
  charge: { ...strike(40, 36, 43, 92, 31, 21, 50, 6), travel: 13, knockdown: true, armor: true },
  'turn-charge': { ...strike(30, 36, 55, 92, 31, 21, 50, 6), travel: 13, knockdown: true, armor: true },
  leap: { ...strike(47, 10, 45, 104, 49, 21, 49, 7), sweep: true, knockdown: true },
  guard: { ...strike(24, 9, 38, 111, 51, 15, 37, 6), sweep: true, knockdown: true, armor: true },
  signal: { ...strike(35, 1, 32, 0, 0, 0, 0, 0), armor: true },
  volley: strike(55, 1, 40, 0, 0, 0, 0, 0),
} satisfies Record<string, Strike>;

export type Move = keyof typeof MOVES;

export interface Fighter {
  id: number;
  role: Role;
  x: number;
  y: number;
  z: number;
  vz: number;
  vx: number;
  hp: number;
  maxHp: number;
  facing: Direction;
  state: State;
  stateTick: number;
  move: Move | null;
  attackTick: number;
  invulnerable: number;
  grip: number | null;
  pummels: number;
  cooldown: number;
  entered: number;
  targets: Set<number>;
  connected: boolean;
  chained: boolean;
  airAttack: boolean;
  throwId: number;
}

export interface CombatEvent {
  type: 'hit' | 'defeat' | 'swing' | 'throw' | 'blocked' | 'arrow' | 'land';
  target: number;
  source: Source;
  cause: string;
  x: number;
  y: number;
  damage?: number;
  facing?: Direction;
  punish?: boolean;
}

const HEALTH: Record<Role, number> = { hero: 120, sword: 52, spear: 47, archer: 38, brute: 78, boss: 365 };
const SIGNATURES = { sword: 'sword', spear: 'thrust', archer: 'aim', brute: 'smash' } as const;
const CHAIN: Move[] = ['jab', 'slash', 'rising', 'heavy'];
export const GRAVITY = 0.64;
export const JUMP_SPEED = 10.6;
export const PUMMEL_COOLDOWN = 13;
export const LEAP_MOTION = { launchTick: 20, travel: 5 } as const;
const HOLD_DISTANCE = 74;
const THROW_DISTANCE = 84;
const direction = (value: number): Direction => value < 0 ? -1 : 1;
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(n, max));
const mobile = (fighter: Fighter) => fighter.state === 'idle' || fighter.state === 'walk';

function fighter(id: number, role: Role, x: number, y: number, entered: number): Fighter {
  const maxHp = HEALTH[role];
  return {
    id, role, x, y, entered, maxHp, hp: maxHp, z: 0, vz: 0, vx: 0, facing: role === 'hero' ? 1 : -1,
    state: 'idle', stateTick: 0, move: null, attackTick: 0, invulnerable: 0, grip: null,
    pummels: 0, cooldown: 0, targets: new Set(), connected: false, chained: false, airAttack: false, throwId: 0,
  };
}

export class Combat {
  hero = fighter(0, 'hero', 200, 532, 0);
  enemies: Fighter[] = [];
  events: CombatEvent[] = [];
  bounds = { left: 54, right: 1226, back: 416, front: 638 };
  tick = 0;
  freeze = 0;
  private nextId = 1;
  private nextThrow = 1;
  private previousX = 0;
  private tapTick = -100;
  private tapDir: Direction = 1;
  private bufferedAttack = -1;

  get fighters() {
    return [this.hero, ...this.enemies];
  }

  reset(x: number, y: number) {
    this.hero = fighter(0, 'hero', x, y, 0);
    this.enemies = [];
    this.events = [];
    this.tick = 0;
    this.freeze = 0;
    this.nextId = 1;
    this.nextThrow = 1;
    this.previousX = 0;
    this.tapTick = -100;
    this.bufferedAttack = -1;
  }

  spawn(role: Exclude<Role, 'hero'>, x: number, y: number) {
    const enemy = fighter(this.nextId++, role, x, y, this.tick);
    enemy.facing = direction(this.hero.x - x);
    this.enemies.push(enemy);
    return enemy;
  }

  private event(type: CombatEvent['type'], actor: Fighter, source: Source, cause: string, damage?: number, punish?: boolean) {
    this.events.push({ type, target: actor.id, source, cause, x: actor.x, y: actor.y, facing: actor.facing, damage, punish });
  }

  private setState(actor: Fighter, state: State) {
    if (actor.state !== state) actor.stateTick = 0;
    actor.state = state;
    if (state !== 'attack') actor.move = null;
  }

  private release(holder: Fighter) {
    const victim = this.enemies.find((enemy) => enemy.id === holder.grip);
    if (victim?.state === 'grabbed') this.setState(victim, 'idle');
    holder.grip = null;
  }

  hurt(target: Fighter, damage: number, source: Source, cause = 'contact', knock = false, push = 0, away: Direction = target.facing === 1 ? -1 : 1) {
    if (target.hp <= 0 || target.invulnerable > 0 || target.state === 'down' || target.state === 'wake') return false;
    if (source === 'hero' && target.move && (MOVES[target.move] as Strike).armor && target.attackTick <= MOVES[target.move].startup + MOVES[target.move].active && damage < 20) {
      this.event('blocked', target, source, cause);
      return false;
    }
    target.hp = Math.max(0, target.hp - damage);
    if (target.grip !== null) this.release(target);
    if (target.state === 'grabbed' && (cause !== 'pummel' || target.hp === 0) && this.hero.grip === target.id) {
      this.release(this.hero);
      this.setState(this.hero, 'idle');
    }
    const move = target.move && MOVES[target.move];
    const punish = target.role === 'boss' && !!move && target.attackTick >= move.startup + move.active;
    this.event('hit', target, source, cause, damage, punish);
    target.x += push * away;
    this.limit(target);
    if (target.hp === 0) {
      if (target.state !== 'thrown') this.setState(target, 'dead');
      this.event('defeat', target, source, cause);
    } else if (!['thrown', 'grabbed'].includes(target.state)) {
      this.setState(target, knock ? 'down' : 'hit');
      target.stateTick = 0;
      if (target.z) target.vz = Math.min(0, target.vz);
    }
    if (target.role === 'hero') target.invulnerable = Math.max(target.invulnerable, knock ? 47 : 19);
    return true;
  }

  private start(actor: Fighter, move: Move) {
    this.setState(actor, 'attack');
    actor.stateTick = 0;
    actor.move = move;
    actor.attackTick = 0;
    actor.targets.clear();
    actor.connected = false;
    actor.chained = false;
    const source = actor.role === 'hero' ? 'hero' : 'enemy';
    this.event('swing', actor, source, move + ':windup');
    if (move === 'cleave') actor.invulnerable = MOVES.cleave.startup + MOVES.cleave.active + 4;
    if (move === 'jumpChop' || move === 'jumpSlash') actor.airAttack = true;
  }

  request(actor: Fighter, move: Move) {
    if (!mobile(actor) || actor.cooldown > 0 || this.hero.hp <= 0 || ['down', 'wake'].includes(this.hero.state)) return false;
    const ranged = this.isRanged(move);
    const active = this.enemies.filter((enemy) => enemy.move && this.isRanged(enemy.move) === ranged).length;
    if (active >= (ranged ? 1 : 2)) return false;
    const major = ['charge', 'turn-charge', 'volley', 'leap'];
    const anotherTell = this.enemies.some((enemy) => enemy.move && major.includes(enemy.move));
    if (anotherTell && ranged) return false;
    if (major.includes(move) && this.enemies.some((enemy) => enemy.move && this.isRanged(enemy.move))) return false;
    actor.facing = direction(this.hero.x - actor.x);
    this.start(actor, move);
    return true;
  }

  private isRanged(move: Move) {
    return move === 'aim' || move === 'volley';
  }

  step(input: Input) {
    this.events = [];
    this.tick++;
    if (input.j && !input.k) this.bufferedAttack = this.tick + 9;
    if (this.freeze > 0) {
      this.freeze--;
      if (input.j && input.k) this.bufferedAttack = -2;
      return;
    }
    const special = input.j && input.k || this.bufferedAttack === -2;
    if (this.bufferedAttack === -2) this.bufferedAttack = -1;
    this.control(input, special);
    for (const actor of this.fighters) {
      this.advance(actor, input);
      this.limit(actor);
    }
    this.previousX = input.x;
  }

  private control(input: Input, special: boolean) {
    const hero = this.hero;
    if (['dead', 'down', 'hit', 'wake'].includes(hero.state)) return;
    if (hero.state === 'hold') {
      this.handleHold(input, special);
      return;
    }
    if (hero.state === 'attack') {
      if (this.bufferedAttack >= this.tick && CHAIN.includes(hero.move!) && !special) hero.chained = true;
      return;
    }
    if (special && hero.z === 0) {
      if (input.x) hero.facing = direction(input.x);
      this.bufferedAttack = -1;
      this.start(hero, 'cleave');
      return;
    }
    if (hero.state === 'dash') {
      if (this.bufferedAttack >= this.tick && !special) {
        this.bufferedAttack = -1;
        this.start(hero, 'dashStrike');
      } else if (input.k && !special) this.jump(hero);
      return;
    }
    if (hero.state === 'jump') {
      if (this.bufferedAttack >= this.tick && !hero.airAttack && !special) {
        this.bufferedAttack = -1;
        this.start(hero, input.x || input.y ? 'jumpSlash' : 'jumpChop');
      }
      return;
    }
    if (input.x) hero.facing = direction(input.x);
    if (input.k && !special) {
      this.jump(hero);
      return;
    }
    if (this.bufferedAttack >= this.tick && !special) {
      this.bufferedAttack = -1;
      const victim = this.enemies.find((enemy) => enemy.hp > 0 && enemy.z === 0 &&
        ['idle', 'walk', 'hit', 'attack'].includes(enemy.state) &&
        Math.abs(enemy.x - hero.x) < 36 && (enemy.x - hero.x) * hero.facing >= -8 &&
        Math.abs(enemy.y - hero.y) < 22);
      if (victim && victim.role !== 'brute' && victim.role !== 'boss' && (victim.state !== 'attack' || victim.attackTick > MOVES[victim.move!].startup + MOVES[victim.move!].active)) {
        hero.grip = victim.id;
        hero.pummels = 0;
        this.setState(hero, 'hold');
        this.setState(victim, 'grabbed');
        this.placeHeld(hero, victim, HOLD_DISTANCE);
        if (input.x || input.y) this.handleHold(input, false);
        return;
      }
      if (victim?.role === 'brute' || victim?.role === 'boss') this.event('blocked', victim, 'hero', 'grab');
      this.start(hero, 'jab');
      return;
    }
    if (input.x && !this.previousX) {
      if (this.tapDir === hero.facing && this.tick - this.tapTick <= 15) {
        this.setState(hero, 'dash');
        this.tapTick = -100;
        return;
      }
      this.tapTick = this.tick;
      this.tapDir = hero.facing;
    }
    const diagonal = input.x && input.y ? 0.77 : 1;
    hero.x += input.x * 3.8 * diagonal;
    hero.y += input.y * 3.0 * diagonal;
    this.setState(hero, input.x || input.y ? 'walk' : 'idle');
  }

  private jump(actor: Fighter) {
    actor.z = 1;
    actor.vz = JUMP_SPEED;
    actor.airAttack = false;
    this.setState(actor, 'jump');
  }

  private placeHeld(holder: Fighter, victim: Fighter, distance: number) {
    victim.facing = holder.facing === 1 ? -1 : 1;
    victim.x = clamp(holder.x + distance * holder.facing, this.bounds.left, this.bounds.right);
    victim.y = holder.y;
  }

  private handleHold(input: Input, special: boolean) {
    const hero = this.hero;
    const victim = this.enemies.find((enemy) => enemy.id === hero.grip && enemy.hp > 0 && enemy.state === 'grabbed');
    if (!victim || hero.stateTick > 116) {
      this.release(hero);
      this.setState(hero, 'idle');
      return;
    }
    this.placeHeld(hero, victim, HOLD_DISTANCE);
    if (!input.j || special || hero.cooldown > 0) return;
    this.bufferedAttack = -1;
    if (input.x || input.y) {
      hero.facing = direction(input.x || hero.facing);
      this.placeHeld(hero, victim, THROW_DISTANCE);
      victim.z = 0.01;
      victim.vz = 7.5;
      victim.vx = 11 * hero.facing;
      victim.targets.clear();
      victim.throwId = this.nextThrow++;
      this.setState(victim, 'thrown');
      this.events.push({ type: 'throw', source: 'hero', cause: 'throw', target: victim.id, x: victim.x, y: victim.y, facing: hero.facing });
      this.hurt(victim, 20, 'hero', 'throw');
      hero.grip = null;
      hero.cooldown = 12;
      this.setState(hero, 'idle');
      return;
    }
    if (hero.pummels < 3 && this.hurt(victim, 8, 'hero', 'pummel')) {
      hero.pummels++;
      hero.cooldown = PUMMEL_COOLDOWN;
      this.freeze = 4;
    }
  }

  private advance(actor: Fighter, input: Input) {
    actor.stateTick++;
    actor.cooldown = Math.max(0, actor.cooldown - 1);
    actor.invulnerable = Math.max(0, actor.invulnerable - 1);
    if (actor.state === 'thrown' && actor.stateTick === 1) return;
    if (actor.z > 0) {
      actor.z = Math.max(0, actor.z + actor.vz);
      actor.vz -= GRAVITY;
      if (actor.z === 0) {
        this.event('land', actor, actor.role === 'hero' || actor.state === 'thrown' ? 'hero' : 'enemy', actor.state);
        if (actor.state === 'thrown') this.setState(actor, actor.hp > 0 ? 'down' : 'dead');
        if (actor.state === 'jump') this.setState(actor, 'idle');
      }
    }
    switch (actor.state) {
      case 'dash':
        actor.x += 7.6 * actor.facing;
        actor.y += input.y * 2.2;
        if (actor.stateTick >= 16) this.setState(actor, 'idle');
        break;
      case 'jump':
        actor.x += input.x * 3.7;
        actor.y += input.y * 2.5;
        break;
      case 'attack':
        this.advanceAttack(actor, input);
        break;
      case 'thrown':
        this.advanceThrow(actor);
        break;
      case 'hit':
        if (actor.stateTick >= (actor.role === 'boss' ? 9 : 15)) this.setState(actor, 'idle');
        break;
      case 'down':
        if (actor.stateTick >= 29) {
          this.setState(actor, 'wake');
          actor.invulnerable = Math.max(actor.invulnerable, 18);
        }
        break;
      case 'wake':
        if (actor.stateTick >= 16) this.setState(actor, 'idle');
        break;
      case 'idle':
      case 'walk':
        if (actor.role !== 'hero' && actor.role !== 'boss') this.enemy(actor);
    }
  }

  private advanceAttack(actor: Fighter, input: Input) {
    const move = actor.move!;
    const data: Strike = MOVES[move];
    const tick = ++actor.attackTick;
    const source = actor.role === 'hero' ? 'hero' : 'enemy';
    const active = tick >= data.startup && tick < data.startup + data.active;
    if (actor.z && actor.role === 'hero') {
      actor.x += input.x * 2.9;
      actor.y += input.y * 1.9;
    }
    if (active && data.travel) actor.x += data.travel * actor.facing;
    if (move === 'leap' && tick >= LEAP_MOTION.launchTick && tick <= data.startup) {
      const progress = (tick - LEAP_MOTION.launchTick) / (data.startup - LEAP_MOTION.launchTick);
      actor.z = tick === data.startup ? 0 : Math.sin(progress * Math.PI) * 86;
      actor.vz = 0;
      actor.x += LEAP_MOTION.travel * actor.facing;
    }
    if (tick === data.startup) {
      this.event('swing', actor, source, move);
      if (move === 'aim') this.event('arrow', actor, source, move);
    }
    if (move === 'sabre' && tick === data.startup + 15) {
      actor.targets.clear();
      this.event('swing', actor, source, move);
    }
    const bladeOut = move !== 'sabre' || tick < data.startup + 5 || tick >= data.startup + 15;
    if (active && bladeOut && data.damage) this.contact(actor, move, data, source);
    if (tick >= data.startup + data.active + data.recover) {
      const next = CHAIN[CHAIN.indexOf(move) + 1];
      if (CHAIN.includes(move) && actor.connected && actor.chained && next) {
        this.bufferedAttack = -1;
        this.start(actor, next);
      } else {
        actor.cooldown = actor.role === 'hero' ? 0 : 10 + actor.id % 12;
        if (move === 'turn-charge' || move === 'charge') actor.cooldown = 0;
        this.setState(actor, actor.z ? 'jump' : 'idle');
      }
    }
  }

  private contact(actor: Fighter, move: Move, data: Strike, source: Source) {
    const candidates = actor.role === 'hero' ? this.enemies : [this.hero];
    for (const victim of candidates) {
      const dx = victim.x - actor.x;
      const relativeHeight = actor.z - victim.z;
      if (actor.targets.has(victim.id) || Math.abs(victim.y - actor.y) > data.lane ||
          Math.abs(dx) > data.reach || !data.sweep && dx * actor.facing < -17 ||
          relativeHeight > (move === 'jumpChop' ? 66 : 52) || relativeHeight < -49) continue;
      const first = !actor.connected;
      const landed = this.hurt(victim, data.damage, source, move, !!data.knockdown, data.push, direction(dx || actor.facing));
      if (landed) {
        actor.targets.add(victim.id);
        actor.connected = true;
        this.freeze = Math.max(this.freeze, data.stop);
        if (move === 'cleave' && first) actor.hp = Math.max(1, actor.hp - 8);
      } else if (victim.hp > 0 && victim.move && (MOVES[victim.move] as Strike).armor) actor.targets.add(victim.id);
    }
  }

  private advanceThrow(actor: Fighter) {
    actor.x += actor.vx;
    if (actor.x < this.bounds.left || actor.x > this.bounds.right) {
      actor.vx *= -0.33;
    }
    for (const other of this.enemies) {
      if (other === actor || actor.targets.has(other.id) || Math.abs(other.x - actor.x) > 40 ||
          Math.abs(other.y - actor.y) > 31 || Math.abs(other.z - actor.z) > 70) continue;
      if (this.hurt(other, 23, 'hero', 'throw-through:' + actor.throwId, true, 20, direction(actor.vx))) {
        actor.targets.add(other.id);
        this.freeze = Math.max(this.freeze, 4);
      }
    }
  }

  private enemy(actor: Fighter) {
    const hero = this.hero;
    if (actor.entered === Infinity) return;
    if (hero.hp <= 0 || hero.state === 'down' || hero.state === 'wake') return;
    const dx = hero.x - actor.x;
    const dy = hero.y - actor.y;
    const move = SIGNATURES[actor.role as keyof typeof SIGNATURES];
    const data = MOVES[move];
    const archer = actor.role === 'archer';
    const desired = archer ? 355 : data.reach * 0.78;
    const lane = archer ? 24 : data.lane * 0.68;
    actor.facing = direction(dx);
    if (this.tick - actor.entered > 37 && Math.abs(dx) <= (archer ? 570 : data.reach) &&
        Math.abs(dy) <= lane && (!archer || Math.abs(dx) > 120) && this.request(actor, move)) return;
    const speed = actor.role === 'brute' ? 1.18 : archer ? 1.9 : 2 + actor.id % 3 * 0.11;
    const neighbors = this.enemies.filter((other) => other !== actor && other.hp > 0 &&
      Math.abs(other.x - actor.x) < 34 && Math.abs(other.y - actor.y) < 23);
    const moveX = Math.abs(dx) > desired ? actor.facing : archer && Math.abs(dx) < 205 ? -actor.facing : 0;
    const moveY = Math.abs(dy) > 10 ? direction(dy) : 0;
    actor.x += moveX * speed;
    actor.y += (neighbors.length ? (actor.id % 2 ? 1 : -1) : moveY) * speed * 0.73;
    this.setState(actor, moveX || moveY || neighbors.length ? 'walk' : 'idle');
  }

  private limit(actor: Fighter) {
    actor.x = clamp(actor.x, this.bounds.left, this.bounds.right);
    actor.y = clamp(actor.y, this.bounds.back, this.bounds.front);
  }
}
