# QA checklist (run before saying "done")

Report each line with a number or a pass/fail — never "looks good".

## Static checks
- [ ] `node scripts/validate-theme.mjs <theme>` → 0 problems
- [ ] `shopify theme check` → 0 errors; every warning explained (e.g. 8 × RemoteAsset for CDN libs)
- [ ] `grep -rnE "[a-z0-9-]+\.html" sections snippets assets/*.js layout` → 0 internal `.html` links
- [ ] No `section.settings.*_1`-style auto-generated ids left (`grep -E '"id": ?"[a-z_]+_[0-9]+"'` and justify any hits)
- [ ] Every `image_picker` has a fallback; every `url` button has a fallback route

## Render checks (`shopify theme dev`)
- [ ] Every template returns 200 (`curl -o /dev/null -w '%{http_code}'` over the URL list)
- [ ] No `Liquid error` / `Liquid syntax error` strings in any rendered page
- [ ] `compare-render.cjs` old vs new, desktop 1440 and mobile 390:
  - same number of top-level sections
  - per section: text identical, height within ±4px, element count identical
  - 0 broken images (if flagged, curl the asset — lazy images that hadn't loaded are not bugs, but prove it)
- [ ] Animated elements that differ in screenshots: sample their position over time on both pages and show it matches
- [ ] Interactive: dropdowns open (aria-expanded flips), accordions, sliders init, video modal opens, forms submit (contact form → success message)

## Editor checks
- [ ] Theme editor: add, remove and reorder a block in 2–3 sections; swap an image; edit a button link
- [ ] Add a section from "Add section" — presets produce a sensible default
- [ ] Header/footer menus: change a menu item in Online Store → Navigation, reload, it appears
- [ ] Active link gets `aria-current="page"`

## Deploy checks
- [ ] Pushed as **unpublished** first; preview URL shared
- [ ] Published only on explicit request; old theme kept as rollback
- [ ] Final report lists placeholders (copy marked placeholder in design, empty video URLs, pages without designs)
