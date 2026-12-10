import type { Role } from '../core/combat';
import { MEDALS, type Records } from '../core/records';
import type { Run } from '../core/run';

export const ROLE_NAMES: Record<Role, string> = {
  hero: 'Guan Yu · 关羽', sword: 'Sword Soldier', spear: 'Spearman', archer: 'Archer', brute: 'Brute', boss: 'Yu Jin · 于禁',
};

export type Screen = 'title' | 'ready' | 'run' | 'pause' | 'defeat' | 'result' | 'error';
export type Intent = 'ready' | 'arcade' | 'remix' | 'practice' | 'title' | 'resume' | 'continue' | 'retry' | 'mute';

const asset = (name: string) => import.meta.env.BASE_URL + 'assets/' + name;
const button = (label: string, action: Intent, primary = false) =>
  '<button type="button" data-action="' + action + '" class="' + (primary ? 'primary' : 'secondary') + '">' +
  label + (primary ? '<span aria-hidden="true">⟶</span>' : '') + '</button>';

function clock(ticks: number) {
  const seconds = Math.floor(ticks / 60);
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}

const controls = [
  ['WASD / ↑ ↓ ← →', 'Move across the deck'],
  ['Double-tap ← or →', 'Dash'],
  ['J', 'Strike. Press again on a hit to chain.'],
  ['K, then J', 'Jump, then attack in the air'],
  ['J up close', 'Grab, then press J to pummel'],
  ['Direction + J in a grab', 'Throw'],
  ['J + K', 'Dragon Cleave · 青龙斩'],
  ['P / Esc', 'Pause'],
  ['M', 'Toggle sound'],
];

function keys() {
  return '<dl class="controls">' + controls.map(([key, name]) => '<div><dt>' + key + '</dt><dd>' + name + '</dd></div>').join('') + '</dl>';
}

export class GameInterface {
  screen: Screen = 'title';
  private hudNodes: Record<string, HTMLElement> = {};

  constructor(private root: HTMLElement, private records: Records, callback: (action: Intent) => void) {
    root.addEventListener('click', (event) => {
      const target = (event.target as HTMLElement).closest<HTMLButtonElement>('button[data-action]');
      if (target) callback(target.dataset.action as Intent);
    });
  }

  loading(progress: number) {
    this.root.innerHTML = '<div class="loading" role="status">Loading the fleet <span>' + Math.round(progress * 100) + '%</span></div>';
  }

  error(failed: string) {
    this.screen = 'error';
    this.root.innerHTML = '<section class="overlay"><div class="panel"><h1>Couldn’t load the fleet</h1><p class="asset-error"></p></div></section>';
    this.root.querySelector('.asset-error')!.textContent = 'Missing game asset: ' + failed + '. Refresh after restoring the file.';
  }

  show(screen: Exclude<Screen, 'error'>, run?: Run, improved = false) {
    this.screen = screen;
    if (screen === 'run') this.renderHud();
    else {
      const body = screen === 'title' ? this.title() : screen === 'ready' ? this.ready() :
        screen === 'result' ? this.results(run!, improved) : this.runMenu(screen, run!);
      this.root.innerHTML = body + '<button class="sound" type="button" data-action="mute"></button>';
    }
    this.sound();
  }

  sound() {
    const toggle = this.root.querySelector<HTMLButtonElement>('.sound');
    if (toggle) {
      toggle.setAttribute('aria-pressed', String(this.records.muted));
      toggle.innerHTML = '<span aria-hidden="true">' + (this.records.muted ? '○' : '◖))') + '</span> Sound ' + (this.records.muted ? 'off' : 'on');
    }
  }

  intro(visible: boolean) {
    this.hudNodes.intro.hidden = !visible;
  }

  confirm() {
    const active = document.activeElement;
    if (active instanceof HTMLButtonElement && this.root.contains(active)) active.click();
    else this.root.querySelector<HTMLButtonElement>('button.primary')?.click();
  }

  moveFocus(delta: number) {
    const buttons = [...this.root.querySelectorAll<HTMLButtonElement>('button[data-action]:not(.sound)')];
    if (!buttons.length) return;
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    buttons[index < 0 ? 0 : (index + delta + buttons.length) % buttons.length].focus();
  }

  hud(run: Run) {
    const node = this.hudNodes;
    const hero = run.combat.hero;
    const enemy = run.lastEnemy;
    const boss = run.boss;
    node.section.textContent = String(run.section + 1).padStart(2, '0') + ' / 06';
    node.location.textContent = run.deck.name;
    node.time.textContent = clock(run.elapsed);
    node.score.textContent = String(run.score).padStart(6, '0');
    node.combo.textContent = run.stats.combo > 1 ? run.stats.combo + ' hit combo' : '';
    node.hp.style.width = 100 * hero.hp / hero.maxHp + '%';
    node.health.textContent = hero.hp + ' / ' + hero.maxHp;
    node.enemy.hidden = !enemy || enemy.role === 'boss' || !enemy.hp;
    if (enemy) {
      node.target.textContent = ROLE_NAMES[enemy.role];
      node.targetHp.style.width = 100 * enemy.hp / enemy.maxHp + '%';
    }
    node.boss.hidden = !boss;
    if (boss) {
      node.bossHp.style.width = 100 * boss.hp / boss.maxHp + '%';
      node.phase.textContent = 'Phase ' + (run.bossPhase + 1) + ' / 3';
    }
    node.go.hidden = run.state !== 'go';
    node.tip.textContent = run.practice ? 'Motion test  ·  Move, strike and return to ready stance' : run.showTip ? run.deck.tip : '';
    node.tip.dataset.position = String(Math.round(hero.x));
  }

  private title() {
    return '<section class="title-screen" aria-labelledby="main-title">' +
      '<img class="title-hero" src="' + asset('guan-yu.webp') + '" alt="Guan Yu poised with his guandao">' +
      '<div class="title-copy"><p class="eyebrow"><i></i> The Battle of Red Cliffs <span>·</span> 208 CE</p>' +
      '<h1 id="main-title">Red Cliffs<br><em>Ablaze</em></h1>' +
      '<p class="title-han" lang="zh-Hans">赤壁烽火</p>' +
      '<p class="premise">The fleet is burning. Cross the chained ships as Guan Yu and face Yu Jin on the command deck.</p>' +
      '<div class="title-actions">' + button('Start Game', 'ready', true) + '<span><kbd>Enter</kbd> to start</span></div></div>' +
      '<div class="title-footer"><span>Guan Yu <b>·</b> <span lang="zh-Hans">关羽</span></span><span>Single-player arcade</span></div>' +
      '</section>';
  }

  private ready() {
    return '<section class="overlay"><article class="panel ready-panel"><div class="ready-portrait">' +
      '<img src="' + asset('guan-yu.webp') + '" alt=""><h1>Guan Yu <small lang="zh-Hans">关羽</small></h1></div>' +
      '<div><p class="eyebrow">Before the battle</p><h2>Controls</h2>' + keys() +
      '<div class="menu-actions">' + button('Play Arcade', 'arcade', true) + button('Play Remix', 'remix') + button('Title', 'title') +
      (import.meta.env.DEV || new URLSearchParams(location.search).has('practice') ? button('Motion Test', 'practice') : '') +
      '</div></div></article></section>';
  }

  private runMenu(screen: 'pause' | 'defeat', run: Run) {
    const paused = screen === 'pause';
    return '<section class="overlay"><article class="panel">' +
      '<p class="eyebrow">' + run.deck.name + '</p><h1>' + (paused ? 'Paused' : 'Guan Yu has fallen') + '</h1>' +
      (paused ? keys() : '<p>Continue from the start of this encounter.</p>') +
      '<div class="menu-actions">' + (paused ? button('Resume', 'resume', true) : button('Continue', 'continue', true)) +
      button(paused ? 'Restart Run' : 'Retry', 'retry') + button('Title', 'title') + '</div></article></section>';
  }

  private results(run: Run, improved: boolean) {
    const result = run.result;
    const { stats } = result;
    const best = this.records.best(run.seed);
    const entries: [string, string | number][] = [
      ['Defeats', stats.defeats], ['Throw-through', stats.throws], ['Barrel tactics', stats.barrels],
      ['Boss punishes', stats.punishes], ['Clear bonus', stats.clear],
      ['Best combo', stats.bestCombo], ['Clear time', clock(result.ticks)], ['Continues', result.continues],
    ];
    const lifetime = this.records.medals;
    const bestText = improved ? 'New personal best' : 'Personal best ' + (best?.score.toLocaleString('en') ?? '—');
    const ranked = run.seed !== undefined || result.continues === 0;
    return '<section class="overlay"><article class="panel result-panel">' +
      '<div class="result-summary"><div><p class="eyebrow">' + (run.seed === undefined ? 'Arcade clear' : 'Remix seed ' + run.seed) +
      '</p><h1>Fleet defeated</h1></div><div class="rank" aria-label="Rank ' + result.rank + '">' + result.rank + '</div></div>' +
      '<div class="result-columns"><div><p class="final-score">' + result.score.toLocaleString('en') + ' <span>points</span></p>' +
      '<dl class="breakdown">' + entries.map(([name, value]) => '<div><dt>' + name + '</dt><dd>' + value + '</dd></div>').join('') + '</dl>' +
      '<p class="result-record">' + bestText + (ranked ? '' : ' · Clears without Continues qualify') +
      (result.next ? ' · Rank ' + result.next.name + ' at ' + result.next.score.toLocaleString('en') : '') + '</p></div>' +
      '<div><h2>Mastery medals</h2><ul class="medals">' + MEDALS.map((medal, index) =>
        '<li><strong class="' + (stats.medals[index] ? 'earned' : '') + '">' + medal.name + '</strong><span>' +
        (stats.medals[index] ? 'Earned' : lifetime[index] ? 'Previously earned' : 'Missed') + '</span><p>' + medal.condition + '</p></li>').join('') +
      '</ul></div></div><div class="menu-actions">' + button(run.seed === undefined ? 'Retry Arcade' : 'Retry This Seed', 'retry', true) +
      button(run.seed === undefined ? 'Play Remix' : 'New Seed', 'remix') + button('Title', 'title') + '</div></article></section>';
  }

  private renderHud() {
    this.root.innerHTML = '<section class="hud" aria-label="Battle status">' +
      '<div class="hud-hero"><div class="name-line"><strong>Guan Yu <small lang="zh-Hans">关羽</small></strong><span data-hud="health"></span></div>' +
      '<div class="bar"><i data-hud="hp"></i></div>' +
      '<div class="enemy" data-hud="enemy" hidden><span data-hud="target"></span><div class="bar"><i data-hud="targetHp"></i></div></div></div>' +
      '<div class="hud-location"><span data-hud="section"></span><strong data-hud="location"></strong><span data-hud="time"></span></div>' +
      '<div class="hud-score"><span>Score</span><strong data-hud="score"></strong><b data-hud="combo"></b></div>' +
      '<div class="boss" data-hud="boss" hidden><div class="name-line"><strong>Yu Jin <small lang="zh-Hans">于禁</small></strong><span data-hud="phase"></span></div>' +
      '<div class="bar"><i data-hud="bossHp"></i></div></div>' +
      '<div class="stage-intro" data-hud="intro" hidden><span>Red Cliffs <small lang="zh-Hans">赤壁</small></span><strong>The Battle Begins</strong></div>' +
      '<div class="go" data-hud="go" hidden>GO <b>⟶</b></div>' +
      '<div class="deck-tip" data-hud="tip"></div></section>';
    this.hudNodes = Object.fromEntries([...this.root.querySelectorAll<HTMLElement>('[data-hud]')].map((node) => [node.dataset.hud, node]));
  }
}
