import {test,expect} from '@playwright/test';
import {initialState,queue,transition} from '../src/core.js';

const action = (page,id) => page.locator(`[data-action="${id}"]:visible`).first();

test('the full queue can be explored without grading or exposing answers',async ({page})=>{
  const seed=initialState();
  seed.settings.newLimit=55;
  const words=queue(seed);
  await page.addInitScript(s=>localStorage.setItem('wordnook-v1',JSON.stringify(s)),seed);
  await page.goto('/');
  const toggle=page.locator('.queue-panel summary');
  await toggle.click();
  await action(page,'inspect:'+words[12].id).click();
  await expect(page.locator('.queue-list')).toBeHidden();
  await expect(page.locator('.word-inspector .word-title h2')).toHaveText(words[12].word);
  await toggle.click();
  await page.keyboard.press('ArrowDown');
  await expect(action(page,'inspect:'+words[12].id)).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(action(page,'inspect:'+words[13].id)).toBeFocused();
  await page.keyboard.press('Escape');
  await action(page,'inspectMeaning').click();
  await expect(page.locator('.meaning')).toBeVisible();
  await action(page,'step:1').click();
  await expect(page.locator('.meaning')).toHaveCount(0);
  await toggle.click();
  await action(page,'queuePage:50').click();
  await expect(action(page,'inspect:'+words[50].id)).toBeFocused();
  await action(page,'step:-1').click();
  await expect(page.locator('.queue-list')).toBeHidden();
  await expect(page.locator('.word-inspector .word-title h2')).toHaveText(words[49].word);
  await toggle.click();
  await expect(action(page,'inspect:'+words[49].id)).toHaveAttribute('aria-pressed','true');
  await action(page,'step:1').click();
  await action(page,'studyWord:'+words[50].id).click();
  await expect(page.locator('.flashcard h2')).toHaveText(words[50].word);
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('wordnook-v1')).history)).toEqual([]);
});

test('changing deck on Today clears the old preview and keeps the deck across routes',async ({page})=>{
  await page.goto('/');
  await action(page,'inspectMeaning').click();
  await page.locator('#deck').selectOption('ielts');
  await expect(page.locator('.meaning')).toHaveCount(0);
  await action(page,'nav:library').click();
  await expect(page.locator('#deck')).toHaveValue('ielts');
  await action(page,'nav:today').click();
  await page.locator('#deck').selectOption('custom');
  await expect(page.locator('.word-inspector')).toHaveCount(0);
  await expect(action(page,'import')).toBeVisible();
  await page.locator('#deck').selectOption('all');
  await expect(page.locator('.queue-item')).toHaveCount(10);
});

test('a forgotten card counts as seen, and the widget does not declare the task complete',async ({page})=>{
  await page.goto('/');
  await action(page,'nav:settings').click();
  await page.locator('#new-limit').selectOption('5');
  await action(page,'nav:today').click();
  await action(page,'studyWord:abundant').click();
  for(const rating of [1,4,4,4,4]){
    await action(page,'flip').click();
    await action(page,'rate:'+rating).click();
  }
  await expect(page.locator('.review-progress b')).toHaveText('4 / 5');
  await action(page,'nav:today').click();
  await expect(page.locator('.daily-task-strip summary')).toContainText('4 / 5');
  await page.locator('.daily-task-strip summary').click();
  await expect(page.locator('.metric').filter({hasText:'已接触新词'})).toContainText('5 / 5');
  await action(page,'widget').click();
  await expect(page.locator('.widget-message')).toContainText('达标 4/5');
});

for(const [width,height] of [[320,640],[390,844],[900,670],[1180,800]]){
  test(`${width}px: first action and navigation are visible, review fits the width`,async({page})=>{
    await page.setViewportSize({width,height});
    await page.goto('/');
    const first=action(page,'studyWord:abundant');
    await expect(first).toBeInViewport({ratio:1});
    const box=await first.boundingBox();
    if(width<=700){
      const navigation=await page.locator('.sidebar nav').boundingBox();
      expect(box.y+box.height).toBeLessThan(navigation.y);
    }
    await action(page,'step:1').click();
    await action(page,'studyWord:adapt').click();
    await action(page,'flip').click();
    await expect(page.locator('.flashcard h2')).toHaveText('adapt');
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
    if(width<=700){
      const last=await action(page,'rate:4').boundingBox();
      await expect(page.locator('.sidebar nav')).toHaveCount(0);
      expect(last.y+last.height).toBeLessThan(height);
    }
    await expect(action(page,'rate:4')).toBeInViewport({ratio:1});
    await action(page,'rate:3').click();
    await expect(page.locator('.review-progress b')).toHaveText('1 / 10');
  });
}

for (const mode of ['flight','fishing']) {
  test(`${mode} controls are above the mobile tab bar during a timed round`, async ({page})=>{
    await page.setViewportSize({width:320, height:640});
    await page.goto('/');
    await action(page,'nav:games').click();
    await action(page,'start:'+mode).click();
    const fire=action(page,'arcadeFire');
    await expect(fire).toBeInViewport({ratio:1});
    const box=await fire.boundingBox(), nav=await page.locator('.sidebar nav').boundingBox();
    expect(box.y+box.height).toBeLessThan(nav.y);
    await action(page,'arcadePause').click();
    await expect(page.locator('.arcade-overlay')).toBeVisible();
    await action(page,'arcadePause').click();
    await expect(page.locator('.arcade-overlay')).toBeHidden();
    await action(page,'arcadeLeft').click();
    await fire.click();
    await expect(page.locator('.feedback')).toBeVisible();
  });
}

test('Today supports reveal, grading and keyboard browsing without opening the list',async({page})=>{
  await page.goto('/');
  await expect(page.locator('.queue-list')).toBeHidden();
  await expect(page.locator('.word-inspector .coast')).toHaveCount(0);
  await expect(page.locator('.pronunciation')).toContainText('/əˈbʌndənt/');
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.word-inspector h2')).toHaveText('adapt');
  await page.keyboard.press('Space');
  await expect(page.locator('.word-inspector .example')).toBeVisible();
  await page.keyboard.press('Space');
  await expect(page.locator('.word-inspector .example')).toHaveCount(0);
  await page.keyboard.press('3');
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('wordnook-v1'))?.history??[])).toHaveLength(0);
  await action(page,'inspectMeaning').click();
  await page.keyboard.press('3');
  await expect(page.locator('.daily-task-strip summary')).toContainText('1 / 10');
  await expect(page.locator('.word-inspector h2')).toHaveText('abundant');
  await expect(page.locator('.word-inspector .example')).toHaveCount(0);
  const history=await page.evaluate(()=>JSON.parse(localStorage.getItem('wordnook-v1')).history);
  expect(history).toEqual([expect.objectContaining({rating:3,source:'card'})]);
});

test('long imported words and existing theme choices survive the new layout',async({page})=>{
  const word='counterrevolutionaries';
  const {state}=transition(initialState(),{type:'import',words:[{
    word,meaning:'反革命者',phrase:'suspected '+word,phraseZh:'被怀疑的反革命者',
    example:'They were labelled counterrevolutionaries.',exampleZh:'他们被贴上了反革命者的标签。'
  }]});
  state.settings.deck='custom';
  state.unlocks.push('plum');
  state.settings.theme='plum';
  await page.addInitScript(s=>localStorage.setItem('wordnook-v1',JSON.stringify(s)),state);
  await page.goto('/');
  for(const width of [320,701,1180]){
    await page.setViewportSize({width,height:740});
    await expect(page.locator('.word-inspector .word-title h2')).toHaveText(word);
    await expect(page.locator('body')).toHaveAttribute('data-theme','plum');
    await expect(page.locator('.pronunciation span')).toHaveCount(0);
    await page.locator('.queue-panel summary').click();
    for(const selector of ['.word-title','.queue-item','.inspector-actions']){
      const region=page.locator(selector).first();
      expect(await region.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
    }
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
    await page.keyboard.press('Escape');
  }
});
