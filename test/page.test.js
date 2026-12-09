// Checks of the page files that need no browser: the module list, the local links, the link
// preview, and the version.

import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { COMPACT_SCREEN, PICTURE_SIZE, VIEW_KEYS } from '../src/ui.js';
import { VERSION } from '../src/version.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const page = readFileSync(join(root, 'index.html'), 'utf8');

// The site is under this address. The link preview tags use it.
const SITE = 'https://knowaveragejoe.github.io/drone-show-sim/';

/** The value of each attribute with this name in the page. @param {string} name */
const attributes = (name) => [...page.matchAll(new RegExp(`\\s${name}="([^"]*)"`, 'g'))].map((match) => match[1]);

/**
 * Every module that a module imports, and the modules that they import, as paths from the
 * repository root.
 * @param {string} path
 * @param {Set<string>} found
 */
function moduleGraph(path, found = new Set()) {
  if (found.has(path)) return found;
  found.add(path);
  const text = readFileSync(join(root, path), 'utf8');
  for (const [, specifier] of text.matchAll(/(?:from|import)\s+'(\.[^']+)'/g)) {
    moduleGraph(normalize(join(dirname(path), specifier)).replaceAll('\\', '/'), found);
  }
  return found;
}

test('the page preloads exactly the modules that it imports', () => {
  const preloaded = [...page.matchAll(/<link rel="modulepreload" href="([^"]+)">/g)].map((match) => match[1]);
  assert.equal(new Set(preloaded).size, preloaded.length, 'no module is in the list twice');
  assert.deepEqual(new Set(preloaded), moduleGraph('src/main.js'));
});

test('every local link of the page is a file of the site, and every link is relative', () => {
  for (const url of [...attributes('href'), ...attributes('src')]) {
    if (url.startsWith('data:')) continue;
    assert.ok(!url.startsWith('/') && !/^[a-z]+:/i.test(url), `${url} is not relative`);
    assert.ok(existsSync(join(root, url)), `${url} is not a file`);
  }
});

test('the link preview points to a picture of the right size on the site', () => {
  const property = (name) => page.match(new RegExp(`<meta property="${name}" content="([^"]*)">`))?.[1];
  assert.equal(property('og:url'), SITE);
  const image = property('og:image');
  assert.ok(image.startsWith(SITE), image);
  const file = readFileSync(join(root, image.slice(SITE.length)));
  // A PNG file keeps its width and height at bytes 16 to 23.
  assert.equal(file.toString('latin1', 1, 4), 'PNG');
  assert.equal(file.readUInt32BE(16), Number(property('og:image:width')));
  assert.equal(file.readUInt32BE(20), Number(property('og:image:height')));
});

test('the version is the last milestone that is done', () => {
  const spec = readFileSync(join(root, 'SPEC.md'), 'utf8');
  const done = [...spec.matchAll(/^\| (\d+) \|.*\| Done \|$/gm)].map((match) => Number(match[1]));
  assert.equal(VERSION.milestone, Math.max(...done));
  assert.match(VERSION.date, /^\d{4}-\d{2}-\d{2}$/);
});

test('the script and the style sheet use the same width for the phone layout', () => {
  const style = readFileSync(join(root, 'style.css'), 'utf8');
  assert.ok(style.includes(`@media ${COMPACT_SCREEN} {`), `style.css has no @media ${COMPACT_SCREEN}`);
  // The phone layout is a sheet with three heights, and the script sets each of them.
  for (const height of ['half', 'full']) assert.ok(style.includes(`body[data-sheet="${height}"]`), height);
});

test('the script draws the storyboard pictures at the size that the style sheet gives them', () => {
  const style = readFileSync(join(root, 'style.css'), 'utf8');
  const rule = style.match(/\.formation-row \.picture \{([^}]*)\}/);
  assert.ok(rule, 'style.css has the picture rule');
  assert.match(rule[1], new RegExp(`\\swidth: ${PICTURE_SIZE}px;`));
  assert.match(rule[1], new RegExp(`\\sheight: ${PICTURE_SIZE}px;`));
});

test('a folded group hides every part under its title, also a part that an ID rule shows', () => {
  const style = readFileSync(join(root, 'style.css'), 'utf8');
  // An ID rule such as `#formation-list { display: grid }` wins over a rule of classes, so
  // the fold rule needs !important to hide the storyboard list.
  const rule = style.match(/\.group\.folded > :not\(\.group-header\),\s*\.group\.folded \.icon-buttons \{([^}]*)\}/);
  assert.ok(rule, 'style.css has the fold rule');
  assert.match(rule[1], /display:\s*none\s*!important/);
});

test('in the sidebar, an explanation is on its row, where a touch screen gives it a help button', () => {
  const sidebar = page.slice(page.indexOf('<aside id="sidebar">'), page.indexOf('</aside>'));
  // A select, an input, or a label with a title keeps its explanation from the help button.
  const misplaced = [...sidebar.matchAll(/<(select|input|label)\b[^>]*\stitle="/g)].map((match) => match[0]);
  assert.deepEqual(misplaced, []);
  // The rows that the page itself holds do have explanations, so the test looks at real rows.
  assert.ok(/<div class="field[^"]*"[^>]*\stitle="/.test(sidebar));
  assert.ok(/<div class="check-row"[^>]*\stitle="/.test(sidebar));
});

test('each readout of the drone card has an explanation on its row', () => {
  const card = page.slice(page.indexOf('<section id="drone-card"'), page.indexOf('</section>', page.indexOf('<section id="drone-card"')));
  const rows = [...card.matchAll(/<div([^>]*)><dt>([^<]*)<\/dt>/g)];
  assert.equal(rows.length, 6);
  for (const [, attributes, term] of rows) assert.match(attributes, /\stitle="[^"]+"/, `${term} has no explanation`);
});

test('each readout of the Checks panel has an explanation on its row', () => {
  const list = page.slice(page.indexOf('<details id="checks"'), page.indexOf('</dl>'));
  const rows = [...list.matchAll(/<div([^>]*)><dt>([^<]*)<\/dt>/g)];
  assert.equal(rows.length, 5);
  for (const [, attributes, term] of rows) assert.match(attributes, /\stitle="[^"]+"/, `${term} has no explanation`);
});

test('the message box is in a live region that stays on the page', () => {
  const start = page.indexOf('<div id="notice-region"');
  assert.ok(start >= 0, 'the page has the region');
  const region = page.slice(start, page.indexOf('>', start) + 1);
  assert.match(region, /\srole="status"/);
  // A screen reader reads a change in a region that is on the page, not in a region that shows.
  assert.doesNotMatch(region, /\shidden\b/);
  const box = page.indexOf('<div id="notice"');
  assert.ok(box > start && box < page.indexOf('</div>', start), 'the message box is in the region');
});

test('the View menu and the list of shortcuts give each view the key that the script uses', () => {
  const start = page.indexOf('<details id="view-menu"');
  const menu = page.slice(start, page.indexOf('</details>', start));
  const buttons = [...menu.matchAll(/<button [^>]*data-view="([^"]+)" aria-keyshortcuts="([^"]+)"[^>]*>[^<]*<kbd[^>]*>([^<]+)<\/kbd>/g)];
  assert.equal(buttons.length, VIEW_KEYS.size, 'each view of the menu shows its key');
  for (const [, view, shortcut, shown] of buttons) {
    assert.equal(shown, shortcut, `${view}: the menu shows the key that its attribute names`);
    assert.equal(VIEW_KEYS.get(shortcut.toLowerCase()), view, `${view}: the script uses the key ${shortcut}`);
  }
  const dialog = page.slice(page.indexOf('<dialog id="shortcuts"'), page.indexOf('</dialog>', page.indexOf('<dialog id="shortcuts"')));
  for (const key of VIEW_KEYS.keys()) assert.ok(dialog.includes(`<kbd>${key.toUpperCase()}</kbd>`), `the list of shortcuts has ${key}`);
});

test('the drop overlay covers the page, and only the overlay takes a file that is over it', () => {
  const style = readFileSync(join(root, 'style.css'), 'utf8');
  const zone = style.match(/#drop-zone \{([^}]*)\}/);
  assert.ok(zone, 'style.css has the overlay rule');
  assert.match(zone[1], /position:\s*fixed;/);
  assert.match(zone[1], /inset:\s*0;/);
  const layer = Number(zone[1].match(/z-index:\s*(\d+);/)?.[1]);
  const layers = [...style.matchAll(/z-index:\s*(\d+);/g)].map((match) => Number(match[1]));
  assert.equal(layer, Math.max(...layers), 'no other part of the page is over the overlay');
  // The script hides the overlay when the file leaves it. A part of the overlay that took the
  // pointer would make the file leave the overlay while the file is still over the page.
  assert.match(style, /#drop-zone \* \{\s*pointer-events:\s*none;\s*\}/);
});
