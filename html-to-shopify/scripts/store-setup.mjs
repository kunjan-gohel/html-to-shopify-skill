#!/usr/bin/env node
// Create/update Shopify pages and navigation menus from a plan file, via `shopify store execute`.
// Usage: node store-setup.mjs plan.json --store <store>.myshopify.com [--dry-run]
// Prereq: shopify store auth --store <store> --scopes read_content,write_content,read_online_store_pages,write_online_store_pages,read_online_store_navigation,write_online_store_navigation
// Idempotent: existing pages (by handle) are kept (template suffix updated if it differs); menus are created or replaced.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const args = process.argv.slice(2);
const planFile = args[0];
const store = args.includes('--store') ? args[args.indexOf('--store') + 1] : null;
const dry = args.includes('--dry-run');
if (!planFile || !store) { console.error('Usage: node store-setup.mjs plan.json --store <store>.myshopify.com [--dry-run]'); process.exit(1); }
const plan = JSON.parse(fs.readFileSync(planFile, 'utf8'));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'store-setup-'));

function gql(query, variables = {}, mutation = false) {
  const qf = path.join(tmp, 'q.graphql'), vf = path.join(tmp, 'v.json');
  fs.writeFileSync(qf, query); fs.writeFileSync(vf, JSON.stringify(variables));
  const a = ['store', 'execute', '-s', store, '--no-input', '-j', '--query-file', qf, '--variable-file', vf];
  if (mutation) a.push('--allow-mutations');
  const out = execFileSync(process.platform === 'win32' ? 'shopify.cmd' : 'shopify', a, { encoding: 'utf8', maxBuffer: 1e8, shell: process.platform === 'win32' });
  // output may contain progress lines before the JSON payload — take the last top-level JSON object
  const start = out.lastIndexOf('\n{"data"') >= 0 ? out.lastIndexOf('\n{"data"') + 1 : out.indexOf('{\n');
  const json = JSON.parse(out.slice(start >= 0 ? start : out.indexOf('{')));
  if (json.errors) throw new Error(JSON.stringify(json.errors));
  return json.data ?? json;
}

const existing = gql(`{ pages(first: 250) { nodes { id handle templateSuffix } } menus(first: 100) { nodes { id handle } } }`);
const pageByHandle = Object.fromEntries(existing.pages.nodes.map(p => [p.handle, p]));
const menuByHandle = Object.fromEntries(existing.menus.nodes.map(m => [m.handle, m]));

for (const [title, handle, suffix] of plan.pages || []) {
  const cur = pageByHandle[handle];
  if (cur) {
    if (suffix !== undefined && (cur.templateSuffix || null) !== (suffix || null)) {
      console.log(`page ${handle}: set template suffix → ${suffix}`);
      if (!dry) {
        const r = gql(`mutation($id: ID!, $p: PageUpdateInput!) { pageUpdate(id: $id, page: $p) { userErrors { field message } } }`, { id: cur.id, p: { templateSuffix: suffix } }, true);
        if (r.pageUpdate.userErrors.length) console.log('  ERROR', JSON.stringify(r.pageUpdate.userErrors));
      }
    } else console.log(`page ${handle}: exists`);
    continue;
  }
  console.log(`page ${handle}: create`);
  if (dry) { pageByHandle[handle] = { id: `dry:${handle}` }; continue; }
  const r = gql(`mutation($p: PageCreateInput!) { pageCreate(page: $p) { page { id handle } userErrors { field message } } }`,
    { p: { title, handle, isPublished: true, body: '', ...(suffix ? { templateSuffix: suffix } : {}) } }, true);
  if (r.pageCreate.userErrors.length) { console.log('  ERROR', JSON.stringify(r.pageCreate.userErrors)); continue; }
  pageByHandle[handle] = r.pageCreate.page;
}

function item([title, target, children]) {
  const it = target.startsWith('/') || /^https?:/.test(target)
    ? { title, type: 'HTTP', url: target }
    : { title, type: 'PAGE', resourceId: pageByHandle[target]?.id };
  if (it.type === 'PAGE' && !it.resourceId) throw new Error(`Menu item "${title}" points to page "${target}" which does not exist — add it to plan.pages`);
  if (children?.length) it.items = children.map(item);
  return it;
}

for (const [handle, m] of Object.entries(plan.menus || {})) {
  const items = m.items.map(item);
  const cur = menuByHandle[handle];
  console.log(`menu ${handle}: ${cur ? 'replace' : 'create'} (${items.length} items)`);
  if (dry) continue;
  const r = cur
    ? gql(`mutation($id: ID!, $t: String!, $h: String, $i: [MenuItemUpdateInput!]!) { menuUpdate(id: $id, title: $t, handle: $h, items: $i) { menu { handle } userErrors { field message } } }`,
        { id: cur.id, t: m.title, h: handle, i: items }, true).menuUpdate
    : gql(`mutation($t: String!, $h: String!, $i: [MenuItemCreateInput!]!) { menuCreate(title: $t, handle: $h, items: $i) { menu { handle } userErrors { field message } } }`,
        { t: m.title, h: handle, i: items }, true).menuCreate;
  if (r.userErrors.length) console.log('  ERROR', JSON.stringify(r.userErrors));
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(dry ? '\nDry run — nothing written.' : '\nDone.');
