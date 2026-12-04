'use strict';
const {test,expect}=require('@playwright/test');
const fs=require('node:fs/promises');
const path=require('node:path');
const {createHarness}=require('./harness.cjs');
let harness;
const screenshotDir=path.resolve(__dirname,'../dist/screenshots');
const node=(frame,id)=>frame.locator('[data-renderfacet-id="'+id+'"]');
async function open(page){
  await harness.open(page);
  await expect(page.locator('#url')).toHaveValue(harness.origin+'/demo');
  await page.getByRole('button',{name:'Open',exact:true}).click();
  await expect(page.locator('#connection')).toHaveText('Lens connected');
  return page.frameLocator('#preview');
}
async function inspect(page){
  await page.locator('#inspect').click();
  await expect(page.locator('#inspect')).toHaveAttribute('aria-pressed','true');
}
async function bind(page){
  await page.locator('#bind-source').click();
  await expect(page.locator('#source-binding')).toContainText('examples/index.html');
}
async function select(page,frame,id,position){
  await node(frame,id).click(position?{position}:{});
  await expect(page.locator('#source-status')).toHaveText('Anchor: '+id);
}
async function detail(page,id){
  const section=page.locator('#'+id);
  if(await section.getAttribute('open')===null)await section.locator('summary').click();
}
async function shot(page,name){
  await fs.mkdir(screenshotDir,{recursive:true});
  await page.screenshot({path:path.join(screenshotDir,name+'.png'),animations:'disabled'});
}
test.beforeAll(async()=>{harness=await createHarness();});
test.beforeEach(()=>harness.reset());
test.afterAll(async()=>{await harness?.close();});
test('preview interaction, inspect selection and responsive viewport',async({page})=>{
  const frame=await open(page);
  await node(frame,'action').click();
  await expect(node(frame,'result')).toHaveText('Interaction works.');
  await page.locator('[data-device=phone]').click();
  await expect(page.locator('#preview')).toHaveCSS('width','390px');
  await page.locator('[data-device=fluid]').click();
  await inspect(page);
  await select(page,frame,'headline');
  await expect(page.locator('#bounds')).toContainText('width:');
  await expect(page.locator('#styles')).toContainText('font-size');
  await shot(page,'01-runtime-lens');
  await page.locator('#preview-mode').click();
  await expect(page.locator('#selection')).toBeHidden();
});
test('style preview/reset, source patch and save/reload',async({page})=>{
  const frame=await open(page);
  await bind(page);await inspect(page);await select(page,frame,'headline');
  await detail(page,'style-editor');
  const headline=node(frame,'headline');
  const initial=await headline.getAttribute('style');
  await page.locator('#style-property').selectOption('color');
  await page.locator('#style-value').fill('#2563eb');
  await page.locator('#style-preview').click();
  await expect(headline).toHaveCSS('color','rgb(37, 99, 235)');
  expect(harness.source()).toBe(harness.original);
  await shot(page,'02-style-preview');
  await page.locator('#style-reset').click();
  await expect.poll(()=>headline.getAttribute('style')).toBe(initial);
  await page.locator('#style-apply').click();
  await expect(page.locator('#status')).toContainText('Fixture source changed');
  expect(harness.source()).toContain('style="color: #2563eb;"');
  await expect(page.locator('#style-apply')).toBeDisabled();
  await harness.save(page);
  await expect(page.locator('#connection')).toHaveText('Lens connected');
  await expect(headline).toHaveCSS('color','rgb(37, 99, 235)');
});
test('directional nudge, pointer drag and temporary reset',async({page})=>{
  const frame=await open(page);
  await bind(page);await inspect(page);await select(page,frame,'action');
  await detail(page,'layout-editor');
  await page.locator('[data-axis=left][data-sign="1"]').click();
  await expect(node(frame,'action')).toHaveCSS('left','8px');
  await expect(page.locator('#style-value')).toHaveValue('8px');
  await page.locator('#style-reset').click();
  await expect(node(frame,'action')).toHaveCSS('left','0px');
  // Real mouse pointer events on the runtime overlay. The handle's rectangle
  // comes from the iframe DOM, translated by Playwright into page coordinates.
  const handle=frame.locator('[title="Move horizontally"]');
  await handle.scrollIntoViewIfNeeded();
  await expect(handle).toBeVisible();
  const r=await handle.boundingBox();
  expect(r).not.toBeNull();
  await page.mouse.move(r.x+r.width/2,r.y+r.height/2);
  await page.mouse.down();
  await page.mouse.move(r.x+r.width/2+16,r.y+r.height/2,{steps:5});
  await page.mouse.up();
  await expect(node(frame,'action')).toHaveCSS('left','16px');
  await expect(page.locator('#style-value')).toHaveValue('16px');
  expect(harness.source()).toBe(harness.original);
  await shot(page,'03-layout-gesture');
  await page.locator('#style-reset').click();
  await expect(node(frame,'action')).toHaveCSS('left','0px');
});
test('sibling reorder and component insertion use real patch engines',async({page})=>{
  const frame=await open(page);
  await bind(page);await inspect(page);
  await select(page,frame,'card-components');
  await detail(page,'reorder-editor');
  await page.locator('#reorder-prev').click();
  await expect(page.locator('#reorder-status')).toContainText('Proposed source order: card-components');
  await page.locator('#reorder-apply').click();
  await expect(page.locator('#status')).toContainText('Fixture source changed');
  expect(harness.source().indexOf('data-renderfacet-id="card-components"')).toBeLessThan(harness.source().indexOf('data-renderfacet-id="card-layout"'));
  await harness.save(page);
  await expect(page.locator('#inspect')).toBeEnabled();
  await inspect(page);
  await select(page,frame,'atlas',{x:5,y:5});
  await detail(page,'component-atlas');
  await page.locator('[data-component=card]').click();
  await expect(page.locator('#atlas-apply')).toBeEnabled();
  await shot(page,'04-component-atlas');
  await page.locator('#atlas-apply').click();
  await expect(page.locator('#status')).toContainText('Fixture source changed');
  expect(harness.source()).toContain('data-renderfacet-id="rf-card-1-title"');
  await harness.save(page);
  await expect(node(frame,'rf-card-1-title')).toHaveText('Card title');
});
test('uninstrumented page falls back to preview-only mode',async({page})=>{
  await open(page);
  await page.locator('#url').fill(harness.origin+'/plain');
  await page.getByRole('button',{name:'Open',exact:true}).click();
  await expect(page.locator('#status')).toContainText('no compatible development probe responded');
  await expect(page.locator('#inspect')).toBeDisabled();
  await expect(page.frameLocator('#preview').getByRole('heading')).toHaveText('Uninstrumented page');
});
