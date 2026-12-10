import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const url = process.argv[2] ?? 'http://127.0.0.1:5173/';
const output = 'art/raw/strike-review';
const atlas = JSON.parse(await readFile('public/assets/boss-motion.json', 'utf8'));
const { attackClips: clips, reactionClips: reactions, markers } = atlas.meta;
const browser = await chromium.launch({ channel: 'chrome' });

try {
  await mkdir(output, { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(url);
  await page.getByRole('button', { name: 'Start Game' }).click();
  await page.getByRole('button', { name: 'Motion Test' }).click();

  const moves = await page.evaluate(async () => {
    const entry = document.querySelector('script[type="module"][src*="/src/main.ts"]');
    const { game } = await import(entry.src);
    const { MOVES } = await import(new URL('./core/combat.ts', entry.src).href);
    const scene = game.scene.getScene('fleet');
    const update = scene.sys.sceneUpdate;
    const atlas = scene.cache.json.get('boss-timing');
    let strokes = [];
    let hits = [];
    let rendered = [];
    let bossHits = [];
    let battleFrames = [];
    let summonTick;
    let volleys = [];

    const observe = scene.view.observeCombat.bind(scene.view);
    scene.view.observeCombat = (event, run) => {
      observe(event, run);
      const { boss } = run;
      if (event.type === 'hit' && event.source === 'hero' && event.target === boss?.id) bossHits.push(event.cause);
      if (!boss || event.source !== 'enemy' || !atlas.meta.attackClips[event.cause]) return;
      const sample = {
        move: event.cause, tick: boss.attackTick,
        frame: scene.view.attackFrame(atlas, boss.move, boss.attackTick),
        facing: boss.facing,
      };
      if (event.type === 'swing') {
        const burst = scene.view.bursts.findLast(burst => burst.kind === 'attack' && burst.move === event.cause);
        strokes.push({ ...sample, height: burst?.height, returnStroke: burst?.returnStroke, y: boss.y, z: boss.z });
        if (event.cause === 'signal') summonTick = run.sectionTicks;
      } else if (event.type === 'hit') {
        hits.push({ ...sample, damage: event.damage, hp: run.combat.hero.hp });
      }
    };
    const cue = scene.view.observeCue.bind(scene.view);
    scene.view.observeCue = event => {
      cue(event);
      if (event.kind === 'volley') volleys.push({ y: event.y, tick: scene.run.boss.attackTick });
    };

    const pose = () => {
      const { boss, combat } = scene.run;
      const sprite = scene.view.sprites.get(boss.id);
      const heroSprite = scene.view.sprites.get(combat.hero.id);
      return {
        move: boss.move, tick: boss.attackTick, x: boss.x, y: boss.y, facing: boss.facing,
        frame: sprite?.frame.name, flipped: sprite?.flipX, texture: sprite?.texture.key,
        hp: combat.hero.hp, depth: combat.hero.y - boss.y, state: combat.hero.state,
        z: boss.z, heroY: combat.hero.y,
        bossState: boss.state, stateTick: boss.stateTick, bossHp: boss.hp, endTicks: scene.endDelay,
        combatTick: combat.tick, renderedAltitude: boss.y - sprite?.y, angle: sprite?.angle,
        heroAltitude: combat.hero.z, renderedHeroAltitude: combat.hero.y - heroSprite?.y,
        heroFrame: heroSprite?.frame.name, screen: scene.ui.screen,
        aligned: sprite?.angle === 0 && sprite.x === boss.x + scene.view.slide * 1.3 && sprite.y === boss.y - boss.z,
        warning: scene.run.warnings.find(warning => warning.kind === 'volley'),
        foes: combat.enemies.slice(1).map(enemy => enemy.role),
        queued: scene.run.pending.map(entry => ({ role: entry.role, delay: entry.at - summonTick })),
      };
    };
    const draw = scene.view.state.bind(scene.view);
    scene.view.state = (run, dt, endTicks) => {
      draw(run, dt, endTicks);
      if (!run.boss) return;
      if (atlas.meta.reactionClips[run.boss.state]) {
        const sample = pose();
        const last = battleFrames.at(-1);
        if (last?.combatTick !== sample.combatTick || last.endTicks !== sample.endTicks) battleFrames.push(sample);
      }
      if (!run.boss?.move) return;
      const sample = pose();
      const last = rendered.at(-1);
      if (last?.move !== sample.move || last.tick !== sample.tick) rendered.push(sample);
    };

    window.bossReview = {
      prepare(facing, pattern) {
        scene.start(undefined, true);
        const run = scene.run;
        run.enter(5, run.combat.hero.maxHp);
        const { combat } = run;
        const { hero } = combat;
        const x = facing === 1 ? 333 : 947;
        const distance = { sabre: 82, guard: 54, reaction: 82, finisher: 82, airFinish: 156 }[pattern] ?? 216;
        hero.x = x + facing * distance;
        hero.facing = -facing;
        combat.enemies.length = 0;
        run.boss = combat.spawn('boss', x, hero.y);
        run.bossRest = ['guard', 'signal', 'reaction', 'finisher'].includes(pattern) ? Infinity : 0;
        run.bossCursor = pattern === 'charge' ? 1 : pattern === 'leap' ? 2 : 0;
        if (pattern === 'double') {
          run.boss.hp = Math.floor(run.boss.maxHp / 4);
          run.bossPhase = 2;
        } else if (['signal', 'volley', 'leap'].includes(pattern)) {
          run.boss.hp = Math.floor(run.boss.maxHp / 2);
          if (pattern !== 'signal') run.bossPhase = 1;
        } else if (['finisher', 'airFinish'].includes(pattern)) {
          run.boss.hp = MOVES.jab.damage;
          run.bossPhase = 2;
          run.bossCursor = 1;
          run.pending.push({ role: 'sword', x: 1182, y: 588, at: 180 });
        }
        strokes = [];
        hits = [];
        rendered = [];
        bossHits = [];
        battleFrames = [];
        summonTick = undefined;
        volleys = [];
        return { x, y: hero.y, hp: hero.hp };
      },
      pose,
      hold: () => { scene.sys.sceneUpdate = () => undefined; },
      resume: () => { scene.sys.sceneUpdate = update; },
      samples: () => ({ strokes, hits, rendered, bossHits, volleys, battleFrames, source: atlas.meta.source }),
    };
    return { ...MOVES, turn: MOVES['turn-charge'] };
  });

  const snapshot = (predicate, arg) => page.waitForFunction(predicate, arg, { timeout: 4200 })
    .then(handle => handle.jsonValue());
  const samples = () => page.evaluate(() => window.bossReview.samples());
  const capture = (name) => page.screenshot({ path: `${output}/${name}.jpg`, quality: 90 });

  for (const facing of [-1, 1]) {
    const side = facing === -1 ? 'left' : 'right';
    const initial = await page.evaluate(facing => window.bossReview.prepare(facing, 'sabre'), facing);
    const poised = await snapshot(frame => {
      const boss = window.bossReview.pose();
      return boss.frame === frame && boss;
    }, clips.sabre.startup.at(-1).frame);
    assert.equal(poised.hp, initial.hp);
    assert.equal(poised.flipped, facing > 0);
    assert.ok(poised.aligned && poised.tick < markers.sabre);
    await capture(`yu-jin-${side}-sabre-tell`);
    const first = await snapshot(() => window.bossReview.samples().hits[0]);
    await capture(`yu-jin-${side}-sabre-first`);
    const second = await snapshot(() => window.bossReview.samples().hits[1]);
    await capture(`yu-jin-${side}-sabre-second`);
    const sabreRecovery = clips.sabre.recover.map(frame => frame.frame);
    await snapshot(frames => frames.includes(window.bossReview.pose().frame), sabreRecovery);
    await snapshot(() => window.bossReview.pose().texture === 'boss');
    const { strokes, hits, source } = await samples();
    const firstBeat = markers.sabre;
    const secondBeat = firstBeat + clips.sabre.contacts[1].tick;
    assert.deepEqual(strokes.map(stroke => stroke.tick), [firstBeat, secondBeat]);
    assert.deepEqual(strokes.map(stroke => stroke.frame),
      [clips.sabre.active[0].frame, clips.sabre.active.find(pose => pose.tick === secondBeat - firstBeat).frame]);
    assert.deepEqual(strokes.map(stroke => stroke.returnStroke), [false, true]);
    assert.deepEqual(strokes.map(stroke => Math.round(stroke.height /
      (214 * (0.89 + (stroke.y - 414) / 2000) / atlas.meta.referenceHeight))),
    clips.sabre.contacts.map(contact => contact.height));
    assert.equal(first.tick, markers.sabre);
    assert.ok(second.tick >= secondBeat && second.tick < markers.sabre + moves.sabre.active);
    assert.equal(hits.length, 2);
    assert.equal(second.hp, initial.hp - moves.sabre.damage * 2);
    assert.equal(source.sabre.sha256, atlas.meta.source.sabre.sha256);
    console.log({ move: 'sabre', facing, strokeTicks: strokes.map(event => event.tick),
      damageTicks: hits.map(event => event.tick), damage: initial.hp - second.hp });

    const chargeInitial = await page.evaluate(facing => window.bossReview.prepare(facing, 'charge'), facing);
    const crouched = await snapshot(frame => {
      const boss = window.bossReview.pose();
      return boss.frame === frame && boss;
    }, clips.charge.startup.at(-1).frame);
    assert.ok(crouched.aligned && crouched.x === chargeInitial.x);
    await capture(`yu-jin-${side}-charge-tell`);
    const impact = await snapshot(() => window.bossReview.samples().hits[0]);
    assert.equal(impact.damage, moves.charge.damage);
    assert.ok(impact.tick >= markers.charge && impact.tick < markers.charge + moves.charge.active);
    const running = await snapshot(() => {
      const boss = window.bossReview.pose();
      return boss.move === 'charge' && boss.state === 'down' && boss;
    });
    assert.ok(running.aligned && running.y === chargeInitial.y);
    await capture(`yu-jin-${side}-charge-hit`);
    const landing = await snapshot(frame => {
      const boss = window.bossReview.pose();
      return boss.frame === frame && boss;
    }, clips.charge.recover[0].frame);
    assert.equal((landing.x - chargeInitial.x) * facing, moves.charge.travel * moves.charge.active);
    await capture(`yu-jin-${side}-charge-recovery`);
    const charge = await samples();
    const strideFrames = charge.rendered.filter(shot => clips.charge.active.some(pose => pose.frame === shot.frame));
    const seen = new Set(strideFrames.map(shot => shot.frame));
    assert.ok(seen.size >= 5);
    assert.ok(strideFrames.some(first => strideFrames.some(later =>
      first.frame === later.frame && later.tick - first.tick >= clips.charge.activeLoopTicks - 1)));
    assert.equal(charge.hits.length, 1);
    console.log({ move: 'charge', facing, travel: landing.x - chargeInitial.x, strideFrames: seen.size,
      damage: impact.damage, contact: impact.tick });
  }

  const initial = await page.evaluate(() => window.bossReview.prepare(1, 'double'));
  await snapshot(() => window.bossReview.pose().move === 'charge');
  await page.keyboard.down('KeyS');
  try {
    await snapshot(() => window.bossReview.pose().depth >= 36);
  } finally {
    await page.keyboard.up('KeyS');
  }
  const turn = await snapshot(() => {
    const boss = window.bossReview.pose();
    return boss.move === 'turn-charge' && boss.frame === 'yu-jin-turn' && boss;
  });
  assert.equal(turn.facing, -1);
  assert.equal(turn.y, initial.y);
  assert.equal(turn.hp, initial.hp);
  await capture('yu-jin-second-charge-turn');
  const back = await snapshot(first => {
    const boss = window.bossReview.pose();
    return boss.move === 'turn-charge' && boss.tick >= first && boss;
  }, markers['turn-charge'] + moves.turn.active);
  assert.equal(back.x, initial.x);
  assert.equal(back.y, initial.y);
  assert.equal(back.hp, initial.hp);
  assert.ok(back.aligned && back.depth >= 36);
  await capture('yu-jin-double-charge-dodged');
  const endTick = moves.turn.startup + moves.turn.active + moves.turn.recover;
  await snapshot(tick => {
    const boss = window.bossReview.pose();
    return boss.move === 'turn-charge' && boss.tick >= tick;
  }, endTick - 4);
  const double = await samples();
  assert.deepEqual(double.strokes.map(event => [event.move, event.frame]),
    [['charge', clips.charge.active[0].frame], ['turn-charge', clips.charge.active[0].frame]]);
  assert.deepEqual(double.hits, []);
  console.log({ move: 'double charge', facings: double.strokes.map(event => event.facing),
    sidestep: back.depth, damage: initial.hp - back.hp, secondRecovery: moves.turn.recover });

  const prepare = (pattern, facing = 1) => page.evaluate(
    ([facing, pattern]) => window.bossReview.prepare(facing, pattern), [facing, pattern]);
  const frame = async (name, photo) => {
    const boss = await snapshot(({ name, hold }) => {
      const boss = window.bossReview.pose();
      if (boss.frame !== name) return false;
      if (hold) window.bossReview.hold();
      return boss;
    }, { name, hold: Boolean(photo) });
    if (photo) {
      try {
        await capture(photo);
      } finally {
        await page.evaluate(() => window.bossReview.resume());
      }
    }
    return boss;
  };
  const stroke = move => snapshot(move => window.bossReview.samples().strokes.find(event => event.move === move), move);
  const hit = move => snapshot(move => window.bossReview.samples().hits.find(event => event.move === move), move);

  await prepare('signal');
  await frame(clips.signal.startup.at(-2).frame, 'yu-jin-signal-tell');
  const signal = await stroke('signal');
  assert.equal(signal.tick, markers.signal);
  assert.equal(signal.frame, clips.signal.active[0].frame);
  const summoning = await snapshot(() => {
    const boss = window.bossReview.pose();
    return boss.queued.length === 2 && boss;
  });
  assert.deepEqual(summoning.queued, [{ role: 'sword', delay: 22 }, { role: 'spear', delay: 60 }]);
  await snapshot(() => window.bossReview.pose().foes.length === 2);
  assert.deepEqual(await page.evaluate(() => window.bossReview.pose().foes), ['sword', 'spear']);
  await capture('yu-jin-signal-reinforcements');
  console.log({ move: 'signal', tick: signal.tick, spawns: summoning.queued });

  const volleyInitial = await prepare('volley', -1);
  const marked = await snapshot(() => {
    const boss = window.bossReview.pose();
    return boss.warning?.ticks < 13 && boss;
  });
  assert.ok(marked.aligned && marked.warning.y === volleyInitial.y);
  await capture('yu-jin-volley-tell');
  const volleyHit = await hit('volley');
  assert.equal(volleyHit.tick, markers.volley);
  assert.equal(volleyHit.frame, clips.volley.active[0].frame);
  assert.equal(volleyHit.hp, volleyInitial.hp - 21);
  await capture('yu-jin-volley-hit');

  const evadeInitial = await prepare('volley');
  await snapshot(() => window.bossReview.pose().warning?.ticks > 0);
  await page.keyboard.down('KeyS');
  try {
    await snapshot(() => window.bossReview.pose().depth >= 36);
  } finally {
    await page.keyboard.up('KeyS');
  }
  await stroke('volley');
  const evade = await snapshot(() => {
    const boss = window.bossReview.pose();
    return boss.move === 'volley' && !boss.warning && boss;
  });
  assert.equal(evade.hp, evadeInitial.hp);
  const dodged = await samples();
  assert.deepEqual(dodged.volleys, [{ y: evadeInitial.y, tick: markers.volley }]);
  assert.deepEqual(dodged.hits, []);
  await capture('yu-jin-volley-dodged');
  console.log({ move: 'volley', damage: volleyHit.damage, sidestep: evade.depth, tick: volleyHit.tick });

  const leapInitial = await prepare('leap');
  await frame(clips.leap.startup.find(pose => pose.tick === 19).frame, 'yu-jin-leap-tell');
  const apex = await snapshot(() => {
    const boss = window.bossReview.pose();
    return boss.move === 'leap' && boss.z > 78 && boss;
  });
  assert.ok(apex.aligned);
  await capture('yu-jin-leap-airborne');
  const leapHit = await hit('leap');
  assert.equal(leapHit.tick, markers.leap);
  assert.equal(leapHit.hp, leapInitial.hp - moves.leap.damage);
  const cleave = await stroke('leap');
  assert.equal(cleave.frame, clips.leap.active[0].frame);
  assert.equal(cleave.z, 0);
  await capture('yu-jin-leap-hit');
  const leapRecovery = await frame(clips.leap.recover[0].frame);
  assert.equal(leapRecovery.x - leapInitial.x, 140);
  console.log({ move: 'leap', altitude: apex.z, travel: leapRecovery.x - leapInitial.x, contact: leapHit.tick });

  const guardInitial = await prepare('guard', -1);
  for (let i = 1; i <= 6; i++) {
    await page.keyboard.press('KeyJ');
    await snapshot(count => window.bossReview.samples().bossHits.length === count, i);
    if (i < 6) await snapshot(() => window.bossReview.pose().state === 'idle');
  }
  const guarded = await frame(clips.guard.startup.at(-2).frame, 'yu-jin-guard-tell');
  assert.ok(guarded.aligned);
  const guardHit = await hit('guard');
  assert.equal(guardHit.tick, markers.guard);
  assert.equal(guardHit.frame, clips.guard.active[0].frame);
  assert.equal(guardHit.hp, guardInitial.hp - moves.guard.damage);
  await capture('yu-jin-guard-burst');
  await frame(clips.guard.recover[1].frame);
  await capture('yu-jin-guard-recovery');
  const guard = await samples();
  assert.equal(guard.bossHits.length, 6);
  assert.equal(guard.hits.length, 1);
  console.log({ move: 'guard', triggeredAfter: guard.bossHits.length, contact: guardHit.tick, recovery: moves.guard.recover });

  for (const facing of [-1, 1]) {
    const side = facing === -1 ? 'left' : 'right';
    await prepare('reaction', facing);
    await page.keyboard.press('KeyJ');
    const recoil = await frame(reactions.hit[0].frame, `yu-jin-${side}-recoil`);
    assert.equal(recoil.bossState, 'hit');
    assert.equal(recoil.flipped, facing > 0);
    assert.ok(recoil.aligned && recoil.stateTick <= 2);
    await snapshot(() => {
      const boss = window.bossReview.pose();
      return boss.state === 'idle' && boss.bossState === 'idle';
    });
    const recoilReview = await samples();
    const held = recoilReview.battleFrames.filter(pose => pose.frame === recoil.frame && pose.stateTick === recoil.stateTick);
    assert.ok(held.at(-1).combatTick > held[0].combatTick);
    assert.ok(recoilReview.battleFrames.some(pose => pose.frame === reactions.hit.at(-1).frame));

    await page.keyboard.down('KeyJ');
    try {
      await page.keyboard.press('KeyK');
    } finally {
      await page.keyboard.up('KeyJ');
    }
    const down = await frame(reactions.down.at(-1).frame, `yu-jin-${side}-knockdown`);
    assert.equal(down.bossHp, recoil.bossHp - moves.cleave.damage);
    assert.ok(down.aligned && down.bossState === 'down');
    const rise = await frame(reactions.wake[2].frame, `yu-jin-${side}-wake`);
    assert.ok(rise.aligned && rise.bossState === 'wake');
    await snapshot(() => window.bossReview.pose().bossState === 'idle');
    console.log({ reaction: 'hit, down, wake', facing, recoil: held.map(pose => pose.combatTick),
      hitDamage: moves.jab.damage, knockdownDamage: recoil.bossHp - down.bossHp });
  }

  await prepare('finisher');
  await page.keyboard.press('KeyJ');
  const stagger = await frame(reactions.dead[1].frame, 'yu-jin-defeat-stagger');
  assert.equal(stagger.bossHp, 0);
  assert.equal(stagger.bossState, 'dead');
  assert.equal(stagger.screen, 'run');
  assert.equal(stagger.queued.length, 0);
  await frame(reactions.dead[3].frame, 'yu-jin-defeat-drop');
  const grounded = await frame(reactions.dead.at(-1).frame, 'yu-jin-defeat-grounded');
  assert.ok(grounded.aligned && grounded.endTicks < 89);
  assert.ok(grounded.heroFrame.startsWith('idle-'));
  await page.getByRole('heading', { name: 'Fleet defeated' }).waitFor();
  const result = await page.evaluate(() => window.bossReview.pose());
  assert.equal(result.frame, grounded.frame);
  assert.equal(result.endTicks, 89);
  assert.equal(result.combatTick, stagger.combatTick);
  assert.ok(result.heroFrame.startsWith('idle-'));
  await page.getByRole('button', { name: 'Retry Arcade' }).click();
  await page.getByText('Prow', { exact: true }).waitFor();
  assert.equal(await page.locator('[data-hud=score]').textContent(), '000000');

  await prepare('airFinish', -1);
  await snapshot(() => {
    const boss = window.bossReview.pose();
    return boss.move === 'leap' && boss.tick >= 16;
  });
  await page.keyboard.press('KeyK');
  await snapshot(() => window.bossReview.pose().heroAltitude >= 39);
  await page.keyboard.press('KeyJ');
  const midair = await frame(reactions.dead[0].frame, 'yu-jin-defeat-midair');
  assert.ok(midair.z > 40 && midair.heroAltitude > 40);
  assert.equal(midair.angle, 0);
  const landed = await frame(reactions.dead.at(-1).frame, 'yu-jin-defeat-both-grounded');
  assert.ok(landed.z > 40 && landed.heroAltitude > 40);
  assert.equal(landed.renderedAltitude, 0);
  assert.equal(landed.renderedHeroAltitude, 0);
  const aftermath = await samples();
  assert.deepEqual(aftermath.bossHits, ['jumpChop']);
  assert.ok(aftermath.battleFrames.some(pose => pose.heroFrame.startsWith('land-')));
  await page.getByRole('heading', { name: 'Fleet defeated' }).waitFor();
  console.log({ reaction: 'defeat', clock: grounded.endTicks, results: result.endTicks,
    airborneContact: { boss: midair.z, hero: midair.heroAltitude },
    grounded: { boss: landed.renderedAltitude, hero: landed.renderedHeroAltitude } });
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
