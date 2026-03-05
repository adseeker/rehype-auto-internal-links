import { test } from 'node:test';
import assert from 'node:assert/strict';
import { unified } from 'unified';
import rehypeParse from 'rehype-parse';
import rehypeStringify from 'rehype-stringify';
import { rehypeAutoInternalLinks } from '../index.js';

/** Run the plugin on an HTML fragment and return the output string */
async function process(html, options = {}) {
  const result = await unified()
    .use(rehypeParse, { fragment: true })
    .use(rehypeAutoInternalLinks, options)
    .use(rehypeStringify)
    .process(html);
  return String(result);
}

// ---------------------------------------------------------------------------

test('replaces a keyword with an anchor link', async () => {
  const out = await process('<p>Learn about burn rate today.</p>', {
    keywordMap: { 'burn rate': { href: '/glossary/burn-rate' } },
  });
  assert.ok(out.includes('<a href="/glossary/burn-rate">burn rate</a>'));
});

test('preserves original casing of the matched text', async () => {
  const out = await process('<p>Understanding Burn Rate is key.</p>', {
    keywordMap: { 'burn rate': { href: '/glossary/burn-rate' } },
  });
  assert.ok(out.includes('<a href="/glossary/burn-rate">Burn Rate</a>'));
});

test('does not link more than maxLinksPerPage times', async () => {
  const html = '<p>alpha beta</p><p>gamma delta</p><p>epsilon zeta</p>';
  const keywordMap = {
    alpha: { href: '/a' },
    beta:  { href: '/b' },
    gamma: { href: '/c' },
  };
  const out = await process(html, { keywordMap, maxLinksPerPage: 2 });
  const matches = out.match(/<a href=/g) ?? [];
  assert.equal(matches.length, 2);
});

test('does not link inside <code> elements', async () => {
  const out = await process('<p>Use <code>burn rate</code> carefully.</p>', {
    keywordMap: { 'burn rate': { href: '/glossary/burn-rate' } },
  });
  assert.ok(!out.includes('<a href='));
});

test('does not link inside headings', async () => {
  const out = await process('<h2>What is burn rate?</h2>', {
    keywordMap: { 'burn rate': { href: '/glossary/burn-rate' } },
  });
  assert.ok(!out.includes('<a href='));
});

test('does not link inside existing <a> elements', async () => {
  const out = await process('<p>See <a href="/other">burn rate</a> here.</p>', {
    keywordMap: { 'burn rate': { href: '/glossary/burn-rate' } },
  });
  // The existing link should remain unchanged, no double-wrapping
  assert.ok(!out.includes('<a href="/glossary/burn-rate">'));
});

test('matches longer keywords before shorter substrings', async () => {
  const out = await process('<p>product-market fit matters.</p>', {
    keywordMap: {
      'product': { href: '/glossary/product' },
      'product-market fit': { href: '/glossary/pmf' },
    },
  });
  assert.ok(out.includes('<a href="/glossary/pmf">product-market fit</a>'));
  assert.ok(!out.includes('<a href="/glossary/product">'));
});

test('does not self-link when current file slug matches the href', async () => {
  const file = { history: ['/content/glossary/burn-rate.md'] };

  // We need to call the plugin directly since unified does not expose file.history easily
  // Instead we use a VFile to simulate the current page
  const { VFile } = await import('vfile');
  const vfile = new VFile({ path: '/content/glossary/burn-rate.md', value: '<p>burn rate is key.</p>' });

  const result = await unified()
    .use(rehypeParse, { fragment: true })
    .use(rehypeAutoInternalLinks, {
      keywordMap: { 'burn rate': { href: '/glossary/burn-rate' } },
    })
    .use(rehypeStringify)
    .process(vfile);

  assert.ok(!String(result).includes('<a href='));
});

test('links each keyword only once per page', async () => {
  const out = await process('<p>burn rate here, burn rate there.</p>', {
    keywordMap: { 'burn rate': { href: '/glossary/burn-rate' } },
    maxLinksPerPage: 10,
  });
  const matches = out.match(/<a href=/g) ?? [];
  assert.equal(matches.length, 1);
});
