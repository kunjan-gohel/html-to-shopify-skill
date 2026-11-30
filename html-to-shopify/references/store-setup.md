# Store setup: pages, menus, auth

Theme files can't create pages or menus — those live in the store. Use the Shopify CLI Admin API bridge
(`shopify store execute`, CLI ≥ 3.80) or a connected Shopify MCP if the session has one.

## 1. Authenticate

```powershell
shopify auth login                     # Partner/staff account that can access the store
shopify store auth --store <store>.myshopify.com --scopes read_content,write_content,read_online_store_pages,write_online_store_pages,read_online_store_navigation,write_online_store_navigation
```
- The second command opens an OAuth page; the user must approve it **within a couple of minutes** or it fails with "Timed out waiting for OAuth callback".
- "OAuth callback state does not match" = an old auth tab was used. Close all old tabs, rerun, approve in the newest tab.
- "You don't have access to this dev store" on `theme dev` = wrong account logged in → `shopify auth logout` then login with the right one.
- Verify: `shopify store execute -s <store> -q "{ shop { name } }"`.
- Pass GraphQL via `--query-file` + `--variable-file` from scripts — inline `-q` strings get mangled by Windows shells.

## 2. Plan file

```json
{
  "pages": [
    ["Enroll Now", "enroll", "enroll"],
    ["Contact Us", "contact", "contact"],
    ["Financing", "financing", "financing"]
  ],
  "menus": {
    "main-menu": { "title": "Main menu", "items": [
      ["Enroll Now", "enroll"],
      ["Payment Plans", "financing", [
        ["Self-Pay", "/pages/financing#self-pay"],
        ["Financing Options", "financing"]
      ]]
    ]},
    "footer-company": { "title": "Company", "items": [
      ["Contact Us", "contact"],
      ["Privacy Policy", "/policies/privacy-policy"]
    ]}
  }
}
```
- `pages[]`: `[title, handle, templateSuffix?]`. Suffix `financing` → page uses `templates/page.financing.json`.
- Menu item target: a page **handle** (becomes a `PAGE` item linked by id, survives handle renames) or a path starting with `/` (becomes `HTTP`, used for anchors, policies, blogs, collections, external).
- Third element = child items (one level for typical dropdowns; Shopify allows 3 levels).
- Derive the plan from `scripts/inventory.mjs` output: every internal link in header/footer/sections must map to a page or a Shopify route.

Shopify route map for common static pages:

| Static file | Shopify |
|---|---|
| `index.html` | `/` (`routes.root_url`) |
| `about.html`, `enroll.html`, … | `/pages/<handle>` |
| `contact.html` | `/pages/contact` with `page.contact` template |
| `blog.html` / `news.html` listing | `/blogs/<blog-handle>` (needs `blog.json`) — or a page if it's a static design |
| `blog-detail.html` | `/blogs/<blog>/<article>` (needs `article.json`) |
| `privacy.html`, `terms.html` | `/policies/privacy-policy`, `/policies/terms-of-service` |
| `search.html` | `/search` |
| `products/*.html` | products/collections — only if commerce is in scope |

## 3. Run

```powershell
node scripts/store-setup.mjs plan.json --store <store>.myshopify.com
```
Idempotent: existing page handles are skipped (template suffix updated if different), existing menus are **replaced** with the planned items, missing ones created.

Replacing the store's existing `main-menu` changes the live navigation immediately for any theme using it — confirm with the user unless they asked for it.

## 4. Wire the theme

- Header: `link_list` setting `"default": "main-menu"`.
- Footer: one `column` block per menu, `"menu": "footer-company"` in the static default / group JSON.
- Static section gotcha: if `config/settings_data.json` has `current.sections.header` with no `blocks`, the schema `default` blocks are ignored → the header renders without CTAs. Either keep header data out of `settings_data.json` or write the full block structure there.
- Replace every remaining `*.html` href in sections, snippets and JS with the Shopify route (grep: `[a-z0-9-]+\.html`).

## 5. Raw GraphQL (if you need to do it by hand)

```graphql
mutation($p: PageCreateInput!) { pageCreate(page: $p) { page { id handle } userErrors { field message } } }
# $p = { "title": "Enroll Now", "handle": "enroll", "isPublished": true, "templateSuffix": "enroll", "body": "" }

mutation($id: ID!, $p: PageUpdateInput!) { pageUpdate(id: $id, page: $p) { page { id } userErrors { message } } }

mutation($t: String!, $h: String!, $i: [MenuItemCreateInput!]!) {
  menuCreate(title: $t, handle: $h, items: $i) { menu { id handle } userErrors { field message } }
}
mutation($id: ID!, $t: String!, $h: String, $i: [MenuItemUpdateInput!]!) {
  menuUpdate(id: $id, title: $t, handle: $h, items: $i) { menu { id } userErrors { field message } }
}
# item: { "title": "Enroll", "type": "PAGE", "resourceId": "gid://shopify/Page/123" }
#   or  { "title": "Self-Pay", "type": "HTTP", "url": "/pages/financing#self-pay", "items": [...] }
```
