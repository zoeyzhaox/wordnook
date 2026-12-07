import {test,expect} from '@playwright/test';

const action = (page,id) => page.locator(`[data-action="${id}"]:visible`).first();
const history = page => page.evaluate(() => JSON.parse(localStorage.getItem('wordnook-v1'))?.history || []);

test('today switches the study deck and puts task progress above the queue',async({page})=>{
  await page.setViewportSize({width:375,height:667});
  await page.goto('/');
  await expect(action(page,'nav:today')).toHaveAttribute('aria-current','page');
  const progress=page.getByRole('progressbar',{name:'今日任务进度'});
  await expect(progress).toHaveAttribute('max','10');
  expect((await progress.boundingBox()).y).toBeLessThan((await page.locator('.queue-list').boundingBox()).y);
  await page.getByLabel('切换学习词库').selectOption('ielts');
  await expect(page.locator('.study-lead')).toContainText('雅思');
  await page.getByLabel('切换学习词库').selectOption('custom');
  await expect(action(page,'switchToBuiltIn')).toBeVisible();
  await page.getByLabel('切换学习词库').selectOption('all');
  await action(page,'inspect:adapt').click();
  await expect(page.locator('.word-inspector .word-title h2')).toBeFocused();
  await expect(action(page,'studyWord:adapt')).toBeInViewport();
  await action(page,'studyWord:adapt').click();
  await expect(page.locator('.flashcard h2')).toHaveText('adapt');
});

test('mobile rating controls are visible and keyboard stays with the active card',async({page})=>{
  await page.setViewportSize({width:360,height:640});
  await page.goto('/');
  await action(page,'nav:review').click();
  await action(page,'flip').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#review-rating-label')).toBeFocused();
  for(let i=1;i<=4;i++)await expect(action(page,'rate:'+i)).toBeInViewport({ratio:1});
  await page.keyboard.press('Tab');
  await expect(action(page,'rate:1')).toBeFocused();
  await page.keyboard.press('3');
  await expect(page.locator('.flashcard h2')).toHaveText('adapt');
  await expect(page.locator('.flashcard h2')).toBeFocused();
  await expect(page.locator('.review-notice')).toContainText(/已记录「记得」.*abundant/);
  expect((await history(page)).map(item=>item.id)).toEqual(['abundant']);
});

test('skip preserves the original card and does not create a review record',async({page})=>{
  await page.goto('/');
  await action(page,'nav:review').click();
  await action(page,'skipReview').click();
  await expect(page.locator('.flashcard h2')).toHaveText('adapt');
  await expect(page.locator('.review-notice')).toContainText('已跳过 abundant');
  await expect(page.locator('.page-head .pill')).toHaveText('待学 10 词');
  expect(await history(page)).toHaveLength(0);
  await action(page,'flip').click();
  await action(page,'rate:4').click();
  await expect(page.locator('.flashcard h2')).toHaveText('abundant');
  expect((await history(page)).map(item=>item.id)).toEqual(['adapt']);
});

test('dictionary exposes live counts, review status and a direct path to a queued word',async({page})=>{
  await page.goto('/');
  await action(page,'nav:library').click();
  await page.getByRole('searchbox').fill('allocate');
  await expect(page.locator('#library-summary')).toContainText('找到 1 个词');
  await page.getByLabel('复习状态',{exact:true}).selectOption('due');
  await expect(page.locator('#library-summary')).toContainText('找到 0 个词');
  await action(page,'clearLibraryFilters').click();
  await page.getByRole('searchbox').fill('allocate');
  await page.getByLabel('复习状态',{exact:true}).selectOption('new');
  await page.locator('.word-row').click();
  await page.getByRole('dialog').getByRole('button',{name:'练这个词'}).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('.flashcard h2')).toHaveText('allocate');
  await action(page,'flip').click();
  await action(page,'rate:4').click();
  await action(page,'nav:library').click();
  await expect(page.locator('#library-summary')).toContainText('找到 0 个词');
  await page.getByLabel('复习状态',{exact:true}).selectOption('scheduled');
  await expect(page.locator('#library-summary')).toContainText('找到 1 个词');
  await page.locator('.word-row').click();
  await expect(page.getByRole('dialog')).toContainText(/已安排.*复习/);
  await expect(page.getByRole('dialog').getByRole('button',{name:'练这个词'})).toHaveCount(0);
});

test('quiz choices have keyboard focus and Space on arcade pause cannot fire a shot',async({page})=>{
  await page.goto('/');
  await action(page,'nav:games').click();
  await action(page,'start:meaning').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.choice').first()).toBeFocused();
  await action(page,'endGame').click();
  await action(page,'start:flight').click();
  const pause=action(page,'arcadePause');
  await pause.focus();
  await page.keyboard.press('Space');
  await expect(pause).toHaveText('继续');
  await expect(page.locator('.arcade-overlay')).toBeVisible();
  await expect(page.locator('.hearts')).toHaveAttribute('aria-label','剩余 3 颗心');
  await expect(page.locator('.arcade-projectile')).not.toHaveClass(/fired/);
});
