import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const distDir = path.resolve(rootDir, 'dist');
const indexFile = path.join(distDir, 'index.html');
const fallbackFile = path.join(distDir, '404.html');
const nojekyllFile = path.join(distDir, '.nojekyll');
const manifestFile = path.join(distDir, 'manifest.json');
const swFile = path.join(distDir, 'sw.js');
const iconsOutDir = path.join(distDir, 'icons');

if (!fs.existsSync(distDir) || !fs.existsSync(indexFile)) {
  console.error('Error: dist/index.html no existe. Ejecuta primero expo export --platform web.');
  process.exit(1);
}

const baseUrl = (process.env.EXPO_BASE_URL || '').trim().replace(/\/+$/, '');
const scopePath = baseUrl ? `${baseUrl}/` : '/';

fs.mkdirSync(iconsOutDir, { recursive: true });
for (const iconName of ['icon-192.png', 'icon-512.png']) {
  const srcIcon = path.resolve(rootDir, 'assets', 'pwa', iconName);
  if (!fs.existsSync(srcIcon)) {
    console.error(`Error: falta el icono PWA ${srcIcon}`);
    process.exit(1);
  }
  fs.copyFileSync(srcIcon, path.join(iconsOutDir, iconName));
}

const manifest = {
  id: scopePath,
  name: 'Saldo — Finanzas Personales',
  short_name: 'Saldo',
  description: 'Control de ingresos, egresos, saldo mensual y préstamos.',
  start_url: scopePath,
  scope: scopePath,
  display: 'standalone',
  orientation: 'portrait',
  background_color: '#111318',
  theme_color: '#111318',
  icons: [
    {
      src: `${baseUrl}/icons/icon-192.png`,
      sizes: '192x192',
      type: 'image/png',
      purpose: 'any',
    },
    {
      src: `${baseUrl}/icons/icon-192.png`,
      sizes: '192x192',
      type: 'image/png',
      purpose: 'maskable',
    },
    {
      src: `${baseUrl}/icons/icon-512.png`,
      sizes: '512x512',
      type: 'image/png',
      purpose: 'any',
    },
    {
      src: `${baseUrl}/icons/icon-512.png`,
      sizes: '512x512',
      type: 'image/png',
      purpose: 'maskable',
    },
  ],
};

fs.writeFileSync(manifestFile, JSON.stringify(manifest, null, 2));

const swSource = `const CACHE_NAME = 'saldo-pwa-v1';

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(req)
      .then((response) => {
        if (response && response.status === 200) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
        }
        return response;
      })
      .catch(() => caches.match(req))
  );
});
`;

fs.writeFileSync(swFile, swSource);

let html = fs.readFileSync(indexFile, 'utf8');

const pwaHeadTags = [
  `<link rel="manifest" href="${baseUrl}/manifest.json" />`,
  `<link rel="apple-touch-icon" href="${baseUrl}/icons/icon-192.png" />`,
  `<meta name="apple-mobile-web-app-capable" content="yes" />`,
  `<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />`,
  `<meta name="apple-mobile-web-app-title" content="Saldo" />`,
  `<meta name="mobile-web-app-capable" content="yes" />`,
].join('\n    ');

if (!html.includes('rel="manifest"')) {
  html = html.replace('</head>', `    ${pwaHeadTags}\n  </head>`);
}

const swRegisterScript = `<script>
      if ('serviceWorker' in navigator) {
        window.addEventListener('load', function () {
          navigator.serviceWorker.register('${baseUrl}/sw.js', { scope: '${scopePath}' }).catch(function () {});
        });
      }
    </script>`;

if (!html.includes('serviceWorker.register')) {
  html = html.replace('</body>', `    ${swRegisterScript}\n  </body>`);
}

fs.writeFileSync(indexFile, html, 'utf8');
fs.writeFileSync(nojekyllFile, '');
fs.copyFileSync(indexFile, fallbackFile);

console.log(
  `GitHub Pages PWA ready: manifest.json, sw.js, icons/, .nojekyll, and 404.html (baseUrl="${baseUrl}")`
);
