# html-to-shopify — Claude skill

A Claude / Claude Code skill that converts a static HTML/CSS/JS website (one page or the whole site) into a
**fully dynamic Shopify Online Store 2.0 theme**, at senior-developer standards:

- reusable schema-driven sections — every repeated item is a block, every image an `image_picker`, every button label + link
- default output identical to the source HTML (verified with a DOM + screenshot diff)
- JSON templates for every page (`page.<handle>.json`), generic `page` + `page.contact`
- header / footer driven by Shopify navigation menus (dropdowns, `aria-current`)
- pages and menus created in the store via Shopify CLI (`shopify store execute`)
- `shopify theme check` clean, QA checklist, safe deploy (unpublished → preview → publish)
- Shopify CLI setup from zero

## Contents

```
html-to-shopify/
├── SKILL.md                         # workflow: setup → inventory → assets → sections → templates → header/footer → store → verify → deploy
├── references/
│   ├── cli-setup.md                 # Node, Shopify CLI install, login, theme dev/check/push/publish, store auth
│   ├── schema-standards.md          # naming, setting types, schema rules
│   ├── section-patterns.md          # 15 copy-paste Liquid patterns (image fallback, blocks, menus, forms…)
│   ├── templates-and-pages.md       # JSON templates, reusable sections, inner pages, blog
│   ├── store-setup.md               # pages + menus plan, auth, GraphQL
│   ├── qa-checklist.md              # what to measure before "done"
│   └── gotchas.md                   # real failures and fixes
└── scripts/
    ├── inventory.mjs                # pages, sections, shared components, links, images, JS hooks of the HTML site
    ├── validate-theme.mjs           # schema + JSON template validator (stricter than editor errors)
    ├── store-setup.mjs              # idempotent pages + menus from plan.json
    └── compare-render.cjs           # old HTML vs Shopify render: per-section text/height/elements, screenshots
```

## Install

**Claude Code (personal):**
```powershell
git clone https://github.com/kunjan-gohel/html-to-shopify-skill.git
Copy-Item -Recurse html-to-shopify-skill\html-to-shopify $HOME\.claude\skills\html-to-shopify
```
**Claude Code (one project):** copy `html-to-shopify/` to `<project>/.claude/skills/`.

**Claude.ai:** zip the `html-to-shopify` folder and upload it under Settings → Capabilities → Skills.

Then ask, for example:
> Convert D:\site\html (all pages) to a dynamic Shopify theme for my-store.myshopify.com

## Requirements

Node.js ≥ 20, Shopify CLI (`npm install -g @shopify/cli@latest`), a store you can log in to.
Playwright is optional (visual QA); an installed Edge/Chrome works via `--browser msedge`.

## Scripts quick start

```powershell
node html-to-shopify/scripts/inventory.mjs ./html
node html-to-shopify/scripts/validate-theme.mjs ./theme
node html-to-shopify/scripts/store-setup.mjs plan.json --store my-store.myshopify.com --dry-run
node html-to-shopify/scripts/compare-render.cjs playwright file:///C:/site/html/index.html http://127.0.0.1:9292/ ./qa --browser msedge
```
