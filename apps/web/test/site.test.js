// Checks the built pages in dist/. `npm test` builds them first.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const dist = new URL('../dist/', import.meta.url);
const files = readdirSync(dist, { recursive: true }).map((name) => name.replaceAll('\\', '/'));
const read = (name) => readFileSync(new URL(name, dist), 'utf8');
const pages = files.filter((name) => name.endsWith('.html')).map((name) => [name, read(name)]);
const styles = files.filter((name) => name.endsWith('.css')).map((name) => [name, read(name)]);

test('home and privacy are built', () => {
  const names = pages.map(([name]) => name);
  assert.ok(names.includes('index.html'));
  assert.ok(names.includes('privacy.html'));
});

test('no page has JavaScript', () => {
  assert.deepEqual(files.filter((name) => /\.m?js$/.test(name)), []);
  for (const [name, html] of pages) assert.doesNotMatch(html, /<script/i, name);
});

test('nothing loads from another company', () => {
  // A plain link to another site is fine. Loading a file from one is not.
  const loads = /<(?!a\s)[a-z]+\s[^>]*\b(?:src|srcset|href)=["']?(?:https?:)?\/\/|url\(\s*["']?(?:https?:)?\/\/|@import/i;
  for (const [name, text] of [...pages, ...styles]) assert.doesNotMatch(text, loads, name);
});

test('no page links to an app store', () => {
  for (const [name, html] of pages) {
    assert.doesNotMatch(html, /apps\.apple\.com|itunes\.apple\.com|itms|play\.google\.com|market:\/\//i, name);
  }
});

test('every page has its own title and description', () => {
  const seen = new Set();
  for (const [name, html] of pages) {
    for (const pattern of [/<title>([^<]+)<\/title>/, /<meta name="description" content="([^"]+)"/]) {
      const text = html.match(pattern)?.[1];
      assert.ok(text, `${name} misses ${pattern}`);
      assert.ok(!seen.has(text), `${name} repeats "${text}"`);
      seen.add(text);
    }
  }
});
