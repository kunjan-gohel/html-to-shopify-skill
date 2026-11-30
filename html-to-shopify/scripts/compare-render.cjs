// Compare the original static HTML page with the rendered Shopify page.
// Usage: node compare-render.cjs <playwright-module-path|playwright> <old-url> <new-url> <out-dir> [--browser msedge|chrome|chromium]
//   old-url e.g. file:///D:/site/html/index.html   new-url e.g. http://127.0.0.1:9292/
// Output: <out-dir>/{desktop,mobile}_{old,new}.png, res.json, and a per-section diff printed to stdout.
// Needs Playwright (npm i -D playwright, or point to an npx cache). Uses an installed Edge/Chrome via --browser
// when Playwright's own browsers are not installed.
const fs = require('fs');
const [pwPath, oldUrl, newUrl, out] = process.argv.slice(2);
if (!pwPath || !oldUrl || !newUrl || !out) {
  console.error('Usage: node compare-render.cjs <playwright> <old-url> <new-url> <out-dir> [--browser msedge|chrome|chromium]');
  process.exit(1);
}
const bi = process.argv.indexOf('--browser');
const channel = bi > 0 ? process.argv[bi + 1] : undefined;
const { chromium } = require(pwPath);
fs.mkdirSync(out, { recursive: true });

(async () => {
  const b = await chromium.launch(channel && channel !== 'chromium' ? { channel } : {});
  const res = {};
  for (const [vw, w, h] of [['desktop', 1440, 900], ['mobile', 390, 844]]) {
    for (const [k, url] of Object.entries({ old: oldUrl, new: newUrl })) {
      const p = await b.newPage({ viewport: { width: w, height: h } });
      await p.goto(url, { waitUntil: 'load', timeout: 90000 });
      // scroll through to trigger lazy images and scroll animations
      await p.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += 400) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); }
        window.scrollTo(0, 0);
      });
      await p.addStyleTag({ content: '*{animation:none!important;transition:none!important}[data-anim],[data-anim-stagger]>*{opacity:1!important;transform:none!important;visibility:visible!important}' });
      await p.waitForTimeout(1500);
      res[`${vw}_${k}`] = await p.evaluate(() => {
        const secs = [...document.querySelectorAll('header, section, footer')].filter(s => !s.parentElement.closest('section,header,footer'));
        return secs.map(s => ({
          key: s.tagName + '#' + (s.id || (s.className || '').toString().split(' ')[0]),
          h: Math.round(s.getBoundingClientRect().height),
          text: s.innerText.replace(/\s+/g, ' ').trim(),
          els: s.querySelectorAll('*').length,
          broken: [...s.querySelectorAll('img')].filter(i => i.complete && !i.naturalWidth).map(i => i.getAttribute('src')),
        }));
      });
      await p.screenshot({ path: `${out}/${vw}_${k}.png`, fullPage: true });
      await p.close();
    }
  }
  fs.writeFileSync(`${out}/res.json`, JSON.stringify(res, null, 1));
  await b.close();

  let diffs = 0;
  for (const vw of ['desktop', 'mobile']) {
    const o = res[`${vw}_old`], n = res[`${vw}_new`];
    console.log(`== ${vw}: sections old ${o.length} / new ${n.length}`);
    const byKey = new Map(o.map(s => [s.key, s]));
    for (const s of n) {
      const a = byKey.get(s.key);
      if (!a) { console.log(`  NEW ONLY ${s.key}`); diffs++; continue; }
      const d = [];
      if (Math.abs(a.h - s.h) > 4) d.push(`height ${a.h}→${s.h}`);
      if (a.text !== s.text) d.push('TEXT differs');
      if (a.els !== s.els) d.push(`elements ${a.els}→${s.els}`);
      if (s.broken.length) d.push(`broken img: ${s.broken.join(', ')} (curl it — may be lazy)`);
      if (d.length) diffs++;
      console.log(`  ${s.key}: ${d.join(' | ') || 'OK'}`);
    }
    for (const a of o) if (!n.find(s => s.key === a.key)) { console.log(`  OLD ONLY ${a.key}`); diffs++; }
  }
  console.log(diffs ? `\n${diffs} section(s) differ — inspect ${out}/*.png` : '\nAll sections match.');
})().catch(e => { console.error(e.message); process.exit(1); });
