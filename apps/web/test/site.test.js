// Checks the built pages in dist/. `npm test` builds them first.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { cutNotice } from '../src/privacy.ts';

const dist = new URL('../dist/', import.meta.url);
const files = readdirSync(dist, { recursive: true }).map((name) => name.replaceAll('\\', '/'));
const read = (pattern) =>
  files.filter((name) => pattern.test(name)).map((name) => [name, readFileSync(new URL(name, dist), 'utf8')]);
const pages = read(/\.html$/);

const entities = { amp: '&', quot: '"', apos: "'", sol: '/', bsol: '\\', colon: ':', period: '.', tab: '\t', newline: '\n' };

/** The text as a browser reads it in an address: entities decoded, line breaks dropped, \ is / */
function asAddress(text) {
  return text
    .replace(/&#x([\da-f]{1,6});?/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&#(\d{1,7});?/g, (_, number) => String.fromCharCode(Number(number)))
    .replace(/&([a-z]+);/gi, (all, name) => entities[name.toLowerCase()] ?? all)
    .replace(/[\t\n\r]/g, '')
    .replaceAll('\\', '/');
}

/** An SVG names its language with a web address, but nothing is loaded from it. */
const isOutside = (text) => /\/\/|\b(?:https?|wss?|ftp):/i.test(asAddress(text).replaceAll('http://www.w3.org/', ''));

/** Outside addresses in CSS. Comments load nothing. */
const cssProblems = (css) => (isOutside(css.replace(/\/\*[^]*?\*\//g, '')) ? ['CSS with an outside address'] : []);

/** Everything in HTML or SVG that runs code or loads from outside. Only plain and canonical links may lead outside. */
function htmlProblems(html) {
  const problems = [];
  for (const start of html.matchAll(/<([a-z][^\s/>]*)/gi)) {
    const tag = start[1].toLowerCase();
    const attributes = [];
    const next = /[\s/]*([^\s/>=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]*)))?/y;
    next.lastIndex = start.index + start[0].length;
    for (let found; (found = next.exec(html)); ) {
      attributes.push([found[1].toLowerCase(), found[2] ?? found[3] ?? found[4] ?? '']);
    }
    const has = (name, value) => attributes.some(([n, v]) => n === name && v.trim().toLowerCase() === value);

    if (tag === 'script') problems.push('script');
    if (tag === 'meta' && has('http-equiv', 'refresh')) problems.push('meta refresh');
    for (const [name, value] of attributes) {
      const mayLeadOutside = name === 'href' && (tag === 'a' || (tag === 'link' && has('rel', 'canonical')));
      if (name.startsWith('on')) problems.push(`${tag} ${name}`);
      else if (/^[\0- ]*javascript:/i.test(asAddress(value))) problems.push(`${tag} ${name} with code`);
      else if (!mayLeadOutside && isOutside(value)) problems.push(`${tag} ${name} with an outside address`);
    }
  }
  for (const [, css] of html.matchAll(/<style[^>]*>([^]*?)<\/style/gi)) problems.push(...cssProblems(css));
  return problems;
}

test('the check finds everything that runs code or loads from outside', () => {
  const bad = [
    '<script>1</script>',
    '<SCRIPT src=/a.js></SCRIPT>',
    '<body onload="go()">',
    '<img src="/a.png"onerror=go()>',
    '<svg/onload=go()>',
    '<a href="javascript:go()">x</a>',
    '<a href=" JaVa&#x73;cript&colon;go()">x</a>',
    '<img src="https://x.example/a.png">',
    '<img src=//x.example/a.png>',
    '<IMG SRC = HTTPS://X.EXAMPLE/A.PNG>',
    '<img src="/\\x.example/a.png">',
    '<img src="&#47;&#47;x.example/a.png">',
    "<p title=it's><img src='https://x.example/a.png'>",
    '<img alt="a > b" src="https://x.example/a.png">',
    '<img srcset="/a.png 1x, https://x.example/a.png 2x">',
    '<link rel="preload" as="image" imagesrcset="/a.png 1x, //x.example/a.png 2x">',
    '<link rel="stylesheet" href="https://x.example/a.css">',
    '<link rel="preconnect" href="https://x.example">',
    '<base href="https://x.example/">',
    '<video poster="https://x.example/a.png"></video>',
    '<object data="https://x.example/a.svg"></object>',
    '<embed src="https://x.example/a.svg">',
    '<iframe src="https://x.example"></iframe>',
    '<iframe srcdoc="&lt;img src=https://x.example/a.png&gt;"></iframe>',
    '<form action="https://x.example"></form>',
    '<button formaction="https://x.example">x</button>',
    '<a href="/privacy" ping="https://x.example">x</a>',
    '<svg><image href="https://x.example/a.png"/><use xlink:href="//x.example/a.svg#b"/></svg>',
    '<meta http-equiv="refresh" content="0; url=/privacy">',
    '<META HTTP-EQUIV=Refresh CONTENT="0; url=https://x.example">',
    '<p style="background: url(//x.example/a.png)">x</p>',
    '<style>@import "https://x.example/a.css";</style>',
    '<style>p { background: URL( "//x.example/a.png" ) }</style>',
  ];
  for (const html of bad) assert.notDeepEqual(htmlProblems(html), [], html);
  for (const css of ['@import url(https://x.example/a.css);', '@IMPORT "//x.example/a.css";', 'p{src:url(HTTP://x.example/a)}']) {
    assert.notDeepEqual(cssProblems(css), [], css);
  }
});

test('the check allows plain links, a canonical link and files of the site itself', () => {
  const good = [
    '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>',
    '<A HREF=https://x.example>x</A>',
    '<link rel="canonical" href="https://x.example/privacy">',
    '<link rel="stylesheet" href="/_astro/a.css">',
    '<img src="/a.png" srcset="/a.png 1x, /b.png 2x" alt="On and off">',
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><path d="M0 0"/></svg>',
    '<meta name="description" content="Coming soon: iPhone first">',
    '<p>Read https://x.example or javascript: as plain text</p>',
    '<style>/* https://x.example */ p { background: url(/a.png) }</style>',
  ];
  for (const html of good) assert.deepEqual(htmlProblems(html), [], html);
  assert.deepEqual(cssProblems('@font-face{src:url(/_astro/a.woff2)format("woff2")}'), []);
});

test('home and privacy are built', () => {
  assert.deepEqual(pages.map(([name]) => name).sort(), ['index.html', 'privacy.html']);
});

test('the site has no JavaScript and loads nothing from outside', () => {
  assert.deepEqual(read(/\.[cm]?js$/), []);
  for (const [name, text] of read(/\.(html|svg)$/)) assert.deepEqual(htmlProblems(text), [], name);
  for (const [name, text] of read(/\.css$/)) assert.deepEqual(cssProblems(text), [], name);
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

test('every page has one h1 and skips no heading level', () => {
  for (const [name, html] of pages) {
    const levels = [...html.matchAll(/<h([1-6])/g)].map((match) => Number(match[1]));
    assert.equal(levels.filter((level) => level === 1).length, 1, name);
    assert.equal(levels[0], 1, name);
    levels.forEach((level, i) => assert.ok(i === 0 || level <= levels[i - 1] + 1, `${name}: ${levels}`));
  }
});

/** The words of a page without tags or spaces */
const words = (html) =>
  asAddress(html.replace(/<style[^]*?<\/style>|<[^>]+>/g, '')).replace(/\s/g, '');

test('every page says what is not there yet, and credits OpenStreetMap', () => {
  for (const [name, html] of pages) {
    assert.ok(words(html).includes(words('Coming soon to the App Store.')), name);
    assert.ok(words(html).includes(words("The Android app isn't available yet.")), name);
    assert.match(html, /<a [^>]*href="https:\/\/www\.openstreetmap\.org\/copyright"[^>]*>© OpenStreetMap contributors<\/a>/, name);
  }
});

test('no bold text or link is glued to the word before it', () => {
  for (const [name, html] of pages) assert.doesNotMatch(html, /[\w.,:]<(?:strong|a)[\s>]/, name);
});

const page = (wanted) => pages.find(([name]) => name === wanted)[1];

test('only the draft notice asks search engines to stay away', () => {
  assert.match(page('privacy.html'), /<meta name="robots" content="noindex"/);
  assert.doesNotMatch(page('index.html'), /noindex/);
});

test('the privacy page has the draft box, then the notice word for word, and no notes for the reviewer', () => {
  const file = readFileSync(new URL('../../../PRIVACY.md', import.meta.url), 'utf8').replaceAll('\r', '');
  const notice = file
    .slice(file.indexOf('## If a friend added you to a plan'), file.indexOf('\n---\n'))
    .replace(/^\|[-| ]+\|$/gm, '')
    .replace(/^(#+|-|\d+\.) /gm, '')
    .replace(/\*\*|\|/g, '');
  const main = page('privacy.html').match(/<main[^]*<\/main>/)[0];
  const [box, rest] = words(main).split(words('If a friend added you to a plan'));
  assert.ok(box.includes(words('Draft. Not in force.')));
  assert.equal(words('If a friend added you to a plan') + rest, words(notice));
});

test('the notice is cut only when all its edges are there', () => {
  const start = '<h2 id="a">If a friend added you to a plan</h2>';
  const last = '<h2>Who is responsible</h2><p>Nobody yet</p>';
  const notes = '<h2>Notes for the legal reviewer (not part of the notice)</h2><p>Secret</p>';
  assert.equal(cutNotice(`<h1>Title</h1>${start}${last}<hr>${notes}`), start + last);

  assert.throws(() => cutNotice(`<h1>Title</h1>${last}<hr>${notes}`), /If a friend/);
  assert.throws(() => cutNotice(`${start}${last}${notes}`), /---/);
  assert.throws(() => cutNotice(`${start}${last}${notes}<hr><p>More</p>`), /Notes for the legal reviewer/);
  assert.throws(() => cutNotice(`${start}<hr>${last}<hr>${notes}`), /Who is responsible/);
});
