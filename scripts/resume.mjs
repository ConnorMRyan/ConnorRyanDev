// Prints /resume/ to public/connor-ryan-resume.pdf. Build, run `npx vite preview --port 4173`, run this, then build again.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto('http://localhost:4173/resume/', { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
await page.evaluate(() => { document.title = 'Connor Ryan, resume'; });
await page.pdf({ path: 'public/connor-ryan-resume.pdf', format: 'Letter', preferCSSPageSize: true, tagged: true });
await browser.close();
