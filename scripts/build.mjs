import { mkdir, cp, readFile, writeFile } from 'node:fs/promises';
await mkdir('dist/vendor', {recursive:true});
await cp('frontend/public/legacy-2x2-solver','dist',{recursive:true});
await cp('frontend/public/rubiks-ai-logo.png','dist/rubiks-ai-logo.png');
await cp('node_modules/three/build/three.min.js','dist/vendor/three.min.js');
await cp('node_modules/three/examples/js/controls/OrbitControls.js','dist/vendor/OrbitControls.js');
const html=(await readFile('dist/index.html','utf8')).replace('https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js','vendor/three.min.js').replace('https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/OrbitControls.js','vendor/OrbitControls.js');
await writeFile('dist/index.html',html);
