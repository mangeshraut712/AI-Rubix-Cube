import { test } from '@e2e-dev/web';
import { expect } from 'e2e';

test.beforeEach(async ({browser})=>{await browser.route('https://**',route=>route.abort());});

test('375px controls and open help hit targets are at least 44px and contained',async({app,screen,browser})=>{
 await app.open('/'); await browser.setViewport({width:375,height:900});
 const header=await browser.evaluate(()=>{
  const area=document.querySelector('.header-content')!.getBoundingClientRect();
  const controls=Array.from(document.querySelectorAll('.header-actions a, .header-actions button'));
  const logo=document.querySelector<HTMLImageElement>('.logo img')!;
  return {logo:logo.naturalWidth>0,contained:controls.length===3&&controls.every(control=>{
   const r=control.getBoundingClientRect();
   return r.left>=area.left&&r.right<=area.right&&r.top>=area.top&&r.bottom<=area.bottom;
  })};
 });
 expect(header).toEqual({logo:true,contained:true});
 // Entrance animations initially make controls transparent on fast CI runners.
 await expect.poll(()=>browser.evaluate(()=>Array.from(document.querySelectorAll('button,select')).filter(el=>el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})).length)).toBeGreaterThanOrEqual(17);
 const bounds=await browser.evaluate(()=>Array.from(document.querySelectorAll('button,select')).filter(el=>el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})).map(el=>{const r=el.getBoundingClientRect();return {id:el.id || el.getAttribute('data-move'),width:r.width,height:r.height,left:r.left,right:r.right};}));
 expect(bounds.length).toBeGreaterThanOrEqual(17);
 for(const box of bounds) {expect(box.width).toBeGreaterThanOrEqual(44);expect(box.height).toBeGreaterThanOrEqual(44);expect(box.left).toBeGreaterThanOrEqual(0);expect(box.right).toBeLessThanOrEqual(375);}
 expect(await browser.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await screen.getByRole('button','Help and shortcuts',{exact:true}).tap();
 const close=await browser.evaluate(()=>{const r=document.getElementById('closeHelpBtn').getBoundingClientRect();return {width:r.width,height:r.height,left:r.left,right:r.right};});
 expect(close.width).toBeGreaterThanOrEqual(44);expect(close.height).toBeGreaterThanOrEqual(44);expect(close.left).toBeGreaterThanOrEqual(0);expect(close.right).toBeLessThanOrEqual(375);
 await app.screenshot('touch-375-help');
 await screen.getByRole('button','Close help',{exact:true}).tap();
 await screen.getByRole('button','U',{exact:true}).tap();
 await expect(browser.locator('#stateDisplay')).not.toHaveText('WWWWRRRRGGGGYYYYOOOOBBBB');
 await screen.getByRole('button','Reset',{exact:false}).tap();await expect(browser.locator('#stateDisplay')).toHaveText('WWWWRRRRGGGGYYYYOOOOBBBB');
 await app.screenshot('touch-375-controls');
});

test('1440px desktop remains compact and without overflow',async({app,browser})=>{
 await app.open('/');await browser.setViewport({width:1440,height:900});
 expect(await browser.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 // Sample the delayed entrance at its first frame, even on slow runners.
 const widths = await browser.evaluate(() => {
  const panel = document.querySelector<HTMLElement>('.delay-300')!;
  const animation = panel.getAnimations()[0];
  if (!animation?.effect) return [document.documentElement.scrollWidth];
  const before = animation.currentTime;
  const delay = animation.effect.getTiming().delay;
  const samples = [0, 100, 300, 600].map(offset => {
   animation.currentTime = delay + offset;
   return document.documentElement.scrollWidth;
  });
  animation.currentTime = before;
  return samples;
 });
 for (const width of widths) expect(width).toBeLessThanOrEqual(1440);
 const sizes=await browser.evaluate(()=>({help:document.getElementById('helpBtn').getBoundingClientRect().width,move:document.querySelector('.move-btn').getBoundingClientRect().height,select:document.getElementById('algorithm').getBoundingClientRect().height}));
 expect(sizes.help).toBe(36);expect(sizes.move).toBe(40);expect(sizes.select).toBe(40);
 await app.screenshot('touch-1440-desktop');
});
