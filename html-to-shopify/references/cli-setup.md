# Shopify CLI setup

Do this once per machine, then once per project. Check what's already there before installing anything:
`node -v`, `git --version`, `shopify version`.

## 1. Prerequisites

| Tool | Version | Install (Windows) | Install (macOS) |
|---|---|---|---|
| Node.js | 20 LTS or newer | `winget install OpenJS.NodeJS.LTS` | `brew install node` |
| Git | any recent | `winget install Git.Git` | `xcode-select --install` or `brew install git` |
| Shopify CLI | latest 3.x+ | `npm install -g @shopify/cli@latest` | `brew tap shopify/shopify && brew install shopify-cli` (or npm) |
| Playwright (for visual QA, optional) | latest | `npm i -D playwright` in a tools folder; or reuse an installed Edge/Chrome with `--browser msedge` | same |

Check:
```powershell
node -v
shopify version
```
Upgrade later with `npm install -g @shopify/cli@latest`.

Windows notes: run from PowerShell or Git Bash; if `shopify` is "not recognized", reopen the terminal (PATH) or check `npm root -g`. On corporate machines, `npm config get prefix` must be on PATH.

## 2. Log in

```powershell
shopify auth login
```
- Opens a browser with a device code. Log in with an account that is **owner or staff** on the target store (or a Partner account that created the dev store).
- Wrong account → `shopify auth logout`, then log in again.
- If the browser opens in a private/incognito window, log in there; approve promptly.

## 3. Get the theme into a folder

| Situation | Command |
|---|---|
| Starting from scratch (minimal theme you'll fill from the HTML) | create the folders by hand: `layout/ sections/ snippets/ templates/ config/ locales/ assets/` |
| Starting from Dawn/Horizon | `shopify theme init my-theme --clone-url https://github.com/Shopify/dawn` |
| Editing a theme already in the store | `shopify theme pull --store <store>.myshopify.com` (choose the theme) |

Don't run `shopify theme init` **inside** an existing theme folder — it creates a nested theme that pollutes `theme check`.

## 4. Daily commands

```powershell
shopify theme dev   --store <store>.myshopify.com                 # live preview at http://127.0.0.1:9292, hot reload
shopify theme check                                               # lint: 0 errors before every push
shopify theme push  --store <store>.myshopify.com --unpublished --theme "Name"   # new unpublished theme
shopify theme push  --store <store>.myshopify.com --theme <id>     # update that theme
shopify theme list  --store <store>.myshopify.com                 # ids and roles (live / unpublished / development)
shopify theme publish --store <store>.myshopify.com --theme <id>   # make live (only on explicit request)
shopify theme pull  --store <store>.myshopify.com --theme <id>     # bring merchant edits back before you change templates
```
- `theme dev` uploads to a hidden *development* theme — it never touches the live theme.
- Pushing to the live theme needs `--allow-live`; avoid unless asked.
- `--nodelete` on push keeps remote files you don't have locally (safe default when others edit the theme).
- Add `--json` to `push`/`list` in scripts and parse the result.

## 5. Store data access (pages, menus) — `shopify store`

```powershell
shopify store auth --store <store>.myshopify.com --scopes read_content,write_content,read_online_store_pages,write_online_store_pages,read_online_store_navigation,write_online_store_navigation
shopify store execute --store <store>.myshopify.com --query "query { shop { name } }"
```
- `store auth` opens an app-approval page; approve within ~2 minutes (else "Timed out waiting for OAuth callback"). "State does not match" → close old auth tabs and rerun.
- Mutations need `--allow-mutations`. From scripts use `--query-file` / `--variable-file` (inline queries break on Windows quoting).
- Then use `scripts/store-setup.mjs` (see `store-setup.md`).

## 6. Project hygiene

- `.shopifyignore` for anything that is not theme code (docs, tools, design exports).
- `.gitignore`: `.shopify/`, `node_modules/`, `config/settings_data.json` only if merchants edit in production (otherwise commit it).
- Keep the source HTML in a sibling folder (`../html`) — never inside the theme folder.
- While `theme dev` is running, don't use tools that write temp files into the theme (e.g. `sed -i`); they get uploaded and break the preview.
