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

const page = (wanted) => pages.find(([name]) => name === wanted)[1];

/** The words of a page without tags or spaces */
const words = (html) =>
  asAddress(html.replace(/<style[^]*?<\/style>|<[^>]+>/g, '')).replace(/\s/g, '');

/** The sentences that keep the site honest, per part of the page */
const promises = [
  ['index.html', /<header[^]*?<\/header>/, ['iPhone first. Coming soon to the App Store.', "The Android app isn't available yet."]],
  [
    'index.html',
    /<section[^>]*="example"[^]*?<\/section>/,
    [
      'Example with made-up people and places. By car, without traffic. Daytime in the city often takes twice as long.',
      "Much farther 58 min, Bea's travel",
      "Fairest 34 min, Bea's travel",
    ],
  ],
  ['index.html', /<section[^>]*="limits"[^]*?<\/section>/, ["It doesn't know live traffic, opening hours"]],
  ...['index.html', 'privacy.html'].map((name) => [
    name,
    /<footer[^]*?<\/footer>/,
    [
      "iPhone first. Coming soon to the App Store. The Android app isn't available yet.",
      'Place data and travel times: © OpenStreetMap contributors',
      'This website uses no cookies and no trackers.',
    ],
  ]),
  [
    'privacy.html',
    /<main[^]*?<h2/,
    [
      'Draft. Not in force. No lawyer has reviewed this notice, and it is not legal advice. AHA is still being built and ' +
        'nobody outside the project uses it yet. This describes the finished app. Items marked [not decided] must be ' +
        'filled in before any real person uses AHA.',
    ],
  ],
];

test('each part of a page keeps its key sentences', () => {
  for (const [name, part, sentences] of promises) {
    const text = words(page(name).match(part)?.[0] ?? '');
    for (const sentence of sentences) assert.ok(text.includes(words(sentence)), `${name} ${part}: ${sentence}`);
  }
});

test('links lead only to files of the site and to the OpenStreetMap credit', () => {
  for (const [name, html] of pages) {
    const links = [...html.matchAll(/<(?:a|link)\s[^>]*?href="([^"]*)"/g)].map((match) => match[1]);
    assert.ok(links.includes('https://www.openstreetmap.org/copyright'), name);
    for (const link of links.filter((address) => address !== 'https://www.openstreetmap.org/copyright')) {
      const file = link === '/' ? 'index.html' : link.replace(/^\//, '');
      assert.ok(link.startsWith('/') && (files.includes(file) || files.includes(`${file}.html`)), `${name}: ${link}`);
    }
  }
});

test('language, table names, focus and reduced motion are there', () => {
  for (const [name, html] of pages) assert.match(html, /<html lang="en"/, name);
  assert.equal(page('index.html').match(/<th\s[^>]*scope="row"/g)?.length, 7);
  const css = read(/\.css$/).map(([, text]) => text).join('');
  assert.match(css, /a:focus-visible\{[^}]*outline:3px solid/);
  assert.match(css, /prefers-reduced-motion:reduce\)\{[^}]*animation-name:fade!important/);
});

test('no bold text or link is glued to the word before it', () => {
  for (const [name, html] of pages) assert.doesNotMatch(html, /[\w.,:]<(?:strong|a)[\s>]/, name);
});

test('only the draft notice asks search engines to stay away', () => {
  assert.match(page('privacy.html'), /<meta name="robots" content="noindex"/);
  assert.doesNotMatch(page('index.html'), /noindex/);
});

test('the privacy page has the notice word for word, and no notes for the reviewer', () => {
  const file = readFileSync(new URL('../../../PRIVACY.md', import.meta.url), 'utf8').replaceAll('\r', '');
  const notice = file
    .slice(file.indexOf('## If a friend added you to a plan'), file.indexOf('\n---\n'))
    .replace(/^\|[-| ]+\|$/gm, '')
    .replace(/^(#+|-|\d+\.) /gm, '')
    .replace(/\*\*|\|/g, '');
  const main = page('privacy.html').match(/<main[^]*<\/main>/)[0];
  const [, rest] = words(main).split(words('If a friend added you to a plan'));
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
