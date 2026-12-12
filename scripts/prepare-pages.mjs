import fs from 'node:fs';
import path from 'node:path';

const distDir = path.resolve(process.cwd(), 'dist');
const indexFile = path.join(distDir, 'index.html');
const fallbackFile = path.join(distDir, '404.html');
const nojekyllFile = path.join(distDir, '.nojekyll');

if (!fs.existsSync(distDir) || !fs.existsSync(indexFile)) {
  console.error('Error: dist/index.html no existe. Ejecuta primero expo export --platform web.');
  process.exit(1);
}

fs.writeFileSync(nojekyllFile, '');
fs.copyFileSync(indexFile, fallbackFile);

console.log('GitHub Pages files ready: dist/.nojekyll and dist/404.html');
