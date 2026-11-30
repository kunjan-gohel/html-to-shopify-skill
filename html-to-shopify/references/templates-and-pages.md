# Templates and inner pages

## One JSON template per page design

```
templates/
  index.json              ← homepage
  page.json               ← generic: title + page.content (any new page works)
  page.contact.json       ← generic + native contact form
  page.financing.json     ← financing.html design
  page.locations.json     ← locations.html design
  blog.json / article.json  (if a real blog)
  404.json, search.json, password.json, gift_card.liquid
```

A template lists section instances in order, **with blocks and settings filled in** to reproduce the design:

```json
{
  "sections": {
    "hero": {
      "type": "page-hero",
      "settings": { "heading": "Flexible Financing", "bg_image_fallback": "shared-hero-truck" }
    },
    "options": {
      "type": "financing-options",
      "blocks": {
        "self_pay": { "type": "option", "settings": { "heading": "Self-Pay", "items": "Pay in full\nSave more" } }
      },
      "block_order": ["self_pay"],
      "settings": {}
    },
    "faq": { "type": "faq", "blocks": { … }, "block_order": [ … ] },
    "cta": { "type": "cta-band", "settings": {} }
  },
  "order": ["hero", "options", "faq", "cta"]
}
```

- Presets are NOT applied to templates. A section listed without `blocks` renders empty.
- Generate template JSON from the same data you used for the preset (one source of truth) — a small script that reads the schema preset and emits `{blocks, block_order}` avoids drift.
- Section keys inside a template are stable ids; merchants' edits are stored against them. Don't rename them after handoff.
- The page in the store must have `templateSuffix` = the part after `page.` (`financing`).

## Reuse across pages

Build sections from the inventory's "shared" list first. Typical reusable set for a marketing site:
`page-hero` (variants via select), `rich-text`, `image-with-text`, `cards-grid` (block = card), `steps`,
`stats-band`, `logos-strip`, `testimonials`, `reviews-wall`, `faq`, `cta-band`, `video-feature`,
`contact-block`, `lead-form`, `map-locations`.

Page-specific layouts that genuinely appear once get their own section, still named by what they are
(`school-finder`, `road-career`), not by page.

## Inner-page hero and fixed headers

If the header is `position: absolute/fixed` over the hero (common in designs), every template's first
section needs top padding `calc(var(--header-h) + …)` and a dark background if the header text is white.
The generic `page.json` needs the same — otherwise the title hides behind the header and the top bar
is unreadable on light backgrounds.

## Blog / article (when the site has a real blog)

- `blog.json` → `main-blog` section: `blog.articles` paginated (`{% paginate blog.articles by 9 %}`), tag filter from `blog.all_tags`, card markup from the design.
- `article.json` → `main-article` (title, `article.image`, `article.content`, author/date) + "similar posts" section (`blog.articles` excluding current, or a `blog` setting).
- Map the static listing's card markup exactly; categories → article tags.

## Commerce templates

Only when the project sells something: `product.json` (`main-product` with variant picker, buy buttons via `{% form 'product' %}`), `collection.json` (`paginate collection.products`), `cart.json`. Don't add these to a marketing-site conversion unless asked.
