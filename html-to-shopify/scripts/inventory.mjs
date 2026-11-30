#!/usr/bin/env node
// Inventory a static HTML site before converting it to Shopify.
// Usage: node inventory.mjs <html-dir> [--json out.json]
// Reports: pages, top-level sections per page, sections shared across pages, internal links, images, JS hooks.
// Zero dependencies: uses regexes tuned for hand-written/marketing HTML (not a full parser).
import fs from 'node:fs';
import path from 'node:path';

const dir = process.argv[2];
if (!dir) { console.error('Usage: node inventory.mjs <html-dir> [--json out.json]'); process.exit(1); }
const jsonOut = process.argv.includes('--json') ? process.argv[process.argv.indexOf('--json') + 1] : null;

const pages = fs.readdirSync(dir).filter(f => f.endsWith('.html')).sort();
const strip = s => s.replace(/<!--[\s\S]*?-->/g, '').replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '');

// Top-level <section>/<header>/<footer> blocks (depth-aware scan).
function topLevelBlocks(html) {
  const re = /<(\/?)(section|header|footer)\b([^>]*)>/gi;
  const out = []; let depth = 0, start = null, m;
  while ((m = re.exec(html))) {
    const closing = m[1] === '/';
    if (!closing) {
      if (depth === 0) start = { tag: m[2].toLowerCase(), attrs: m[3], index: m.index };
      depth++;
    } else {
      depth--;
      if (depth === 0 && start) {
        const cls = (start.attrs.match(/class="([^"]*)"/) || [, ''])[1].trim().split(/\s+/)[0] || '';
        const id = (start.attrs.match(/id="([^"]*)"/) || [, ''])[1];
        const body = html.slice(start.index, re.lastIndex);
        out.push({ tag: start.tag, cls, id, bytes: body.length, body });
        start = null;
      }
    }
  }
  return out;
}

const report = { pages: {}, shared: {}, links: {}, images: new Set(), hooks: new Set() };
for (const file of pages) {
  const html = strip(fs.readFileSync(path.join(dir, file), 'utf8'));
  const blocks = topLevelBlocks(html);
  report.pages[file] = blocks.map(b => ({ tag: b.tag, key: b.cls || b.id || b.tag, id: b.id, kb: +(b.bytes / 1024).toFixed(1),
    repeats: (() => { // rough count of repeated child items: most common class among direct-ish children
      const counts = {}; for (const c of b.body.matchAll(/<(?:li|article|div)\s+class="([a-z0-9_-]+__(?:item|card|slide|step|col|box))/gi)) counts[c[1]] = (counts[c[1]] || 0) + 1;
      return Object.entries(counts).filter(([, n]) => n > 1).map(([k, n]) => `${k}×${n}`);
    })() }));
  for (const b of blocks) {
    const key = `${b.tag}.${b.cls || b.id}`;
    (report.shared[key] ||= new Set()).add(file);
  }
  for (const m of html.matchAll(/href="([^"]+)"/g)) {
    const href = m[1];
    if (/^(https?:|mailto:|tel:|#|javascript:)/.test(href)) continue;
    (report.links[href] ||= new Set()).add(file);
  }
  for (const m of html.matchAll(/(?:src|data-src|poster)="([^"]+\.(?:webp|png|jpe?g|gif|svg|avif|mp4))"/gi)) report.images.add(m[1]);
  for (const m of html.matchAll(/url\(['"]?([^'")]+\.(?:webp|png|jpe?g|gif|svg|avif))/gi)) report.images.add(m[1] + '  (css)');
  for (const m of html.matchAll(/\s(data-[a-z0-9-]+)(?:=|\s|>)/gi)) report.hooks.add(m[1]);
}

const shared = Object.entries(report.shared).filter(([, s]) => s.size > 1).sort((a, b) => b[1].size - a[1].size);

console.log(`# Inventory of ${dir}\n\n${pages.length} pages\n`);
for (const [file, blocks] of Object.entries(report.pages)) {
  console.log(`## ${file}`);
  for (const b of blocks) console.log(`  - <${b.tag}> ${b.key}${b.id && b.id !== b.key ? ' #' + b.id : ''} (${b.kb} KB)${b.repeats.length ? '  repeats: ' + b.repeats.join(', ') : ''}`);
}
console.log(`\n## Shared across pages → build ONE reusable section each`);
for (const [k, s] of shared) console.log(`  - ${k}: ${s.size} pages (${[...s].join(', ')})`);
console.log(`\n## Internal links → pages / menus plan`);
for (const [href, s] of Object.entries(report.links).sort()) console.log(`  - ${href}  ← ${s.size} page(s)`);
console.log(`\n## Images (${report.images.size})`);
for (const i of [...report.images].sort()) console.log(`  - ${i}`);
console.log(`\n## data-* hooks (JS contracts to preserve)\n  ${[...report.hooks].sort().join(', ')}`);

if (jsonOut) {
  const ser = JSON.stringify({ ...report, shared: Object.fromEntries(shared.map(([k, s]) => [k, [...s]])),
    links: Object.fromEntries(Object.entries(report.links).map(([k, s]) => [k, [...s]])),
    images: [...report.images], hooks: [...report.hooks] }, null, 2);
  fs.writeFileSync(jsonOut, ser);
  console.log(`\nJSON written to ${jsonOut}`);
}
