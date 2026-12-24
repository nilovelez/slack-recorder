#!/usr/bin/env node
// Builds the public website into _site/, which .github/workflows/pages.yml
// deploys to GitHub Pages at https://huddlerecorder.nilovelez.com/.
//
// Usage: node scripts/build-site.mjs
//
// - site/ is copied as is, except the *.template.html files. Each language has
//   its own folder: English at the root, Spanish in es/.
// - The privacy policy is written once, in PRIVACY.md (English) and
//   PRIVACY.es.md (Spanish), and rendered into privacy/index.html and
//   es/privacy/index.html through site/privacy.template.html and
//   site/es/privacy.template.html, where <!-- privacy --> marks the spot.
// - The extension's texts are not written in the pages: %%key%% is replaced by
//   the message of that name in extension/_locales/, in the page's language.
// - The icon and the social images are copied from assets/ and store/images/,
//   so each image has a single source.
//
// No dependencies: the Markdown converter below covers only what the privacy
// policies use (headings, paragraphs, lists, bold, code, links).

import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'site');
const out = join(root, '_site');

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

// The site's own files.
cpSync(src, out, {
  recursive: true,
  filter: (path) => !path.endsWith('.template.html') && !path.endsWith('.DS_Store'),
});

// Images that live elsewhere in the repository.
const images = {
  'store/images/en/1-meeting.png': 'img/social.png',
  'store/images/es/1-meeting.png': 'img/social-es.png',
  'assets/icon.svg': 'img/icon.svg',
  'assets/icon-128.png': 'img/icon-128.png',
  'assets/icon-256.png': 'img/icon-256.png',
};
for (const [from, to] of Object.entries(images)) {
  mkdirSync(dirname(join(out, to)), { recursive: true });
  cpSync(join(root, from), join(out, to));
}

// The extension's texts.
const SAMPLE_FILE = 'huddle-community-2026-12-18-1900.mp4';
for (const [page, locale] of [['index.html', 'en'], ['es/index.html', 'es']]) {
  const messages = JSON.parse(readFileSync(join(root, 'extension/_locales', locale, 'messages.json'), 'utf8'));
  const html = readFileSync(join(out, page), 'utf8').replace(/%%(\w+)%%/g, (_, key) => {
    if (key === 'file') return SAMPLE_FILE;
    if (!messages[key]) throw new Error(`site/${page} uses %%${key}%%, which is not in _locales/${locale}.`);
    return escapeHtml(messages[key].message.replace('$FILE$', SAMPLE_FILE));
  });
  writeFileSync(join(out, page), html);
}

// The privacy policies.
const policies = [
  { markdown: 'PRIVACY.md', template: 'site/privacy.template.html', page: 'privacy/index.html' },
  { markdown: 'PRIVACY.es.md', template: 'site/es/privacy.template.html', page: 'es/privacy/index.html' },
];
for (const { markdown, template, page } of policies) {
  const html = readFileSync(join(root, template), 'utf8');
  const marker = '<!-- privacy -->';
  if (html.split(marker).length !== 2) {
    throw new Error(`${template} must have ${marker} exactly once.`);
  }
  const body = renderMarkdown(readFileSync(join(root, markdown), 'utf8'));
  mkdirSync(dirname(join(out, page)), { recursive: true });
  writeFileSync(join(out, page), html.replace(marker, () => body));
}

// Browsers keep the stylesheet and the script for a while, and an old one with
// a new page breaks it: the address changes when the content does.
for (const page of ['index.html', 'es/index.html', 'privacy/index.html', 'es/privacy/index.html']) {
  const html = readFileSync(join(out, page), 'utf8').replace(/(href|src)="([^":]*\/)?(site\.css|director\.js)"/g, (_, attribute, path = '', name) => {
    const hash = createHash('sha256').update(readFileSync(join(out, name))).digest('hex').slice(0, 10);
    return `${attribute}="${path}${name}?v=${hash}"`;
  });
  writeFileSync(join(out, page), html);
}

// GitHub Pages runs Jekyll unless this file exists.
writeFileSync(join(out, '.nojekyll'), '');

for (const file of listFiles(out)) console.log(relative(root, file));

function listFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? listFiles(path) : [path];
  });
}

function escapeHtml(text) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function inline(text) {
  // Code spans first, so their content is not formatted.
  return text
    .split(/(`[^`]+`)/)
    .map((part) => {
      if (part.startsWith('`') && part.endsWith('`') && part.length > 1) {
        return `<code>${escapeHtml(part.slice(1, -1))}</code>`;
      }
      return escapeHtml(part)
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>')
        .replace(/(^|[\s(])(https:\/\/[^\s<)]+[^\s<).,;:])/g, '$1<a href="$2">$2</a>');
    })
    .join('');
}

function renderMarkdown(markdown) {
  const blocks = markdown.replace(/\r\n/g, '\n').trim().split(/\n{2,}/);
  return blocks
    .map((block) => {
      const heading = block.match(/^(#{1,3}) (.*)$/);
      if (heading) {
        const level = heading[1].length;
        return `<h${level}>${inline(heading[2])}</h${level}>`;
      }
      const lines = block.split('\n');
      if (lines.every((line) => /^[-*] /.test(line) || /^ {2,}\S/.test(line))) {
        const items = [];
        for (const line of lines) {
          if (/^[-*] /.test(line)) items.push(line.slice(2));
          else items[items.length - 1] += ' ' + line.trim();
        }
        return `<ul>\n${items.map((item) => `<li>${inline(item)}</li>`).join('\n')}\n</ul>`;
      }
      return `<p>${inline(lines.join(' '))}</p>`;
    })
    .join('\n\n');
}

if (!existsSync(join(out, 'index.html')) || !existsSync(join(out, 'es', 'index.html'))) {
  throw new Error('site/index.html and site/es/index.html are required.');
}
