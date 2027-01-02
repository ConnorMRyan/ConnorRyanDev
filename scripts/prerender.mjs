// Runs after the two Vite builds. Writes each page's content and link-preview tags into its HTML file.
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { html, PAGES, SITE } from '../dist-server/server.js';
import { validateInternalLinks } from './validate-links.mjs';

const escape = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const renderedPages = new Map();

for (const { path, title, description } of PAGES) {
  const file = `dist${path}index.html`;
  const image = `/og/${path === '/' || path === '/resume/' || path.startsWith('/notes/') ? 'home' : path.slice(1, -1)}.png`;
  if (!existsSync(`dist${image}`)) throw new Error(`Missing link preview image: ${image}`);
  const tags = [
    `<title>${escape(title)}</title>`,
    `<meta name="description" content="${escape(description)}" />`,
    `<link rel="canonical" href="${SITE}${path}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:title" content="${escape(title)}" />`,
    `<meta property="og:description" content="${escape(description)}" />`,
    `<meta property="og:url" content="${SITE}${path}" />`,
    `<meta property="og:image" content="${SITE}${image}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
  ];
  if (path === '/') {
    const person = {
      '@context': 'https://schema.org',
      '@type': 'Person',
      name: 'Connor Ryan',
      url: SITE,
      jobTitle: 'Software Engineer',
      worksFor: { '@type': 'Organization', name: 'JPMorgan Chase' },
      sameAs: ['https://github.com/ConnorMRyan', 'https://www.linkedin.com/in/connor-ryan-50637a183/'],
    };
    tags.push(`<script type="application/ld+json">${JSON.stringify(person)}</script>`);
  }
  const page = readFileSync(file, 'utf8')
    .replace(/<title>.*<\/title>/, () => tags.join('\n    '))
    .replace('<div id="root"></div>', () => `<div id="root">${html(path)}</div>`);
  renderedPages.set(path, page);
  writeFileSync(file, page);
}

const linkErrors = validateInternalLinks(renderedPages, (p) => existsSync(`dist${p}`));
if (linkErrors.length > 0) {
  throw new Error(`Broken internal links detected during prerender:\n- ${linkErrors.join('\n- ')}`);
}

const urls = PAGES.map((p) => `  <url><loc>${SITE}${p.path}</loc></url>`).join('\n');
writeFileSync('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
writeFileSync('dist/robots.txt', `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
rmSync('dist-server', { recursive: true });
