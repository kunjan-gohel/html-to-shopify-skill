#!/usr/bin/env node
// Validate section schemas and JSON templates of a Shopify theme — catches what breaks the editor
// before `shopify theme check` or an upload does.
// Usage: node validate-theme.mjs <theme-dir>
// Exit code 1 when problems are found.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.argv[2] || '.');
const problems = [];
const warn = [];
const P = (file, msg) => problems.push(`${file}: ${msg}`);
const W = (file, msg) => warn.push(`${file}: ${msg}`);

const VALID_TAGS = new Set(['article', 'aside', 'div', 'footer', 'header', 'section']);
const NO_DEFAULT_URL = new Set(['/collections', '/collections/all']);

function readSchema(file) {
  const src = fs.readFileSync(file, 'utf8');
  const m = src.match(/{%-?\s*schema\s*-?%}([\s\S]*?){%-?\s*endschema\s*-?%}/);
  if (!m) return { src, schema: null };
  try { return { src, schema: JSON.parse(m[1]) }; }
  catch (e) { P(rel(file), `schema JSON does not parse: ${e.message}`); return { src, schema: null }; }
}
const rel = f => path.relative(root, f).replace(/\\/g, '/');

function checkSetting(file, scope, s, ids) {
  if (s.type === 'header' || s.type === 'paragraph') return;
  if (!s.id) return P(file, `${scope}: setting of type ${s.type} has no id`);
  if (ids.has(s.id)) P(file, `${scope}: duplicate setting id "${s.id}"`);
  ids.add(s.id);
  if (!/^[a-z0-9_]+$/.test(s.id)) W(file, `${scope}: id "${s.id}" is not snake_case`);
  if (/_\d+$/.test(s.id) && !/line_\d+$/.test(s.id)) W(file, `${scope}: id "${s.id}" looks auto-numbered — repeated items should be blocks`);
  if (!s.label) P(file, `${scope}: "${s.id}" has no label`);
  if (s.type === 'url' && s.default !== undefined && !NO_DEFAULT_URL.has(s.default)) P(file, `${scope}: url "${s.id}" default must be /collections or /collections/all (fall back in Liquid instead)`);
  if (s.type === 'richtext' && s.default && !/^\s*<(p|ul|ol|h[1-6])/.test(s.default)) P(file, `${scope}: richtext "${s.id}" default must start with <p>/<ul>/<ol>/<h*>`);
  if (s.type === 'inline_richtext' && s.default && /<(p|div|span)\b/.test(s.default)) P(file, `${scope}: inline_richtext "${s.id}" default contains a block/span tag`);
  if (s.type === 'range') {
    for (const k of ['min', 'max', 'step']) if (typeof s[k] !== 'number') P(file, `${scope}: range "${s.id}" missing ${k}`);
    if (typeof s.default === 'number' && ((s.default - s.min) / s.step) % 1 !== 0) P(file, `${scope}: range "${s.id}" default ${s.default} not on a step`);
    if (typeof s.default === 'number' && (s.default < s.min || s.default > s.max)) P(file, `${scope}: range "${s.id}" default out of bounds`);
  }
  if ((s.type === 'select' || s.type === 'radio') && s.default !== undefined && !(s.options || []).some(o => o.value === s.default))
    P(file, `${scope}: select "${s.id}" default "${s.default}" is not an option`);
}

function checkValue(file, scope, def, value) {
  if (!def) return P(file, `${scope}: unknown setting`);
  const t = def.type;
  if (t === 'checkbox' && typeof value !== 'boolean') P(file, `${scope}: checkbox needs boolean, got ${JSON.stringify(value)}`);
  if (t === 'range' && typeof value !== 'number') P(file, `${scope}: range needs number`);
  if ((t === 'select' || t === 'radio') && !(def.options || []).some(o => o.value === value)) P(file, `${scope}: "${value}" is not an option of ${def.id}`);
  if (t === 'richtext' && typeof value === 'string' && value && !/^\s*<(p|ul|ol|h[1-6])/.test(value)) P(file, `${scope}: richtext value must start with <p>`);
}

// ---- sections
const sections = {};
const secDir = path.join(root, 'sections');
for (const f of fs.existsSync(secDir) ? fs.readdirSync(secDir) : []) {
  const file = path.join(secDir, f);
  if (f.endsWith('.json')) continue; // section groups handled below
  if (!f.endsWith('.liquid')) { P(`sections/${f}`, 'file in sections/ without .liquid extension (temp file?)'); continue; }
  const { src, schema } = readSchema(file);
  const r = rel(file);
  if (!schema) { W(r, 'no schema'); continue; }
  sections[f.replace(/\.liquid$/, '')] = schema;
  if (schema.tag && !VALID_TAGS.has(schema.tag)) P(r, `invalid tag "${schema.tag}"`);
  if (!schema.name) P(r, 'schema has no name');
  if (/^Home:\s/.test(schema.name || '')) W(r, `name "${schema.name}" has a page prefix — name sections for what they are`);
  const ids = new Set();
  for (const s of schema.settings || []) checkSetting(r, 'settings', s, ids);
  const btypes = new Map();
  for (const b of schema.blocks || []) {
    if (b.type === '@app' || b.type === '@theme') continue;
    if (btypes.has(b.type)) P(r, `duplicate block type "${b.type}"`);
    const bids = new Set();
    for (const s of b.settings || []) checkSetting(r, `block ${b.type}`, s, bids);
    btypes.set(b.type, Object.fromEntries((b.settings || []).filter(s => s.id).map(s => [s.id, s])));
  }
  if (btypes.size && !/block\.shopify_attributes/.test(src)) {
    // the attribute may be output inside a rendered snippet that receives the block
    const rendered = [...src.matchAll(/{%-?\s*render\s+'([^']+)'[^%]*\bblock\b/g)].map(m => path.join(root, 'snippets', m[1] + '.liquid'));
    const inSnippet = rendered.some(sf => fs.existsSync(sf) && /block\.shopify_attributes/.test(fs.readFileSync(sf, 'utf8')));
    if (!inSnippet) P(r, 'has blocks but never outputs {{ block.shopify_attributes }} (also not in a rendered snippet)');
  }
  const sdefs = Object.fromEntries((schema.settings || []).filter(s => s.id).map(s => [s.id, s]));
  const presetLike = [...(schema.presets || []).map((p, i) => [`preset ${i}`, p]), ...(schema.default ? [['default', schema.default]] : [])];
  for (const [label, p] of presetLike) {
    for (const [k, v] of Object.entries(p.settings || {})) checkValue(r, `${label} setting ${k}`, sdefs[k], v);
    for (const [i, b] of (p.blocks || []).entries()) {
      if (!btypes.has(b.type)) { P(r, `${label} block ${i}: unknown type ${b.type}`); continue; }
      for (const [k, v] of Object.entries(b.settings || {})) checkValue(r, `${label} block ${i} (${b.type}).${k}`, btypes.get(b.type)[k], v);
    }
  }
  const hrefs = [...src.replace(/{%-?\s*schema[\s\S]*$/, '').matchAll(/["'| ]([a-z0-9-]+\.html)(#[\w-]+)?/g)].map(m => m[1]);
  if (hrefs.length) W(r, `static .html links remain: ${[...new Set(hrefs)].join(', ')} — map to /pages/<handle>`);
}

// ---- templates + section groups
function checkTemplate(file, data) {
  const r = rel(file);
  for (const [key, inst] of Object.entries(data.sections || {})) {
    const schema = sections[inst.type];
    if (!schema) { P(r, `section "${key}" type "${inst.type}" has no sections/${inst.type}.liquid`); continue; }
    const sdefs = Object.fromEntries((schema.settings || []).filter(s => s.id).map(s => [s.id, s]));
    for (const [k, v] of Object.entries(inst.settings || {})) checkValue(r, `${key}.settings.${k}`, sdefs[k], v);
    const btypes = new Map((schema.blocks || []).map(b => [b.type, Object.fromEntries((b.settings || []).filter(s => s.id).map(s => [s.id, s]))]));
    const blocks = inst.blocks || {};
    for (const id of inst.block_order || []) if (!blocks[id]) P(r, `${key}: block_order has "${id}" but no such block`);
    for (const [id, b] of Object.entries(blocks)) {
      if (!btypes.has(b.type)) { P(r, `${key}.blocks.${id}: unknown block type "${b.type}"`); continue; }
      for (const [k, v] of Object.entries(b.settings || {})) checkValue(r, `${key}.blocks.${id}.${k}`, btypes.get(b.type)[k], v);
    }
    if ((schema.blocks || []).length && !Object.keys(blocks).length && (schema.presets || []).some(p => (p.blocks || []).length))
      W(r, `${key} (${inst.type}) has no blocks — presets don't apply to templates, so it will render empty`);
  }
  for (const k of data.order || []) if (!(data.sections || {})[k]) P(r, `order lists "${k}" which is not in sections`);
}
for (const d of ['templates', 'templates/customers', 'sections']) {
  const full = path.join(root, d);
  if (!fs.existsSync(full)) continue;
  for (const f of fs.readdirSync(full).filter(f => f.endsWith('.json'))) {
    const file = path.join(full, f);
    let data; try { data = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\/\*[\s\S]*?\*\/\s*/, '')); }
    catch (e) { P(rel(file), `JSON does not parse: ${e.message}`); continue; }
    checkTemplate(file, data);
  }
}

for (const w of warn) console.log('warn  ' + w);
for (const p of problems) console.log('ERROR ' + p);
console.log(`\n${Object.keys(sections).length} sections checked — ${problems.length} error(s), ${warn.length} warning(s)`);
process.exit(problems.length ? 1 : 0);
