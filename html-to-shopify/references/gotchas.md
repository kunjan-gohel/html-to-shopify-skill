# Gotchas (learned the hard way)

| Symptom | Cause | Fix |
|---|---|---|
| Section renders but is empty on the page | JSON template lists the section without `blocks`/`block_order`; presets don't apply to templates | Put default blocks into the template JSON |
| `theme dev` shows "Failed to Upload Theme Files … sections/sedXXXX must have a .liquid extension" | `sed -i` creates temp files in the watched folder; the watcher uploads them | Never `sed -i` inside a theme folder while `theme dev` runs — edit with a script that writes the file in one go, or stop dev first. Restart `theme dev` to clear the stuck error page |
| "Section type 'x' does not refer to an existing section file" in dev | Template uploaded before its section | Save the section first; or restart `theme dev` |
| Schema error on `url` default | `url` defaults may only be `/collections` or `/collections/all` | No default; fall back in Liquid with `| default:` |
| Schema error on `richtext` default | Default must be wrapped in `<p>` or `<ul>` | `"default": "<p>Text</p>"` |
| `inline_richtext` strips `<span>` | Only `<b> <i> <a> <em> <strong> <br>` allowed | Separate `highlight` text setting |
| `video_url` rejects .mp4 | Only YouTube/Vimeo | `text` setting or `video` (Shopify-hosted) |
| Header shows "Home / Catalog / Contact" | `link_list` default `main-menu` and the store's default menu is untouched | Create/update `main-menu` first, or leave no default until menus exist |
| Header CTAs vanished after editing `settings_data.json` | Static section data present without `blocks` → schema `default` ignored | Don't write partial static-section data; or include full blocks |
| Inner page title hidden under header | Header is absolute/fixed | Top padding `calc(var(--header-h) + …)` on the first section |
| White top-bar text invisible on inner pages | Design assumed a dark hero everywhere | First section of every template has a dark band |
| `shopify theme dev` → "You don't have access to this dev store" | Wrong account in CLI | `shopify auth logout` → `shopify auth login` with the store's staff/owner account |
| `shopify store auth` → "Timed out waiting for OAuth callback" | Approval took too long | Rerun, approve immediately |
| `shopify store auth` → "state does not match" | Approved in an old tab | Close old tabs, rerun |
| `shopify store execute -q "…"` → "Unexpected arguments" | Shell split the query | `--query-file` and `--variable-file` |
| Public store URL returns 302 | Dev store password page | Verify via `theme dev` or preview URL with storefront password |
| `theme check` suddenly reports dozens of errors in files you didn't touch | Another theme (e.g. a `shopify theme init` scaffold) was created inside the folder | Scope checks to your files; tell the user about the stray folder; don't delete it yourself |
| Animated element missing in screenshot | Captured mid-animation | Sample `getBoundingClientRect()` over time on both pages |
| Slider counts/indices off after making items blocks | JS used fixed child counts or `data-initial` | Compute from blocks (`forloop.index0` of the featured block) |
| Duplicate ids when a section is used twice | Hardcoded ids copied from HTML | Suffix with `section.id` / `block.id` unless JS requires the literal id |
| Merchant edits lost after you regenerated a template | Template section keys or block ids renamed | Keep keys stable; never regenerate templates over a theme a merchant has edited — pull first (`shopify theme pull`) |
| Generator script overwrote hand-built dynamic sections | Old HTML→sections build step re-run | Retire or guard the generator once sections are hand-finished; document it in README |
