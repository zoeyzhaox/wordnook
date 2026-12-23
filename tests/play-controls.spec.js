import {test, expect} from '@playwright/test';

const action = (page, id) => page.locator('[data-action="' + id + '"]');
const game = page => page.evaluate(() => JSON.parse(localStorage.getItem('wordnook-v1')).game);

async function start(page, mode) {
  await page.goto('/');
  await action(page, 'nav:games').click();
  await action(page, 'start:' + mode).click();
  await expect(page.locator(mode === 'memory' ? '.memory-board' : '.game-question')).toBeVisible();
}

test('memory arrows move one tab stop and Space flips only the focused card', async ({page}) => {
  await start(page, 'memory');
  const cards = page.locator('.memory-card');
  await expect(cards.nth(0)).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(cards.nth(1)).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(cards.nth(3)).toBeFocused();
  await page.keyboard.press('Space');
  await expect(cards.nth(3)).toBeDisabled();
  await expect(page.locator('.memory-card.flipped')).toHaveCount(1);
  await expect(page.locator('.memory-card[tabindex="0"]:enabled')).toHaveCount(1);
  await expect(page.locator('.memory-card:enabled:focus')).toHaveCount(1);
  expect((await game(page)).open).toEqual([3]);
});

test('a mismatch locks the board briefly and turns both cards back automatically', async ({page}) => {
  await page.clock.install();
  await start(page, 'memory');
  const {board} = await game(page);
  const wrong = board.findIndex(c => c.id !== board[0].id && c.side !== board[0].side);
  await action(page, 'memoryFlip:0').click();
  await action(page, 'memoryFlip:' + wrong).click();
  await expect(page.locator('.memory-feedback.again')).toBeVisible();
  await page.clock.fastForward(1000);
  await expect(page.locator('.memory-card:enabled')).toHaveCount(0);
  await page.clock.fastForward(1200);
  await expect(page.locator('.memory-card:enabled')).toHaveCount(4);
  await expect(page.locator('.memory-card.flipped')).toHaveCount(0);
  expect(await game(page)).toMatchObject({open:[], moves:1, score:0, feedback:null});
});

test.describe('small touch screens', () => {
  test.use({viewport:{width:320,height:640}, hasTouch:true});

  test('a correct pair allows an immediate next tap and the old timer cannot close it', async ({page}) => {
    await page.clock.install();
    await start(page, 'memory');
    const {board} = await game(page);
    const match = board.findIndex((c,i) => i !== 0 && c.id === board[0].id);
    const remaining = board.map((c,i) => i).filter(i => i !== 0 && i !== match);
    await action(page,'memoryFlip:0').tap();
    await action(page,'memoryFlip:' + match).tap();
    await expect(page.locator('.memory-feedback.good')).toBeVisible();
    await expect(action(page,'memoryFlip:' + remaining[0])).toBeEnabled();
    await action(page,'memoryFlip:' + remaining[0]).tap();
    await page.clock.fastForward(1300);
    await expect(page.locator('.memory-card.flipped')).toHaveCount(3);
    expect((await game(page)).open).toEqual([remaining[0]]);
    await action(page,'memoryFlip:' + remaining[1]).tap();
    await expect(action(page,'memoryNext')).toBeInViewport({ratio:1});
    const button = await action(page,'memoryNext').boundingBox();
    const bar = await page.locator('nav').boundingBox();
    expect(button.y + button.height).toBeLessThanOrEqual(bar.y);
  });
});

test('spelling preserves the draft on cancelled exit, ignores punctuation and accepts the full word', async ({page}) => {
  await start(page,'phrase');
  const input = page.locator('#spelling');
  for (const value of ['', '---']) {
    await input.fill(value);
    await input.press('Enter');
    await expect(input).toBeFocused();
    expect(await game(page)).toMatchObject({lives:3,index:0,feedback:null});
  }
  const word = await page.evaluate(async () => {
    const {wordsFor} = await import('/src/core.js');
    const state = JSON.parse(localStorage.getItem('wordnook-v1'));
    return wordsFor(state).find(w => w.id === state.game.questions[0].id).word;
  });
  await input.fill('x');
  await expect(page.locator('.letter-mask .gap').first()).toHaveText('x');
  await page.getByRole('button',{name:'结束本局'}).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button',{name:'继续玩'}).click();
  await expect(dialog).toHaveCount(0);
  await expect(input).toHaveValue('x');
  await expect(page.locator('.letter-mask .gap').first()).toHaveText('x');
  await input.fill(word.toUpperCase());
  await input.press('Enter');
  await expect(page.locator('.feedback.good')).toBeVisible();
  expect(await game(page)).toMatchObject({lives:3,score:1});
  await action(page,'nextQuestion').click();
  await expect(input).toHaveValue('');
});

test('arrow keys only move choice focus, Enter submits then advances without a page jump', async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  await start(page,'meaning');
  const choices = page.locator('.game-question .choice');
  await page.keyboard.press('ArrowRight');
  await expect(choices.nth(0)).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(choices.nth(1)).toBeFocused();
  const before = await game(page);
  expect(before.feedback).toBeNull();
  await page.keyboard.press('Enter');
  const next = action(page, 'nextQuestion');
  await expect(next).toBeFocused();
  await expect(next).toBeInViewport({ratio:1});
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  expect((await game(page)).feedback.submitted).toBe(before.questions[0].options[1]);
  await page.keyboard.press('Enter');
  await expect(choices.first()).toBeVisible();
  expect(await game(page)).toMatchObject({index:1,feedback:null});
});

test('game shortcut leaves records alone and the menu shares the study deck',async ({page})=>{
  await page.goto('/?mode=games');
  await expect(page.locator('.game-index .mode-start')).toHaveCount(5);
  await expect(page.locator('.game-question')).toHaveCount(0);
  await page.locator('#deck').selectOption('custom');
  await expect(action(page,'start:memory')).toBeDisabled();
  await expect(page.locator('.no-questions')).toBeVisible();
  await page.locator('#deck').selectOption('ielts');
  await action(page,'nav:today').click();
  await expect(page.locator('#deck')).toHaveValue('ielts');
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('wordnook-v1')).history)).toEqual([]);
});

test('wrong answer can be saved, read and retried from results without losing the original score',async({page})=>{
  await start(page,'meaning');
  const q=(await game(page)).questions[0];
  await action(page,'answer:'+q.options.find(id=>id!==q.id)).click();
  await action(page,'favorite:'+q.id).click();
  await expect(action(page,'favorite:'+q.id)).toHaveAttribute('aria-pressed','true');
  await page.locator('.game-example summary').click();
  await expect(page.locator('.game-example p').first()).toBeVisible();
  await action(page,'nextQuestion').click();
  await expect(page.locator('.game-question .eyebrow')).toContainText('第 2 题');
  await action(page,'endGame').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  expect((await game(page)).index).toBe(1);
  await action(page,'endGame').click();
  await action(page,'confirmEnd').click();
  await expect(page.locator('.mistake-review li')).toHaveCount(1);
  await expect(page.locator('.finish-stamp')).toContainText('0 / 1');
  await action(page,'retryMistakes').click();
  await expect(page.locator('.game-question .eyebrow')).toContainText('第 1 题 / 1');
  expect((await game(page)).questions.map(x=>x.id)).toEqual([q.id]);
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('wordnook-v1')).favorites)).toContain(q.id);
});

test('the menu cursor follows focus, skips disabled games and starts the highlighted one', async ({page})=>{
  await page.goto('/?mode=games');
  const picked = page.locator('.game-index .picked');
  await expect(picked).toHaveAttribute('data-action','start:meaning');
  await page.keyboard.press('ArrowUp');
  await expect(action(page,'start:memory')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(action(page,'start:meaning')).toBeFocused();
  await action(page,'start:fishing').hover();
  await expect(picked).toHaveAttribute('data-action','start:fishing');
  await page.locator('#deck').selectOption('custom');
  await expect(picked).toHaveCount(0);
  await page.locator('#deck').selectOption('toefl');
  await page.locator('.game-index h1').focus();
  await page.keyboard.press('ArrowDown');
  await expect(action(page,'start:phrase')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#spelling')).toBeFocused();
  expect((await game(page)).mode).toBe('phrase');
});

test('the cover loads offline and all five games fit above mobile navigation', async ({page})=>{
  await page.goto('/?mode=games');
  const cover=page.locator('.game-cover img');
  await expect.poll(()=>cover.evaluate(img=>img.naturalWidth)).toBeGreaterThan(0);
  expect(await cover.evaluate(img=>img.src.startsWith('data:image/webp'))).toBe(true);
  for (const [width,height] of [[320,640],[375,667],[390,844],[701,670],[1180,800]]) {
    await page.setViewportSize({width,height});
    const box=await action(page,'start:memory').boundingBox();
    const nav=await page.locator('.sidebar nav').boundingBox();
    expect(box.y+box.height).toBeLessThan(width<=700?nav.y:height);
    expect(await page.evaluate(()=>document.body.scrollWidth)).toBe(width);
  }
});

test('a correct follow-up after a miss has a checkmark while keeping the original answer', async ({page})=>{
  await page.goto('/?mode=games');
  await page.locator('#untimed').check();
  await action(page,'start:flight').click();
  await expect(page.locator('.arcade-target')).toHaveCount(4);
  const q=(await game(page)).questions[0];
  const wrong=q.options.find(id=>id!==q.id);
  await page.locator('.arcade-target').nth(q.options.indexOf(wrong)).click();
  await action(page,'check:'+q.id).click();
  await expect(page.locator('.result-sheet.good .answer-heading')).toContainText('辨义正确');
  await expect(page.locator('.wrong-choice')).toBeVisible();
  expect((await game(page)).feedback.submitted).toBe(wrong);
});
