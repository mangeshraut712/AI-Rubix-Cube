import { test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { execFileSync } from 'node:child_process';
test.beforeEach(async ({browser}) => {
 await browser.route('https://**', route => route.abort());
});
const solved='WWWWRRRRGGGGYYYYOOOOBBBB';

test('real WebGL cube and all twelve moves obey inverses and preserve sticker counts', async ({app,screen,browser})=>{
 await app.open('/'); expect(await browser.evaluate(()=>cubeEngine.renderer.info.render.calls>0)).toBe(true);
 await expect(browser.locator('#stateDisplay')).toHaveText(solved);
 const initialGeometryCount=await browser.evaluate(()=>cubeEngine.renderer.info.memory.geometries);
 for(const move of ['U','R','F','D','L','B']) {
  await screen.getByRole('button',move,{exact:true}).tap();
  expect(await browser.evaluate(()=>state)).not.toBe(solved);
  const counts=await browser.evaluate(()=>Object.fromEntries(['W','R','G','Y','O','B'].map(c=>[c,state.split(c).length-1])));
  expect(Object.values(counts)).toEqual([4,4,4,4,4,4]);
  await browser.locator(`[data-move="${move}'"]`).tap(); await expect(browser.locator('#stateDisplay')).toHaveText(solved);
 }
 expect(await browser.evaluate(()=>cubeEngine.renderer.info.memory.geometries)).toBe(initialGeometryCount);
 await screen.getByRole('button','Solve Cube',{exact:false}).tap(); await expect(browser.locator('#status')).toContainText('Already solved');
});
for(const algo of ['bfs','astar','ids']) test(`${algo} solves real half-turn state with exact replay and two-move result`,async({app,screen,browser})=>{
 await app.open('/'); await browser.locator('#speed').press('Home');
 await screen.getByLabel('Algorithm').selectOption({value:algo});
 await screen.getByRole('button','R',{exact:true}).tap(); await screen.getByRole('button','R',{exact:true}).tap();
 const initial=await browser.evaluate(()=>state);
 await screen.getByRole('button','Solve Cube',{exact:false}).tap();
 await expect(browser.locator('#status')).toContainText('Solved in 2 moves');
 await expect(browser.locator('#stateDisplay')).toHaveText(solved);
 await expect(browser.locator('#moveCount')).toHaveText('2');
 expect(await browser.evaluate(s=>currentSolution.reduce((v,m)=>applyCubeMove(m,v),s),initial)).toBe(solved);
 await expect(browser.locator('.solution-move.completed')).toHaveCount(2);
 await expect(screen.getByRole('button','Reset',{exact:false})).toBeEnabled();
});

test('scramble length/speed controls and busy guard prevent overlapping state mutations',async({app,screen,browser})=>{
 await app.open('/'); await browser.locator('#scrambleLength').press('Home'); await expect(browser.locator('#scrambleLengthValue')).toHaveText('5');
 await browser.locator('#speed').press('Home'); await expect(browser.locator('#speedValue')).toHaveText('50ms');
 await screen.getByRole('button','Scramble',{exact:false}).tap();
 await expect(screen.getByRole('button','Solve Cube',{exact:false})).toBeDisabled();
 await browser.keyboard.press('Enter');
 await expect(browser.locator('#status')).toContainText('Scrambled!');
 const r=await browser.evaluate(()=>({count:scrambleHistory.length, replay:scrambleHistory.reduce((s,m)=>applyCubeMove(m,s),SOLVED_STATE),state}));
 expect(r.count).toBe(5); expect(r.replay).toBe(r.state); expect(r.state).not.toBe(solved);
 await screen.getByRole('button','Reset',{exact:false}).tap(); await expect(browser.locator('#stateDisplay')).toHaveText(solved); await expect(browser.locator('#scrambleDisplay')).toHaveText('—');
});

test('keyboard help camera scramble reset solve and modal-close controls',async({app,screen,browser})=>{
 await app.open('/'); await browser.locator('h1').tap();
 const {x,y,z,limit}=await browser.evaluate(()=>({...cubeEngine.camera.position,limit:cubeEngine.controls.maxDistance}));
 await browser.keyboard.press('ArrowRight');
 // OrbitControls clamps the camera to its maximum distance on each frame.
 const expectedX=(x+0.5)*Math.min(1,limit/Math.hypot(x+0.5,y,z));
 const actualX=await browser.evaluate(()=>new Promise<number>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(cubeEngine.camera.position.x)))));
 expect(actualX).toBeCloseTo(expectedX,5);
 await browser.keyboard.press('h'); await expect(browser.locator('#helpModal')).toHaveAttribute('class','modal-overlay visible');
 for(const direction of ['Shift+Tab','Tab']){
  await browser.keyboard.press(direction);
  expect(await browser.evaluate(()=>document.activeElement.matches('#helpModal .modal-body'))).toBe(true);
  await browser.keyboard.press('Enter');
  await expect(browser.locator('#stateDisplay')).toHaveText(solved);
  await browser.keyboard.press(direction);
  expect(await browser.evaluate(()=>document.activeElement.id)).toBe('closeHelpBtn');
 }
 await browser.evaluate(()=>{
  const extra=document.createElement('button');
  extra.id='extraTopic';
  extra.textContent='Extra topic';
  document.querySelector('#helpModal .modal-body').append(extra);
  return true;
 });
 await browser.keyboard.press('Shift+Tab');
 expect(await browser.evaluate(()=>document.activeElement.id)).toBe('extraTopic');
 await browser.keyboard.press('Tab');
 expect(await browser.evaluate(()=>document.activeElement.id)).toBe('closeHelpBtn');
 for(const [key,target] of [['Shift+Tab','extraTopic'],['Tab','closeHelpBtn']]){
  await browser.locator('#helpModalTitle').click();
  await browser.keyboard.press(key);
  expect(await browser.evaluate(()=>document.activeElement.id)).toBe(target);
 }
 await browser.keyboard.press('r'); await expect(browser.locator('#stateDisplay')).toHaveText(solved);
 await browser.keyboard.press('Escape'); await expect(browser.locator('#helpModal')).toHaveAttribute('class','modal-overlay');
 await screen.getByRole('button','Help and shortcuts',{exact:true}).tap(); await screen.getByRole('button','Close help',{exact:true}).tap();
 expect(await browser.evaluate(()=>document.activeElement.id)).toBe('helpBtn');
 await screen.getByRole('button','Help and shortcuts',{exact:true}).tap();
 await browser.mouse.move(4,4);
 await browser.mouse.down();
 await browser.mouse.up();
 await expect(browser.locator('#helpModal')).toHaveAttribute('class','modal-overlay');
 expect(await browser.evaluate(()=>document.activeElement.id)).toBe('helpBtn');
 await browser.locator('h1').tap(); await browser.keyboard.press('r'); await expect(browser.locator('#status')).toContainText('Reset complete');
 await browser.keyboard.press('Enter'); await expect(browser.locator('#status')).toContainText('Already solved');
});

test('375px and 1440px actual cube layouts remain contained',async({app,browser})=>{
 await app.open('/'); for(const width of [375,1440]) {
  await browser.setViewport({width,height:900});
  expect(await browser.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  expect(await browser.evaluate(()=>{const r=document.querySelector('#cubeCanvas').getBoundingClientRect(); return r.width>0&&r.left>=0&&r.right<=innerWidth;})).toBe(true);
  await app.screenshot(`cube-${width}`);
 }
});

test('missing 3D dependency retains usable logical cube and solver',async({app,screen,browser})=>{
 await browser.route('**/vendor/three.min.js',r=>r.abort()); await app.open('/');
 await expect(browser.locator('#renderNotice')).toBeVisible(); await screen.getByRole('button','U',{exact:true}).tap();
 const [up,front,down]=await browser.evaluate(()=>{
  return ['U2','F0','D0'].map(position=>
   document.querySelector(`#asciiCube [data-position="${position}"]`).getBoundingClientRect().left
  );
 });
 expect(Math.abs(up-front)).toBeLessThan(1);
 expect(Math.abs(down-front)).toBeLessThan(1);
 expect(await browser.evaluate(()=>state)).not.toBe(solved); await screen.getByRole('button','Solve Cube',{exact:false}).tap();
 await expect(browser.locator('#status')).toContainText('Solved in 1 moves'); await expect(browser.locator('#stateDisplay')).toHaveText(solved);
});

test('actual background worker BFS result replays to solved state',async({app,browser})=>{
 await app.open('/'); const r=await browser.evaluate(()=>new Promise(resolve=>{
  const initial=applyCubeMove('F',applyCubeMove('R',SOLVED_STATE));const worker=new Worker('web-worker-solver.js');
  worker.onmessage=e=>{if(e.data.type==='complete'){worker.terminate();resolve({data:{solution:e.data.solution,nodes:e.data.nodesExplored},initial});}};
  worker.postMessage({type:'solve',state:initial,algorithm:'bfs'});
 }));
 expect(r.data.solution.length).toBeGreaterThan(0); expect(await browser.evaluate(r=>r.data.solution.reduce((s,m)=>applyCubeMove(m,s),r.initial),r)).toBe(solved);
});

test('both real Python CLI implementations and Part 2 search command flows',async()=>{
 const r=JSON.parse(execFileSync('python3',['tests/tester-army/python_flows.py'],{encoding:'utf8',timeout:60000}));
 expect(r.part1).toBe(true); expect(r.bfs).toBe(true); expect(r.ids).toBe(true); expect(r.scramble).toBe(true); expect(r.demo).toBe(true); expect(r.benchmark).toBe(true);
});

test('real reduced-motion media and disabled WebGL keep usable solver',async({app})=>{
 const r=JSON.parse(execFileSync(process.execPath,['tests/tester-army/media.mjs',app.baseUrl],{encoding:'utf8',timeout:60000}));
 expect(r.reduced).toBe(true);expect(r.webgl_fallback).toBe(true);
});
