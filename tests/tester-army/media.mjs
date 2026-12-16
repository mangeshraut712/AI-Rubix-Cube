import { chromium, expect } from 'playwright/test';
const reduced=await chromium.launch();
try {
 const page=await reduced.newPage({reducedMotion:'reduce'});await page.route('https://**',route=>route.abort());await page.goto(process.argv[2]);
 await expect(page.locator('#stateDisplay')).toHaveText('WWWWRRRRGGGGYYYYOOOOBBBB');
 if(await page.locator('.animate-scale-in').evaluate(el=>getComputedStyle(el).animationName)!=='none')throw Error('Reduced motion CSS not applied');
 await page.locator('[data-move="U"]').click();await page.locator('#solveBtn').click();await expect(page.locator('#status')).toContainText('Solved in 1 moves');
 if(await page.locator('body > div[style*="10000"]').count())throw Error('Reduced motion emitted confetti');
} finally {await reduced.close();}
const fallback=await chromium.launch({args:['--disable-webgl']});
try {
 const page=await fallback.newPage();await page.route('https://**',route=>route.abort());await page.goto(process.argv[2]); await expect(page.locator('#renderNotice')).toBeVisible();
 await page.locator('[data-move="R"]').click();await page.locator('#solveBtn').click(); await expect(page.locator('#status')).toContainText('Solved in 1 moves');
 await expect(page.locator('#stateDisplay')).toHaveText('WWWWRRRRGGGGYYYYOOOOBBBB');
} finally {await fallback.close();}
console.log(JSON.stringify({reduced:true,webgl_fallback:true}));
