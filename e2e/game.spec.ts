import { expect, test } from '@playwright/test';

test('production title, keyboard fight, pause, restart, and audio preference', async ({ page }, info) => {
  const errors: string[] = [];
  const requests: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('request', request => requests.push(request.url()));
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Start Game' })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: info.outputPath('title.png') });
  await page.getByRole('button', { name: 'Sound on' }).click();
  await expect(page.getByRole('button', { name: 'Sound off' })).toBeVisible();
  await page.getByRole('button', { name: 'Start Game' }).click();
  await expect(page.getByRole('heading', { name: 'Controls' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-hud=location]')).toHaveText('Prow');
  await expect(page.locator('[data-hud=intro]')).toBeHidden();
  await page.screenshot({ path: info.outputPath('prow.png') });
  const position = () => page.locator('.deck-tip').evaluate(el => Number((el as HTMLElement).dataset.position));
  await page.keyboard.down('KeyD');
  try {
    await expect.poll(position, { intervals: [16] }).toBeGreaterThanOrEqual(420);
  } finally {
    await page.keyboard.up('KeyD');
  }
  for (let strike = 0; strike < 30; strike++) {
    if (await page.locator('[data-hud=score]').textContent() !== '000000') break;
    await page.keyboard.press('KeyJ');
    await page.waitForTimeout(176);
  }
  await expect(page.locator('[data-hud=score]')).not.toHaveText('000000');
  await page.screenshot({ path: info.outputPath('first-fight.png') });
  await page.keyboard.press('KeyP');
  await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-hud=location]')).toHaveText('Prow');
  await page.keyboard.press('KeyP');
  await page.getByRole('button', { name: 'Restart Run' }).click();
  await expect(page.locator('[data-hud=score]')).toHaveText('000000');
  await expect(page.locator('[data-hud=health]')).toHaveText('120 / 120');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Sound off' })).toBeVisible();
  expect(errors).toEqual([]);
  expect(requests.filter(url => /^https?:/.test(url) && !url.startsWith('http://127.0.0.1:4173/'))).toEqual([]);
});

test('motion test is keyboard-playable and clears held input on focus loss', async ({ page }, info) => {
  await page.goto('/?practice');
  await page.getByRole('button', { name: 'Start Game' }).click();
  await page.getByRole('button', { name: 'Motion Test' }).click();
  await expect(page.locator('.deck-tip')).toContainText('Motion test');
  await page.screenshot({ path: info.outputPath('motion-idle.png') });
  await page.keyboard.down('KeyD');
  await expect.poll(async () => Number(await page.locator('[data-position]').getAttribute('data-position')), { intervals: [16] }).toBeGreaterThan(404);
  const walk = page.screenshot({ path: info.outputPath('motion-walk.png') });
  await expect.poll(async () => Number(await page.locator('[data-position]').getAttribute('data-position')), { intervals: [16] }).toBeGreaterThan(512);
  await page.keyboard.up('KeyD');
  await walk;
  const position = Number(await page.locator('[data-position]').getAttribute('data-position'));
  if (position > 554) {
    await page.keyboard.down('KeyA');
    await expect.poll(async () => Number(await page.locator('[data-position]').getAttribute('data-position')), { intervals: [16] }).toBeLessThan(529);
    await page.keyboard.up('KeyA');
    await page.keyboard.press('KeyD', { delay: 39 });
  }
  await page.keyboard.press('KeyJ');
  await expect(page.locator('[data-hud=target]')).toHaveText('Sword Soldier');
  await page.screenshot({ path: info.outputPath('motion-contact.png') });
  await page.waitForTimeout(450);
  await page.screenshot({ path: info.outputPath('motion-return.png') });
  await page.keyboard.down('KeyA');
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible();
  await page.keyboard.up('KeyA');
  await page.getByRole('button', { name: 'Resume' }).click();
  await expect(page.locator('.deck-tip')).toBeVisible();
});

test('defeat offers Continue and restores the opening encounter', async ({ page }, info) => {
  test.skip(info.project.name !== 'Chrome', 'The long defeat path runs once.');
  test.setTimeout(55_000);
  await page.goto('/');
  await page.getByRole('button', { name: 'Start Game' }).click();
  await page.getByRole('button', { name: 'Play Arcade' }).click();
  await expect(page.getByRole('heading', { name: 'Guan Yu has fallen' })).toBeVisible({ timeout: 40_000 });
  await page.screenshot({ path: info.outputPath('defeat.png') });
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.locator('[data-hud=location]')).toHaveText('Prow');
  await expect(page.locator('[data-hud=health]')).toHaveText('120 / 120');
  await expect(page.locator('[data-hud=score]')).toHaveText('000000');
});

test('keyboard grab pummels and directional attack throws the target', async ({ page }) => {
  await page.goto('/?practice');
  await page.getByRole('button', { name: 'Start Game' }).click();
  await page.getByRole('button', { name: 'Motion Test' }).click();
  const position = () => page.locator('[data-position]').evaluate(el => Number(el.getAttribute('data-position')));
  const health = () => page.locator('[data-hud=targetHp]').evaluate(el => Number.parseFloat((el as HTMLElement).style.width));
  await page.keyboard.down('KeyD');
  await expect.poll(position, { intervals: [16] }).toBeGreaterThanOrEqual(584);
  await page.keyboard.up('KeyD');
  if (await position() > 608) {
    await page.keyboard.down('KeyA');
    await expect.poll(position, { intervals: [16] }).toBeLessThanOrEqual(588);
    await page.keyboard.up('KeyA');
    await page.keyboard.press('KeyD', { delay: 38 });
  }

  await page.keyboard.press('KeyJ');
  await page.waitForTimeout(190);
  await page.keyboard.press('KeyJ');
  await expect.poll(health, { intervals: [16] }).toBeCloseTo(232 / 240 * 100, 1);
  await page.waitForTimeout(450);
  await page.keyboard.down('KeyD');
  await page.keyboard.press('KeyJ');
  await expect.poll(health, { intervals: [16] }).toBeCloseTo(212 / 240 * 100, 1);
  await page.keyboard.up('KeyD');
});
