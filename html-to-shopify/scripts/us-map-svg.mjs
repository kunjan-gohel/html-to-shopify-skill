// Build a lightweight inline-SVG map of the contiguous US (one <path data-state="XX"> per state) as a Liquid
// snippet, plus the affine coefficients (data-proj) that map a raw Albers projection of lat/lng onto it — so
// a "store locator" image map can be replaced by a styleable, clickable vector map with exactly placed pins.
// Source data: us-atlas@3 states-10m (US Census cartographic boundaries, public domain).
//
// Usage (run in a scratch folder, not inside the theme):
//   npm i d3-geo@3.1.1 topojson-client@3.1.0 topojson-simplify@3.0.3 us-atlas@3.0.1
//   node us-map-svg.mjs <theme>/snippets/us-map.liquid
// Render: {% render 'us-map', label: 'Map of our locations' %}
// Pins in JS: raw Albers (USGS, parallels 29.5/45.5, origin 37.5N 96W) → x = a*X + b*Y + c, y = d*X + e*Y + f
// with "a,b,c,d,e,f" from svg[data-proj], then % of the viewBox. See references/section-patterns.md §16.
import fs from 'node:fs';
import { geoConicEqualArea, geoPath } from 'd3-geo';
import { feature, mesh } from 'topojson-client';
import { presimplify, simplify, quantile } from 'topojson-simplify';

const OUT = process.argv[2];
if (!OUT) { console.error('Usage: node us-map-svg.mjs <output-snippet.liquid>'); process.exit(1); }
const W = 1566;                     // same width as the old raster map, so the section layout is unchanged
const topo = JSON.parse(fs.readFileSync('node_modules/us-atlas/states-10m.json', 'utf8'));
const DROP = new Set(['02', '15', '60', '66', '69', '72', '78']); // AK, HI, territories (design shows the lower 48)
topo.objects.states.geometries = topo.objects.states.geometries.filter((g) => !DROP.has(g.id));

const pre = presimplify(topo);
const simple = simplify(pre, quantile(pre, 0.12));   // keep the visually important ~12% of points
const states = feature(simple, simple.objects.states);

const ABBR = { Alabama: 'AL', Arizona: 'AZ', Arkansas: 'AR', California: 'CA', Colorado: 'CO', Connecticut: 'CT', Delaware: 'DE', 'District of Columbia': 'DC', Florida: 'FL', Georgia: 'GA', Idaho: 'ID', Illinois: 'IL', Indiana: 'IN', Iowa: 'IA', Kansas: 'KS', Kentucky: 'KY', Louisiana: 'LA', Maine: 'ME', Maryland: 'MD', Massachusetts: 'MA', Michigan: 'MI', Minnesota: 'MN', Mississippi: 'MS', Missouri: 'MO', Montana: 'MT', Nebraska: 'NE', Nevada: 'NV', 'New Hampshire': 'NH', 'New Jersey': 'NJ', 'New Mexico': 'NM', 'New York': 'NY', 'North Carolina': 'NC', 'North Dakota': 'ND', Ohio: 'OH', Oklahoma: 'OK', Oregon: 'OR', Pennsylvania: 'PA', 'Rhode Island': 'RI', 'South Carolina': 'SC', 'South Dakota': 'SD', Tennessee: 'TN', Texas: 'TX', Utah: 'UT', Vermont: 'VT', Virginia: 'VA', Washington: 'WA', 'West Virginia': 'WV', Wisconsin: 'WI', Wyoming: 'WY' };

const proj = geoConicEqualArea().parallels([29.5, 45.5]).rotate([96, 0]).center([0, 37.5]).fitWidth(W - 40, states);
const [[x0, y0], [x1, y1]] = geoPath(proj).bounds(states);
const pad = 20;
proj.translate([proj.translate()[0] - x0 + pad, proj.translate()[1] - y0 + pad]);
const H = Math.ceil(y1 - y0 + pad * 2);
const path = geoPath(proj).digits(1);

// Affine fit: school-finder.js raw Albers (X,Y) → SVG (x,y). Both are the same conic, so the fit is exact.
const rad = (d) => d * Math.PI / 180;
const N = (Math.sin(rad(29.5)) + Math.sin(rad(45.5))) / 2;
const C = Math.cos(rad(29.5)) ** 2 + 2 * N * Math.sin(rad(29.5));
const rho = (p) => Math.sqrt(C - 2 * N * Math.sin(p)) / N;
const raw = (lat, lng) => { const th = N * (rad(lng) - rad(-96)), r = rho(rad(lat)); return [r * Math.sin(th), rho(rad(37.5)) - r * Math.cos(th)]; };
const rows = [], xs = [], ys = [];
for (let lat = 25; lat <= 49; lat += 4) for (let lng = -124; lng <= -68; lng += 8) {
  const [X, Y] = raw(lat, lng); const [x, y] = proj([lng, lat]); rows.push([X, Y, 1]); xs.push(x); ys.push(y);
}
const solve = (A, b) => { const n = 3; const M = [...Array(n)].map((_, i) => [...Array(n + 1)].map((_, j) => A.reduce((s, r, k) => s + r[i] * (j < n ? r[j] : b[k]), 0)));
  for (let i = 0; i < n; i++) { for (let k = 0; k < n; k++) if (k !== i) { const f = M[k][i] / M[i][i]; for (let j = i; j <= n; j++) M[k][j] -= f * M[i][j]; } }
  return M.map((r, i) => r[n] / r[i]); };
const cx = solve(rows, xs), cy = solve(rows, ys);
let maxErr = 0; rows.forEach(([X, Y], i) => { maxErr = Math.max(maxErr, Math.hypot(cx[0] * X + cx[1] * Y + cx[2] - xs[i], cy[0] * X + cy[1] * Y + cy[2] - ys[i])); });

const paths = states.features
  .map((f) => ({ ab: ABBR[f.properties.name] || f.id, name: f.properties.name, d: path(f) }))
  .sort((a, b) => a.ab.localeCompare(b.ab))
  .map((s) => `<path class="us-map__state" data-state="${s.ab}" d="${s.d}"><title>${s.name}</title></path>`)
  .join('\n');
const coeffs = [...cx, ...cy].map((v) => +v.toFixed(4)).join(',');
const svg = `{%- comment -%}
  Contiguous-US state map for the school finder (generated — do not hand-edit).
  Source: us-atlas@3 states-10m (US Census boundaries), simplified; Albers equal-area (29.5°/45.5°, 96°W).
  data-proj = affine "a,b,c,d,e,f" from school-finder.js raw Albers (X,Y) to these SVG units: x=aX+bY+c, y=dX+eY+f.
  Params: label (string) — accessible name.
{%- endcomment -%}
<svg class="us-map" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="{{ label | escape }}" data-proj="${coeffs}" focusable="false" xmlns="http://www.w3.org/2000/svg">
<g class="us-map__states">
${paths}
</g>
</svg>
`;
fs.writeFileSync(OUT, svg);
console.log({ states: states.features.length, W, H, bytes: svg.length, maxFitErrorPx: +maxErr.toFixed(4), coeffs });
