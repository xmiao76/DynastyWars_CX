import { Combat, MOVES, type CombatEvent, type Fighter, type Move, type Role } from './combat';
import type { Input } from './input';
import { RANKS } from './records';
import { route, type Deck, type PropKind } from './stage';

export interface Prop { id: number; kind: PropKind; x: number; y: number; }
export interface Arrow { x: number; y: number; speed: number; launchX?: number; }
export const ARROW_LAUNCH_OFFSET = 15;
export const VOLLEY_LANE = 33;
interface Warning { kind: 'mast' | 'volley'; x: number; y: number; ticks: number; total: number; }
export interface Cue { kind: 'heal' | 'break' | 'blast' | 'mast' | 'volley' | 'warning' | 'clear' | 'phase' | 'victory'; x: number; y: number; value?: number; }
export type RunState = 'fighting' | 'go' | 'defeat' | 'victory';

interface Stats {
  defeats: number;
  throws: number;
  barrels: number;
  punishes: number;
  clear: number;
  combo: number;
  bestCombo: number;
  medals: boolean[];
}

type Pending = { role: Exclude<Role, 'hero' | 'boss'>; x: number; y: number; at: number };
const POINTS: Record<Role, number> = { hero: 0, sword: 100, spear: 135, archer: 145, brute: 210, boss: 1300 };
const CLEAR_TIME_POINTS = 1600;
const CLEAR_TIME_WINDOW = 8 * 60 * 60;
const NO_CONTINUE_POINTS = 500;
const BOSS_PATTERNS: Move[][] = [
  ['sabre', 'charge', 'sabre', 'charge'],
  ['volley', 'charge', 'leap', 'sabre'],
  ['charge', 'leap', 'sabre', 'volley'],
];
const within = (a: { x: number; y: number }, b: { x: number; y: number }, x: number, y: number) =>
  Math.abs(a.x - b.x) <= x && Math.abs(a.y - b.y) <= y;
const total = (stats: Stats) => stats.defeats + stats.throws + stats.barrels + stats.punishes + stats.clear;

export class Run {
  readonly combat = new Combat();
  readonly decks: Deck[];
  section = 0;
  elapsed = 0;
  sectionTicks = 0;
  state: RunState = 'fighting';
  continues = 0;
  wave = -1;
  props: Prop[] = [];
  arrows: Arrow[] = [];
  warnings: Warning[] = [];
  cues: Cue[] = [];
  boss: Fighter | undefined;
  bossPhase = 0;
  lastEnemy: Fighter | undefined;
  stats: Stats = { defeats: 0, throws: 0, barrels: 0, punishes: 0, clear: 0, combo: 0, bestCombo: 0, medals: [false, false, false] };
  private checkpoint = structuredClone(this.stats);
  private nextPropId = 1;
  private pending: Pending[] = [];
  private rest = 0;
  private lastDamage = -1000;
  private lastHit = -1000;
  private damageOnCommand = false;
  private throwTargets = new Map<string, Set<number>>();
  private scoredThrows = new Set<string>();
  private scoredPunishes = 0;
  private bossCursor = 0;
  private previousBossMove: Move | null = null;
  private priorBossMove: Move | null = null;
  private bossRest = 65;
  private bossChainHits = 0;
  private guardQueued = false;
  private signalQueued = false;
  private signaled = false;
  private doubleCharge = false;
  private mastFallen = false;

  constructor(readonly seed?: number, readonly practice = false) {
    this.decks = route(seed);
    this.enter(0, this.combat.hero.maxHp);
  }

  get deck() { return this.decks[this.section]; }
  get score() { return total(this.stats); }
  get showTip() { return this.sectionTicks < (this.section === 0 ? 520 : 300); }
  get activeEnemies() { return this.combat.enemies.filter((actor) => actor.hp > 0); }

  get result() {
    const rank = RANKS.findLast((entry) => this.score >= entry.score) ?? RANKS[0];
    return {
      score: this.score, ticks: this.elapsed, rank: rank.name, next: RANKS.find((entry) => entry.score > this.score),
      continues: this.continues, stats: structuredClone(this.stats),
    };
  }

  continue() {
    if (this.state !== 'defeat') return false;
    this.stats = structuredClone(this.checkpoint);
    this.continues++;
    this.enter(this.section, this.combat.hero.maxHp);
    return true;
  }

  step(input: Input) {
    this.cues = [];
    if (this.state === 'victory' || this.state === 'defeat') return;
    this.elapsed++;
    this.sectionTicks++;
    this.combat.step(input);
    this.processTargets();
    if (this.combat.hero.hp > 0) {
      this.tickArrows();
      this.tickHazards();
      this.pickup();
    }
    this.scoreEvents();

    if (this.combat.hero.hp <= 0) {
      this.state = 'defeat';
      this.arrows = [];
      this.warnings = [];
    } else if (this.boss && this.boss.hp === 0) {
      this.win();
    } else if (this.boss) {
      this.directBoss(this.boss);
      this.spawnPending();
    } else if (this.state === 'go') {
      if (this.combat.hero.x > 1181) this.enter(this.section + 1, this.combat.hero.hp);
    } else if (!this.practice) {
      this.directWave();
    }
  }

  private enter(section: number, hp: number) {
    this.section = section;
    this.sectionTicks = 0;
    this.wave = -1;
    this.state = 'fighting';
    this.checkpoint = structuredClone(this.stats);
    this.lastEnemy = undefined;
    this.props = this.deck.props.map(([kind, x, y]) => ({ id: this.nextPropId++, kind, x, y }));
    this.arrows = [];
    this.warnings = [];
    this.pending = [];
    this.throwTargets.clear();
    this.scoredThrows.clear();
    this.scoredPunishes = 0;
    this.rest = section === 0 ? 0 : 74;
    this.lastDamage = this.elapsed - 1000;
    this.lastHit = this.elapsed - 1000;
    this.damageOnCommand = false;
    this.mastFallen = false;
    this.boss = undefined;
    this.bossPhase = 0;
    this.bossCursor = 0;
    this.previousBossMove = null;
    this.priorBossMove = null;
    this.bossRest = 78;
    this.guardQueued = false;
    this.bossChainHits = 0;
    this.signaled = this.signalQueued = this.doubleCharge = false;
    this.combat.bounds = { left: 73, right: 1207, back: this.deck.back, front: this.deck.front };
    this.combat.reset(section === 0 ? 242 : 238, 544);
    this.combat.hero.hp = hp;
    if (this.practice) {
      const target = this.combat.spawn('sword', 613, 544);
      target.entered = Infinity;
      target.hp = target.maxHp = 240;
    } else if (section === 0) this.directWave();
    else if (section === this.decks.length - 1) this.boss = this.combat.spawn('boss', 985, 529);
  }

  private directWave() {
    this.spawnPending();
    if (this.pending.length || this.activeEnemies.length || this.rest-- > 0) return;
    this.wave++;
    const wave = this.deck.waves[this.wave];
    if (!wave) {
      this.state = 'go';
      this.arrows = [];
      this.warnings = [];
      this.emit('clear', 1150, 523);
      return;
    }
    this.pending = wave.map(([role, x, y, delay = 0]) => ({ role, x, y, at: this.sectionTicks + delay }));
    this.rest = 64;
    this.spawnPending();
  }

  private spawnPending() {
    this.pending = this.pending.filter((entry) => {
      if (entry.at > this.sectionTicks) return true;
      this.combat.spawn(entry.role, entry.x, entry.y);
      return false;
    });
  }

  private directBoss(boss: Fighter) {
    const hero = this.combat.hero;
    if (boss.hp <= boss.maxHp * 0.6 && this.bossPhase === 0) {
      this.bossPhase = 1;
      this.signalQueued = true;
      this.emit('phase', boss.x, boss.y, 2);
    }
    if (boss.hp <= boss.maxHp * 0.3 && this.bossPhase <= 1) {
      this.bossPhase = 2;
      this.emit('phase', boss.x, boss.y, 3);
    }
    if (boss.move || !['idle', 'walk'].includes(boss.state) || hero.state === 'down' || hero.state === 'wake') return;
    if (this.signalQueued && this.combat.request(boss, 'signal')) return;
    if (this.doubleCharge && this.combat.request(boss, 'turn-charge')) {
      this.doubleCharge = false;
      return;
    }
    if (this.guardQueued && this.combat.request(boss, 'guard')) {
      this.guardQueued = false;
      this.bossChainHits = 0;
      return;
    }

    const patterns = BOSS_PATTERNS[this.bossPhase];
    let move = patterns[this.bossCursor % patterns.length];
    if (move === this.previousBossMove && move === this.priorBossMove) move = patterns[(this.bossCursor + 1) % patterns.length];
    const dx = hero.x - boss.x;
    const dy = hero.y - boss.y;
    const reach = move === 'sabre' ? 110 : move === 'leap' ? 238 : 560;
    boss.facing = dx < 0 ? -1 : 1;
    if (this.bossRest > 0) this.bossRest--;
    if (this.bossRest <= 0 && Math.abs(dx) <= reach && Math.abs(dy) < 47 &&
        (move !== 'charge' || !this.arrows.length) && this.combat.request(boss, move)) {
      this.bossCursor++;
      this.priorBossMove = this.previousBossMove;
      this.previousBossMove = move;
      this.bossRest = 29;
      this.bossChainHits = 0;
      if (move === 'charge' && this.bossPhase === 2) this.doubleCharge = true;
      if (move === 'volley') this.warn('volley', hero.x, hero.y, MOVES.volley.startup);
    } else {
      const vx = Math.abs(dx) > (move === 'sabre' ? 95 : 184) ? Math.sign(dx) * 2.6 : 0;
      const vy = Math.abs(dy) > 19 ? Math.sign(dy) * 1.72 : 0;
      boss.x += vx;
      boss.y += vy;
      boss.state = vx || vy ? 'walk' : 'idle';
    }
  }

  private processTargets() {
    for (const event of [...this.combat.events]) {
      if (event.type === 'arrow') this.arrows.push({
        x: event.x + ARROW_LAUNCH_OFFSET * event.facing!, y: event.y,
        speed: 10.5 * event.facing!, launchX: event.x,
      });
      if (event.type !== 'swing') continue;
      if (event.cause === 'signal' && !this.signaled) {
        this.signaled = true;
        this.signalQueued = false;
        this.pending.push(
          { role: 'sword', x: 1182, y: 588, at: this.sectionTicks + 22 },
          { role: 'spear', x: 124, y: 471, at: this.sectionTicks + 60 },
        );
      }
      if (event.cause === 'volley' && event.target === this.boss?.id) {
        const warning = this.warnings.find(warning => warning.kind === 'volley');
        if (warning) {
          const hero = this.combat.hero;
          this.emit('volley', warning.x, warning.y);
          if (Math.abs(hero.y - warning.y) < VOLLEY_LANE && hero.z < 60) {
            this.combat.hurt(hero, 21, 'enemy', 'volley', true);
          }
        }
      }
      if (event.source !== 'hero' || !(event.cause in MOVES)) continue;
      const move = MOVES[event.cause as Move];
      const hero = this.combat.hero;
      if (hero.z > 45) continue;
      this.props = this.props.filter((prop) => {
        if (prop.kind !== 'crate' && prop.kind !== 'barrel') return true;
        if (!within(hero, prop, move.reach, move.lane + 15) || (prop.x - hero.x) * hero.facing < -18 && event.cause !== 'cleave') return true;
        this.emit(prop.kind === 'crate' ? 'break' : 'blast', prop.x, prop.y);
        if (prop.kind === 'barrel') this.explode(prop);
        return false;
      });
    }
  }

  private explode(prop: Prop) {
    const cause = 'barrel:' + prop.id;
    let damaged = 0;
    let defeated = 0;
    for (const actor of this.combat.fighters) {
      if (!within(actor, prop, 156, 76) || actor.z > 48) continue;
      if (this.combat.hurt(actor, actor.role === 'hero' ? 22 : 60, 'hazard', cause, true, 37, actor.x < prop.x ? -1 : 1) && actor.role !== 'hero') {
        damaged++;
        if (!actor.hp) defeated++;
      }
    }
    if (damaged >= 2) this.stats.barrels += 250;
    if (defeated >= 2) this.stats.medals[1] = true;
  }

  private tickArrows() {
    const hero = this.combat.hero;
    this.arrows = this.arrows.filter((arrow) => {
      arrow.x += arrow.speed;
      if (arrow.x < 28 || arrow.x > 1252) return false;
      if (hero.z < 41 && within(hero, arrow, 24, 17)) {
        this.combat.hurt(hero, 10, 'enemy', 'arrow');
        return false;
      }
      return true;
    });
  }

  private tickHazards() {
    if (this.state === 'go') return;
    const mast = this.deck.mast;
    if (mast && !this.mastFallen && this.sectionTicks > 330) {
      this.warn('mast', ...mast, 108);
      this.mastFallen = true;
    }
    if (this.sectionTicks % 26 === 0) {
      for (const [x, y] of this.deck.fire ?? []) {
        for (const actor of this.combat.fighters) {
          if (actor.z < 22 && within(actor, { x, y }, 55, 24)) this.combat.hurt(actor, 8, 'hazard', 'fire');
        }
      }
    }
    this.warnings = this.warnings.filter((warning) => {
      if (warning.kind === 'volley') {
        // Use the boss's attack clock so hit-stop holds the lane and an interruption clears it.
        if (this.boss?.move !== 'volley') return false;
        warning.ticks = warning.total - this.boss.attackTick;
        return warning.ticks > 0;
      }
      if (--warning.ticks > 0) return true;
      this.emit('mast', warning.x, warning.y);
      for (const actor of this.combat.fighters) {
        if (within(actor, warning, 196, 40)) this.combat.hurt(actor, actor.role === 'hero' ? 22 : 57, 'hazard', 'mast', true);
      }
      return false;
    });
  }

  private warn(kind: Warning['kind'], x: number, y: number, total: number) {
    this.warnings.push({ kind, x, y, total, ticks: total });
    this.emit('warning', x, y);
  }

  private pickup() {
    const hero = this.combat.hero;
    if (hero.hp === hero.maxHp || hero.z > 20) return;
    this.props = this.props.filter((prop) => {
      if (prop.kind !== 'bun' && prop.kind !== 'chicken' || !within(hero, prop, 30, 22)) return true;
      const heal = Math.min(hero.maxHp - hero.hp, prop.kind === 'bun' ? 35 : 75);
      hero.hp += heal;
      this.emit('heal', prop.x, prop.y, heal);
      return false;
    });
  }

  private scoreEvents() {
    for (const event of this.combat.events) {
      if (event.type !== 'hit' && event.type !== 'defeat') continue;
      if (event.target === this.combat.hero.id) {
        if (event.type === 'hit') {
          this.stats.combo = 0;
          this.lastDamage = this.elapsed;
          if (this.boss) this.damageOnCommand = true;
        }
        continue;
      }
      const enemy = this.combat.enemies.find((actor) => actor.id === event.target);
      if (!enemy) continue;
      if (event.type === 'defeat') this.stats.defeats += POINTS[enemy.role];
      if (event.type === 'hit' && event.source === 'hero') this.onHeroHit(event, enemy);
    }
    if (this.elapsed - this.lastHit > 170 || this.lastDamage === this.elapsed) this.stats.combo = 0;
  }

  private onHeroHit(event: CombatEvent, enemy: Fighter) {
    this.lastEnemy = enemy;
    this.lastHit = this.elapsed;
    this.stats.combo++;
    this.stats.bestCombo = Math.max(this.stats.bestCombo, this.stats.combo);
    if (event.cause.startsWith('throw-through:')) {
      const contacts = this.throwTargets.get(event.cause) ?? new Set<number>();
      contacts.add(enemy.id);
      this.throwTargets.set(event.cause, contacts);
      if (contacts.size >= 2) {
        this.stats.medals[0] = true;
        if (this.scoredThrows.size < 3 && !this.scoredThrows.has(event.cause)) {
          this.scoredThrows.add(event.cause);
          this.stats.throws += 180;
        }
      }
    }
    if (enemy === this.boss) {
      this.bossChainHits++;
      if (this.bossChainHits >= 6) this.guardQueued = true;
      if (event.punish && this.elapsed - this.lastDamage > 55 && this.scoredPunishes < 7) {
        this.stats.punishes += 125;
        this.scoredPunishes++;
      }
    }
  }

  private win() {
    this.state = 'victory';
    this.pending = [];
    this.arrows = [];
    this.warnings = [];
    this.stats.medals[2] = !this.damageOnCommand;
    const timePoints = Math.max(0, CLEAR_TIME_POINTS - Math.floor(this.elapsed * CLEAR_TIME_POINTS / CLEAR_TIME_WINDOW));
    this.stats.clear = timePoints + (this.continues === 0 ? NO_CONTINUE_POINTS : 0);
    this.emit('victory', this.boss!.x, this.boss!.y);
  }

  private emit(kind: Cue['kind'], x: number, y: number, value?: number) {
    this.cues.push({ kind, x, y, value });
  }
}
