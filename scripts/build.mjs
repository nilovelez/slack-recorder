#!/usr/bin/env node
// Builds the release version of the extension from extension/ into dist/:
//   dist/slack-huddle-recorder/              unpacked, ready to load or inspect
//   dist/slack-huddle-recorder-<version>.zip for the Chrome Web Store
//
// The release build is the development version without its development and
// diagnostic code:
//   - content/dev-reload.js is left out (and removed from the manifest);
//   - the "BEGIN/END DEVELOPMENT ONLY" block of the service worker is cut;
//   - diagnostic mode is turned off in content/main.js (no data-sr-*
//     attributes, no hidden canvas, no state logging);
//   - README.md is left out.
// Every change is checked: if the source no longer matches, the build fails
// instead of shipping development code.
//
// Usage: node scripts/build.mjs  (needs Node 18+ and the `zip` command)

import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const source = join(root, 'extension');
const dist = join(root, 'dist');
const out = join(dist, 'slack-huddle-recorder');

const EXCLUDED = new Set(['README.md', 'content/dev-reload.js', '.DS_Store']);

function fail(message) {
  console.error(`build: ${message}`);
  process.exit(1);
}

function edit(relative, transform) {
  const path = join(out, relative);
  const before = readFileSync(path, 'utf8');
  const after = transform(before);
  if (after === before) fail(`nothing changed in ${relative}: has the source changed?`);
  writeFileSync(path, after);
}

rmSync(out, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });
cpSync(source, out, {
  recursive: true,
  filter: (path) => {
    const relative = path.slice(source.length + 1);
    return !EXCLUDED.has(relative) && !relative.endsWith('/.DS_Store');
  },
});

// Manifest: drop the development reload script.
edit('manifest.json', (text) => {
  const manifest = JSON.parse(text);
  for (const script of manifest.content_scripts) {
    script.js = script.js.filter((file) => file !== 'content/dev-reload.js');
  }
  return JSON.stringify(manifest, null, 2) + '\n';
});
const manifest = JSON.parse(readFileSync(join(out, 'manifest.json'), 'utf8'));

// Service worker: cut the development-only block.
edit('background/service-worker.js', (text) =>
  text.replace(/\n[ \t]*\/\/ BEGIN DEVELOPMENT ONLY[\s\S]*?\/\/ END DEVELOPMENT ONLY\n/, '\n')
);

// Diagnostic mode off.
edit('content/main.js', (text) => text.replace('SR.debug = true;', 'SR.debug = false;'));

// Checks on the result.
const check = (relative, forbidden) => {
  const text = readFileSync(join(out, relative), 'utf8');
  for (const word of forbidden) {
    if (text.includes(word)) fail(`${relative} still contains "${word}"`);
  }
};
check('background/service-worker.js', ['sr-dev-reload', 'runtime.reload', 'DEVELOPMENT ONLY']);
check('content/main.js', ['SR.debug = true']);
check('manifest.json', ['dev-reload']);
if (existsSync(join(out, 'content/dev-reload.js'))) fail('content/dev-reload.js was copied');
for (const script of manifest.content_scripts) {
  for (const file of script.js) {
    if (!existsSync(join(out, file))) fail(`manifest lists a missing file: ${file}`);
  }
}

// Zip, with manifest.json at the root of the archive.
const zip = join(dist, `slack-huddle-recorder-${manifest.version}.zip`);
rmSync(zip, { force: true });
execFileSync('zip', ['-r', '-X', '-q', zip, '.'], { cwd: out });

console.log(`Built ${manifest.version}:`);
console.log(`  ${out}`);
console.log(`  ${zip}`);
