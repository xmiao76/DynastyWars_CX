import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { basename, resolve } from 'node:path';
import { chromium } from '@playwright/test';

const filepath = resolve(process.argv[2] ?? 'art/raw/arcade-input-replay.json');
const url = process.argv[3] ?? 'http://127.0.0.1:5173/';
const saved = JSON.parse(await readFile(filepath, 'utf8'));
const recording = Array.isArray(saved) ? { inputs: saved } : saved;
const { inputs, seed, result } = recording;
const tag = result ? `chrome-${basename(filepath, '.json')}` : 'chrome';
const browser = await chromium.launch({ channel: 'chrome' });

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(url);
  await page.getByRole('button', { name: 'Start Game' }).click();
  await page.getByRole('button', { name: seed === undefined ? 'Play Arcade' : 'Play Remix' }).click();
  const formations = await page.evaluate(async ({ inputs: moves, seed }) => {
    const entry = document.querySelector('script[type="module"][src*="/src/main.ts"]');
    const { game } = await import(entry.src);
    const { TICK_MS } = await import(new URL('./core/input.ts', entry.src).href);
    const scene = game.scene.getScene('fleet');
    const update = scene.sys.sceneUpdate;
    const read = scene.buffer.read;
    scene.sys.sceneUpdate = () => undefined;
    scene.start(seed);
    scene.audio.mute(true);
    scene.introTicks = 0;
    scene.ui.intro(false);
    const run = scene.run;
    let index = 0;
    const ticksPerDraw = 4;
    scene.buffer.read = () => moves[index - 1];

    window.replayFleet = ({ section, wave, medal } = {}) => {
      const reached = () => medal !== undefined ? run.stats.medals[medal] :
        section !== undefined && run.section === section && (wave === undefined || run.wave >= wave);
      while (index < moves.length && !reached()) {
        const move = moves[index++];
        if (move === 'continue') {
          for (let tick = 0; tick < 54; tick++) scene.tick(run);
          scene.act('continue');
        } else {
          scene.tick(run);
        }
        if (index % ticksPerDraw === 0) scene.view.state(run, TICK_MS * ticksPerDraw, scene.endDelay);
      }
      scene.view.state(run, TICK_MS, scene.endDelay);
      if (run.state === 'victory') {
        scene.buffer.read = read;
        scene.sys.sceneUpdate = update;
      } else {
        scene.ui.hud(run);
      }
      return { rank: run.result.rank, score: run.score, phase: run.bossPhase + 1, state: run.state, section: run.deck.name,
        continues: run.continues, ticks: run.elapsed, medals: run.stats.medals };
    };
    window.victoryPose = () => {
      const { hero } = run.combat;
      const boss = scene.view.sprites.get(run.boss.id);
      const player = scene.view.sprites.get(hero.id);
      return { bossFrame: boss.frame.name, heroFrame: player.frame.name, grounded: boss.y === run.boss.y && player.y === hero.y };
    };
    window.activeFleet = () => ({ seed: scene.run.seed, decks: scene.run.decks });
    return run.decks;
  }, { inputs, seed });

  for (const [index, name] of ['line-breaker', 'deck-tactician'].entries()) {
    if (!result?.stats.medals[index]) continue;
    const medal = await page.evaluate(medal => window.replayFleet({ medal }), index);
    assert.equal(medal.medals[index], true);
    await page.screenshot({ path: `art/raw/${tag}-${name}.png` });
  }
  if (seed !== undefined) {
    const formation = await page.evaluate(() => window.replayFleet({ section: 2, wave: 1 }));
    assert.equal(formation.section, 'Archer Deck');
    await page.screenshot({ path: `art/raw/${tag}-formation.png` });
  }

  const command = await page.evaluate(() => window.replayFleet({ section: 5 }));
  assert.equal(command.section, 'Command Deck');
  await page.waitForTimeout(150);
  await page.screenshot({ path: `art/raw/${tag}-command.png` });
  const victory = await page.evaluate(() => window.replayFleet());
  assert.equal(victory.state, 'victory');
  assert.equal(victory.phase, 3);
  await page.getByRole('heading', { name: 'Fleet defeated' }).waitFor();
  const finale = await page.evaluate(() => window.victoryPose());
  assert.equal(finale.bossFrame, 'yu-jin-settled');
  assert.ok(finale.grounded && finale.heroFrame.startsWith('idle-'));
  if (result) {
    assert.deepEqual({ score: victory.score, ticks: victory.ticks, rank: victory.rank, continues: victory.continues, medals: victory.medals },
      { score: result.score, ticks: result.ticks, rank: result.rank, continues: result.continues, medals: result.stats.medals });
  }
  const qualified = seed !== undefined || victory.continues === 0;
  const record = await page.locator('.result-record').textContent();
  assert.match(record, qualified ? /New personal best/ : /Clears without Continues qualify/);
  assert.equal(await page.locator('.rank').getAttribute('aria-label'), 'Rank ' + victory.rank);
  assert.deepEqual(await page.locator('.medals li span').allTextContents(),
    victory.medals.map(earned => earned ? 'Earned' : 'Missed'));
  if (seed !== undefined) assert.equal(await page.locator('.result-summary .eyebrow').textContent(), `Remix seed ${seed}`);
  await page.screenshot({ path: `art/raw/${tag}-results.png` });
  await page.getByRole('button', { name: seed === undefined ? 'Retry Arcade' : 'Retry This Seed' }).click();
  await page.getByText('Prow', { exact: true }).waitFor();
  assert.equal(await page.locator('[data-hud=score]').textContent(), '000000');
  const retry = await page.evaluate(() => window.activeFleet());
  assert.equal(retry.seed, seed);
  assert.deepEqual(retry.decks, formations);
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ seed, command, victory, finale, replayedTicks: inputs.length, errors }, null, 2));
} finally {
  await browser.close();
}
