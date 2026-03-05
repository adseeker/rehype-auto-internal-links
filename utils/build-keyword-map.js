/**
 * build-keyword-map
 *
 * Utility that scans a directory of Markdown/MDX content files and builds a
 * keyword → URL map by reading the `primaryKeyword` frontmatter field from each file.
 *
 * Designed for use at build time (e.g. inside astro.config.mjs).
 *
 * @param {object} options
 * @param {string} options.contentRoot  - Absolute path to the content root directory
 * @param {string[]} [options.sections] - Subdirectory names to scan (default: ['glossary', 'guides', 'concepts', 'articles'])
 * @param {string} [options.locale]     - Locale subfolder to look inside each section (default: 'en')
 * @returns {Record<string, { href: string }>}
 *
 * @example
 * // astro.config.mjs
 * import { buildKeywordMap } from 'rehype-auto-internal-links/build-keyword-map';
 * import { resolve, dirname } from 'path';
 * import { fileURLToPath } from 'url';
 *
 * const __dirname = dirname(fileURLToPath(import.meta.url));
 * const keywordMap = buildKeywordMap({
 *   contentRoot: resolve(__dirname, 'src/content'),
 * });
 */

import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

export function buildKeywordMap({
  contentRoot,
  sections = ['glossary', 'guides', 'concepts', 'articles'],
  locale = 'en',
} = {}) {
  if (!contentRoot) {
    throw new Error('[rehype-auto-internal-links] buildKeywordMap requires a contentRoot path');
  }

  const map = {};

  for (const section of sections) {
    const dir = locale ? join(contentRoot, section, locale) : join(contentRoot, section);
    let files;
    try {
      files = readdirSync(dir);
    } catch {
      // Section directory doesn't exist — skip silently
      continue;
    }

    for (const file of files) {
      if (!file.endsWith('.md') && !file.endsWith('.mdx')) continue;

      const raw = readFileSync(join(dir, file), 'utf8');

      // Skip drafts
      if (/^published:\s*false\s*$/m.test(raw)) continue;

      // Extract primaryKeyword from frontmatter
      const kwMatch = raw.match(/^primaryKeyword:\s*["']?(.+?)["']?\s*$/m);
      if (!kwMatch) continue;

      const slug = file.replace(/\.(mdx?)$/, '').replace(/\.md$/, '');
      const keyword = kwMatch[1].trim().toLowerCase();

      map[keyword] = { href: `/${section}/${slug}` };
    }
  }

  return map;
}
