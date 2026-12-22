import {test,expect} from '@playwright/test';

const action = (page, id) => page.locator('[data-action="'+id+'"]');
const read = page => page.evaluate(()=>JSON.parse(localStorage.getItem('wordnook-v1')));
async function start(page,mode,untimed=false){
  await page.goto('/');
  await action(page,'nav:games').click();
  if (untimed) await page.getByLabel('飞行和垂钓不限时').check();
  await action(page,'start:'+mode).click();
  await expect(page.locator('.arcade-target')).toHaveCount(4);
}

test.describe('phone controls',()=>{
 test.use({viewport:{width:320,height:640},hasTouch:true});
 for(const mode of ['flight','fishing']){
  test(mode+' tap selects exactly the visible target with no extra shot',async({page})=>{
   await start(page,mode);
   const q=(await read(page)).game.questions[0];
   const rects=await page.locator('.arcade-target').evaluateAll(els=>els.map(el=>{
    const {left,right,top,bottom}=el.getBoundingClientRect();
    return {left,right,top,bottom};
   }));
   for(const [i,r] of rects.entries()){
    expect(r.left).toBeGreaterThan(0);
    expect(r.right).toBeLessThan(320);
    for(const t of rects.slice(i+1))expect(t.left>r.right||r.left>t.right||r.top>t.bottom||t.top>r.bottom).toBe(true);
   }
   const r=rects[q.options.indexOf(q.id)];
   await page.touchscreen.tap((r.left+r.right)/2,(r.top+r.bottom)/2);
   await expect(page.locator('.feedback.good')).toBeVisible();
   const data=await read(page);
   expect(data.history).toHaveLength(1);
   expect(data.game).toMatchObject({lives:3,score:1,index:0,feedback:{submitted:q.id}});
   const next=await action(page,'nextQuestion').boundingBox();
   expect(next.y+next.height).toBeLessThan((await page.locator('nav').boundingBox()).y);
   expect(await page.evaluate(()=>window.scrollY)).toBe(0);
  });
 }
});

test('untimed practice and pause, resume and keyboard selection follow the exact option',async({page})=>{
 await page.clock.install();
 await start(page,'fishing',true);
 const target=page.locator('.arcade-target');
 await page.clock.fastForward(21000);
 await expect(page.locator('.arcade-clock')).toHaveText('不限时');
 await page.keyboard.press('2');
 await page.keyboard.press('ArrowRight');
 await expect(target.nth(2)).toHaveClass(/aimed/);
 await page.keyboard.press('p');
 await expect(page.locator('.arcade-clock')).toHaveText('已暂停');
 await page.keyboard.press('4');
 await page.keyboard.press('Space');
 await expect(target.nth(2)).toHaveClass(/aimed/);
 await page.locator('.arcade-overlay').click();
 await page.keyboard.press('1');
 await expect(target.nth(0)).toHaveClass(/aimed/);
 await action(page,'nav:today').click();
 await action(page,'nav:games').click();
 await expect(page.locator('.arcade-overlay')).toBeVisible();
 await page.keyboard.press('Escape');
 const q=(await read(page)).game.questions[0];
 await page.keyboard.press(String(q.options.indexOf(q.id)+1));
 await page.keyboard.press('Space');
 await page.clock.fastForward(400);
 await expect(page.locator('.feedback.good')).toBeVisible();
 expect((await read(page)).game.score).toBe(1);
 await page.reload();
 await action(page,'nav:games').click();
 await expect(page.getByLabel('飞行和垂钓不限时')).toBeChecked();
});

test('dragging off a target changes the aim without submitting',async({page})=>{
 await start(page,'flight');
 const t=await page.locator('.arcade-target').last().boundingBox();
 const rect=await page.locator('.arcade-stage').boundingBox();
 await page.mouse.move(t.x+t.width/2,t.y+t.height/2);
 await page.mouse.down();
 await page.mouse.move(rect.x+40,rect.y+rect.height-18,{steps:6});
 await page.mouse.up();
 await expect(page.locator('.arcade-target').first()).toHaveClass(/aimed/);
 expect((await read(page)).game.feedback).toBeNull();
 await page.keyboard.press('Space');
 await expect(page.locator('.feedback')).toBeVisible();
 const g=(await read(page)).game;
 expect(g.feedback.submitted).toBe(g.questions[0].options[0]);
});
