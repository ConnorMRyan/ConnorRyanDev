export function extractIds(html: string): Set<string>;
export function extractHrefs(html: string): string[];
export function validateInternalLinks(
  pagesByPath: Map<string, string>,
  fileExists?: (path: string) => boolean,
): string[];
