import {test, expect} from '@playwright/test';
import {copyFile, mkdtemp, readFile, rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

test('downloaded offline preview works as a single local file', async ({page, context}) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'wordnook-preview-'));
  try {
    const localCopy = path.join(directory, 'Wordnook-preview.html');
    await copyFile(new URL('../Wordnook-preview.html', import.meta.url), localCopy);
    const {version} = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
    await context.setOffline(true);
    const url = pathToFileURL(localCopy).href;
    const externalRequests = [], errors = [];
    page.on('request', request => { if (request.url() !== url) externalRequests.push(request.url()); });
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });

    await page.goto(url);
    await page.getByRole('button', {name:'偏好设置'}).click();
    await expect(page.getByText(`拾词 v${version} · 浏览器预览版`, {exact:false})).toBeVisible();
    await page.locator('[data-action="nav:review"]').click();
    await page.locator('[data-action="flip"]').first().click();
    await page.locator('[data-action="rate:3"]').first().click();
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('wordnook-v1'))?.history?.length)).toBe(1);
    await page.reload();
    await page.locator('[data-action="widget"]').first().click();
    await expect(page.locator('.preview-widget')).toBeVisible();
    await page.locator('[data-action="nav:games"]').click();
    await page.locator('[data-action="start:meaning"]').click();
    await expect(page.locator('[data-action^="answer:"]').first()).toBeVisible();
    expect(externalRequests).toEqual([]);
    expect(errors).toEqual([]);
  } finally {
    await rm(directory, {recursive:true, force:true});
  }
});

test('offline file recovers an immediate grade across reload without duplicating it', async ({page,context})=>{
  const directory=await mkdtemp(path.join(os.tmpdir(),'wordnook-reload-'));
  try {
    const local=path.join(directory,'Wordnook-preview.html');
    await copyFile(new URL('../Wordnook-preview.html',import.meta.url),local);
    await context.setOffline(true);
    const url=pathToFileURL(local).href;
    await page.goto(url);
    const blocker=await context.newPage();
    await blocker.goto(url);
    await expect(blocker.getByRole('heading',{name:'今日学习'})).toBeVisible();
    const revisions=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('wordnook-v1'))?.history?.map(({id,rating})=>[id,rating]) || []);
    const openCard=async()=>{
      await page.locator('[data-action="nav:review"]').first().click();
      await page.locator('.flashcard [data-action="flip"]').click();
    };
    for (const word of ['abundant','adapt','allocate']) {
      await openCard();
      await expect(page.locator('.flashcard h2')).toHaveText(word);
      if(word==='abundant') {
        await blocker.evaluate(()=>new Promise((ready,reject)=>{
          navigator.locks.request('wordnook-state',()=>new Promise(release=>{
            window.releaseReviewTestLock=release;
            ready();
          })).catch(reject);
        }));
      }
      const navigation=page.waitForEvent('framenavigated',{predicate:frame=>frame===page.mainFrame()});
      // A DOM click and reload in one JS task deliberately give the async Web
      // Locks callback no chance to run before navigation starts.
      await page.evaluate(()=>{document.querySelector('[data-action="rate:3"]').click();location.reload();});
      await navigation;
      if(word==='abundant') {
        const keys=await blocker.evaluate(()=>{
          const staged=Object.keys(localStorage).filter(key=>key.startsWith('wordnook-review-intent-v1:'));
          window.releaseReviewTestLock();
          return staged;
        });
        expect(keys).toHaveLength(1);
        await blocker.close();
      }
      await expect(page.getByRole('heading',{name:'今日学习'})).toBeVisible();
      await expect.poll(revisions).toContainEqual([word,3]);
    }
    await page.reload();
    await expect(page.getByRole('heading',{name:'今日学习'})).toBeVisible();
    expect(await revisions()).toEqual([['abundant',3],['adapt',3],['allocate',3]]);
    expect(await page.evaluate(()=>Object.keys(localStorage).filter(key=>key.startsWith('wordnook-review-intent-v1:')))).toEqual([]);
  } finally { await rm(directory,{recursive:true,force:true}); }
});
