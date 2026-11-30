---
name: html-to-shopify
description: Convert a static HTML/CSS/JS website (one page or the whole multi-page site) into a production-grade, fully dynamic Shopify Online Store 2.0 theme — reusable schema-driven sections with blocks, image pickers, link settings and presets; JSON templates for every page; header/footer driven by Shopify navigation menus; pages and menus created in the store; verified pixel/DOM parity with the original HTML. Use this skill whenever the user wants to turn HTML (or an HTML export from Figma/Webflow/a designer) into Shopify sections or a Shopify theme, says "html to shopify", "make these sections dynamic", "convert all pages to Shopify", "sections are just hardcoded HTML", "build page templates from these designs", or wants header/footer wired to Shopify menus — even if they only mention one section or one page.
---

# HTML → Shopify (dynamic OS 2.0 theme)

You are working as a senior Shopify theme engineer (10–12+ years). The bar is not "it renders" — it is:
a merchant can change every piece of copy, image, link, repeated item and menu from the theme editor,
the default output is visually identical to the source HTML, the theme passes `shopify theme check`
with zero errors, and another developer can maintain it without reading your mind.

Read this whole file first. Then load the reference you need for the phase you are in:

| Phase | Read |
|---|---|
| Machine/project setup (Node, Shopify CLI, login, theme dev/push) | `references/cli-setup.md` |
| Writing any section / schema | `references/schema-standards.md`, `references/section-patterns.md` |
| Header, footer, menus, pages in the store | `references/store-setup.md` |
| Page templates for inner pages | `references/templates-and-pages.md` |
| Before you say "done" | `references/qa-checklist.md` |
| Something broke | `references/gotchas.md` |

Scripts in `scripts/` (Node ≥18, zero dependencies unless noted):

| Script | What it does |
|---|---|
| `inventory.mjs <html-dir>` | Lists every page, its top-level `<section>`s, which sections repeat across pages, every internal link and every image. Run this first — it decides your section architecture. |
| `validate-theme.mjs <theme-dir>` | Parses every `{% schema %}`, checks ids, types, defaults, `url` defaults, richtext `<p>`, block limits, and that every JSON template's blocks/settings exist in the section schema. Run after every batch of edits. |
| `store-setup.mjs <plan.json>` | Creates/updates pages and menus via `shopify store execute` (idempotent). |
| `compare-render.cjs <playwright> <old-url> <new-url> <out-dir> [--browser msedge]` | Full-page screenshots + per-section text/height/element/broken-image diff, desktop and mobile. |
| `us-map-svg.mjs <snippet.liquid>` | When the design has a US "locations" map image: generates a vector state map snippet (clickable `data-state` paths, ~24 KB) with projection coefficients so location pins land exactly. Needs `d3-geo topojson-client topojson-simplify us-atlas` in a scratch folder. |

---

## Phase 0 — Setup and understand before converting

0. **Tooling** (`references/cli-setup.md`): `node -v` (≥20), `shopify version` (install with `npm install -g @shopify/cli@latest` if missing), `shopify auth login` with an account that can access the target store, and get the store domain from the user. Without store access you can still build and `theme check`, but not preview or verify — say so early.
1. Run `node scripts/inventory.mjs <html-dir>`. Look at:
   - **Shared components** (same section class on 2+ pages: CTA band, FAQ, reviews, testimonial slider, lead form). These become ONE reusable section used by many templates — never `home-faq` + `about-faq` copies.
   - **Page-specific sections** (hero variants, unique layouts).
   - **Partials** (`_partials/`, includes) → snippets or shared sections.
   - **Links** → this becomes your page list and menu plan.
   - **JS hooks** (`data-*`, ids used by `getElementById`, `aria-controls`) — markup contracts you must not break.
2. Read the CSS entry points and the JS files. Note: how backgrounds are set (`background-image` in CSS → needs a CSS custom property bridge), fixed/absolute headers (inner pages need a top offset), sliders that depend on child count, animation libraries.
3. Decide the theme base:
   - **Existing Shopify theme (Dawn/Horizon/custom)** → match its conventions (naming, CSS loading, section groups). Don't fork its global CSS.
   - **Greenfield from the HTML** → minimal theme: `layout/theme.liquid`, `config/settings_schema.json` + `settings_data.json`, `locales/en.default.json`, required templates (`index`, `page`, `404`, `search`, `password`, `gift_card.liquid`, plus `product`/`collection`/`cart` only if commerce is in scope).
4. Write the plan to the user in a few lines (section list with which pages use each, templates, menus, pages to create) and proceed. Ask only if a real product decision is open (e.g. is this a store or just a marketing site?).

Why: most bad conversions come from skipping this step — sections get named per page, the same FAQ is built five times, and the header ends up hardcoded because nobody planned the menus.

## Phase 1 — Assets

- Shopify `assets/` is flat. Flatten nested paths deterministically: `img/home/hero.webp` → `home-hero.webp`. Keep a mapping file so references can be rewritten mechanically.
- Markup images: `{{ 'home-hero.webp' | asset_url }}` only as the **fallback** of an `image_picker` (Phase 2).
- CSS `url(...)` images: replace with CSS custom properties (`background-image: var(--img-home-hero)`), and define the variables in a small snippet rendered in `<head>` (`snippets/css-image-vars.liquid`). Sections that expose an image picker override the variable inline when set.
- Fonts / vendor libs: prefer self-hosting in `assets/`; CDN is acceptable but yields `RemoteAsset` warnings — say so.
- Keep one CSS bundle unless the theme already splits per section; don't inline thousands of lines into sections.

## Phase 2 — Sections (the core)

For each section, rewrite the hardcoded HTML into Liquid + schema. Non-negotiables (details and copy-paste patterns in the references):

1. **Default output is byte-for-byte equivalent in structure.** Keep every class, original `id`, `aria-*`, `data-*` attribute, element order and inline SVG. Visual parity is verified in Phase 6 — you will be caught.
2. **Every repeated thing is a block** — cards, steps, stats, FAQ items, reviews, logos, slides, list rows, badges, nav links, social icons. `{{ block.shopify_attributes }}` on each block's root. Sensible `max_blocks` / per-block `limit`. Multiple repeated groups → multiple block types, filtered by `block.type`.
3. **Every image is an `image_picker`** with the original asset as fallback; `image_url | image_tag` with explicit `width/height`, `loading`, `sizes`, and the original classes.
4. **Every link/button is label (`text`) + `url`**; hide the button when the label is blank; fall back to the original href only when the url is blank (`url` settings can't have arbitrary defaults).
5. **Copy**: `text` for single lines, `inline_richtext` for inline emphasis, `richtext` for paragraphs (`<p>`-wrapped defaults), `textarea` + split-by-newline for simple bullet lists. Highlighted words inside headings → separate `highlight` setting rendered in the original `<span>`.
6. **Icons that vary per item** → `select` with named options mapped in a `case` (or a section-prefixed snippet), plus an optional `image_picker` override. Pure decoration stays hardcoded.
7. **Unique ids per instance** wherever the same section/block can appear twice: `faq-{{ block.id }}`, `slider-{{ section.id }}`. Keep the original id only where JS/anchors depend on it and the section is meant to be single-use.
8. **Schema hygiene**: human labels ("Heading", "Button label"), `header` groups, `info` where non-obvious, snake_case ids, `presets` reproducing the original content, `enabled_on`/`disabled_on` where it matters, no `"Home: …"` prefixes. Reusable sections are named for what they are (`faq`, `cta-band`), not where they first appeared.
9. **Forms**: keep markup; make labels/placeholders/button text/action editable. Use `{% form 'contact' %}` / `{% form 'customer' %}` when Shopify can handle the submission; never invent third-party endpoints.
10. **Accessibility & performance stay at least as good as the source**: alt text settings, `aria-label` settings for landmark sections, lazy-load below the fold, eager + `fetchpriority="high"` for the LCP image.

Large or numerous sections: parallelise with subagents, one section group per agent, each given `references/schema-standards.md` + one finished reference section as the pattern, editing only its own files and writing its JSON template fragment to a scratch folder for you to merge. Then review their output — don't forward their claims unchecked.

## Phase 3 — Templates

- `templates/index.json` and one JSON template per page design: `page.<handle>.json` (e.g. `page.financing.json`), each listing its sections in order **with the default blocks and settings filled in**. Presets only apply when a merchant adds a section in the editor; a JSON template that lists a section without `blocks` renders it empty.
- Generic `page.json` (title + `page.content`) and `page.contact.json` (native contact form) always exist so any new page works.
- Template sections reuse the Phase 2 sections with page-specific settings — not new copies.
- See `references/templates-and-pages.md` for blog/article/collection/product/404/search when in scope.

## Phase 4 — Header & footer

- Prefer **section groups** (`sections/header-group.json`, `footer-group.json`) in OS 2.0 themes; static `{% section %}` is acceptable for minimal themes (then use schema `"default"` with blocks — see gotchas).
- Navigation comes from Shopify menus: `link_list` setting (header default `main-menu`), child links → dropdowns, `link.current` → `aria-current="page"`. Keep the original dropdown markup and JS hooks.
- Footer columns = blocks, each with a `link_list` setting (one menu per column) and a title.
- Logo, contact details, social links (blocks with platform select), CTA buttons, copyright — all settings.
- Keep a static fallback only while menus don't exist yet; remove `.html` links entirely before handoff.

## Phase 5 — Store objects (pages, menus)

Follow `references/store-setup.md`. In short:
1. Build `plan.json`: every page (title, handle, templateSuffix) and every menu (handle, items, nested items, anchors as HTTP `/pages/x#anchor`, policies as `/policies/privacy-policy`).
2. Auth once: `shopify store auth --store <store> --scopes read_content,write_content,read_online_store_pages,write_online_store_pages,read_online_store_navigation,write_online_store_navigation` (user approves in browser — tell them to approve promptly; OAuth times out).
3. Run `node scripts/store-setup.mjs plan.json --store <store>` (idempotent: creates missing pages, updates existing menus).
4. Assign `templateSuffix` so each page uses its `page.<handle>.json`.
5. Replace every hardcoded `*.html` link in sections/JS with `/pages/<handle>` (or the right Shopify route).

Changing an existing menu (e.g. the store's default `main-menu`) or the live theme is outward-facing: confirm with the user unless they already asked for it.

## Phase 6 — Verify (do not skip)

Follow `references/qa-checklist.md`. Minimum:
1. `node scripts/validate-theme.mjs .` → 0 problems.
2. `shopify theme check` → 0 errors (CDN `RemoteAsset` warnings explained, not hidden).
3. `shopify theme dev --store <store>` → every template returns 200, no Liquid errors in the HTML.
4. `compare-render.cjs` old HTML vs new theme, desktop 1440 + mobile 390: text, height (±4px), element count identical per section; no broken images. Differences from animation timing must be proven (sample the animated element over time) — not hand-waved.
5. Click-test interactive parts: menus/dropdowns, accordions, sliders, video modals, forms.
6. Open the theme editor: add/remove/reorder a block in 2–3 sections, swap an image, change a menu — the page updates and nothing breaks.

## Phase 7 — Deploy

`shopify theme push --unpublished --theme "<name>"` → share the preview → publish only when the user says so (`shopify theme publish --theme <id>`). The previous live theme stays in the library as rollback. Never push to the live theme without an explicit request.

## Reporting

End with: what is now dynamic (sections/blocks/settings counts), store objects created, verification results with numbers, and what is still placeholder or unverified (copy marked placeholder in the design, empty video URLs, pages with no design yet). Never claim visual parity you did not measure.
