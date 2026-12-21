import {test, expect} from '@playwright/test';

test('a rating survives refresh while the offline save is still queued', async ({page, context}) => {
  await context.setOffline(true);
  await page.setViewportSize({width:390, height:844});
  await page.goto(new URL('../Wordnook-preview.html', import.meta.url).href);
  const openCards = page.locator('[data-action^="studyWord:"]').first();
  await openCards.click();
  await page.locator('[data-action="flip"]').first().click();

  // Hold the write lock until navigation to make the race deterministic.
  await page.evaluate(() => new Promise(ready => {
    navigator.locks.request('wordnook-state', () => {
      ready();
      return new Promise(() => {});
    });
  }));
  await Promise.all([
    page.waitForEvent('load'),
    page.locator('[data-action="rate:3"]').first().evaluate(button => {
      button.click();
      location.reload();
    })
  ]);
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt) await page.reload();
    await openCards.click();
    await expect(page.getByRole('heading', {name:'adapt', exact:true})).toBeVisible();
    const history = await page.evaluate(() => JSON.parse(localStorage.getItem('wordnook-v1'))?.history);
    expect(history).toEqual([expect.objectContaining({rating:3, source:'card'})]);
  }
});
test('a newer saved revision wins over an interrupted rating',async({page})=>{
  await page.goto('/');
  await page.locator('[data-action="favorite:abundant"]').click();
  await expect(page.locator('[data-action="favorite:abundant"]')).toHaveAttribute('aria-pressed','true');
  await page.evaluate(()=>{
    sessionStorage.setItem('wordnook-pending-review-v1', JSON.stringify({revision:0,id:'abundant',rating:3,at:Date.now()}));
  });
  await page.reload();
  await expect(page.locator('.word-inspector h2').last()).toHaveText('abundant');
  const state=await page.evaluate(()=>JSON.parse(localStorage.getItem('wordnook-v1')));
  expect(state.history).toEqual([]);
  expect(state.favorites).toContain('abundant');
  expect(await page.evaluate(()=>sessionStorage.getItem('wordnook-pending-review-v1'))).toBeNull();
});
