import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const url = process.argv[2] ?? 'http://127.0.0.1:5173/';
const output = 'art/raw/strike-review';
const atlas = JSON.parse(await readFile('public/assets/guan-motion.json', 'utf8'));
const swordAtlas = JSON.parse(await readFile('public/assets/sword-motion.json', 'utf8'));
const swordClip = swordAtlas.meta.attackClips.sword;
const swordContact = swordAtlas.meta.markers.sword;
const spearAtlas = JSON.parse(await readFile('public/assets/spear-motion.json', 'utf8'));
const spearClip = spearAtlas.meta.attackClips.thrust;
const spearContact = spearAtlas.meta.markers.thrust;
const archerAtlas = JSON.parse(await readFile('public/assets/archer-motion.json', 'utf8'));
const archerClip = archerAtlas.meta.attackClips.aim;
const archerContact = archerAtlas.meta.markers.aim;
const bruteAtlas = JSON.parse(await readFile('public/assets/brute-motion.json', 'utf8'));
const enemyAtlases = { sword: swordAtlas, spear: spearAtlas, archer: archerAtlas, brute: bruteAtlas };
const bruteClip = bruteAtlas.meta.attackClips.smash;
const bruteContact = bruteAtlas.meta.markers.smash;
const moves = ['jab', 'slash', 'rising', 'heavy'];
const clips = atlas.meta.attackClips ?? {};
const grappleClips = atlas.meta.grappleClips;
const mobility = ['dashStrike', 'jumpChop', 'jumpSlash'].filter(move => clips[move]);
const keyboardMoves = [...moves, ...mobility];
if (clips.cleave) keyboardMoves.push('cleave');
const dashGait = Boolean(atlas.frames['dash-0']);
const neutralJump = Boolean(atlas.frames['jump-0'] && atlas.frames['land-0']);
const hitReaction = Boolean(atlas.frames['hit-0']);
const downPose = Object.keys(atlas.frames).filter(frame => frame.startsWith('down-')).at(-1);
const wakeReaction = Boolean(downPose && atlas.frames['wake-0']);
const browser = await chromium.launch({ channel: 'chrome' });

async function capture(page, name) {
  await page.screenshot({ path: `${output}/${name}.jpg`, quality: 90 });
}

async function startDash(page, key) {
  await page.keyboard.down(key);
  await page.waitForFunction(() => window.videoWalk.hero().state === 'walk', undefined, { timeout: 2500 });
  await page.keyboard.up(key);
  await page.waitForFunction(() => window.videoWalk.hero().state === 'idle', undefined, { timeout: 2500 });
  await page.keyboard.down(key);
  await page.waitForFunction(() => window.videoWalk.hero().state === 'dash', undefined, { timeout: 2500 });
  await page.keyboard.up(key);
}

try {
  await mkdir(output, { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(url);
  await page.getByRole('button', { name: 'Start Game' }).click();
  await page.getByRole('button', { name: 'Motion Test' }).click();

  const { damageByMove, thrustEnd, smashEnd } = await page.evaluate(async chain => {
    const entry = document.querySelector('script[type="module"][src*="/src/main.ts"]');
    const { game } = await import(entry.src);
    const { MOVES } = await import(new URL('./core/combat.ts', entry.src).href);
    const scene = game.scene.getScene('fleet');
    const stream = game.canvas.captureStream(30);
    const recorder = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp8' });
    const chunks = [];
    const seen = { right: new Set(), left: new Set() };
    let direction = 1;
    let arrowCount = 0;
    let release;
    let bruteBlocks = {};
    const observeCombat = scene.view.observeCombat.bind(scene.view);
    scene.view.observeCombat = (event, run) => {
      observeCombat(event, run);
      if (event.type === 'blocked') {
        const target = run.combat.enemies.find(enemy => enemy.id === event.target);
        if (target?.role === 'brute') {
          bruteBlocks[event.cause] = {
            hp: target.hp, tick: target.attackTick, state: target.state,
            visible: scene.view.bursts.some(burst => burst.kind === 'blocked' && burst.target === target.id),
          };
        }
      }
      if (event.type !== 'arrow') return;
      arrowCount++;
      const archer = run.combat.enemies.find(enemy => enemy.id === event.target);
      const arrow = run.arrows.at(-1);
      const sprite = scene.view.sprites.get(archer.id);
      const atlas = scene.cache.json.get('archer-timing');
      const tip = atlas.meta.attackClips.aim.releasePoint;
      const scale = sprite.displayHeight / sprite.frame.realHeight;
      release = {
        attackTick: archer.attackTick,
        frame: scene.view.attackFrame(atlas, archer.move, archer.attackTick),
        point: scene.view.arrowPoint(arrow),
        expectedX: archer.x + scene.view.slide * 1.3 + tip.x * scale * archer.facing,
        expectedY: archer.y - tip.y * scale,
        shotLane: arrow.y, aimedLane: archer.y, speed: arrow.speed,
      };
    };
    recorder.ondataavailable = event => chunks.push(event.data);
    const sample = setInterval(() => {
      const hero = scene.run.combat.hero;
      const sprite = scene.view.sprites.get(hero.id);
      if (sprite) seen[direction === 1 ? 'right' : 'left'].add(sprite.frame.name);
    }, 12);

    window.videoWalk = {
      prepare(facing, distance) {
        scene.start(undefined, true);
        direction = facing;
        const run = scene.run;
        run.combat.hero.facing = facing;
        if (facing === -1) {
          run.section = 5;
          run.combat.hero.x = 995;
        }
        if (distance !== undefined) run.combat.hero.x = run.combat.enemies[0].x - facing * distance;
      },
      prepareCleave(facing) {
        this.prepare(facing, 106);
        const { combat } = scene.run;
        const { hero } = combat;
        const rear = combat.spawn('sword', hero.x - facing * 106, hero.y);
        rear.entered = Infinity;
        rear.hp = rear.maxHp = 240;
      },
      prepareReaction(facing, kind) {
        if (kind === 'knockdown') return this.prepareBrute(facing) - MOVES.smash.damage;
        this.prepare(facing);
        const { combat } = scene.run;
        const { hero } = combat;
        hero.x = facing === 1 ? 450 : 830;
        if (kind === 'defeat' || kind === 'airborneDefeat') hero.hp = MOVES.sword.damage;
        combat.enemies.length = 0;
        const enemy = combat.spawn('sword', hero.x + facing * 64, hero.y);
        enemy.entered = -100;
        if (kind === 'airborneDefeat') {
          hero.z = 38;
          hero.vz = -1.4;
          enemy.state = 'attack';
          enemy.move = 'sword';
          enemy.attackTick = MOVES.sword.startup - 1;
          enemy.facing = -facing;
        }
        return hero.hp - MOVES.sword.damage;
      },
      prepareEnemy(facing, section, role, x, distance) {
        this.prepare(facing);
        const run = scene.run;
        run.enter(section, run.combat.hero.maxHp);
        const { combat } = run;
        const { hero } = combat;
        hero.facing = facing;
        hero.x = x;
        combat.enemies.length = 0;
        const enemy = combat.spawn(role, hero.x + distance * facing, hero.y);
        enemy.entered = -100;
        return hero.hp;
      },
      prepareThrust(facing) {
        return this.prepareEnemy(facing, 1, 'spear', facing === 1 ? 510 : 770, MOVES.thrust.reach - 4);
      },
      prepareArcher(facing, distance = 240) {
        arrowCount = 0;
        release = undefined;
        return this.prepareEnemy(facing, 2, 'archer', facing === 1 ? 495 : 785, distance);
      },
      prepareBrute(facing, distance = 96) {
        bruteBlocks = {};
        return this.prepareEnemy(facing, 3, 'brute', facing === 1 ? 480 : 800, distance);
      },
      bruteBlocks() {
        return bruteBlocks;
      },
      archerShot() {
        const { arrows, combat } = scene.run;
        return {
          release, arrowCount, arrows, heroX: combat.hero.x, tick: combat.tick,
          arrowDepth: scene.view.projectiles.get(arrows[0])?.depth,
          heroDepth: scene.view.sprites.get(combat.hero.id)?.depth,
        };
      },
      hero() {
        const { hero, enemies } = scene.run.combat;
        const sprite = scene.view.sprites.get(hero.id);
        return {
          x: hero.x, z: hero.z, vz: hero.vz, hp: hero.hp, move: hero.move, state: hero.state,
          stateTick: hero.stateTick, protection: hero.invulnerable,
          targetHp: enemies[0].hp, targetState: enemies[0].state, frame: sprite?.frame.name,
          aligned: sprite?.x === hero.x + scene.view.slide * 1.3 && sprite?.y === hero.y - hero.z,
          atDeck: sprite?.y === hero.y,
        };
      },
      targets() {
        return scene.run.combat.enemies.map(({ hp, state }) => ({ hp, state }));
      },
      soldier() {
        const { enemies, freeze, hero } = scene.run.combat;
        const soldier = enemies[0];
        const sprite = scene.view.sprites.get(soldier.id);
        return {
          frame: sprite?.frame.name, texture: sprite?.texture.key, flipped: sprite?.flipX,
          state: soldier.state, attackTick: soldier.attackTick, hp: hero.hp, depth: hero.y - soldier.y, freeze,
          targetHp: soldier.hp, distance: Math.abs(hero.x - soldier.x),
          aligned: sprite?.angle === 0 && sprite.x === soldier.x + scene.view.slide * 1.3 &&
            sprite.y === soldier.y - soldier.z,
        };
      },
      async finish() {
        clearInterval(sample);
        await new Promise(resolve => {
          recorder.onstop = resolve;
          recorder.stop();
        });
        stream.getTracks().forEach(track => track.stop());
        const file = await new Promise(resolve => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result.split(',')[1]);
          reader.readAsDataURL(new Blob(chunks, { type: 'video/webm' }));
        });
        return {
          file, right: [...seen.right], left: [...seen.left],
          sources: scene.cache.json.get('motion-timing').meta.source,
          swordSource: scene.cache.json.get('sword-timing').meta.source.sword,
          spearSource: scene.cache.json.get('spear-timing').meta.source.thrust,
          archerSource: scene.cache.json.get('archer-timing').meta.source.aim,
          bruteSource: scene.cache.json.get('brute-timing').meta.source.smash,
        };
      },
    };
    recorder.start();
    return {
      damageByMove: Object.fromEntries([...chain, 'sword', 'thrust', 'smash'].map(move => [move, MOVES[move].damage])),
      thrustEnd: MOVES.thrust.startup + MOVES.thrust.active + MOVES.thrust.recover,
      smashEnd: MOVES.smash.startup + MOVES.smash.active + MOVES.smash.recover,
    };
  }, keyboardMoves);

  for (const direction of [1, -1]) {
    await page.evaluate(facing => window.videoWalk.prepare(facing), direction);
    const key = direction === 1 ? 'KeyD' : 'KeyA';
    await page.waitForTimeout(280);
    await page.keyboard.down(key);
    await page.waitForFunction(facing => {
      const { x } = window.videoWalk.hero();
      return facing === 1 ? x >= 511 : x <= 715;
    }, direction, { timeout: 6500 });
    await page.keyboard.up(key);
    let hp = await page.evaluate(() => window.videoWalk.hero().targetHp);
    for (const move of moves) {
      hp -= damageByMove[move];
      await page.keyboard.press('KeyJ');
      await page.waitForFunction(expectedHp => window.videoWalk.hero().targetHp === expectedHp, hp, { timeout: 6500 });
    }
    await page.waitForFunction(() => window.videoWalk.hero().state === 'idle', undefined, { timeout: 6500 });
    await page.waitForTimeout(280);
  }
  for (const move of mobility) {
    for (const facing of [1, -1]) {
      const dash = move === 'dashStrike';
      const moving = move === 'jumpSlash';
      const key = facing === 1 ? 'KeyD' : 'KeyA';
      const distance = dash ? 146 : moving ? 145 : 92;
      await page.evaluate(({ facing, distance }) => window.videoWalk.prepare(facing, distance), { facing, distance });
      await page.waitForTimeout(280);
      const start = await page.evaluate(() => window.videoWalk.hero());
      if (dash) {
        await startDash(page, key);
      } else {
        await page.keyboard.press('KeyK');
        await page.waitForFunction(height => window.videoWalk.hero().z >= height, moving ? 77 : 60, { timeout: 2500 });
        if (moving) await page.keyboard.down(key);
      }
      await page.keyboard.press('KeyJ');
      await page.waitForFunction(hp => window.videoWalk.hero().targetHp === hp, start.targetHp - damageByMove[move], { timeout: 3500 });
      const contact = await page.evaluate(() => window.videoWalk.hero());
      if (moving) await page.keyboard.up(key);
      assert.equal(contact.move, move);
      assert.equal(contact.targetState, moving ? 'hit' : 'down');
      assert.ok(contact.aligned, `The ${move} frame must use the simulation position`);
      assert.ok(clips[move].active.some(({ frame }) => frame === contact.frame));
      if (dash) {
        assert.equal(contact.z, 0);
        assert.ok((contact.x - start.x) * facing > 12);
      } else {
        assert.ok(contact.z > 0);
        if (moving) assert.ok((contact.x - start.x) * facing > 16);
        else assert.equal(contact.x, start.x);
      }
      const side = facing === 1 ? 'right' : 'left';
      await capture(page, `${side}-${move}`);
      await page.waitForFunction(() => {
        const hero = window.videoWalk.hero();
        return hero.state === 'idle' && hero.z === 0;
      }, undefined, { timeout: 3500 });
      console.log({ move, facing, height: contact.z, travel: (contact.x - start.x) * facing, damage: damageByMove[move] });
    }
  }
  if (clips.cleave) {
    for (const facing of [1, -1]) {
      await page.evaluate(facing => window.videoWalk.prepareCleave(facing), facing);
      await page.waitForTimeout(280);
      const start = await page.evaluate(() => window.videoWalk.hero());
      await page.keyboard.down('KeyJ');
      await page.keyboard.down('KeyK');
      await page.keyboard.up('KeyJ');
      await page.keyboard.up('KeyK');
      const targetHp = 240 - damageByMove.cleave;
      await page.waitForFunction(hp => window.videoWalk.targets().every(target => target.hp === hp), targetHp, { timeout: 3500 });
      const contact = await page.evaluate(() => ({ hero: window.videoWalk.hero(), targets: window.videoWalk.targets() }));
      assert.equal(contact.hero.move, 'cleave');
      assert.equal(contact.hero.hp, start.hp - 8);
      assert.equal(contact.hero.z, 0);
      assert.ok(contact.hero.aligned);
      assert.ok(clips.cleave.active.some(({ frame }) => frame === contact.hero.frame));
      assert.deepEqual(contact.targets, [{ hp: targetHp, state: 'down' }, { hp: targetHp, state: 'down' }]);
      const side = facing === 1 ? 'right' : 'left';
      await capture(page, `${side}-cleave`);
      await page.waitForFunction(() => window.videoWalk.hero().state === 'idle', undefined, { timeout: 3500 });
      assert.equal(await page.evaluate(() => window.videoWalk.hero().hp), start.hp - 8);
      console.log({ move: 'cleave', facing, damage: damageByMove.cleave, targetCount: contact.targets.length, hpCost: 8 });
    }
  }
  for (const facing of [1, -1]) {
    if (dashGait) {
      await page.evaluate(facing => window.videoWalk.prepare(facing, 246), facing);
      await page.waitForTimeout(280);
      const start = await page.evaluate(() => window.videoWalk.hero());
      await startDash(page, facing === 1 ? 'KeyD' : 'KeyA');
      const stride = await page.waitForFunction(() => {
        const hero = window.videoWalk.hero();
        return hero.frame?.startsWith('dash-') && hero;
      }, undefined, { timeout: 1700 }).then(handle => handle.jsonValue());
      assert.equal(stride.z, 0);
      assert.ok(stride.aligned);
      const end = await page.waitForFunction(() => {
        const hero = window.videoWalk.hero();
        return hero.state === 'idle' && hero.frame?.startsWith('idle-') && hero;
      }, undefined, { timeout: 2500 }).then(handle => handle.jsonValue());
      assert.ok((end.x - start.x) * facing > 115);
      assert.equal(end.targetHp, start.targetHp);
      console.log({ motion: 'dash', facing, travel: (end.x - start.x) * facing });
      await page.waitForTimeout(170);
    }
    if (neutralJump) {
      await page.evaluate(facing => window.videoWalk.prepare(facing, 190), facing);
      await page.waitForTimeout(280);
      const start = await page.evaluate(() => window.videoWalk.hero());
      await page.keyboard.press('KeyK');
      const rise = await page.waitForFunction(() => {
        const hero = window.videoWalk.hero();
        return hero.z > 0 && hero.z < 48 && hero.frame?.startsWith('jump-') && hero;
      }, undefined, { timeout: 2000 }).then(handle => handle.jsonValue());
      const apex = await page.waitForFunction(() => {
        const hero = window.videoWalk.hero();
        return hero.z > 82 && hero.frame?.startsWith('jump-') && hero;
      }, undefined, { timeout: 2000 }).then(handle => handle.jsonValue());
      const descent = await page.waitForFunction(() => {
        const hero = window.videoWalk.hero();
        return hero.vz < 0 && hero.z > 0 && hero.z < 50 && hero.frame?.startsWith('jump-') && hero;
      }, undefined, { timeout: 2000 }).then(handle => handle.jsonValue());
      const landed = await page.waitForFunction(() => {
        const hero = window.videoWalk.hero();
        return hero.z === 0 && hero.frame?.startsWith('land-') && hero;
      }, undefined, { timeout: 2000 }).then(handle => handle.jsonValue());
      for (const pose of [rise, apex, descent, landed]) {
        assert.ok(pose.aligned);
        assert.equal(pose.x, start.x);
      }
      assert.equal(new Set([rise.frame, apex.frame, descent.frame, landed.frame]).size, 4);
      await page.waitForFunction(() => window.videoWalk.hero().frame?.startsWith('idle-'), undefined, { timeout: 2500 });
      console.log({ motion: 'jump', facing, rise: rise.frame, apex: apex.frame, descent: descent.frame, land: landed.frame });
      await page.waitForTimeout(170);
    }
  }
  for (const facing of [1, -1]) {
    const side = facing === 1 ? 'right' : 'left';
    if (hitReaction) {
      const hp = await page.evaluate(facing => window.videoWalk.prepareReaction(facing, 'hit'), facing);
      const tell = await page.waitForFunction(frame => {
        const soldier = window.videoWalk.soldier();
        return soldier.frame === frame && soldier;
      }, swordClip.startup.at(-1).frame, { timeout: 3500 }).then(handle => handle.jsonValue());
      assert.equal(tell.hp, hp + damageByMove.sword);
      assert.equal(tell.flipped, facing < 0);
      assert.ok(tell.aligned && tell.attackTick < swordContact);
      await capture(page, `${side}-enemy-sword-windup`);
      const hit = await page.waitForFunction(() => {
        const hero = window.videoWalk.hero();
        return hero.state === 'hit' && hero.frame?.startsWith('hit-') &&
          { hero, soldier: window.videoWalk.soldier() };
      }, undefined, { timeout: 3500 }).then(handle => handle.jsonValue());
      assert.equal(hit.hero.hp, hp);
      assert.ok(hit.hero.aligned);
      assert.equal(hit.soldier.frame, swordClip.active[0].frame);
      assert.equal(hit.soldier.attackTick, swordContact);
      assert.ok(hit.soldier.aligned && hit.soldier.freeze > 0);
      await capture(page, `${side}-hero-hit`);
      const recovery = await page.waitForFunction(frames => {
        const soldier = window.videoWalk.soldier();
        return frames.includes(soldier.frame) && soldier;
      }, swordClip.recover.map(pose => pose.frame), { timeout: 2500 }).then(handle => handle.jsonValue());
      assert.equal(recovery.hp, hp);
      assert.ok(recovery.aligned);
      await capture(page, `${side}-enemy-sword-recovery`);
      await page.waitForFunction(() => window.videoWalk.hero().frame?.startsWith('idle-'), undefined, { timeout: 2500 });
      await page.waitForFunction(() => window.videoWalk.soldier().state !== 'attack', undefined, { timeout: 2500 });
      console.log({ move: 'sword', facing: -facing, tick: hit.soldier.attackTick, damage: tell.hp - recovery.hp,
        frames: [tell.frame, hit.soldier.frame, recovery.frame] });
    }
    if (wakeReaction) {
      const hp = await page.evaluate(facing => window.videoWalk.prepareReaction(facing, 'knockdown'), facing);
      const tell = await page.waitForFunction(frame => {
        const brute = window.videoWalk.soldier();
        return brute.frame === frame && brute;
      }, bruteClip.startup.at(-2).frame, { timeout: 3500 }).then(handle => handle.jsonValue());
      assert.equal(tell.hp, hp + damageByMove.smash);
      assert.equal(tell.flipped, facing < 0);
      assert.ok(tell.aligned && tell.attackTick < bruteContact);
      const [strike] = await Promise.all([
        page.waitForFunction(frame => {
          const brute = window.videoWalk.soldier();
          const hero = window.videoWalk.hero();
          return hero.state === 'down' && brute.frame === frame && brute;
        }, bruteClip.active[0].frame, { timeout: 3500 }),
        capture(page, `brute-${side}-windup`),
      ]);
      const impact = await strike.jsonValue();
      assert.equal(impact.attackTick, bruteContact);
      assert.equal(impact.hp, hp);
      assert.ok(impact.freeze > 0 && impact.aligned);
      await capture(page, `brute-${side}-impact`);
      console.log({ move: 'smash', facing: -facing, tick: impact.attackTick, damage: tell.hp - impact.hp });
      const ground = await page.waitForFunction(frame => {
        const hero = window.videoWalk.hero();
        return hero.state === 'down' && hero.frame === frame && hero;
      }, downPose, { timeout: 4000 }).then(handle => handle.jsonValue());
      assert.equal(ground.hp, hp);
      assert.ok(ground.aligned);
      await capture(page, `${side}-hero-down`);
      const wake = await page.waitForFunction(() => {
        const hero = window.videoWalk.hero();
        return hero.state === 'wake' && hero.stateTick >= 5 && hero.frame?.startsWith('wake-') && hero;
      }, undefined, { timeout: 2500 }).then(handle => handle.jsonValue());
      assert.equal(wake.hp, hp);
      assert.ok(wake.aligned && wake.protection > 0);
      await capture(page, `${side}-hero-wake`);
      await page.waitForFunction(() => window.videoWalk.hero().frame?.startsWith('idle-'), undefined, { timeout: 2500 });

      await page.evaluate(facing => window.videoWalk.prepareReaction(facing, 'defeat'), facing);
      const fall = await page.waitForFunction(() => {
        const hero = window.videoWalk.hero();
        return hero.state === 'dead' && hero.frame?.startsWith('down-') && hero;
      }, undefined, { timeout: 3500 }).then(handle => handle.jsonValue());
      const fallen = await page.waitForFunction(frame => {
        const hero = window.videoWalk.hero();
        return hero.state === 'dead' && hero.frame === frame && hero;
      }, downPose, { timeout: 2500 }).then(handle => handle.jsonValue());
      assert.notEqual(fall.frame, fallen.frame);
      assert.equal(fall.stateTick, fallen.stateTick);
      assert.equal(fallen.hp, 0);
      assert.ok(fallen.aligned);
      await capture(page, `${side}-hero-defeat`);
      await page.getByRole('button', { name: /Continue/i }).waitFor({ timeout: 3500 });
      assert.equal(await page.evaluate(() => window.videoWalk.hero().frame), downPose);
      console.log({ motion: 'damage reactions', facing, wakeProtection: wake.protection, defeat: [fall.frame, fallen.frame] });
    }
  }
  if (wakeReaction) {
    await page.evaluate(() => window.videoWalk.prepareReaction(-1, 'airborneDefeat'));
    const fall = await page.waitForFunction(() => {
      const hero = window.videoWalk.hero();
      return hero.state === 'dead' && hero.z > 0 && !hero.atDeck && hero;
    }, undefined, { timeout: 2500 }).then(handle => handle.jsonValue());
    const fallen = await page.waitForFunction(frame => {
      const hero = window.videoWalk.hero();
      return hero.frame === frame && hero.atDeck && hero;
    }, downPose, { timeout: 2500 }).then(handle => handle.jsonValue());
    assert.equal(fall.z, fallen.z);
    assert.equal(fall.stateTick, fallen.stateTick);
    console.log({ motion: 'airborne defeat', frozenAltitude: fallen.z, deckContact: fallen.atDeck });
  }
  const afterDamage = await page.evaluate(() => window.videoWalk.prepareReaction(1, 'hit'));
  await page.waitForFunction(() => window.videoWalk.soldier().state === 'attack', undefined, { timeout: 2500 });
  await page.keyboard.down('KeyS');
  try {
    await page.waitForFunction(() => window.videoWalk.soldier().depth > 32, undefined, { timeout: 2000 });
  } finally {
    await page.keyboard.up('KeyS');
  }
  const avoided = await page.waitForFunction(frames => {
    const soldier = window.videoWalk.soldier();
    return frames.includes(soldier.frame) && soldier;
  }, swordClip.recover.map(pose => pose.frame), { timeout: 2500 }).then(handle => handle.jsonValue());
  assert.equal(avoided.hp, afterDamage + damageByMove.sword);
  console.log({ move: 'sword', sidestep: avoided.depth, damage: afterDamage + damageByMove.sword - avoided.hp });

  const thrustRecovery = spearClip.recover.map(pose => pose.frame);
  for (const facing of [1, -1]) {
    const side = facing === 1 ? 'left' : 'right';
    const hp = await page.evaluate(facing => window.videoWalk.prepareThrust(facing), facing);
    const aimed = await page.waitForFunction(frame => {
      const spearman = window.videoWalk.soldier();
      return spearman.frame === frame && spearman;
    }, spearClip.startup.at(-1).frame, { timeout: 3500 }).then(handle => handle.jsonValue());
    assert.equal(aimed.hp, hp);
    assert.equal(aimed.flipped, facing < 0);
    assert.ok(aimed.aligned && aimed.attackTick < spearContact);
    const [contactHandle] = await Promise.all([
      page.waitForFunction(frame => {
        const spearman = window.videoWalk.soldier();
        return spearman.frame === frame && spearman.freeze > 0 && spearman;
      }, spearClip.active[0].frame, { timeout: 3500 }),
      capture(page, `spearman-${side}-windup`),
    ]);
    const contact = await contactHandle.jsonValue();
    assert.equal(contact.attackTick, spearContact);
    assert.equal(contact.hp, hp - damageByMove.thrust);
    assert.ok(contact.aligned);
    await capture(page, `spearman-${side}-contact`);
    const recovering = await page.waitForFunction(frames => {
      const spearman = window.videoWalk.soldier();
      return frames.includes(spearman.frame) && spearman;
    }, thrustRecovery, { timeout: 2500 }).then(handle => handle.jsonValue());
    assert.equal(recovering.hp, contact.hp);
    assert.ok(recovering.aligned);
    await capture(page, `spearman-${side}-recovery`);
    await page.waitForFunction(() => window.videoWalk.soldier().state !== 'attack', undefined, { timeout: 2500 });
    console.log({ move: 'thrust', facing: -facing, tick: contact.attackTick, damage: hp - contact.hp,
      frames: [aimed.frame, contact.frame, recovering.frame] });
  }

  const safeHp = await page.evaluate(() => window.videoWalk.prepareThrust(1));
  await page.waitForFunction(() => window.videoWalk.soldier().state === 'attack', undefined, { timeout: 2500 });
  await page.keyboard.down('KeyS');
  try {
    await page.waitForFunction(() => window.videoWalk.soldier().depth > 21, undefined, { timeout: 2000 });
  } finally {
    await page.keyboard.up('KeyS');
  }
  await page.keyboard.down('KeyD');
  try {
    await page.waitForFunction(() => window.videoWalk.soldier().distance <= 108, undefined, { timeout: 2000 });
  } finally {
    await page.keyboard.up('KeyD');
  }
  const missed = await page.waitForFunction(frames => {
    const spearman = window.videoWalk.soldier();
    return frames.includes(spearman.frame) && spearman;
  }, thrustRecovery, { timeout: 2500 }).then(handle => handle.jsonValue());
  assert.ok(missed.depth > 21 && missed.depth <= 30);
  assert.equal(missed.hp, safeHp);
  await capture(page, 'spearman-sidestep');
  await page.keyboard.press('KeyJ');
  const counter = await page.waitForFunction(hp => {
    const spearman = window.videoWalk.soldier();
    return spearman.targetHp === hp && spearman.state === 'hit' && spearman;
  }, missed.targetHp - damageByMove.jab, { timeout: 2500 }).then(handle => handle.jsonValue());
  assert.ok(counter.attackTick >= missed.attackTick && counter.attackTick < thrustEnd);
  await capture(page, 'spearman-punish');
  console.log({ move: 'thrust', sidestep: missed.depth, damage: safeHp - missed.hp, punishTick: counter.attackTick,
    punishDamage: damageByMove.jab });

  const outOfReachHp = await page.evaluate(() => window.videoWalk.prepareThrust(1));
  await page.waitForFunction(() => window.videoWalk.soldier().state === 'attack', undefined, { timeout: 2500 });
  await page.keyboard.down('KeyA');
  try {
    await page.waitForFunction(() => window.videoWalk.soldier().distance > 148, undefined, { timeout: 2000 });
  } finally {
    await page.keyboard.up('KeyA');
  }
  const outOfReach = await page.waitForFunction(frames => {
    const spearman = window.videoWalk.soldier();
    return frames.includes(spearman.frame) && spearman;
  }, thrustRecovery, { timeout: 2500 }).then(handle => handle.jsonValue());
  assert.equal(outOfReach.hp, outOfReachHp);
  assert.equal(outOfReach.depth, 0);
  console.log({ move: 'thrust', distance: outOfReach.distance, damage: outOfReachHp - outOfReach.hp });

  for (const facing of [1, -1]) {
    const side = facing === 1 ? 'left' : 'right';
    const hp = await page.evaluate(facing => window.videoWalk.prepareArcher(facing), facing);
    const aimed = await page.waitForFunction(frame => {
      const archer = window.videoWalk.soldier();
      return archer.frame === frame && archer;
    }, archerClip.startup.at(-1).frame, { timeout: 3500 }).then(handle => handle.jsonValue());
    assert.equal(aimed.hp, hp);
    assert.equal(aimed.flipped, facing < 0);
    assert.ok(aimed.aligned && aimed.attackTick < archerContact);
    assert.equal(await page.evaluate(() => window.videoWalk.archerShot().arrowCount), 0);
    await capture(page, `archer-${side}-drawn`);
    const launched = await page.waitForFunction(() => window.videoWalk.archerShot().release,
      undefined, { timeout: 3500 }).then(handle => handle.jsonValue());
    assert.equal(launched.attackTick, archerContact);
    assert.equal(launched.frame, archerClip.active[0].frame);
    assert.equal(Math.sign(launched.speed), -facing);
    assert.equal(launched.shotLane, launched.aimedLane);
    assert.ok(Math.abs(launched.point.x - launched.expectedX) < 1);
    assert.ok(Math.abs(launched.point.y - launched.expectedY) < 1);
    await capture(page, `archer-${side}-release`);
    const hitHp = await page.waitForFunction(hp => {
      const hero = window.videoWalk.hero();
      return hero.hp < hp && hero.hp;
    }, hp, { timeout: 2500 }).then(handle => handle.jsonValue());
    assert.equal(hitHp, hp - 10);
    await page.waitForFunction(() => window.videoWalk.soldier().state !== 'attack', undefined, { timeout: 2500 });
    assert.equal(await page.evaluate(() => window.videoWalk.archerShot().arrowCount), 1);
    await capture(page, `archer-${side}-ready`);
    console.log({ move: 'aim', facing: -facing, release: launched.frame, tick: launched.attackTick,
      bowGap: [launched.point.x - launched.expectedX, launched.point.y - launched.expectedY], damage: hp - hitHp });
  }

  for (const depthDirection of [1, -1]) {
    const archerMissHp = await page.evaluate(() => window.videoWalk.prepareArcher(1));
    await page.waitForFunction(() => window.videoWalk.soldier().state === 'attack', undefined, { timeout: 2500 });
    const key = depthDirection === 1 ? 'KeyS' : 'KeyW';
    await page.keyboard.down(key);
    try {
      await page.waitForFunction(direction => window.videoWalk.soldier().depth * direction > 24,
        depthDirection, { timeout: 2000 });
    } finally {
      await page.keyboard.up(key);
    }
    const miss = await page.waitForFunction(() => {
      const shot = window.videoWalk.archerShot();
      return shot.arrowDepth !== undefined && shot.arrows.some(arrow => arrow.x < shot.heroX - 25) &&
        { archer: window.videoWalk.soldier(), arrowDepth: shot.arrowDepth, heroDepth: shot.heroDepth };
    }, undefined, { timeout: 3500 }).then(handle => handle.jsonValue());
    assert.equal(miss.archer.hp, archerMissHp);
    assert.equal(Math.sign(miss.heroDepth - miss.arrowDepth), depthDirection);
    await capture(page, depthDirection === 1 ? 'archer-miss-foreground' : 'archer-miss-background');
    console.log({ move: 'aim', sidestep: miss.archer.depth, damage: archerMissHp - miss.archer.hp, depthSorted: true });
  }

  const beforeInterruptHp = await page.evaluate(() => window.videoWalk.prepareArcher(1, 160));
  const started = await page.waitForFunction(() => window.videoWalk.soldier().state === 'attack' &&
    window.videoWalk.archerShot().tick, undefined, { timeout: 2500 }).then(handle => handle.jsonValue());
  await page.keyboard.down('KeyD');
  try {
    await page.waitForFunction(() => window.videoWalk.soldier().distance <= 111, undefined, { timeout: 2000 });
  } finally {
    await page.keyboard.up('KeyD');
  }
  const beforeJab = await page.evaluate(() => window.videoWalk.soldier().targetHp);
  await page.keyboard.press('KeyJ');
  await page.waitForFunction(hp => window.videoWalk.soldier().targetHp === hp,
    beforeJab - damageByMove.jab, { timeout: 2500 });
  await page.waitForFunction(tick => window.videoWalk.archerShot().tick > tick,
    started + archerContact, { timeout: 2500 });
  assert.equal(await page.evaluate(() => window.videoWalk.archerShot().arrowCount), 0);
  assert.equal(await page.evaluate(() => window.videoWalk.hero().hp), beforeInterruptHp);
  console.log({ move: 'aim', interrupted: true, arrowCount: 0 });

  await page.evaluate(() => window.videoWalk.prepareBrute(1, 33));
  const armored = await page.waitForFunction(() => {
    const brute = window.videoWalk.soldier();
    return brute.state === 'attack' && brute.attackTick >= 8 && brute;
  }, undefined, { timeout: 2500 }).then(handle => handle.jsonValue());
  await page.keyboard.press('KeyJ');
  const denied = await page.waitForFunction(() => window.videoWalk.bruteBlocks().grab,
    undefined, { timeout: 2500 }).then(handle => handle.jsonValue());
  await capture(page, 'brute-resists-grab');
  const clang = await page.waitForFunction(() => window.videoWalk.bruteBlocks().jab,
    undefined, { timeout: 2500 }).then(handle => handle.jsonValue());
  assert.equal(denied.hp, armored.targetHp);
  assert.equal(clang.hp, armored.targetHp);
  assert.equal(clang.state, 'attack');
  assert.ok(clang.tick < bruteContact && denied.visible && clang.visible);
  assert.notEqual(await page.evaluate(() => window.videoWalk.hero().state), 'hold');
  await capture(page, 'brute-blocks-jab');
  console.log({ move: 'smash', grabResisted: true, armoredJabTick: clang.tick, damage: armored.targetHp - clang.hp });

  const beforeSmash = await page.evaluate(() => window.videoWalk.prepareBrute(1));
  await page.waitForFunction(() => window.videoWalk.soldier().state === 'attack', undefined, { timeout: 2500 });
  await page.keyboard.down('KeyS');
  try {
    await page.waitForFunction(() => window.videoWalk.soldier().depth > 46, undefined, { timeout: 2000 });
  } finally {
    await page.keyboard.up('KeyS');
  }
  const exposed = await page.waitForFunction(frames => {
    const brute = window.videoWalk.soldier();
    return frames.includes(brute.frame) && brute;
  }, bruteClip.recover.map(pose => pose.frame), { timeout: 2500 }).then(handle => handle.jsonValue());
  assert.equal(exposed.hp, beforeSmash);
  await capture(page, 'brute-missed-smash');
  await page.keyboard.down('KeyW');
  try {
    await page.waitForFunction(() => window.videoWalk.soldier().depth <= 24, undefined, { timeout: 2000 });
  } finally {
    await page.keyboard.up('KeyW');
  }
  await page.keyboard.press('KeyJ');
  const punished = await page.waitForFunction(hp => {
    const brute = window.videoWalk.soldier();
    return brute.state === 'hit' && brute.targetHp === hp && brute;
  }, exposed.targetHp - damageByMove.jab, { timeout: 2500 }).then(handle => handle.jsonValue());
  assert.equal(punished.hp, beforeSmash);
  assert.ok(punished.attackTick >= exposed.attackTick && punished.attackTick < smashEnd);
  await capture(page, 'brute-punish');
  console.log({ move: 'smash', sidestep: exposed.depth, damage: beforeSmash - exposed.hp,
    punishTick: punished.attackTick, punishDamage: damageByMove.jab });

  const motion = await page.evaluate(() => window.videoWalk.finish());
  assert.equal(motion.swordSource.sha256, swordAtlas.meta.source.sword.sha256);
  assert.equal(motion.spearSource.sha256, spearAtlas.meta.source.thrust.sha256);
  assert.equal(motion.archerSource.sha256, archerAtlas.meta.source.aim.sha256);
  assert.equal(motion.bruteSource.sha256, bruteAtlas.meta.source.smash.sha256);
  assert.equal(motion.sources.walk.sha256, atlas.meta.source.walk.sha256);
  for (const name of ['dash', 'jump', 'land', 'hit', 'down', 'wake']) {
    if (atlas.meta.source[name]) assert.equal(motion.sources[name].sha256, atlas.meta.source[name].sha256);
  }
  for (const move of Object.keys(clips)) {
    assert.equal(motion.sources[move].sha256, atlas.meta.source[move].sha256);
  }
  for (const names of [motion.right, motion.left]) {
    assert.ok(names.some(name => name.startsWith('idle-')));
    assert.ok(names.filter(name => name.startsWith('walk-')).length >= 10);
    if (dashGait) assert.ok(names.filter(name => name.startsWith('dash-')).length >= 5);
    if (neutralJump) assert.ok(names.filter(name => name.startsWith('jump-')).length >= 4);
    if (hitReaction) assert.ok(names.filter(name => name.startsWith('hit-')).length >= 2);
    if (wakeReaction) assert.ok(names.filter(name => name.startsWith('wake-')).length >= 2);
    for (const move of keyboardMoves) {
      assert.ok(names.includes(clips[move]?.active[0].frame ?? move + '-contact'));
    }
  }
  await writeFile('art/raw/video-walk-in-game.webm', Buffer.from(motion.file, 'base64'));

  await page.evaluate(async () => {
    const entry = document.querySelector('script[type="module"][src*="/src/main.ts"]');
    const { game } = await import(entry.src);
    const { MOVES } = await import(new URL('./core/combat.ts', entry.src).href);
    const scene = game.scene.getScene('fleet');
    scene.sys.sceneUpdate = () => undefined;
    scene.audio.mute(true);
    let run;
    let target;
    let facing;

    const step = input => {
      scene.buffer.read = () => ({ x: 0, y: 0, j: false, k: false, ...input });
      scene.tick(run);
      draw();
    };
    const draw = () => {
      scene.view.state(run, 16);
      scene.ui.hud(run);
    };
    const until = (condition) => {
      for (let i = 0; i < 128 && !condition(); i++) step();
      if (!condition()) throw new Error(`Did not reach requested pose for ${target.role} from ${target.state}`);
    };
    const targetPose = () => {
      const image = scene.view.sprites.get(target.id);
      return {
        frame: image.frame.name, state: target.state, stateTick: target.stateTick, hp: target.hp,
        protection: target.invulnerable, height: target.z,
        aligned: image.x === target.x + scene.view.slide * 1.3 && image.y === target.y - target.z && image.angle === 0,
      };
    };

    window.setupPoseReview = direction => {
      scene.start(undefined, true);
      run = scene.run;
      run.section = direction === 1 ? 0 : 5;
      target = run.combat.enemies[0];
      target.x = direction === 1 ? 845 : 500;
      target.y = 540;
      const hero = run.combat.hero;
      hero.x = target.x - direction * 99;
      hero.y = target.y;
      hero.facing = direction;
      draw();
    };
    window.sampleIdleGuard = () => {
      const { hero } = run.combat;
      const frames = new Set();
      let planted = true;
      for (let i = 0; i < 66; i++) {
        step();
        const sprite = scene.view.sprites.get(hero.id);
        planted &&= hero.state === 'idle' && sprite.x === hero.x && sprite.y === hero.y && sprite.angle === 0;
        frames.add(sprite.frame.name);
      }
      return { frames: [...frames], planted, flipped: scene.view.sprites.get(hero.id).flipX };
    };

    window.sampleStrike = ({ move, tick, queue, freeze }) => {
      const hero = run.combat.hero;
      if (queue) step({ j: true });
      for (let i = 0; i < 100 && (hero.move !== move || hero.attackTick < tick); i++) step();
      if (freeze) step();
      if (hero.move !== move || hero.attackTick !== tick) throw new Error(`Could not reach ${move} tick ${tick}`);
      const sprite = scene.view.sprites.get(hero.id);
      const hitHeight = scene.view.bursts.findLast(burst => burst.kind === 'hit')?.height;
      return {
        frame: sprite.frame.name, hp: target.hp, targetState: target.state, timing: MOVES[move], pivotX: sprite.originX,
        grounded: sprite.x === hero.x && sprite.y === hero.y, facing: sprite.flipX ? -1 : 1,
        hitHeight: hitHeight === undefined ? undefined : hitHeight / sprite.scaleY,
      };
    };

    window.setupGrappleReview = ({ direction, role, targetHp }) => {
      scene.start(undefined, true);
      facing = direction;
      run = scene.run;
      run.section = direction === 1 ? 0 : 5;
      run.props = [];
      const hero = run.combat.hero;
      hero.x = direction === 1 ? 720 : 670;
      hero.y = 534;
      hero.facing = direction;
      target = run.combat.enemies[0];
      if (role !== 'sword') {
        run.combat.enemies.length = 0;
        target = run.combat.spawn(role, hero.x + direction * 28, hero.y + 28);
      }
      target.x = hero.x + direction * 28;
      target.y = hero.y + 28;
      target.entered = 1000;
      if (targetHp !== undefined) target.hp = targetHp;
      for (const distance of [155, 222]) {
        run.combat.spawn('sword', hero.x + distance * facing, hero.y + 6).entered = Infinity;
      }
      const startY = target.y;
      step({ y: 1 });
      step({ y: 1 });
      if (target.y >= startY || target.state !== 'walk') throw new Error('A moving target is required');
      draw();
    };

    window.sampleGrapple = phase => {
      const hero = run.combat.hero;
      const priorHp = target.hp;
      const priorX = target.x;
      if (phase === 'grip' || phase === 'pummel') step({ j: true });
      if (phase === 'brace') until(() => hero.stateTick >= 4);
      if (phase === 'settled') until(() => hero.stateTick >= 8);
      if (phase === 'pummel-retract') until(() => hero.cooldown <= 8);
      if (phase === 'release' || phase === 'reverse' || phase === 'direct') {
        until(() => !run.combat.freeze && !hero.cooldown);
        step({ x: phase === 'reverse' ? -facing : facing, j: true });
      }
      const recoveryTick = { 'throw-follow': 2, 'throw-gather': 9, 'guard': 13, 'returned': 17 }[phase];
      if (recoveryTick !== undefined) until(() => hero.stateTick > recoveryTick);
      if (phase === 'timeout') until(() => hero.state !== 'hold');
      if (phase === 'interrupt') run.combat.hurt(hero, 9, 'enemy', 'sword');
      if (phase === 'flight') {
        until(() => target.state === 'thrown' && target.stateTick >= 11);
      }
      if (phase === 'land') until(() => target.state === 'down' || target.state === 'dead');
      if (phase === 'wake') until(() => target.state === 'wake' && target.stateTick >= 3);
      draw();
      const sprite = scene.view.sprites.get(target.id);
      const heroSprite = scene.view.sprites.get(hero.id);
      const release = run.combat.events.find(event => event.type === 'throw');
      let contactGap = null;
      if (hero.grip === target.id || release) {
        const atlas = scene.cache.json.get(target.role + '-timing');
        const pivot = atlas.frames[sprite.frame.name].pivot;
        const collar = atlas.meta.collars[sprite.frame.name];
        const rx = (collar.x - pivot.x) * sprite.displayWidth * (sprite.flipX ? -1 : 1);
        const ry = (collar.y - pivot.y) * sprite.displayHeight;
        const cx = sprite.x + Math.cos(sprite.rotation) * rx - Math.sin(sprite.rotation) * ry;
        const cy = sprite.y + Math.sin(sprite.rotation) * rx + Math.cos(sprite.rotation) * ry;
        const point = scene.cache.json.get('motion-timing').meta.gripPoints[heroSprite.frame.name];
        const hx = heroSprite.x + point.x * hero.facing * heroSprite.scaleX;
        const hy = heroSprite.y + point.y * heroSprite.scaleY;
        contactGap = Math.hypot(cx - hx, cy - hy);
      }
      const planted = heroSprite.x === hero.x + scene.view.slide * 1.3 && heroSprite.y === hero.y && heroSprite.angle === 0;
      return { ...targetPose(), phase, heroFrame: heroSprite.frame.name, heroState: hero.state,
        facing: hero.facing, planted, attached: hero.grip === target.id,
        damage: priorHp - target.hp, contactGap, releaseAtRoot: release?.x === target.x && release?.y === target.y,
        forwardDistance: (target.x - priorX) * facing, lineBreaker: run.stats.medals[0] };
    };

    window.setupRegularReview = ({ role, direction }) => {
      scene.start(undefined, true);
      run = scene.run;
      const { combat } = run;
      run.section = ['sword', 'spear', 'archer', 'brute'].indexOf(role);
      run.props = [];
      combat.enemies.length = 0;
      const hero = combat.hero;
      hero.x = direction === 1 ? 410 : 870;
      hero.facing = direction;
      target = combat.spawn(role, hero.x + direction * (role === 'archer' ? 140 : 191), hero.y);
      target.entered = 1000;
      draw();
    };
    window.sampleRegular = phase => {
      const { hero } = run.combat;
      const frames = [];
      if (phase === 'walk') {
        for (let i = 0; i < 28; i++) {
          step();
          const pose = targetPose();
          if (pose.state === 'walk' && pose.aligned) frames.push(pose.frame);
        }
      } else if (phase === 'hit') {
        target.x = hero.x + hero.facing * 93;
        target.entered = Infinity;
        step({ j: true });
        until(() => target.state === 'hit');
      } else if (phase === 'down') {
        until(() => hero.state === 'idle' && target.state === 'idle');
        step({ j: true, k: true });
        until(() => target.state === 'down' && target.stateTick >= 6);
      } else if (phase === 'wake') {
        until(() => target.state === 'wake' && target.stateTick >= 3);
      } else if (phase === 'dead') {
        until(() => hero.state === 'idle' && target.state === 'idle' && target.invulnerable === 0);
        target.hp = MOVES.jab.damage;
        target.x = hero.x + hero.facing * 93;
        step({ j: true });
        until(() => target.state === 'dead' && target.stateTick >= 5);
      }
      return { ...targetPose(), walkFrames: [...new Set(frames)] };
    };
  });

  for (const facing of [1, -1]) {
    await page.evaluate(direction => window.setupPoseReview(direction), facing);
    const side = facing === 1 ? 'right' : 'left';
    let hp = 240;
    for (const move of moves) {
      const startup = atlas.meta.markers[move];
      const clip = clips[move];
      const windup = await page.evaluate(input => window.sampleStrike(input), { move, tick: startup - 1, queue: true });
      assert.equal(windup.hp, hp, `${move} damaged the target during startup`);
      if (clip) {
        assert.equal(windup.frame, clip.startup.at(-1).frame);
        await capture(page, `${side}-${move}-windup`);
      } else {
        assert.match(windup.frame, /^idle-/);
      }
      const sample = await page.evaluate(input => window.sampleStrike(input), { move, tick: startup });
      hp -= sample.timing.damage;
      assert.equal(sample.frame, clip?.active[0].frame ?? move + '-contact');
      assert.equal(sample.hp, hp);
      if (move === 'heavy') assert.equal(sample.targetState, 'down');
      assert.equal(sample.facing, facing);
      assert.equal(sample.pivotX, atlas.frames[sample.frame].pivot.x);
      assert.ok(sample.grounded);
      await capture(page, `${side}-${move}`);
      if (clip) {
        if (clip.contactHeight !== undefined) assert.equal(Math.round(sample.hitHeight), clip.contactHeight);
        const recovery = startup + sample.timing.active;
        const followThrough = clip.active.at(-1);
        const lastPose = clip.recover.at(-1);
        const phases = [
          { label: 'hit-stop', tick: startup, freeze: true, frame: sample.frame },
          { label: 'follow-through', tick: startup + followThrough.tick, frame: followThrough.frame },
          { label: 'recovery', tick: recovery, frame: clip.recover[0].frame },
          { label: 'retract', tick: recovery + lastPose.tick, frame: lastPose.frame },
        ];
        for (const phase of phases) {
          const pose = await page.evaluate(input => window.sampleStrike(input), { move, ...phase });
          assert.equal(pose.frame, phase.frame);
          assert.equal(pose.hp, hp);
          assert.equal(pose.facing, facing);
          assert.ok(pose.grounded);
          await capture(page, `${side}-${move}-${phase.label}`);
        }
      }
      console.log({ move, frame: sample.frame, tick: startup, damage: sample.timing.damage, facing });
    }
  }

  const expectedFrame = (role, clip, tick) =>
    enemyAtlases[role].meta.reactionClips[clip].findLast(pose => pose.tick <= tick).frame;
  const sampleGrapple = phase => page.evaluate(phase => window.sampleGrapple(phase), phase);
  for (const direction of [1, -1]) {
    const side = direction === 1 ? 'right' : 'left';
    await page.evaluate(direction => window.setupPoseReview(direction), direction);
    const idle = await page.evaluate(() => window.sampleIdleGuard());
    assert.deepEqual(idle.frames, Object.keys(atlas.frames).filter(name => name.startsWith('idle-')));
    assert.ok(idle.planted);
    assert.equal(idle.flipped, direction < 0);
    await capture(page, `guan-${side}-idle-guard`);

    for (const role of Object.keys(enemyAtlases)) {
      await page.evaluate(args => window.setupRegularReview(args), { direction, role });
      const walking = await page.evaluate(() => window.sampleRegular('walk'));
      assert.equal(walking.walkFrames.length, enemyAtlases[role].meta.reactionClips.walk.length);
      await capture(page, `${role}-${side}-walk`);
      const hit = await page.evaluate(() => window.sampleRegular('hit'));
      assert.ok(hit.aligned);
      assert.equal(hit.frame, expectedFrame(role, 'hit', hit.stateTick));
      await capture(page, `${role}-${side}-recoil`);
      if (role === 'brute') {
        for (const phase of ['down', 'wake', 'dead']) {
          const pose = await page.evaluate(phase => window.sampleRegular(phase), phase);
          assert.equal(pose.state, phase);
          assert.equal(pose.frame, expectedFrame(role, phase, pose.stateTick));
          assert.ok(pose.aligned);
          if (phase === 'wake') assert.ok(pose.protection > 0);
          await capture(page, `brute-${side}-${phase}`);
        }
        continue;
      }
      await page.evaluate(args => window.setupGrappleReview(args), { direction, role });
      const grab = [];
      for (const phase of ['grip', 'brace', 'settled', 'pummel', 'pummel-retract', 'release', 'throw-follow', 'throw-gather',
        'flight', 'guard', 'returned', 'land', 'wake']) {
        const sample = await sampleGrapple(phase);
        const clip = phase === 'pummel' ? 'pummel' : sample.state;
        assert.equal(sample.frame, expectedFrame(role, clip, sample.stateTick));
        const heroPose = {
          grip: grappleClips.hold.frames[0].frame, brace: grappleClips.hold.frames[1].frame,
          settled: grappleClips.hold.frames[2].frame, pummel: grappleClips.pummel.frames[0].frame,
          'pummel-retract': grappleClips.pummel.frames[1].frame, release: 'throw-release',
          'throw-follow': 'throw-follow', 'throw-gather': 'throw-gather', guard: 'grapple-ready',
        }[phase];
        if (heroPose) assert.equal(sample.heroFrame, heroPose);
        if (phase === 'returned') assert.match(sample.heroFrame, /^idle-/);
        if (['grip', 'brace', 'settled', 'pummel', 'pummel-retract'].includes(phase)) {
          assert.ok(sample.state === 'grabbed' && sample.attached);
        }
        assert.ok(sample.planted);
        if (phase === 'pummel') assert.equal(sample.damage, 8);
        if (phase === 'release') {
          assert.ok(sample.state === 'thrown' && !sample.attached && sample.releaseAtRoot);
        }
        if (sample.contactGap !== null) {
          assert.ok(sample.contactGap < 1);
          grab.push(sample.contactGap);
        }
        if (phase === 'flight') assert.ok(sample.aligned && sample.height > 18);
        if (phase === 'land') assert.ok(sample.state === 'down' && sample.aligned && sample.height === 0 && sample.lineBreaker);
        if (phase === 'wake') assert.ok(sample.state === 'wake' && sample.aligned && sample.protection > 0);
        await capture(page, `${role}-${side}-${phase}`);
      }
      await page.evaluate(args => window.setupGrappleReview(args), { direction, role, targetHp: 9 });
      await page.evaluate(() => window.sampleGrapple('grip'));
      await page.evaluate(() => window.sampleGrapple('release'));
      const fatalFlight = await page.evaluate(() => window.sampleGrapple('flight'));
      assert.ok(fatalFlight.hp === 0 && fatalFlight.state === 'thrown' && fatalFlight.height > 18);
      const fatalLanding = await page.evaluate(() => window.sampleGrapple('land'));
      assert.ok(fatalLanding.state === 'dead' && fatalLanding.aligned && fatalLanding.height === 0);
      assert.equal(fatalLanding.frame, expectedFrame(role, 'dead', fatalLanding.stateTick));
      console.log({ role, direction, walkFrames: walking.walkFrames.length, gripGaps: grab, fatalLanding: fatalLanding.frame });
    }

    const setup = targetHp => page.evaluate(args => window.setupGrappleReview(args), { direction, role: 'sword', targetHp });
    await setup();
    const direct = await sampleGrapple('direct');
    assert.ok(direct.state === 'thrown' && direct.releaseAtRoot && direct.contactGap < 1);
    assert.equal(direct.heroFrame, 'throw-release');
    await setup();
    await sampleGrapple('grip');
    const reversed = await sampleGrapple('reverse');
    assert.ok(reversed.facing === -direction && reversed.releaseAtRoot && reversed.contactGap < 1);
    assert.equal(reversed.heroFrame, 'throw-release');
    await setup(8);
    await sampleGrapple('grip');
    const finished = await sampleGrapple('pummel');
    assert.ok(finished.hp === 0 && !finished.attached && finished.heroState === 'idle');
    assert.equal(finished.heroFrame, grappleClips.finishPummel.frames[0].frame);
    await setup();
    await sampleGrapple('grip');
    const timeout = await sampleGrapple('timeout');
    assert.ok(!timeout.attached && timeout.heroState === 'idle');
    assert.equal(timeout.heroFrame, grappleClips.release.frames[0].frame);
    await setup();
    await sampleGrapple('grip');
    const interrupted = await sampleGrapple('interrupt');
    assert.ok(!interrupted.attached && interrupted.heroState === 'hit');
    assert.match(interrupted.heroFrame, /^hit-/);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
