import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';
import { chromium } from '@playwright/test';

const channel = process.argv[2] ?? 'chrome';
const url = process.argv[3] ?? 'http://127.0.0.1:5173/';
const settings = {
  chrome: { viewport: { width: 1280, height: 720 }, tactic: 'tactical', interval: 8, rank: 'S', mute: false },
  msedge: { viewport: { width: 1920, height: 1080 }, tactic: 'direct', interval: 20, rank: 'B', mute: true },
}[channel];
assert.ok(settings, 'Pass chrome or msedge.');

const output = 'art/raw/keyboard-runs';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel });
try {
  const page = await browser.newPage({ viewport: settings.viewport });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto(url);
  await page.getByRole('button', { name: 'Start Game' }).click();
  await page.evaluate(async ({ tactic, interval }) => {
    const entry = document.querySelector('script[type="module"][src*="/src/main.ts"]');
    const { game } = await import(entry.src);
    const { fleetInput } = await import(new URL('../test/fleet-driver.ts', entry.src).href);
    const scene = game.scene.getScene('fleet');
    const advance = scene.clock.advance;
    const arrows = ['KeyA', 'KeyD', 'KeyW', 'KeyS'];
    const movement = new Set();
    const entryScores = [];
    const deckTicks = [];
    const phases = new Set();
    let nextPress = 0;
    let pulses = 0;
    let driven = true;

    function key(type, code) {
      window.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true, cancelable: true }));
    }

    function move(input) {
      const active = [input.x < 0, input.x > 0, input.y < 0, input.y > 0];
      for (const [i, code] of arrows.entries()) {
        if (active[i] === movement.has(code)) continue;
        key(active[i] ? 'keydown' : 'keyup', code);
        if (active[i]) movement.add(code);
        else movement.delete(code);
      }
    }

    scene.clock.advance = (delta, step) => advance.call(scene.clock, delta, () => {
      const run = scene.run;
      if (!driven || scene.ui.screen !== 'run' || scene.introTicks || !run ||
          run.state === 'victory' || run.state === 'defeat') {
        step();
        return;
      }
      const section = run.section;
      entryScores[section] ??= run.score;
      deckTicks[section] = (deckTicks[section] ?? 0) + 1;
      if (run.boss) phases.add(run.bossPhase + 1);

      const input = fleetInput(run, tactic);
      move(input);
      if (scene.inputTick >= nextPress && (input.j || input.k)) {
        if (input.j) key('keydown', 'KeyJ');
        if (input.k) key('keydown', 'KeyK');
        if (input.j) key('keyup', 'KeyJ');
        if (input.k) key('keyup', 'KeyK');
        pulses++;
        nextPress = scene.inputTick + interval;
      }
      step();
      if (run.state === 'victory' || run.state === 'defeat') {
        move({ x: 0, y: 0 });
        nextPress = scene.inputTick;
      }
    });

    window.keyboardRun = {
      stop() { driven = false; move({ x: 0, y: 0 }); },
      read() {
        const run = scene.run;
        if (!run) return;
        return {
          screen: scene.ui.screen, state: run.state, section: run.section,
          deck: run.deck.name, score: run.score, entryScore: entryScores[run.section],
          health: run.combat.hero.hp, result: run.result, phases: [...phases],
          splits: deckTicks.map(ticks => Math.round(ticks / 60)), pulses,
          audio: scene.audio.context?.state, muted: scene.audio.muted, music: scene.audio.theme,
        };
      },
    };
  }, settings);
  if (settings.mute) await page.getByRole('button', { name: 'Sound on' }).click();
  await page.getByRole('button', { name: 'Play Arcade' }).focus();
  const begin = performance.now();
  await page.keyboard.press('Enter');
  const read = () => page.evaluate(() => window.keyboardRun.read());
  const screenshot = (name) => page.screenshot({ path: `${output}/${channel}-${name}.jpg`, quality: 88 });
  await page.waitForFunction(() => {
    const run = window.keyboardRun.read();
    return run?.audio === 'running' && run.music === 0 && run.result.ticks > 0;
  });

  const observed = new Set();
  const rollbacks = [];
  let state = await read();
  assert.equal(state.muted, settings.mute);
  while (state.screen !== 'result' && performance.now() - begin < 480_000) {
    if (!observed.has(state.section)) {
      observed.add(state.section);
      console.log(JSON.stringify({ channel, deck: state.deck, elapsed: state.result.ticks / 60, health: state.health, score: state.score }));
      if (state.section === 1 || state.section === 5) await screenshot('deck-' + (state.section + 1));
    }
    if (state.screen === 'defeat') {
      assert.ok(rollbacks.length < 3, 'Continue budget exhausted.');
      await screenshot('defeat-' + rollbacks.length);
      const defeat = state;
      await page.getByRole('button', { name: 'Continue', exact: true }).click();
      state = await read();
      assert.equal(state.section, defeat.section);
      assert.equal(state.score, defeat.entryScore);
      assert.equal(state.health, 120);
      rollbacks.push({ deck: defeat.deck, before: defeat.score, restored: state.score });
      console.log(JSON.stringify({ channel, continue: rollbacks.at(-1) }));
    }
    await page.waitForTimeout(1200);
    state = await read();
  }
  assert.equal(state.screen, 'result');
  assert.deepEqual([...observed], [0, 1, 2, 3, 4, 5]);
  assert.deepEqual(state.phases, [1, 2, 3]);
  assert.equal(state.result.rank, settings.rank);
  assert.equal(state.result.continues, rollbacks.length);
  assert.equal(rollbacks.length, channel === 'msedge' ? 1 : 0);
  await screenshot('results');
  await page.evaluate(() => window.keyboardRun.stop());
  await page.keyboard.press('Enter');
  await page.getByText('Prow', { exact: true }).waitFor();
  const retry = await read();
  assert.equal(retry.score, 0);
  assert.equal(retry.health, 120);
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ channel, viewport: settings.viewport, muted: settings.mute, result: state.result,
    splits: state.splits, pulses: state.pulses, rollbacks, secondsInBrowser: Math.round((performance.now() - begin) / 1000) }, null, 2));
} finally {
  await browser.close();
}
