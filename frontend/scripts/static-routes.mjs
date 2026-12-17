import { copyFile, mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

// GitHub Pages serves 404.html with a 404 even when the client router succeeds.
// Materialize known entry points only for the project-site base path.
const root = 'dist';
const entry = join(root, 'index.html');
const html = await readFile(entry, 'utf8');
const routes = [
  'part-1',
  'part-1/live',
  'part-1/multiplayer',
  'live',
  'labs/multiplayer',
  'classic',
  'part-2',
];

if (html.includes('/ai-rubiks-cube/')) {
  for (const route of routes) {
    const directory = join(root, route);
    await mkdir(directory, { recursive: true });
    await copyFile(entry, join(directory, 'index.html'));
  }
}
