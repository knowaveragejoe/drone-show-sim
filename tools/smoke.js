// Smoke test: serves the repository, opens the page in headless Chrome, and checks that
// the page drew a frame with no error. Uses no npm package.
//
// Usage: node tools/smoke.js
// Set CHROME_PATH when the script does not find Chrome or Chromium.

import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';

import { serveSite } from './serve.js';

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/opt/pw-browsers/chromium',
];

/**
 * @param {string} chrome path of the browser binary
 * @param {string} url
 * @returns {Promise<string>} the page HTML after the scripts ran
 */
function dumpDom(chrome, url) {
  const flags = [
    '--headless',
    // A machine with no GPU draws WebGL in software.
    '--enable-unsafe-swiftshader',
    // Without a time budget, Chrome prints the page before the first frame.
    '--virtual-time-budget=5000',
    // No update checks and no other calls home: the check needs no network but the page.
    '--disable-background-networking',
    '--disable-component-update',
    '--dump-dom',
  ];
  // Chrome refuses to start its sandbox for the root user, for example in a container.
  if (process.getuid?.() === 0) flags.unshift('--no-sandbox');
  return new Promise((done, fail) => {
    execFile(chrome, [...flags, url], { timeout: 60000, maxBuffer: 16 * 1024 * 1024 }, (error, stdout) => {
      if (error) fail(error);
      else done(stdout);
    });
  });
}

async function main() {
  const chrome = CHROME_CANDIDATES.find((path) => path && existsSync(path));
  if (!chrome) {
    console.error('Chrome or Chromium not found. Set CHROME_PATH to the browser binary.');
    return 1;
  }

  const site = await serveSite();
  try {
    const html = await dumpDom(chrome, site.url);
    if (html.includes('data-smoke="ok"')) {
      console.log('Smoke test passed: the page drew a frame with no error.');
      return 0;
    }
    const rootTag = html.match(/<html[^>]*>/)?.[0] ?? '(no <html> tag in the output)';
    console.error(`Smoke test failed. Root element: ${rootTag}`);
    return 1;
  } finally {
    await site.close();
  }
}

process.exitCode = await main();
