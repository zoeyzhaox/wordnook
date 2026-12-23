import {test, expect} from '@playwright/test';

const action = (page, id) => page.locator('[data-action="' + id + '"]:visible').first();
const widget = page => page.locator('.preview-widget');
const settings = page => page.evaluate(() => JSON.parse(localStorage.getItem('wordnook-v1'))?.settings);
const viewport = {width:1280, height:960};

test.beforeEach(async ({page}) => {
  await page.setViewportSize(viewport);
  await page.goto('/?mode=preview');
  await expect(widget(page)).toBeVisible();
});

async function drag(page, selector, dx, dy) {
  const {x, y, width, height} = await widget(page).locator(selector).boundingBox();
  await page.mouse.move(x + width / 2, y + height / 2);
  await page.mouse.down();
  await page.mouse.move(x + width / 2 + dx, y + height / 2 + dy, {steps:6});
  await page.mouse.up();
}

async function chooseStyle(page, style) {
  await action(page,'widgetMenu').click();
  await action(page,'widgetStyle:'+style).click();
}

async function expectBox(page, expected) {
  await expect.poll(async () => {
    const box = await widget(page).boundingBox();
    return box && Object.entries(expected).every(([key, value]) => Math.abs(box[key] - value) <= 1);
  }, {message:'Expected floating window near ' + JSON.stringify(expected)}).toBe(true);
}

async function expectInsideStage(page) {
  await expect.poll(async () => {
    const frame = await page.locator('.desktop-stage').boundingBox();
    const box = await widget(page).boundingBox();
    return box.x >= frame.x && box.y >= frame.y &&
      box.x + box.width <= frame.x + frame.width &&
      box.y + box.height <= frame.y + frame.height;
  }).toBe(true);
}

test('a freely dropped position survives word changes and a reload', async ({page}) => {
  const initial = await widget(page).boundingBox();
  await drag(page, '.widget-drag', -95, 34);
  const moved = {...initial, x:initial.x - 95, y:initial.y + 34};
  await expectBox(page, moved);
  await expect.poll(async () => {
    const s = await settings(page);
    return [s?.previewX, s?.previewY].every(value => value > 0 && value < 1);
  }).toBe(true);
  await page.locator('.widget-shell').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.widget-word h1')).toHaveText('adapt');
  await expectBox(page, moved);
  await page.reload();
  await expectBox(page, moved);
});

test('northwest resizing anchors the opposite corner and respects minimum size', async ({page}) => {
  await action(page,'widgetSize:380:480').click();
  await expectBox(page,{width:380,height:480});
  const start = await widget(page).boundingBox();
  await drag(page, '[data-edge="nw"]', 45, 36);
  await expectBox(page, {x:start.x + 45, y:start.y + 36, width:start.width - 45, height:start.height - 36});
  await drag(page, '[data-edge="nw"]', start.width, start.height);
  const minimum = {x:start.x + start.width - 200, y:start.y + start.height - 112, width:200, height:112};
  await expectBox(page, minimum);
  await expect.poll(() => settings(page)).toMatchObject({widgetWidth:200, widgetHeight:112});
  await page.reload();
  await expectBox(page, minimum);
  await drag(page, '[data-edge="e"]', 41, -16);
  await expectBox(page, {...minimum, width:241});
});

test('a corner shortcut does not pin the window after a size preset', async ({page}) => {
  await action(page, 'corner:bottom-right').click();
  await action(page, 'widgetSize:280:230').click();
  await expectBox(page, {width:280, height:230});
  const corner = await widget(page).boundingBox();
  await drag(page, '.widget-drag', -83, -92);
  await expectBox(page, {...corner, x:corner.x - 83, y:corner.y - 92});
  await drag(page, '.widget-drag', -viewport.width, -viewport.height);
  await expectInsideStage(page);
  const clamped = await widget(page).boundingBox();
  expect(clamped.x).toBeLessThan(corner.x - 83);
  expect(clamped.y).toBeLessThan(corner.y - 92);
});

test.describe('touch input', () => {
  test.use({hasTouch:true});

  test('touch dragging survives a temporary reduction in available space', async ({page}) => {
    const initial = await widget(page).boundingBox();
    const header = await widget(page).locator('.widget-drag').boundingBox();
    const x = Math.round(header.x + header.width / 2);
    const y = Math.round(header.y + header.height / 2);
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', {type, touchPoints});
    await touch('touchStart', [{x, y}]);
    await touch('touchMove', [{x:x - 60, y:y + 15}]);
    await touch('touchMove', [{x:x - 120, y:y + 30}]);
    await touch('touchEnd', []);
    await cdp.detach();
    const moved = {...initial, x:initial.x - 120, y:initial.y + 30};
    await expectBox(page, moved);
    await page.setViewportSize({width:320, height:620});
    await expectInsideStage(page);
    await page.setViewportSize(viewport);
    await expectBox(page, moved);
  });
});

test('page overlay follows navigation without hijacking study shortcuts or grading twice', async ({page})=>{
  await action(page,'floatWidget').click();
  await expect(page.locator('.floating-layer')).toBeVisible();
  await drag(page,'.widget-drag',305,-200);
  const free = await widget(page).boundingBox();
  await action(page,'nav:library').click();
  await expectBox(page, free);
  await page.locator('#search').fill('adapt');
  await page.keyboard.press('ArrowLeft');
  await expect(widget(page).locator('h1')).toHaveText('abundant');
  await action(page,'nav:today').click();
  await action(page,'studyWord:abundant').click();
  await widget(page).locator('[data-action="flip"]').click();
  await expect(page.locator('.flashcard .recall-prompt')).toBeVisible();
  await widget(page).locator('[data-action="rate:3"]').click();
  await expect(page.locator('.flashcard')).toContainText('adapt');
  await expectBox(page, free);
  await action(page,'closeFloat').click();
  await expect(widget(page)).toHaveCount(0);
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('wordnook-v1')).history)).toHaveLength(1);
});

test('full page accepts large sizes beyond the previous limits, plus keyboard positioning', async ({page})=>{
  await action(page,'floatWidget').click();
  await drag(page,'.widget-drag',-420,-240);
  await drag(page,'[data-edge="se"]',510,550);
  const large = await widget(page).boundingBox();
  expect(large.width).toBeGreaterThan(640);
  expect(large.height).toBeGreaterThan(760);
  await expect.poll(()=>settings(page)).toMatchObject({widgetWidth:large.width,widgetHeight:large.height});
  await widget(page).locator('.widget-shell').focus();
  await page.keyboard.press('Shift+ArrowRight');
  await expectBox(page,{...large,x:large.x+8});
  await page.keyboard.press('Alt+Shift+ArrowUp');
  await expectBox(page,{...large,x:large.x+8,height:large.height-8});
  await expect(widget(page).locator('h1')).toHaveText('abundant');
  await expect.poll(()=>settings(page)).toMatchObject({widgetHeight:large.height-8});
  await page.goto('/?mode=preview');
  await expect(widget(page)).toBeVisible();
  await action(page,'floatWidget').click();
  await expectBox(page,{...large,x:large.x+8,height:large.height-8});
});

test('the bottom of a small phone preview is clear of the navigation bar', async ({page})=>{
  await page.setViewportSize({width:320,height:640});
  await action(page,'corner:bottom-left').click();
  await expect(page.locator('.desktop-stage')).toHaveAttribute('data-corner','bottom-left');
  const window = await widget(page).boundingBox();
  const nav = await page.locator('.sidebar nav').boundingBox();
  expect(window.y + window.height).toBeLessThanOrEqual(nav.y);
  await expect(page.locator('.placement-tools .corners [aria-pressed=true]')).toHaveCount(1);
  await action(page,'widgetKnow:3').click();
  await expect(widget(page).locator('h1')).toHaveText('adapt');
});

test('toolbar opens over the current page, remembers a free position and respects closing', async ({page})=>{
  await page.goto('/?mode=games');
  const toggle=page.getByRole('button',{name:'悬浮窗',exact:true});
  await toggle.click();
  await expect(page.locator('main')).toHaveAttribute('data-page','games');
  await expect(page.locator('.floating-layer')).toHaveCount(1);
  await expect(toggle).toHaveAttribute('aria-pressed','true');
  const start=await widget(page).boundingBox();
  await drag(page,'.widget-word h1',-276,83);
  await drag(page,'[data-edge="se"]',55,-66);
  const free={x:start.x-276,y:start.y+83,width:start.width+55,height:start.height-66};
  await expectBox(page,free);
  await expect.poll(()=>settings(page)).toMatchObject({widgetWidth:free.width,widgetHeight:free.height});
  await action(page,'nav:library').click();
  await page.mouse.move(920,670);
  await page.mouse.wheel(0,680);
  await expect.poll(()=>page.evaluate(()=>scrollY)).toBeGreaterThan(0);
  await expectBox(page,free);
  await page.reload();
  await expectBox(page,free);
  await toggle.click();
  await expect(widget(page)).toHaveCount(0);
  await page.reload();
  await expect(widget(page)).toHaveCount(0);
  await toggle.click();
  await expectBox(page,free);
  await action(page,'closeFloat').click();
  await page.reload();
  await expect(widget(page)).toHaveCount(0);
});

test('a shortcut never fences in the live window and preview is never duplicated', async ({page})=>{
  await page.goto('/');
  await action(page,'widget').click();
  await action(page,'nav:settings').click();
  await expect(page.locator('#show-widget')).toBeChecked();
  await action(page,'corner:bottom-left').click();
  await expectBox(page,{x:0});
  const edge=await widget(page).boundingBox();
  expect(edge.y+edge.height).toBe(viewport.height);
  await drag(page,'.widget-drag',378,-297);
  const free={x:378,y:edge.y-297,width:edge.width,height:edge.height};
  await expectBox(page,free);
  await action(page,'previewWidget').click();
  await expect(widget(page)).toHaveCount(1);
  await expect(page.locator('.floating-layer')).toHaveCount(0);
  await action(page,'floatWidget').click();
  await expectBox(page,free);
  await action(page,'nav:settings').click();
  await page.locator('#show-widget').uncheck();
  await expect(widget(page)).toHaveCount(0);
  await page.locator('#show-widget').check();
  await expectBox(page,free);
});

test('opening and moving the overlay leaves a spelling round and input intact', async ({page})=>{
  await page.goto('/?mode=games');
  await action(page,'start:phrase').click();
  const input=page.locator('#spelling');
  await input.fill('abc');
  await action(page,'widget').click();
  await drag(page,'.widget-drag',-307,90);
  await expect(input).toHaveValue('abc');
  await action(page,'closeFloat').click();
  await expect(input).toHaveValue('abc');
  await expect(page.locator('.feedback')).toHaveCount(0);
});

test.describe('phone overlay', () => {
  test.use({hasTouch:true});
  test('a wide desktop size can still move on both axes on a phone', async ({page})=>{
    await action(page,'widgetSize:380:480').click();
    await expectBox(page,{width:380,height:480});
    await page.setViewportSize({width:320,height:640});
    await page.goto('/');
    await action(page,'widget').click();
    const start=await widget(page).boundingBox();
    expect(start.width).toBeLessThan(320);
    const header=await widget(page).locator('.widget-drag').boundingBox();
    const x=Math.round(header.x+header.width/2), y=Math.round(header.y+header.height/2);
    const cdp=await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-17,y:y+64}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await cdp.detach();
    const moved={...start,x:start.x-17,y:start.y+64};
    await expectBox(page,moved);
    await expect.poll(()=>settings(page)).toMatchObject({widgetWidth:380,widgetHeight:480});
    await page.setViewportSize(viewport);
    await expectBox(page,{width:380,height:480});
    await page.setViewportSize({width:320,height:640});
    await expectBox(page,moved);
  });
});

test('return to the original upright card in place, then keep dragging and resizing', async ({page})=>{
  await page.goto('/?mode=games');
  await action(page,'start:phrase').click();
  const input = page.locator('#spelling');
  await input.fill('abc');
  await action(page,'widget').click();
  await chooseStyle(page,'landscape');
  await drag(page,'.widget-drag',-200,-82);
  await drag(page,'[data-edge="se"]',374,259);
  const wide = await widget(page).boundingBox();
  await expectBox(page,{width:587,height:532});
  const body = widget(page).locator('.widget-body');
  expect(await body.evaluate(el=>el.scrollWidth-el.clientWidth)).toBe(0);
  await action(page,'widgetMenu').click();
  await page.getByRole('button',{name:'恢复竖版'}).click();
  const card = {...wide,width:330,height:432};
  await expectBox(page,card);
  await expect(input).toHaveValue('abc');
  await expect(widget(page).locator('.widget-word h1')).toHaveText('abundant');
  await expect(widget(page).locator('.widget-hills')).toBeVisible();
  await expect(widget(page).locator('.widget-sun')).toBeVisible();
  await expect(widget(page).locator('.widget-translation')).toBeVisible();
  await expect(widget(page).locator('.widget-yes')).toHaveCSS('background-color','rgb(34, 105, 113)');
  expect(await body.evaluate(el=>el.scrollWidth-el.clientWidth)).toBe(0);
  await page.emulateMedia({colorScheme:'dark'});
  await expect(widget(page).locator('.widget-moon')).toBeVisible();
  await expect(widget(page).locator('.widget-sun')).toBeHidden();
  await drag(page,'.widget-word h1',38,30);
  await drag(page,'[data-edge="se"]',45,-15);
  const moved = {...card,x:card.x+38,y:card.y+30,width:375,height:417};
  await expectBox(page,moved);
  await expect.poll(()=>settings(page)).toMatchObject({widgetWidth:375,widgetHeight:417});
  await page.reload();
  await expectBox(page,moved);
});

test('the smallest floating card can return to portrait at the edge of a phone', async ({page})=>{
  await page.setViewportSize({width:320,height:640});
  await action(page,'floatWidget').click();
  await chooseStyle(page,'landscape');
  await drag(page,'[data-edge="se"]',-140,-350);
  await drag(page,'.widget-drag',300,500);
  await expectBox(page,{x:120,y:528,width:200,height:112});
  await action(page,'widgetMenu').click();
  await page.getByRole('button',{name:'恢复竖版'}).click();
  await expectBox(page,{x:48,y:208,width:272,height:432});
  await expect.poll(()=>settings(page)).toMatchObject({widgetWidth:330,widgetHeight:432});
  await page.reload();
  await expectBox(page,{x:48,y:208,width:272,height:432});
  await page.setViewportSize(viewport);
  await expectBox(page,{width:330,height:432});
});

test('switching between the two earlier looks preserves the live window and the current word', async ({page})=>{
  await page.goto('/?mode=games');
  await action(page,'widget').click();
  await drag(page,'.widget-drag',-180,-57);
  await drag(page,'[data-edge="se"]',182,196);
  const frame=await widget(page).boundingBox();
  await action(page,'skip').click();
  await action(page,'widgetMenu').click();
  await page.getByRole('button',{name:'换成经典蓝白'}).click();
  await expectBox(page,frame);
  await expect(widget(page).locator('h1')).toHaveText('adapt');
  await expect(widget(page).locator('.widget-hills')).toBeHidden();
  await expect(widget(page).locator('.widget-yes')).toHaveCSS('color','rgb(0, 106, 220)');
  await expect(widget(page).locator('.widget-usage')).toHaveCSS('border-top-width','1px');
  await expect(action(page,'start:meaning')).toBeVisible();
  await drag(page,'.widget-word h1',20,15);
  const moved={...frame,x:frame.x+20,y:frame.y+15};
  await expectBox(page,moved);
  await page.reload();
  await expectBox(page,moved);
  await expect(widget(page).locator('.widget-classic')).toBeVisible();
  await action(page,'widgetMenu').click();
  await page.getByRole('button',{name:'换成青绿山景'}).click();
  await expectBox(page,moved);
  await expect(widget(page).locator('.widget-hills')).toBeVisible();
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('wordnook-v1')).history)).toHaveLength(0);
});

test('dark mini card keeps its centered layout at every size and in both color schemes', async ({page})=>{
  await page.emulateMedia({colorScheme:'light'});
  await page.goto('/?mode=games');
  await action(page,'widget').click();
  const card = widget(page);
  const checkLayout = async () => {
    await expect(card.locator('.widget-shell')).toHaveCSS('background-color','rgb(32, 33, 36)');
    await expect(card.locator('.widget-word')).toHaveCSS('justify-content','center');
    await expect(card.locator('.widget-meaning')).toHaveCSS('text-align','center');
    await expect(card.locator('.widget-meaning em')).toHaveCSS('color','rgb(146, 219, 207)');
    await expect(card.locator('.widget-no')).toHaveCSS('background-color','rgb(68, 48, 51)');
    await expect(card.locator('.widget-yes')).toHaveCSS('background-color','rgb(40, 60, 64)');
    await expect(card.locator('.widget-hills, .widget-usage, .widget-example')).toHaveCount(0);
  };
  await expectBox(page,{width:213,height:273});
  await checkLayout();
  await expect(card.locator('.widget-counter')).toHaveText('1 / 10');
  await action(page,'skip').click();
  await expect(card.locator('.widget-counter')).toHaveText('2 / 10');
  await drag(page,'.widget-drag',-250,-130);
  await drag(page,'[data-edge="se"]',240,210);
  await expectBox(page,{width:453,height:483});
  await checkLayout();
  await page.emulateMedia({colorScheme:'dark'});
  await checkLayout();
  await card.locator('.widget-counter').click();
  await expect(card.locator('.widget-ratings button')).toHaveCount(4);
  await expect(card.locator('.widget-binary')).toBeHidden();
});

test('choosing the dark card preserves placement and dimensions until a size reset', async ({page})=>{
  await chooseStyle(page,'classic');
  await page.goto('/?mode=games');
  await action(page,'widget').click();
  await expect(widget(page).locator('.widget-classic')).toBeVisible();
  await drag(page,'.widget-drag',-240,-125);
  await drag(page,'[data-edge="se"]',219,130);
  const frame=await widget(page).boundingBox();
  await action(page,'skip').click();
  await chooseStyle(page,'night');
  await expect(widget(page).locator('h1')).toHaveText('adapt');
  await expectBox(page,frame);
  await page.reload();
  await expect(widget(page).locator('.widget-night')).toBeVisible();
  await expectBox(page,frame);
  await action(page,'widgetMenu').click();
  await page.getByRole('button',{name:'恢复小窗尺寸'}).click();
  const restored={...frame,width:213,height:273};
  await expectBox(page,restored);
  await page.reload();
  await expectBox(page,restored);
});
