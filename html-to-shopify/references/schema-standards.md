# Schema standards

How a senior Shopify developer writes section schema. The goal: a merchant who has never seen the code
understands every setting, and nothing they can enter breaks the layout.

## Naming

| Thing | Rule | Example |
|---|---|---|
| Section file | What it is, kebab-case, reusable | `faq.liquid`, `cta-band.liquid`, `hero-split.liquid` |
| Section `name` | Title case, short, no page prefix | `"FAQ"`, `"CTA band"` |
| Setting `id` | snake_case, describes content | `heading`, `button_label`, `button_link`, `image`, `image_alt` |
| Numbered ids | Only when the number is meaningful | ok: `heading_line_1/2`; bad: `stats_band_label_3` |
| Block `type` | Singular noun | `question`, `stat`, `review`, `logo`, `step` |
| Snippets | Prefixed with the owning section when private | `faq-icon.liquid`, `hero-endorsement-icon.liquid` |

Bad (auto-generated) vs good:

```json
{ "type": "text", "id": "stats_band_num_1", "label": "Stats Band Num 1" }      // ✗
{ "type": "text", "id": "number", "label": "Number", "info": "e.g. 20k+" }      // ✓ (inside a "stat" block)
```

## Setting type choice

| Content | Type | Notes |
|---|---|---|
| One-line heading/label | `text` | escape on output |
| Heading with inline emphasis | `inline_richtext` **or** `text` + `highlight` | `inline_richtext` allows `<b><i><a>` only, not `<span>`; if the design uses a styled `<span>`, use a separate `highlight` text setting |
| Paragraph(s) | `richtext` | default MUST be wrapped in `<p>…</p>` or the schema is invalid |
| Short plain paragraph | `textarea` | output with `| escape | newline_to_br` if line breaks matter |
| Simple bullet list | `textarea`, one item per line | split: `{% assign items = s | newline_to_br | split: '<br />' %}` then `strip` each |
| Image | `image_picker` | always with fallback to the original asset |
| Link | `url` | no arbitrary defaults allowed (only `/collections`, `/collections/all`); fall back in Liquid |
| Button | `text` (label) + `url` (link) [+ `select` style] | hide when label blank |
| Menu | `link_list` | header default `"main-menu"`; footer default the footer menu handle |
| Video (YouTube/Vimeo only) | `video_url` with `accept` | |
| Video (also .mp4 / any URL) | `text` or `video` (Shopify-hosted) | `video_url` rejects mp4 |
| Toggle | `checkbox` | e.g. `show_rating`, `open_by_default` |
| Number with bounds | `range` | `min/max/step/unit/default`; default must be on a step |
| Variant/style | `select` | options map to existing modifier classes, not new CSS |
| Color | `color` / `color_scheme` | only if the design actually varies; don't invent theming |
| Per-item icon | `select` (named icons) + optional `image_picker` override | |
| Product/collection/page/blog | `product`, `collection`, `page`, `blog`, `article` resource pickers | when the content should come from the store |

## Structure

```json
{
  "name": "FAQ",
  "tag": "section",
  "class": "section-faq",
  "settings": [
    { "type": "header", "content": "Heading" },
    { "type": "text", "id": "heading", "label": "Heading", "default": "Frequently asked questions" },
    { "type": "richtext", "id": "description", "label": "Description", "default": "<p>…</p>" },
    { "type": "header", "content": "Accessibility" },
    { "type": "text", "id": "aria_label", "label": "Section label (screen readers)", "default": "Frequently asked questions" }
  ],
  "blocks": [
    {
      "type": "question",
      "name": "Question",
      "settings": [
        { "type": "text", "id": "question", "label": "Question", "default": "How long are classes?" },
        { "type": "richtext", "id": "answer", "label": "Answer", "default": "<p>Answer</p>" },
        { "type": "checkbox", "id": "open", "label": "Open by default", "default": false }
      ]
    }
  ],
  "max_blocks": 20,
  "presets": [
    { "name": "FAQ", "blocks": [ { "type": "question" }, { "type": "question" } ] }
  ]
}
```

Rules that `theme check` / the editor enforce (and that bite):

- `presets` must exist for a section to be addable in the editor (not needed for sections only used in JSON templates, but add it anyway for reuse).
- Block setting values in `presets`/templates must match their types (checkbox → boolean, range → number on the step, select → an existing option value).
- Every `id` unique within its scope; total settings per section ≤ 100 is a smell long before the limit.
- `"tag"` must be one of `article, aside, div, footer, header, section`.
- Static sections (rendered with `{% section %}`) ignore `presets`; use the `"default"` key (settings + blocks).
- `enabled_on` / `disabled_on` with `templates` or `groups` to keep header-only sections out of templates.
- Use `{{ block.shopify_attributes }}` on every block root and keep it out of loops that duplicate blocks (e.g. infinite sliders render a second copy — put attributes only on the first pass and `aria-hidden="true"` on the clone).

## Labels and info text

- Labels are nouns a merchant uses: "Button label", "Button link", "Image", "Image alt text", "Open by default".
- `info` explains constraints: recommended image size, "Leave empty to hide", "One item per line", what a fallback does.
- Group with `header` settings in visual order of the section (Heading → Content → Button → Image → Layout → Accessibility).
