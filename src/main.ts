import Phaser from 'phaser';
import '@fontsource/barlow/latin-400.css';
import '@fontsource/barlow/latin-500.css';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/barlow/latin-700.css';
import '@fontsource/cormorant-garamond/latin-600.css';
import '@fontsource/cormorant-garamond/latin-600-italic.css';
import './style.css';
import { ActionBuffer, FixedClock } from './core/input';
import { Records } from './core/records';
import { Run } from './core/run';
import { FleetAudio } from './game/audio';
import { BattleView, ENEMY_MOTION_ROLES, HEIGHT, WIDTH } from './game/battle-view';
import { GameInterface, type Intent } from './game/interface';

const MOVEMENT = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD', 'KeyW', 'KeyS']);
const asset = (file: string) => import.meta.env.BASE_URL + 'assets/' + file;

class FleetScene extends Phaser.Scene {
  private readonly records = Records.browser();
  private readonly buffer = new ActionBuffer();
  private readonly clock = new FixedClock();
  private readonly audio = new FleetAudio();
  private readonly held = new Set<string>();
  private readonly ui = new GameInterface(document.querySelector('#interface')!, this.records, (action) => this.act(action));
  private run?: Run;
  private view?: BattleView;
  private missing = '';
  private inputTick = 0;
  private endDelay = 0;
  private introTicks = 0;

  constructor() {
    super('fleet');
  }

  preload() {
    this.load.on('progress', (progress: number) => this.ui.loading(progress));
    this.load.on('loaderror', (file: Phaser.Loader.File) => { this.missing ||= file.key; });
    this.load.image('fleet', asset('fleet.webp'));
    this.load.image('command-deck', asset('command-deck.webp'));
    this.load.image('hero-reference', asset('guan-yu.webp'));
    this.load.multiatlas('guan-motion', asset('guan-motion.json'), asset(''));
    this.load.json('motion-timing', asset('guan-motion.json'));
    for (const role of ENEMY_MOTION_ROLES) {
      this.load.multiatlas(role + '-motion', asset(role + '-motion.json'), asset(''));
      this.load.json(role + '-timing', asset(role + '-motion.json'));
    }
    for (const key of ['sword', 'spear', 'archer', 'brute', 'boss', 'crate', 'barrel', 'bun', 'chicken']) {
      this.load.image(key, asset(key + '.webp'));
    }
  }

  create() {
    if (this.missing) {
      this.ui.error(this.missing);
      return;
    }
    this.view = new BattleView(this);
    this.audio.mute(this.records.muted);
    this.ui.show('title');
    window.addEventListener('keydown', this.down);
    window.addEventListener('keyup', this.up);
    window.addEventListener('blur', this.focusLost);
    document.addEventListener('visibilitychange', this.visibility);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      window.removeEventListener('keydown', this.down);
      window.removeEventListener('keyup', this.up);
      window.removeEventListener('blur', this.focusLost);
      document.removeEventListener('visibilitychange', this.visibility);
      this.audio.play(null);
    });
  }

  update(time: number, delta: number) {
    const run = this.run;
    if (!this.view) return;
    if (!run) {
      this.view.attract(time);
      return;
    }
    if (this.ui.screen !== 'run') return;
    this.clock.advance(this.game.loop.rawDelta, () => this.tick(run));
    this.view.state(run, delta, this.endDelay);
    if (this.ui.screen === 'run') {
      this.ui.hud(run);
      this.ui.intro(this.introTicks > 0);
    }
    this.audio.play(run.state === 'victory' || run.state === 'defeat' ? null : run.boss ? 1 : 0);
    this.audio.update();
  }

  private tick(run: Run) {
    if (this.ui.screen !== 'run') return;
    if (this.introTicks > 0) {
      this.introTicks--;
      return;
    }
    if (run.state === 'victory' || run.state === 'defeat') {
      this.endDelay++;
      if (run.state === 'defeat' && this.endDelay >= 53) this.ui.show('defeat', run);
      if (run.state === 'victory' && this.endDelay >= 89) {
        const improved = this.records.finish(run.result, run.stats.medals, run.continues, run.seed);
        this.ui.show('result', run, improved);
      }
      return;
    }
    this.inputTick++;
    const move = (a: string, arrow: string) => Number(this.held.has(a) || this.held.has(arrow));
    const x = move('KeyD', 'ArrowRight') - move('KeyA', 'ArrowLeft');
    const y = move('KeyS', 'ArrowDown') - move('KeyW', 'ArrowUp');
    run.step(this.buffer.read(this.inputTick, x, y));
    for (const event of run.combat.events) {
      this.view?.observeCombat(event, run);
      this.audio.combat(event);
    }
    for (const cue of run.cues) {
      this.view?.observeCue(cue);
      this.audio.cue(cue);
    }
  }

  private start(seed?: number, practice = false) {
    this.clear();
    this.view?.reset();
    this.run = new Run(seed, practice);
    this.endDelay = 0;
    this.introTicks = practice ? 0 : 52;
    this.ui.show('run', this.run);
    this.ui.hud(this.run);
    this.ui.intro(this.introTicks > 0);
  }

  private act(action: Intent) {
    this.audio.unlock();
    if (action === 'mute') {
      this.audio.mute(this.records.toggleMute());
      this.ui.sound();
      return;
    }
    if (action === 'ready' || action === 'title') {
      this.run = undefined;
      this.clear();
      this.view?.reset();
      this.audio.play(null);
      this.ui.show(action);
      return;
    }
    if (action === 'arcade') this.start();
    if (action === 'practice') this.start(undefined, true);
    if (action === 'retry') this.start(this.run?.seed, this.run?.practice);
    if (action === 'remix') {
      let seed = crypto.getRandomValues(new Uint32Array(1))[0];
      if (seed === this.run?.seed) seed = (seed + 1) >>> 0;
      this.start(seed);
    }
    if (action === 'resume' && this.run) {
      this.clear();
      this.ui.show('run', this.run);
    }
    if (action === 'continue' && this.run?.continue()) {
      this.clear();
      this.endDelay = 0;
      this.ui.show('run', this.run);
    }
  }

  private pause() {
    if (this.ui.screen !== 'run' || !this.run || this.endDelay) return;
    this.clear();
    this.audio.play(null);
    this.ui.show('pause', this.run);
  }

  private down = (event: KeyboardEvent) => {
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    const code = event.code;
    if (MOVEMENT.has(code) || ['Enter', 'Escape', 'KeyM', 'KeyP', 'KeyJ', 'KeyK'].includes(code)) event.preventDefault();
    if (event.repeat) return;
    if (code === 'KeyM') this.act('mute');
    if (this.ui.screen !== 'run') {
      if (this.ui.screen === 'pause' && (code === 'Escape' || code === 'KeyP')) this.act('resume');
      if (this.ui.screen === 'ready' && code === 'Escape') this.act('title');
      if (code === 'Enter') this.ui.confirm();
      if (code === 'ArrowDown' || code === 'ArrowRight') this.ui.moveFocus(1);
      if (code === 'ArrowUp' || code === 'ArrowLeft') this.ui.moveFocus(-1);
      return;
    }
    if (code === 'Escape' || code === 'KeyP') {
      this.pause();
      return;
    }
    if (MOVEMENT.has(code)) this.held.add(code);
    if (this.introTicks === 0 && (code === 'KeyJ' || code === 'KeyK')) this.buffer.push(code === 'KeyJ', code === 'KeyK', this.inputTick);
  };

  private up = (event: KeyboardEvent) => { this.held.delete(event.code); };
  private focusLost = () => { this.clear(); this.pause(); };
  private visibility = () => { if (document.hidden) this.focusLost(); };

  private clear() {
    this.held.clear();
    this.buffer.clear();
    this.clock.clear();
  }
}

export const game = new Phaser.Game({
  type: Phaser.AUTO,
  width: WIDTH,
  height: HEIGHT,
  backgroundColor: '#11191b',
  parent: 'battlefield',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  render: { antialias: true, roundPixels: false, transparent: false },
  input: { keyboard: false, mouse: false, touch: false, gamepad: false },
  disableContextMenu: true,
  audio: { noAudio: true },
  scene: FleetScene,
});
