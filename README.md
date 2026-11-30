# HTML to Shopify — Claude Skill

Turn a static HTML/CSS/JS website (one page or the whole site) into a **fully dynamic Shopify Online Store 2.0 theme** with Claude, at senior Shopify developer standards.

What you get at the end:

- **Dynamic sections.** Each repeated item (card, step, FAQ, review, logo, slide) is a block. Each image is an image picker and each button has an editable label and link. All of it can be edited in the theme editor.
- **The same look as your HTML.** The default output matches the source page for page. A DOM and screenshot comparison on desktop and mobile checks this.
- **A template for every page** (`page.<handle>.json`), plus a generic page template and a contact page template.
- **Header and footer driven by Shopify menus**, with dropdowns and active-link highlighting.
- **Pages and menus created in your store** automatically through Shopify CLI.
- **A clean theme** that passes `shopify theme check`, goes through a QA checklist, and deploys safely (unpublished → preview → publish).

---

## Table of contents

1. [How it works](#1-how-it-works)
2. [Requirements](#2-requirements)
3. [Step 1 — Install Node.js and Git](#step-1--install-nodejs-and-git)
4. [Step 2 — Install and log in to Shopify CLI](#step-2--install-and-log-in-to-shopify-cli)
5. [Step 3 — Install the skill](#step-3--install-the-skill)
6. [Step 4 — Prepare your project folder](#step-4--prepare-your-project-folder)
7. [Step 5 — Ask Claude to convert](#step-5--ask-claude-to-convert)
8. [Step 6 — Create pages and menus in the store](#step-6--create-pages-and-menus-in-the-store)
9. [Step 7 — Preview and verify](#step-7--preview-and-verify)
10. [Step 8 — Deploy](#step-8--deploy)
11. [Running the scripts yourself](#running-the-scripts-yourself)
12. [What's inside](#whats-inside)
13. [Troubleshooting](#troubleshooting)
14. [Updating the skill](#updating-the-skill)

---

## 1. How it works

```
 Your HTML site                    Claude + this skill                         Shopify
 ─────────────                     ───────────────────                         ───────
 index.html          ──►  0. setup check (Node, CLI, store login)
 about.html               1. inventory: pages, shared sections, links, images
 css/ js/ img/            2. assets: flatten images, CSS background variables
                          3. sections: Liquid + schema + blocks + presets
                          4. templates: index.json, page.<handle>.json
                          5. header/footer: Shopify menus
                          6. store: create pages + menus       ──►  Pages, Navigation
                          7. verify: theme check, render diff
                          8. deploy: push unpublished → publish ──►  Theme library
```

The skill is a set of instructions, reference docs and helper scripts. Claude reads it when your request matches, such as "convert this HTML to Shopify" or "make these sections dynamic".

## 2. Requirements

| Tool | Version | Why |
|---|---|---|
| [Claude Code](https://claude.com/claude-code) (CLI, desktop app or IDE) — or Claude.ai with skills enabled | latest | runs the skill |
| Node.js | 20 LTS or newer | Shopify CLI + helper scripts |
| Git | any | clone this repo |
| Shopify CLI | latest | preview, check, push themes; create pages/menus |
| A Shopify store you can log in to (owner or staff; a dev store is fine) | — | preview and deploy |
| Playwright *(optional)* | latest | visual comparison; an installed Edge/Chrome also works |

---

## Step 1 — Install Node.js and Git

**Windows (PowerShell):**
```powershell
winget install OpenJS.NodeJS.LTS
winget install Git.Git
```
**macOS:**
```bash
brew install node git
```
Close and reopen the terminal, then check:
```powershell
node -v
git --version
```
`node -v` should print `v20` or higher.

## Step 2 — Install and log in to Shopify CLI

1. Install:
   ```powershell
   npm install -g @shopify/cli@latest
   ```
2. Check:
   ```powershell
   shopify version
   ```
3. Log in. A browser opens with a code to confirm. Use an account that is **owner or staff on your store**:
   ```powershell
   shopify auth login
   ```
4. Check that you can reach your store. Replace the domain with yours:
   ```powershell
   shopify theme list --store your-store.myshopify.com
   ```
   If you see *"You don't have access to this dev store"*, you are logged in with the wrong account. Run `shopify auth logout` and log in again.

## Step 3 — Install the skill

1. Clone the repo:
   ```powershell
   git clone https://github.com/kunjan-gohel/html-to-shopify-skill.git
   ```
2. Copy the skill folder to where Claude looks for skills. Choose one option.

   **Option A — for all your projects (Claude Code, recommended):**
   ```powershell
   Copy-Item -Recurse html-to-shopify-skill\html-to-shopify $HOME\.claude\skills\html-to-shopify
   ```
   macOS/Linux:
   ```bash
   mkdir -p ~/.claude/skills && cp -r html-to-shopify-skill/html-to-shopify ~/.claude/skills/
   ```

   **Option B — for one project only (Claude Code):** copy `html-to-shopify/` into `<your-project>/.claude/skills/`.

   **Option C — Claude.ai:** zip the `html-to-shopify` folder (the zip should contain `html-to-shopify/SKILL.md`), then upload it under **Settings → Capabilities → Skills**.
3. Start a **new** Claude Code session. Skills load when a session starts.

## Step 4 — Prepare your project folder

Keep the HTML source and the theme side by side, never one inside the other:

```
my-project/
├── html/          ← your static site (index.html, other pages, css/, js/, images/)
└── shopify/       ← the theme (created by Claude, or an existing theme you pulled)
```

To start from a theme that is already in your store:
```powershell
cd my-project
mkdir shopify
cd shopify
shopify theme pull --store your-store.myshopify.com
```
Do **not** run `shopify theme init` inside an existing theme folder. It creates a nested theme that breaks `theme check`.

## Step 5 — Ask Claude to convert

Open Claude Code in `my-project/` and describe what you want. Examples:

> Convert `html/` (all pages) into a dynamic Shopify theme in `shopify/` for `your-store.myshopify.com`. Header and footer should use Shopify menus.

> Convert only `html/index.html` to Shopify sections. Every repeated card should be a block.

> These Shopify sections are just hardcoded HTML. Make them properly dynamic.

Claude will then:
1. Check your Node, CLI and store login.
2. Run the inventory and show you a plan: which sections it will build, which pages use them, and which pages and menus it will create.
3. Build the sections, templates, header and footer. For large sites it splits the work between parallel helpers.
4. Validate everything with the bundled validator and `shopify theme check`.

You can stop it, correct the plan, or ask for changes at any step.

## Step 6 — Create pages and menus in the store

Theme files can't create pages or menus. Those live in your store. Claude prepares a `plan.json` with the page list and the menus, then:

1. Asks you to approve store access once:
   ```powershell
   shopify store auth --store your-store.myshopify.com --scopes read_content,write_content,read_online_store_pages,write_online_store_pages,read_online_store_navigation,write_online_store_navigation
   ```
   A browser page opens. Click **Approve/Install quickly**, because it times out after about 2 minutes.
2. Previews what it will change, then creates the pages and menus:
   ```powershell
   node html-to-shopify/scripts/store-setup.mjs plan.json --store your-store.myshopify.com --dry-run
   ```
   ```powershell
   node html-to-shopify/scripts/store-setup.mjs plan.json --store your-store.myshopify.com
   ```
3. Assigns each page its template, such as `page.financing`, and points the header and footer at the menus.

Replacing an existing menu (for example the store's default `main-menu`) changes your live navigation. Claude asks before doing that unless you already told it to.

## Step 7 — Preview and verify

1. Start the live preview:
   ```powershell
   cd shopify
   shopify theme dev --store your-store.myshopify.com
   ```
   Open http://127.0.0.1:9292. This uses a hidden development theme, so your live site is not touched.
2. Claude runs the checks from `references/qa-checklist.md`:
   - `validate-theme.mjs` and `shopify theme check` report 0 errors.
   - Every page returns HTTP 200 and has no Liquid errors.
   - `compare-render.cjs` compares the original HTML and the Shopify page on desktop and mobile. Text, height and element count must match for each section.
   - Dropdowns, accordions, sliders, video popups and forms are click-tested.
3. Check the theme editor yourself: **Online Store → Themes → Customize**. Add, remove and reorder blocks, swap an image and change a menu.

## Step 8 — Deploy

1. Upload as a new **unpublished** theme:
   ```powershell
   shopify theme push --store your-store.myshopify.com --unpublished --theme "My Theme - Dynamic"
   ```
2. Open the preview link from the output and review the theme.
3. Publish only when you are happy with it. Your old theme stays in the library as a backup:
   ```powershell
   shopify theme publish --store your-store.myshopify.com --theme <theme-id>
   ```
   `shopify theme list --store your-store.myshopify.com` shows the theme ids.

---

## Running the scripts yourself

All scripts need Node 20 or newer and nothing else, except Playwright for the comparison script.

| Script | Command | Output |
|---|---|---|
| Inventory of the HTML site | `node html-to-shopify/scripts/inventory.mjs ./html` | pages, sections per page, sections shared across pages, internal links, images, `data-*` hooks. Add `--json inventory.json` to save the result. |
| Validate a theme | `node html-to-shopify/scripts/validate-theme.mjs ./shopify` | schema and template errors and warnings. Exit code is 1 when there are errors. |
| Pages + menus (dry run) | `node html-to-shopify/scripts/store-setup.mjs plan.json --store x.myshopify.com --dry-run` | what would be created or replaced |
| Pages + menus (apply) | same without `--dry-run` | creates missing pages and creates or replaces menus. Safe to re-run. |
| US locations map (SVG) | `node html-to-shopify/scripts/us-map-svg.mjs shopify/snippets/us-map.liquid` (first: `npm i d3-geo topojson-client topojson-simplify us-atlas` in a scratch folder) | vector state map snippet + pin projection coefficients |
| Compare HTML vs Shopify | `node html-to-shopify/scripts/compare-render.cjs playwright file:///C:/my-project/html/index.html http://127.0.0.1:9292/ ./qa --browser msedge` | per-section diff, plus `./qa/*.png` screenshots |

`plan.json` example:
```json
{
  "pages": [
    ["Enroll Now", "enroll", "enroll"],
    ["Contact Us", "contact", "contact"]
  ],
  "menus": {
    "main-menu": { "title": "Main menu", "items": [
      ["Enroll Now", "enroll"],
      ["Payment Plans", "financing", [
        ["Self-Pay", "/pages/financing#self-pay"]
      ]]
    ]},
    "footer-company": { "title": "Company", "items": [
      ["Contact Us", "contact"],
      ["Privacy Policy", "/policies/privacy-policy"]
    ]}
  }
}
```
- Each page is `[title, handle, template suffix (optional)]`.
- A menu item is `[title, page handle or /path, children (optional)]`. A page handle links to that page. A target starting with `/` is used as a plain URL (anchors, policies, blogs).

---

## What's inside

```
html-to-shopify/
├── SKILL.md                         # the workflow Claude follows (phases 0–7 + reporting)
├── references/
│   ├── cli-setup.md                 # Node, Shopify CLI install, login, theme dev/check/push/publish, store auth
│   ├── schema-standards.md          # naming, which setting type to use, schema rules
│   ├── section-patterns.md          # 16 copy-paste Liquid patterns (image fallback, blocks, menus, forms…)
│   ├── templates-and-pages.md       # JSON templates, reusable sections, inner pages, blog
│   ├── store-setup.md               # pages + menus plan, auth, GraphQL
│   ├── qa-checklist.md              # what to measure before calling it done
│   └── gotchas.md                   # real failures and their fixes
└── scripts/
    ├── inventory.mjs                # analyse the HTML site
    ├── validate-theme.mjs           # validate schemas + JSON templates
    ├── store-setup.mjs              # create pages + menus (idempotent)
    ├── compare-render.cjs           # HTML vs Shopify render diff + screenshots
    └── us-map-svg.mjs               # vector US state map snippet for location finders
```

---

## Troubleshooting

| Problem | Fix |
|---|---|
| Claude doesn't use the skill | Start a new session after installing. Check that `~/.claude/skills/html-to-shopify/SKILL.md` exists, then mention "Shopify sections" or "HTML to Shopify" in your request. |
| `shopify: command not found` | Reopen the terminal. Check that `npm root -g` is on your PATH, then reinstall with `npm install -g @shopify/cli@latest`. |
| "You don't have access to this dev store" | Run `shopify auth logout`, then `shopify auth login` with the store's owner or staff account. |
| "Timed out waiting for OAuth callback" | Run `shopify store auth …` again and approve right away. |
| "OAuth callback state does not match" | Close the old approval tabs, run the command again and approve in the newest tab. |
| Preview shows "Failed to Upload Theme Files … sedXXXX" | A tool wrote temp files into the theme while `theme dev` was running. Stop `theme dev` with Ctrl+C and start it again. |
| A section shows up empty on the page | Its blocks are missing from the template JSON, because presets don't apply to templates. Run `validate-theme.mjs`, which flags this. |
| The header still shows Home / Catalog / Contact | The store's `main-menu` hasn't been replaced yet. Run Step 6. |
| The page title is hidden under the header | The header is fixed or absolute, so the first section needs top padding. See `references/gotchas.md`. |

More cases are in [`html-to-shopify/references/gotchas.md`](html-to-shopify/references/gotchas.md).

## Updating the skill

```powershell
cd html-to-shopify-skill
git pull
```
```powershell
Copy-Item -Recurse -Force html-to-shopify $HOME\.claude\skills\
```
Then start a new Claude Code session.
