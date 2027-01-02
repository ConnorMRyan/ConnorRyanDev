// Draws the link preview images in public/og from the running site. Needs Playwright, and `npm run preview` on port 4173.
// Run it by hand after a visual change: node scripts/previews.mjs
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const SITE = 'http://localhost:4173';

const CARDS = [
  { id: 'home', path: '/', pick: '.live-map canvas', wait: 7000, title: 'Connor Ryan', text: 'Backend & AI/ML Engineer', bg: '#fff', ink: '#11182b' },
  { id: 'redistricting', path: '/redistricting/', pick: '.live-map canvas', wait: 7000, title: 'Same voters, new lines', text: 'Blue wins 2 seats, or 14. You choose.', bg: '#fff', ink: '#11182b', size: 72 },
  { id: 'nadir', path: '/nadir/', pick: '.surface', wait: 3500, title: 'Which way is down?', text: 'Five optimizers race to the bottom', bg: '#11182b', ink: '#fff', fit: 'cover' },
  { id: 'coffeeshop', path: '/coffeeshop/', pick: '.pair > :last-child canvas', wait: 11000, title: 'CoffeeShop', text: 'Agents that learn from each other', bg: '#1f5fd6', ink: '#fff', size: 78, fit: 'contain' },
  { id: 'dooom', path: '/dooom/', pick: '.screen canvas', wait: 4000, title: 'DOOOM', text: 'A shooter with no image files. Play it in your browser.', bg: '#2a0c07', ink: '#fff' },
  { id: 'nigirimon', path: '/nigirimon/', pick: '.roster', wait: 800, title: 'PokeMaven', text: 'A Java battle engine, now with sushi', bg: '#ffc93c', ink: '#11182b', size: 70 },
  { id: 'blueprints', path: '/blueprints/', pick: '.plan-view', wait: 3500, title: 'A PDF you can measure', text: 'BluePrints reads drawings as geometry', bg: '#123a8c', ink: '#fff', size: 72, fit: 'contain' },
  { id: 'zetastar', path: '/zetastar/', pick: '.battle', wait: 12000, title: 'Outgunned, then unstoppable', text: 'A StarCraft II bot’s comeback win', bg: '#11182b', ink: '#fff', size: 64, fit: 'contain' },
  { id: 'kilnrun', path: '/kilnrun/', pick: '.kiln-pair > :first-child svg', wait: 2500, title: 'Can you beat the bot?', text: 'Kilnrun, a game for testing learning agents', bg: '#19272e', ink: '#fff', size: 72, fit: 'contain' },
  { id: 'isaac-rl', path: '/isaac-rl/', pick: '.kiln-pair > :last-child .isaac-stage', wait: 2500, title: '0/32 to 25/32', text: 'Isaac-RL, a JAX dungeon simulator and PPO trainer', bg: '#241c1a', ink: '#fff', size: 76, fit: 'contain' },
  { id: 'readme', path: '/readme/', pick: '.readme blockquote', wait: 300, title: 'README for Future Employers', text: 'What I value, and what I won’t compromise', bg: '#11182b', ink: '#fff', size: 62, fit: 'contain' },
];

const browser = await chromium.launch();
const only = process.argv[2]; // Optional: redraw a single card, such as `readme`.
for (const card of CARDS) {
  if (only && card.id !== only) continue;
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(SITE + card.path);
  await page.waitForTimeout(card.wait);
  if (card.id === 'dooom') {
    // Keep the frame with the most demon in it.
    await page.evaluate(async (pick) => {
      const canvas = document.querySelector(pick);
      let most = -1;
      for (let n = 0; n < 100; n++) {
        await new Promise((next) => setTimeout(next, 100));
        const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
        let red = 0;
        for (let i = 0; i < data.length; i += 4) if (data[i] > 140 && data[i + 1] < 60) red++;
        if (red <= most || red > canvas.width * canvas.height * 0.3) continue;
        most = red;
        window.frame = canvas.toDataURL();
      }
      canvas.toDataURL = () => window.frame;
    }, card.pick);
  }
  const art = (await page.evaluate((pick) => document.querySelector(pick)?.toDataURL?.(), card.pick))
    ?? `data:image/png;base64,${(await page.locator(card.pick).screenshot()).toString('base64')}`;
  await page.setViewportSize({ width: 1200, height: 630 });
  await page.evaluate(({ art, title, text, bg, ink, size = 88, fit = 'cover' }) => {
    document.body.innerHTML = `
      <div style="position:fixed;inset:0;display:flex;background:${bg};color:${ink}">
        <div style="flex:none;width:520px;padding:60px 30px 60px 64px;display:flex;flex-direction:column;justify-content:space-between">
          <div>
            <h1 style="font-size:${size}px;line-height:1;font-weight:800;letter-spacing:-0.03em">${title}</h1>
            <p style="font-size:34px;line-height:1.25;margin:24px 0 0">${text}</p>
          </div>
          <b style="font-size:28px">connorryan.dev</b>
        </div>
        <img src="${art}" style="width:680px;height:630px;object-fit:${fit};image-rendering:${title === 'DOOOM' ? 'pixelated' : 'auto'}">
      </div>`;
  }, { ...card, art, text: card.text.replace('&', '&amp;') });
  await page.waitForTimeout(200);
  await page.screenshot({ path: `public/og/${card.id}.png` });
  await page.close();
}
await browser.close();
