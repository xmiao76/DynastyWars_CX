import Phaser from 'phaser';
import { GRAVITY, JUMP_SPEED, LEAP_MOTION, MOVES, PUMMEL_COOLDOWN, type CombatEvent, type Fighter, type Move, type Role } from '../core/combat';
import { TICK_MS } from '../core/input';
import { ARROW_LAUNCH_OFFSET, VOLLEY_LANE, type Arrow, type Cue, type Run } from '../core/run';

export const WIDTH = 1280;
export const HEIGHT = 720;
export const ENEMY_MOTION_ROLES = ['sword', 'spear', 'archer', 'brute', 'boss'] as const;
const CLEARANCE = { hero: 194, sword: 167, spear: 193, archer: 169, brute: 199, boss: 214 };
const ORIGIN = { sword: 0.54, spear: 0.52, archer: 0.51, brute: 0.62, boss: 0.60 };
const TINTS = [0xffffff, 0xb9cbd5, 0xd0bca4, 0xffba96, 0xbaaeb3, 0xbdadbe];
type Point = { x: number; y: number };
type GrappleAction = 'hold' | 'pummel' | 'throw' | 'release' | 'finishPummel';
type AttackPhase = 'startup' | 'active' | 'recover';
type TimedPose = { tick: number; frame: string };
type AttackClip = Record<AttackPhase, TimedPose[]> & {
  contactHeight?: number;
  contacts?: { tick: number; height: number }[];
  releasePoint?: Point;
  activeLoopTicks?: number;
};
type HeroMotion = 'idle' | 'walk' | 'dash' | 'jump' | 'land' | 'hit' | 'down' | 'wake';
type MotionClip = { duration: number; frames: [name: string, duration: number][] };
const COLLAR: Partial<Record<Role, Point>> = {
  sword: { x: 0.49, y: 0.32 },
  spear: { x: 0.47, y: 0.31 },
  archer: { x: 0.67, y: 0.30 },
};
const ENEMY_ATTACK_ROLE: Partial<Record<Move, typeof ENEMY_MOTION_ROLES[number]>> = {
  sword: 'sword', thrust: 'spear', aim: 'archer', smash: 'brute',
  sabre: 'boss', charge: 'boss', 'turn-charge': 'boss', leap: 'boss', guard: 'boss',
};
const CONTACT_POSES: Partial<Record<Move, string>> = {
  jab: 'jab-contact',
  slash: 'slash-contact',
  rising: 'rising-contact',
  heavy: 'heavy-contact',
  dashStrike: 'jab-contact',
  jumpSlash: 'slash-contact',
  jumpChop: 'heavy-contact',
  cleave: 'slash-contact',
};

interface AttackAtlas {
  frames: Record<string, { duration: number; pivot: Point }>;
  meta: {
    referenceHeight: number;
    attackClips?: Partial<Record<Move, AttackClip>>;
    reactionClips?: Partial<Record<Fighter['state'] | 'pummel', TimedPose[]>>;
    walkLoopTicks?: number;
    readyFrame?: string;
    collar?: Point;
    collars?: Record<string, Point>;
  };
}

interface HeroAtlas extends AttackAtlas {
  meta: AttackAtlas['meta'] & {
    gripPoints: Record<string, Point>;
    grappleClips?: Record<GrappleAction, { frames: TimedPose[]; duration?: number }>;
    motionLoop?: Partial<Record<HeroMotion, boolean>>;
  };
}

interface ThrowRelease {
  hand: Point;
  launch: Point;
}

interface Burst {
  x: number;
  y: number;
  age: number;
  kind: 'attack' | 'hit' | 'blast' | 'mast' | 'volley' | 'heal' | 'blocked' | 'throw';
  face: number;
  size: number;
  move?: Move;
  height?: number;
  target?: number;
  returnStroke?: boolean;
}

export class BattleView {
  private plate: Phaser.GameObjects.Image;
  private architecture: Phaser.GameObjects.Graphics;
  private details: Phaser.GameObjects.Graphics;
  private shadows: Phaser.GameObjects.Graphics;
  private feedback: Phaser.GameObjects.Graphics;
  private sparks: Phaser.GameObjects.Graphics;
  private sprites = new Map<number, Phaser.GameObjects.Image>();
  private props = new Map<number, Phaser.GameObjects.Image>();
  private projectiles = new Map<Arrow, Phaser.GameObjects.Graphics>();
  private bursts: Burst[] = [];
  private lastHero: Fighter | undefined;
  private lastSection = -1;
  private slide = 0;
  private shake = 0;
  private grappleExit: { action: 'throw' | 'release' | 'finishPummel'; facing: number } | undefined;
  private wasHolding = false;
  private landedAt: number | undefined;
  private launches = new Map<number, ThrowRelease>();
  private motion: Record<HeroMotion, MotionClip>;
  private heroAtlas: HeroAtlas;
  private enemyAtlases: Partial<Record<Role, AttackAtlas>> = {};

  constructor(private scene: Phaser.Scene) {
    this.heroAtlas = scene.cache.json.get('motion-timing') as HeroAtlas;
    for (const role of ENEMY_MOTION_ROLES) {
      this.enemyAtlases[role] = scene.cache.json.get(role + '-timing') as AttackAtlas;
    }
    const clip = (name: HeroMotion): MotionClip => {
      const frames: MotionClip['frames'] = Object.entries(this.heroAtlas.frames)
        .filter(([key]) => key.startsWith(name + '-'))
        .sort(([a], [b]) => Number(a.split('-')[1]) - Number(b.split('-')[1]))
        .map(([key, frame]) => [key, frame.duration]);
      return { frames, duration: frames.reduce((sum, [, duration]) => sum + duration, 0) };
    };
    this.motion = {
      idle: clip('idle'), walk: clip('walk'), dash: clip('dash'), jump: clip('jump'), land: clip('land'),
      hit: clip('hit'), down: clip('down'), wake: clip('wake'),
    };
    this.plate = scene.add.image(640, 360, 'fleet').setDisplaySize(WIDTH + 42, HEIGHT + 8).setDepth(-10);
    this.architecture = scene.add.graphics().setDepth(-8);
    this.details = scene.add.graphics().setDepth(-6);
    this.shadows = scene.add.graphics().setDepth(0);
    this.feedback = scene.add.graphics().setDepth(800);
    this.sparks = scene.add.graphics().setDepth(804);
  }

  reset() {
    for (const sprite of this.sprites.values()) sprite.destroy();
    this.sprites.clear();
    for (const sprite of this.props.values()) sprite.destroy();
    this.props.clear();
    for (const projectile of this.projectiles.values()) projectile.destroy();
    this.projectiles.clear();
    this.bursts = [];
    this.lastHero = undefined;
    this.lastSection = -1;
    this.architecture.clear();
    this.details.clear();
    this.shadows.clear();
    this.feedback.clear();
    this.slide = 0;
    this.shake = 0;
    this.grappleExit = undefined;
    this.wasHolding = false;
    this.landedAt = undefined;
    this.launches.clear();
  }

  attract(time: number) {
    this.plate.setTexture('fleet').setFlipX(false).clearTint().setPosition(640 + 8 * Math.sin(time / 19000), 360);
    this.plate.setDisplaySize(WIDTH + 42, HEIGHT + 8);
    this.embers(time / 16.667, 0);
  }

  state(run: Run, delta: number, endTicks = 0) {
    if (this.lastHero !== run.combat.hero) {
      const entering = this.lastSection >= 0 && this.lastSection !== run.section;
      this.reset();
      this.lastHero = run.combat.hero;
      this.lastSection = run.section;
      this.slide = entering ? 28 : 0;
      this.plate.setTexture(run.section >= 4 ? 'command-deck' : 'fleet')
        .setDisplaySize(WIDTH + 42, HEIGHT + 8).setFlipX(run.section === 2 || run.section === 4);
      this.layout(run.section, run.practice);
    }
    const step = Math.min(4, delta / 16.667);
    const { hero } = run.combat;
    const exit = this.grappleExit;
    if (hero.state !== 'idle' || exit && (exit.facing !== hero.facing || !this.grappleFrame(exit.action, hero.stateTick - 1))) {
      this.grappleExit = undefined;
    }
    else if (this.wasHolding && !this.grappleExit) {
      this.grappleExit = { action: 'release', facing: hero.facing };
    }
    this.wasHolding = hero.state === 'hold';
    this.slide = Math.max(0, this.slide - step);
    this.shake = Math.max(0, this.shake - step);
    this.plate.setTint(TINTS[run.section]).setPosition(
      640 - (run.combat.hero.x - 640) * 0.023 + this.slide * 0.29,
      360 + 0.8 * this.shake * Math.sin(4 * this.shake),
    );
    this.ground(run);
    this.shadows.clear();
    for (const actor of run.combat.fighters) this.fighter(actor, run.combat.hero, run.combat.tick, endTicks);
    this.drawArrows(run.arrows);
    this.bursts = this.bursts.filter(burst => {
      burst.age += step;
      return burst.age <= (burst.kind === 'blast' || burst.kind === 'mast' ? 30 : 18);
    });
    this.effects(run);
    this.embers(run.combat.tick, run.section);
  }

  observeCombat(event: CombatEvent, run: Run) {
    const subject = run.combat.fighters.find(actor => actor.id === event.target);
    const hero = run.combat.hero;
    const arrowHit = event.cause === 'arrow';
    const move = arrowHit ? 'aim' : event.cause as Move;
    const role = event.source === 'hero' ? 'hero' : event.source === 'enemy' ? ENEMY_ATTACK_ROLE[move] : undefined;
    const atlas = role === 'hero' ? this.heroAtlas : role ? this.enemyAtlases[role] : undefined;
    const clip = atlas?.meta.attackClips?.[move];
    const activeTick = role === 'boss' ? (run.boss?.attackTick ?? 0) - MOVES[move].startup : -1;
    const contact = clip?.contacts?.findLast(pose => pose.tick <= activeTick);
    const contactHeight = arrowHit ? clip?.releasePoint?.y : contact?.height ?? clip?.contactHeight;
    const height = contactHeight === undefined || !atlas || !role ? undefined :
      contactHeight * this.atlasScale(role, role === 'hero' ? hero.y : event.y, atlas);
    const pointY = arrowHit ? event.y : height !== undefined && role === 'hero'
      ? hero.y - hero.z : event.y - (subject?.z ?? 0);
    if (event.type === 'swing' && event.cause in MOVES) {
      const attack = MOVES[move];
      if (attack.damage > 0) this.burst('attack', event.x, pointY, attack.reach, {
        face: event.facing, move, height, returnStroke: move === 'sabre' && (contact?.tick ?? 0) > 0,
      });
    } else if (event.type === 'hit' && event.cause !== 'throw') {
      let hand: Point | undefined;
      if (event.cause === 'pummel') {
        const pose = this.grappleFrame('pummel', 0) ?? 'grapple-hold';
        hand = this.grappleHand(hero, pose);
        if (hero.state === 'idle') this.grappleExit = { action: 'finishPummel', facing: hero.facing };
      }
      this.burst('hit', hand?.x ?? event.x, hand ? hand.y + 58 : pointY, Math.min(29, event.damage ?? 8), { height });
      if ((event.damage ?? 0) >= 20) this.shake = 5;
    } else if (event.type === 'blocked') {
      const brute = subject?.role === 'brute';
      this.burst('blocked', event.x, brute ? event.y - subject.z : height === undefined ? event.y : pointY,
        brute ? 23 : 15, {
          height: brute ? 106 * (0.89 + (event.y - 414) / 2000) : height,
          target: brute ? subject.id : undefined,
        });
    } else if (event.type === 'land' && event.target === hero.id && event.cause === 'jump') {
      this.landedAt = run.combat.tick;
    } else if (event.type === 'throw') {
      const hand = this.grappleHand(hero, this.grappleFrame('throw', 0) ?? 'throw-release');
      this.grappleExit = { action: 'throw', facing: hero.facing };
      this.launches.set(event.target, { hand, launch: { x: event.x, y: event.y } });
      this.burst('throw', hand.x, hand.y + 58, 22, { face: event.facing });
    }
  }

  observeCue(cue: Cue) {
    if (cue.kind === 'blast' || cue.kind === 'mast') {
      this.burst(cue.kind, cue.x, cue.y, 65);
      this.shake = 7;
    } else if (cue.kind === 'volley') {
      this.burst('volley', cue.x, cue.y, 0);
    } else if (cue.kind === 'heal') {
      this.burst('heal', cue.x, cue.y, 25);
    } else if (cue.kind === 'break') {
      this.burst('hit', cue.x, cue.y + 32, 16);
    }
  }

  private burst(kind: Burst['kind'], x: number, y: number, size: number,
    { face = 1, move, height, target, returnStroke }: Partial<Pick<Burst, 'face' | 'move' | 'height' | 'target' | 'returnStroke'>> = {}) {
    this.bursts.push({ x, y, kind, age: 0, face, size, move, height, target, returnStroke });
  }

  private layout(section: number, practice: boolean) {
    const art = this.architecture.clear();
    if (section === 1) {
      art.fillStyle(0x11282b, 0.82).fillRect(0, 418, WIDTH, 34).fillRect(0, 612, WIDTH, 108);
      art.fillStyle(0x241b15, 0.94).fillRect(0, 443, WIDTH, 12).fillRect(0, 608, WIDTH, 12);
      art.lineStyle(3, 0xac8661, 0.6).lineBetween(0, 447, WIDTH, 447).lineBetween(0, 611, WIDTH, 611);
      art.lineStyle(1, 0x729692, 0.19);
      for (let x = -70; x < WIDTH; x += 137) art.lineBetween(x, 671 + x % 3 * 7, x + 93, 675 + x % 3 * 7);
      for (let x = 20; x <= WIDTH; x += 92) art.lineStyle(4, 0x211713, 0.66).lineBetween(x, 453, x - 1, 606);
      for (let x = 105; x <= WIDTH; x += 174) {
        art.fillStyle(0x342720, 1).fillRect(x, 405, 12, 54);
        art.fillStyle(0xc49b71, 0.51).fillRect(x + 2, 405, 2, 54);
      }
    }
    if (section === 2 || section === 4) {
      const banner = section === 4 ? 0x7e3c28 : 0x3f4034;
      const positions = section === 4 ? [89, 1125] : [326, 1048];
      for (const x of positions) {
        art.fillStyle(0x241913, 0.92).fillRect(x, 57, 10, 371);
        art.fillStyle(0xb68d58, 0.45).fillRect(x + 1, 57, 2, 370);
        art.fillStyle(0x3a2d21, 1).fillRect(x - 18, 91, 110, 6);
        art.fillStyle(banner, 0.93).fillPoints([
          { x: x - 12, y: 98 }, { x: x + 87, y: 98 }, { x: x + 79, y: 281 },
          { x: x + 35, y: 257 }, { x: x - 8, y: 283 },
        ], true);
        art.lineStyle(2, 0xd9a259, 0.73).lineBetween(x - 8, 104, x - 5, 272).lineBetween(x + 83, 104, x + 76, 270);
        art.lineStyle(1, 0xf5bc6f, 0.2).lineBetween(x + 42, 104, x + 36, 253);
      }
    }
    if (section === 3) {
      art.fillStyle(0x4f2418, 0.23).fillRect(0, 0, WIDTH, HEIGHT);
      art.lineStyle(13, 0x221a17, 0.88).lineBetween(46, 409, 224, 33);
      art.lineStyle(3, 0x9d502a, 0.58).lineBetween(52, 410, 228, 34);
    }
    if (section === 5) {
      art.fillStyle(0x6d3028, 0.32).fillPoints([{ x: 460, y: 427 }, { x: 807, y: 427 }, { x: 912, y: 720 }, { x: 356, y: 720 }], true);
      art.lineStyle(3, 0xce9663, 0.45).lineBetween(463, 429, 363, 720).lineBetween(804, 429, 903, 720);
    }
    if (practice) {
      art.lineStyle(1, 0xf0cc8c, 0.47);
      for (const y of [439, 488, 544, 599, 635]) art.lineBetween(75, y, 1206, y);
      for (const x of [242, 400, 613, 790, 1000]) art.lineBetween(x, 419, x, 643);
    }
  }

  private fighter(actor: Fighter, holder: Fighter, tick: number, endTicks: number) {
    const facing = actor.facing;
    const hero = actor.role === 'hero';
    const x = actor.x + this.slide * 1.3;
    const scale = 0.89 + (actor.y - 414) / 2000;
    const terminalActor = actor.state === 'dead' && (hero || actor.role === 'boss');
    const won = hero && actor.hp > 0 && endTicks > 0;
    const victoryLanding = won && actor.z > 0;
    // Combat freezes on the final hit. Use the results clock to finish both fighters' descents.
    const fallTime = terminalActor || victoryLanding ? endTicks : 0;
    const velocity = victoryLanding ? actor.vz : Math.min(0, actor.vz);
    const altitude = Math.max(0, actor.z + velocity * fallTime - GRAVITY * fallTime ** 2 / 2);
    const move = actor.move && MOVES[actor.move];
    const finishingStrike = won && !victoryLanding ? move : null;
    const attackTick = actor.attackTick + (finishingStrike ? Math.max(0, endTicks - finishingStrike.stop) : 0);
    let state = actor.state;
    if (victoryLanding) state = altitude > 0 ? 'jump' : 'idle';
    else if (finishingStrike && attackTick >= finishingStrike.startup + finishingStrike.active + finishingStrike.recover) state = 'idle';
    const prone = state === 'down' || state === 'dead';
    const fading = state === 'dead' && !terminalActor ? Math.max(0.08, 1 - Math.max(0, actor.stateTick - 26) / 58) : 1;
    const shadowScale = 1 - Math.min(0.55, altitude / 220);
    let sprite = this.sprites.get(actor.id);
    if (!sprite) {
      sprite = this.scene.add.image(x, actor.y, hero ? 'guan-motion' : actor.role, hero ? 'idle-0' : undefined);
      this.sprites.set(actor.id, sprite);
    }
    const gait = state === 'walk' || state === 'dash';
    const strike = state === 'attack' ? move : null;
    const active = strike && attackTick >= strike.startup && attackTick < strike.startup + strike.active;
    const contact = hero && active && actor.move ? CONTACT_POSES[actor.move] : undefined;
    const attackAtlas = hero ? this.heroAtlas : this.enemyAtlases[actor.role];
    const animatedAttack = strike && actor.move ? this.attackFrame(attackAtlas, actor.move, attackTick) : undefined;
    const held = state === 'grabbed' && holder.grip === actor.id;
    const pummelled = held && holder.pummels > 0 && holder.cooldown > 8;
    const reactionTick = terminalActor ? endTicks : actor.stateTick;
    const walkLoop = state === 'walk' ? attackAtlas?.meta.walkLoopTicks : undefined;
    const motionTick = walkLoop ? reactionTick % walkLoop : reactionTick;
    let reaction = attackAtlas?.meta.reactionClips?.[pummelled ? 'pummel' : state]?.findLast(pose => pose.tick <= motionTick)?.frame;
    const enemyFrame = reaction ?? animatedAttack ?? attackAtlas?.meta.readyFrame;
    const launch = state === 'thrown' && actor.stateTick <= 6 ? this.launches.get(actor.id) : undefined;
    if (!launch) this.launches.delete(actor.id);
    let movement: string | undefined;
    if (hero) {
      if (state !== 'idle' && state !== 'walk') this.landedAt = undefined;
      if (state === 'dash') movement = this.heroPose('dash', actor.stateTick - 1);
      if (state === 'jump') movement = this.heroPose('jump', Math.round((JUMP_SPEED - actor.vz) / GRAVITY) - 1 + fallTime);
      if (victoryLanding && altitude === 0) {
        const touchdown = Math.ceil((velocity + Math.sqrt(velocity ** 2 + 2 * GRAVITY * actor.z)) / GRAVITY);
        movement = this.heroPose('land', endTicks - touchdown);
      }
      if (this.landedAt !== undefined) {
        movement = this.heroPose('land', tick - this.landedAt);
        if (!movement) this.landedAt = undefined;
      }
      if (state === 'hit' || state === 'down' || state === 'wake') reaction = this.heroPose(state, actor.stateTick);
      if (state === 'dead') reaction = this.heroPose('down', endTicks);
      const exit = state === 'idle' && this.grappleExit?.facing === facing ? this.grappleExit : undefined;
      const gesture = state === 'hold' ? this.heldPose(actor) : exit ? this.grappleFrame(exit.action, actor.stateTick - 1) : undefined;
      sprite.setFrame(gesture ?? animatedAttack ?? contact ?? reaction ?? movement ??
        this.heroPose(gait ? 'walk' : 'idle', actor.stateTick + (won ? endTicks : 0),
          state === 'dash' ? 1.58 : 1) ?? 'idle-0');
    } else if (enemyFrame) {
      const texture = actor.role + '-motion';
      if (sprite.texture.key === texture) sprite.setFrame(enemyFrame);
      else sprite.setTexture(texture, enemyFrame);
    } else if (sprite.texture.key !== actor.role) {
      sprite.setTexture(actor.role);
    }
    const flip = hero ? facing < 0 : facing > 0;
    const atlas = hero || enemyFrame ? attackAtlas : undefined;
    const pivot = actor.role === 'hero' ? this.heroAtlas.frames[sprite.frame.name].pivot
      : atlas?.frames[sprite.frame.name].pivot ?? { x: ORIGIN[actor.role], y: 0.993 };
    const origin = flip && !sprite.frame.customPivot ? 1 - pivot.x : pivot.x;
    const size = atlas ? this.atlasScale(actor.role, actor.y, atlas) : CLEARANCE[actor.role] * scale / sprite.frame.realHeight;
    let lean = 0;
    let bob = gait && !hero && !reaction ? Math.abs(Math.sin(actor.stateTick / 5)) * 5 : 0;
    let forward = 0;
    let squash = 1;
    if (strike && !contact && !animatedAttack) {
      const p = attackTick;
      const prepare = Math.min(1, p / strike.startup);
      const recover = 1 - Phaser.Math.Clamp((p - strike.startup - strike.active) / strike.recover, 0, 1);
      lean = p < strike.startup ? -9 * prepare : 19 * recover;
      forward = active ? 12 : p < strike.startup ? -5 * prepare : 8 * recover;
      squash = active ? 0.97 : 1 + 0.025 * prepare;
      if (actor.move === 'rising' || actor.move === 'jumpChop') lean = p < strike.startup ? 7 : -12 * recover;
      if (actor.move === 'aim' || actor.move === 'signal' || actor.move === 'volley') lean *= 0.19;
    } else if (prone) {
      if (!reaction) {
        const sag = terminalActor ? Math.min(1, endTicks / 14) : 1;
        lean = -80 * sag;
        bob = 17 * sag;
        forward = -28 * sag;
      }
    } else if (state === 'wake') {
      if (!reaction) {
        lean = -80 * Math.max(0, 1 - actor.stateTick / 15);
        bob = Math.abs(lean) / 6;
      }
    } else if (state === 'thrown' && !reaction) {
      lean = (66 + Math.sin(actor.stateTick / 2) * 20) * Math.min(1, (actor.stateTick - 1) / 6);
    } else if (state === 'grabbed' && !reaction) {
      lean = 4 + (holder.pummels > 0 ? Math.max(0, holder.cooldown - 8) * 1.4 : 0);
    } else if (state === 'hit') {
      if (!reaction) {
        lean = -13;
        forward = -8;
      }
    } else if (state === 'dash' || state === 'jump') {
      if (!movement) lean = state === 'dash' ? 13 : 5;
    } else if (gait && !movement && !reaction) {
      lean = hero ? 2.6 : Math.sin(actor.stateTick / 6) * 3.8;
    }
    const width = sprite.frame.realWidth * size;
    const height = sprite.frame.realHeight * size * squash;
    const angle = lean * facing;
    let drawX = x + forward * facing;
    let drawY = actor.y - altitude - bob;
    const collar = atlas?.meta.collars?.[sprite.frame.name] ?? atlas?.meta.collar ?? COLLAR[actor.role];
    if (collar && (held || launch)) {
      const hand = launch?.hand ?? this.grappleHand(holder, this.heldPose(holder));
      const dx = launch ? actor.x - launch.launch.x : 0;
      const dy = launch ? actor.y - launch.launch.y - actor.z + 0.01 : 0;
      const weight = launch ? 1 - (actor.stateTick - 1) / 6 : 1;
      const rotated = Phaser.Math.Rotate({
        x: (collar.x - pivot.x) * width * (flip ? -1 : 1),
        y: (collar.y - pivot.y) * height,
      }, Phaser.Math.DegToRad(angle));
      drawX += (hand.x + this.slide * 1.3 + dx - rotated.x - drawX) * weight;
      drawY += (hand.y + dy - rotated.y - drawY) * weight;
    }
    const shadowX = held ? drawX : x;
    this.shadows.fillStyle(0x131210, 0.31 * fading).fillEllipse(shadowX, actor.y + 1, (prone ? 132 : 81) * scale, 23 * shadowScale);
    this.shadows.fillStyle(0x080a09, 0.44 * fading * shadowScale).fillEllipse(shadowX - 1, actor.y, (prone ? 122 : 61) * scale, 11 * shadowScale);
    sprite.setPosition(drawX, drawY).setFlipX(flip).setOrigin(origin, pivot.y).setDisplaySize(width, height)
      .setAngle(angle).setDepth(actor.y - (held || launch ? 0.4 : 0)).setAlpha(fading);
    if (state === 'hit' && actor.stateTick < 4) sprite.setTint(0xffc187);
    else if (actor.role === 'brute' && this.bursts.some(burst => burst.target === actor.id && burst.age < 6)) sprite.setTint(0xffdaa8);
    else sprite.clearTint();
  }

  private heldPose(hero: Fighter) {
    if (hero.pummels && hero.cooldown > 0) {
      return this.grappleFrame('pummel', Math.max(0, PUMMEL_COOLDOWN - 1 - hero.cooldown)) ?? 'grapple-hold';
    }
    return this.grappleFrame('hold', Math.max(0, hero.stateTick - 1)) ?? 'grapple-hold';
  }

  private grappleFrame(action: GrappleAction, tick: number) {
    const clip = this.heroAtlas.meta.grappleClips?.[action];
    if (!clip) return action === 'throw' && tick < 9 ? 'throw-release' : undefined;
    if (clip.duration !== undefined && tick >= clip.duration) return;
    return clip.frames.findLast(pose => pose.tick <= Math.max(0, tick))?.frame;
  }

  private grappleHand(hero: Fighter, pose: string) {
    const point = this.heroAtlas.meta.gripPoints[pose];
    const size = this.heroScale(hero.y);
    return { x: hero.x + point.x * hero.facing * size, y: hero.y - hero.z + point.y * size };
  }

  private heroScale(y: number) {
    return this.atlasScale('hero', y, this.heroAtlas);
  }

  private atlasScale(role: Role, y: number, atlas: AttackAtlas) {
    return CLEARANCE[role] * (0.89 + (y - 414) / 2000) / atlas.meta.referenceHeight;
  }

  private attackFrame(atlas: AttackAtlas | undefined, move: Move, tick: number) {
    const clip = atlas?.meta.attackClips?.[move];
    if (!clip) return;
    const timing = MOVES[move];
    const active = tick - timing.startup;
    const recover = active - timing.active;
    const [phase, elapsed] = recover >= 0 ? ['recover', recover] as const :
      active >= 0 ? ['active', active] as const : ['startup', tick] as const;
    const offset = phase === 'active' && clip.activeLoopTicks ? elapsed % clip.activeLoopTicks : elapsed;
    return clip[phase].findLast(pose => pose.tick <= offset)?.frame;
  }

  private heroPose(action: HeroMotion, tick: number, speed = 1) {
    const { frames, duration } = this.motion[action];
    const elapsed = Math.max(0, tick * TICK_MS * speed);
    if (!duration || action === 'land' && elapsed >= duration) return;
    const loop = this.heroAtlas.meta.motionLoop?.[action] ?? (action === 'idle' || action === 'walk');
    let time = loop ? elapsed % duration : Math.min(elapsed, duration - 1);
    for (const [frame, hold] of frames) {
      if (time < hold) return frame;
      time -= hold;
    }
    return frames[0][0];
  }

  private ground(run: Run) {
    const g = this.details.clear();
    const ids = new Set(run.props.map(prop => prop.id));
    for (const [id, sprite] of this.props) {
      if (ids.has(id)) continue;
      sprite.destroy();
      this.props.delete(id);
    }
    for (const prop of run.props) {
      const food = prop.kind === 'bun' || prop.kind === 'chicken';
      const width = prop.kind === 'bun' ? 33 : prop.kind === 'chicken' ? 57 : 55;
      g.fillStyle(0x18110c, 0.5).fillEllipse(prop.x, prop.y + 2, width + 9, 15);
      if (food) g.lineStyle(1, 0xe8bc6d, 0.73).strokeEllipse(prop.x, prop.y, width + 19, 17);
      if (this.props.has(prop.id)) continue;
      const sprite = this.scene.add.image(prop.x, prop.y, prop.kind).setOrigin(0.5, 0.97).setDepth(prop.y - 0.5);
      sprite.setDisplaySize(width, sprite.height / sprite.width * width);
      this.props.set(prop.id, sprite);
    }
    const time = run.combat.tick;
    if (run.state !== 'go') {
      for (const [x, y] of run.deck.fire ?? []) {
        g.fillStyle(0xb74120, 0.52).fillEllipse(x, y, 116, 48);
        g.lineStyle(2, 0xf49b54, 0.73).strokeEllipse(x, y, 110, 44);
        for (let i = 0; i < 6; i++) {
          const dx = x - 48 + i * 19;
          const flame = 12 + 18 * Math.abs(Math.sin(time / 8 + i * 0.91));
          g.fillStyle(i % 2 ? 0xe9652d : 0xffb95a, 0.7).fillTriangle(dx - 9, y + 5, dx + 10, y + 5, dx + 3, y - flame);
        }
      }
    }
    for (const warning of run.warnings) {
      const alpha = 0.28 + (1 - warning.ticks / warning.total) * 0.36;
      if (warning.kind === 'volley') {
        const top = warning.y - VOLLEY_LANE;
        const height = 2 * VOLLEY_LANE;
        g.fillStyle(0x8f2f19, alpha).fillRect(72, top, 1133, height);
        g.lineStyle(2, 0xff945c, 0.87).strokeRect(72, top, 1133, height);
        for (let x = 94; x < 1180; x += 80) g.fillStyle(0xffc489, 0.62).fillTriangle(x, warning.y - 13, x + 19, warning.y - 13, x + 9, warning.y + 9);
      } else {
        const width = 106 + 286 * (1 - warning.ticks / warning.total);
        g.fillStyle(0x1b1714, 0.88).fillEllipse(warning.x, warning.y, width, 72);
        g.lineStyle(2, 0xffa65f, 0.82).strokeEllipse(warning.x, warning.y, width, 74);
        g.fillStyle(0xd0894f, alpha).fillRect(warning.x - width / 2, warning.y + 35, width, 3);
        if (warning.ticks < 28) {
          const fall = (28 - warning.ticks) / 28;
          const top = warning.y - 309 * (1 - fall * fall);
          g.lineStyle(22, 0x291c15, 0.96).lineBetween(warning.x - 178 * fall, warning.y - 12, warning.x + 196 * fall, top);
          g.lineStyle(3, 0xb47849, 0.92).lineBetween(warning.x - 178 * fall, warning.y - 18, warning.x + 196 * fall, top - 5);
        }
      }
    }
    for (const actor of run.combat.enemies) {
      if (!actor.move || actor.attackTick >= MOVES[actor.move].startup) continue;
      const move = actor.move;
      const timing = MOVES[move];
      const range = move === 'charge' || move === 'turn-charge' ? timing.reach + MOVES[move].travel * timing.active
        : move === 'aim' ? WIDTH : timing.reach;
      if (!range) continue;
      const remaining = timing.startup - Math.max(LEAP_MOTION.launchTick - 1, actor.attackTick);
      const center = move === 'leap' ? Phaser.Math.Clamp(actor.x + actor.facing * LEAP_MOTION.travel * remaining,
        run.combat.bounds.left, run.combat.bounds.right) : actor.x;
      const sweep = move === 'guard' || move === 'leap';
      const left = Math.max(74, sweep ? center - range : Math.min(center, center + actor.facing * range));
      const right = Math.min(1206, sweep ? center + range : Math.max(center, center + actor.facing * range));
      const lane = move === 'aim' ? 17 : MOVES[move].lane;
      const alpha = 0.24 + 0.29 * (actor.attackTick / MOVES[move].startup);
      g.fillStyle(actor.role === 'boss' ? 0xa23d2e : 0xbe682f, alpha).fillRect(left, actor.y - lane, right - left, lane * 2);
      g.lineStyle(1, 0xf0bb74, 0.83).strokeRect(left, actor.y - lane, right - left, lane * 2);
    }
  }

  private arrowPoint(arrow: Arrow): Point {
    const atlas = this.enemyAtlases.archer;
    const tip = atlas?.meta.attackClips?.aim?.releasePoint;
    if (!atlas || !tip || arrow.launchX === undefined) return { x: arrow.x, y: arrow.y - 39 };
    const scale = this.atlasScale('archer', arrow.y, atlas);
    const direction = Math.sign(arrow.speed);
    const firstX = arrow.launchX + ARROW_LAUNCH_OFFSET * direction + arrow.speed;
    const bowX = arrow.launchX + this.slide * 1.3 + tip.x * scale * direction;
    // Ease the rendered tip from the bow to the simulated projectile during the first few ticks.
    const launch = Math.max(0, 1 - Math.abs(arrow.x - firstX) / 96);
    return { x: arrow.x + (bowX - firstX) * launch, y: arrow.y - tip.y * scale };
  }

  private drawArrows(arrows: Arrow[]) {
    for (const [arrow, sprite] of this.projectiles) {
      if (arrows.includes(arrow)) continue;
      sprite.destroy();
      this.projectiles.delete(arrow);
    }
    for (const arrow of arrows) {
      let sprite = this.projectiles.get(arrow);
      if (!sprite) {
        const direction = Math.sign(arrow.speed);
        const tail = -50 * direction;
        const head = -9 * direction;
        sprite = this.scene.add.graphics().setDepth(arrow.y - 0.4);
        sprite.lineStyle(2, 0xb9976d, 1).lineBetween(tail, 0, head, 0);
        sprite.lineStyle(1.5, 0xe4c59b, 1).lineBetween(tail + 11 * direction, 0, tail, -2.5);
        sprite.fillStyle(0xffefd2, 1).fillTriangle(0, 0, head, -3, head, 3);
        this.projectiles.set(arrow, sprite);
      }
      const { x, y } = this.arrowPoint(arrow);
      sprite.setPosition(x, y);
    }
  }

  private volleyArrows(g: Phaser.GameObjects.Graphics, y: number, altitude: number, alpha: number) {
    for (let i = 0; i < 17; i++) {
      const x = 96 + i * 68 + (i * 17 % 23) - altitude * 0.23;
      const tip = y + (i * 19 % 51) - 25 - altitude * (1 + (i % 4) * 0.07);
      g.lineStyle(3, 0x2f2119, alpha * 0.9).lineBetween(x - 9, tip - 36, x, tip);
      g.lineStyle(1.5, 0xe0bd8b, alpha).lineBetween(x - 9, tip - 36, x, tip);
      g.fillStyle(0xffe4c0, alpha).fillTriangle(x, tip, x - 5, tip - 6, x + 2, tip - 8);
      g.fillStyle(0xa96042, alpha).fillTriangle(x - 10, tip - 38, x - 4, tip - 25, x - 11, tip - 29);
      if (altitude === 0) {
        g.lineStyle(1, 0xffcb88, alpha * 0.8).lineBetween(x + 3, tip - 2, x + 9, tip - 7);
        g.lineBetween(x - 3, tip - 1, x - 11, tip - 6);
      }
    }
  }

  private effects(run: Run) {
    const g = this.feedback.clear();
    const volley = run.warnings.find(warning => warning.kind === 'volley');
    if (volley && volley.ticks < 18) {
      this.volleyArrows(g, volley.y, volley.ticks * 16, Math.min(1, (18 - volley.ticks) / 4));
    }
    for (const b of this.bursts) {
      const eruption = b.kind === 'blast' || b.kind === 'mast';
      const lift = b.height ?? (eruption ? 10 : 58);
      const age = b.age;
      const alpha = Math.max(0, 1 - age / (eruption ? 30 : 18));
      if (b.kind === 'volley') {
        this.volleyArrows(g, b.y, 0, alpha);
        continue;
      }
      if (b.kind === 'attack') {
        if (age > 9) continue;
        if (b.move === 'cleave') {
          const y = b.y - (b.height ?? 92);
          const width = b.size * (1.64 + age * 0.035);
          const depth = 32 + age * 1.8;
          g.lineStyle(5 - age * 0.28, 0x8cceb1, alpha * 0.62).strokeEllipse(b.x, y, width, depth);
          g.lineStyle(1.4, 0xffe6aa, alpha * 0.76).strokeEllipse(b.x, y + 2, width - 8, depth - 6);
          continue;
        }
        if (b.move === 'guard') {
          const width = b.size * (1.45 + age * 0.065);
          const depth = 32 + age * 5;
          const y = b.y - lift;
          g.lineStyle(4 - age * 0.25, 0xffc17b, alpha * 0.79).strokeEllipse(b.x, y, width, depth);
          g.lineStyle(1.5, 0xfff2ca, alpha * 0.86).strokeEllipse(b.x, y + 3, width - 9, depth - 7);
          continue;
        }
        const dashCut = b.move === 'dashStrike' && b.height !== undefined;
        if (b.move === 'jab' || b.move === 'thrust' || b.move === 'charge' ||
            b.move === 'turn-charge' || b.move === 'dashStrike' && !dashCut) {
          const end = b.x + b.size * b.face;
          const y = b.y - (b.height ?? 96);
          g.lineStyle(2, 0xffd6a2, alpha * 0.63).lineBetween(end - 32 * b.face, y, end, y);
          g.lineStyle(1, 0xffeee0, alpha * 0.52).lineBetween(end - 24 * b.face, y - 5, end + 5 * b.face, y - 5);
          continue;
        }
        const rising = b.move === 'rising' || b.returnStroke;
        const fullReach = b.move === 'smash' || b.move === 'sabre' || b.move === 'leap';
        const cutting = b.move === 'heavy' || b.move === 'jumpChop' || dashCut || fullReach;
        const start = rising ? -1.28 : cutting ? -0.63 : -1.04;
        const end = rising ? -0.3 : cutting ? 0.78 : 0.55;
        const from = b.face === 1 ? start : Math.PI - end;
        const to = b.face === 1 ? end : Math.PI - start;
        const radius = b.size * (fullReach ? 1 : 0.84);
        const contactAngle = rising || cutting ? end : 0;
        const centerX = fullReach ? b.x + b.face * (b.size - radius * Math.cos(contactAngle)) : b.x;
        const center = b.height === undefined
          ? b.y - (rising || cutting ? 114 : 90)
          : b.y - b.height - radius * Math.sin(contactAngle);
        g.lineStyle(2 + (1 - age / 9) * 3, 0xffd89b, alpha * 0.56);
        g.beginPath().arc(centerX, center, radius, from, to).strokePath();
        g.lineStyle(1, 0xfff2cb, alpha * 0.74);
        g.beginPath().arc(centerX, center + 2, fullReach ? radius * 0.95 : b.size * 0.8, from + 0.16, to - 0.14).strokePath();
        if (b.move === 'leap') {
          g.lineStyle(2, 0xf1b16f, alpha * 0.58).strokeEllipse(b.x, b.y, 106 + age * 10, 27 + age * 5);
        }
        continue;
      }
      if (eruption) {
        g.fillStyle(0xdf6330, alpha * 0.42).fillEllipse(b.x, b.y - 9, 48 + age * 5, 25 + age * 1.5);
        g.lineStyle(2, 0xffb86e, alpha).strokeEllipse(b.x, b.y, 29 + age * 6, 13 + age * 1.8);
        if (b.kind === 'mast') {
          g.lineStyle(19, 0x3b2618, alpha).lineBetween(b.x - 185, b.y - 9, b.x + 192, b.y + 8);
          g.lineStyle(3, 0xc8925a, alpha * 0.86).lineBetween(b.x - 185, b.y - 16, b.x + 192, b.y + 1);
        }
      } else if (b.kind === 'heal') {
        g.lineStyle(2, 0xb0e5a4, alpha).strokeEllipse(b.x, b.y, 29 + age * 4, 11 + age);
      } else if (b.kind === 'blocked' && b.target !== undefined && age < 10) {
        g.lineStyle(2, 0xe9d6b2, alpha * 0.8).strokeEllipse(b.x, b.y - lift, 25 + age * 2, 20 + age);
      }
      const colors = b.kind === 'heal' ? [0xc9eab0, 0xf3d18d] : b.kind === 'blocked' ? [0xe9cfa9, 0x9cc0bf] : [0xffe3aa, 0xe78c50];
      for (let i = 0; i < 9; i++) {
        const angle = (i + b.x % 7) * 2.399;
        const size = (b.size * 0.22 + age * (eruption ? 3 : 1.76));
        const x = b.x + Math.cos(angle) * size;
        const y = b.y - lift + Math.sin(angle) * size * 0.68 - age * 0.5;
        g.lineStyle(i % 2 + 1, colors[i % 2], alpha).lineBetween(x, y, x + Math.cos(angle) * (4 + alpha * 9), y + Math.sin(angle) * (4 + alpha * 9));
      }
    }
    if (run.state === 'victory') {
      g.fillStyle(0x9b6836, 0.1).fillRect(0, 0, WIDTH, HEIGHT);
    }
  }

  private embers(tick: number, section: number) {
    const g = this.sparks.clear();
    for (let index = 0; index < (section === 3 ? 64 : 43); index++) {
      const phase = ((tick * (0.45 + index % 6 * 0.13) + index * 53.32) % 720 + 720) % 720;
      const x = (index * 131.618 + phase * (index % 5 - 1.8) * 0.42 + 1280) % 1280;
      const y = 750 - phase;
      const alpha = 0.15 + Math.max(0, Math.sin(index * 5.12 + tick / 29)) * 0.50;
      g.fillStyle(index % 4 ? 0xe1874a : 0xffd891, alpha).fillCircle(x, y, index % 7 === 0 ? 1.8 : 0.95);
    }
  }
}
