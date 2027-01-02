// Validates internal <a href="..."> routes and #fragment anchors in prerendered HTML.

const ID_RE = /\bid\s*=\s*(?:"([^"]+)"|'([^']+)')/gi;
const ANCHOR_HREF_RE = /<a\b[^>]*?\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;

/** Return all element IDs rendered in an HTML string. */
export function extractIds(html) {
  const ids = new Set();
  for (const match of html.matchAll(ID_RE)) {
    const id = match[1] ?? match[2];
    if (id) ids.add(id);
  }
  return ids;
}

/** Return all href values on <a> elements in an HTML string. */
export function extractHrefs(html) {
  const hrefs = [];
  for (const match of html.matchAll(ANCHOR_HREF_RE)) {
    const href = (match[1] ?? match[2] ?? '').trim();
    if (href) hrefs.push(href);
  }
  return hrefs;
}

/**
 * Validate every internal link and #fragment across prerendered pages.
 * @param {Map<string, string>} pagesByPath Map of canonical route (e.g. "/coffeeshop/") -> rendered HTML.
 * @param {(path: string) => boolean} fileExists Checks whether a static file path (e.g. "/resume.pdf") exists in dist/.
 * @returns {string[]} List of human-readable errors (empty when all internal links resolve).
 */
export function validateInternalLinks(pagesByPath, fileExists = () => false) {
  const idsByPath = new Map();
  for (const [pagePath, html] of pagesByPath.entries()) {
    idsByPath.set(pagePath, extractIds(html));
  }

  const errors = [];
  for (const [pagePath, html] of pagesByPath.entries()) {
    for (const rawHref of extractHrefs(html)) {
      if (
        rawHref.startsWith('http://') ||
        rawHref.startsWith('https://') ||
        rawHref.startsWith('mailto:') ||
        rawHref.startsWith('tel:') ||
        rawHref.startsWith('javascript:') ||
        rawHref.startsWith('data:')
      ) {
        continue;
      }

      const hashIdx = rawHref.indexOf('#');
      const pathAndQuery = hashIdx >= 0 ? rawHref.slice(0, hashIdx) : rawHref;
      const fragment = hashIdx >= 0 ? rawHref.slice(hashIdx + 1) : '';
      const queryIdx = pathAndQuery.indexOf('?');
      const rawPath = queryIdx >= 0 ? pathAndQuery.slice(0, queryIdx) : pathAndQuery;

      const targetPath = rawPath === '' ? pagePath : rawPath;
      if (!targetPath.startsWith('/')) {
        errors.push(`${pagePath}: relative internal link "${rawHref}" should start with "/" or "#"`);
        continue;
      }

      const isKnownPage = idsByPath.has(targetPath);
      if (!isKnownPage) {
        if (fragment) {
          errors.push(`${pagePath}: broken internal route "${rawHref}" (unknown page "${targetPath}")`);
        } else if (!fileExists(targetPath)) {
          errors.push(`${pagePath}: broken internal link "${rawHref}" (not a page or file in dist/)`);
        }
        continue;
      }

      if (fragment && !idsByPath.get(targetPath).has(fragment)) {
        errors.push(`${pagePath}: broken anchor "${rawHref}" (id="${fragment}" not found on "${targetPath}")`);
      }
    }
  }
  return errors;
}
