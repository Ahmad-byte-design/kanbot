import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const svg = await readFile(new URL('../public/kanbot-icon.svg', import.meta.url), 'utf8');
const outDir = new URL('../public/', import.meta.url);

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 512, height: 512 } });

async function shot(name, size, { background = 'transparent', inset = 0 } = {}) {
  const inner = size - inset * 2;
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<!doctype html><html><head><style>
      html,body{margin:0;width:100%;height:100%;background:${background};}
      .wrap{width:${size}px;height:${size}px;display:grid;place-items:center;}
      .icon{width:${inner}px;height:${inner}px;display:block;}
      .icon svg{width:100%;height:100%;display:block;}
    </style></head><body><div class="wrap"><div class="icon">${svg}</div></div></body></html>`,
  );
  await page.screenshot({
    path: new URL(name, outDir).pathname,
    omitBackground: background === 'transparent',
  });
}

await shot('pwa-192x192.png', 192);
await shot('pwa-512x512.png', 512);
await shot('pwa-maskable-512x512.png', 512, { background: '#4f46e5', inset: 56 });
await shot('apple-touch-icon.png', 180, { background: '#4f46e5', inset: 20 });

await browser.close();
console.log('icons written');
