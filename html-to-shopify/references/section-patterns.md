# Section patterns (copy-paste)

Each pattern keeps the original markup as the default output. Replace class names with the source's.

## Table of contents
1. Image with asset fallback
2. CSS background image override
3. Button / link with fallback
4. Blocks loop (one type)
5. Multiple block types in one section
6. Icon select with SVG case + image override
7. Textarea → list items
8. Heading with highlighted span
9. Accordion with per-block ids
10. Slider: clone pass without duplicate editor attributes
11. Video trigger
12. Auto-numbering with override
13. Native contact form
14. Menu-driven nav with dropdowns
15. Footer column from a menu
16. Location map: vector states + pins

---

### 1. Image with asset fallback
```liquid
{%- if section.settings.image != blank -%}
  {{ section.settings.image
     | image_url: width: 1920
     | image_tag: class: 'hero__img', alt: section.settings.image_alt, width: 960, height: 640,
       sizes: '(min-width: 990px) 50vw, 100vw', loading: 'lazy' }}
{%- else -%}
  <img class="hero__img" src="{{ 'home-hero.webp' | asset_url }}" alt="{{ section.settings.image_alt | escape }}" width="960" height="640" loading="lazy">
{%- endif -%}
```
LCP image (first hero): `loading: 'eager', fetchpriority: 'high'` instead of lazy.

### 2. CSS background image override
CSS uses `background-image: var(--img-home-hero)`; the variable is defined globally in `snippets/css-image-vars.liquid`.
```liquid
<section class="home-hero"
  {%- if section.settings.bg_image != blank %} style="--img-home-hero: url({{ section.settings.bg_image | image_url: width: 2400 }});"{% endif %}>
```

### 3. Button / link with fallback
```liquid
{%- if section.settings.button_label != blank -%}
  <a class="btn btn-primary" href="{{ section.settings.button_link | default: '/pages/enroll' }}">{{ section.settings.button_label | escape }}</a>
{%- endif -%}
```
The fallback is the Shopify route of the original link (`/pages/<handle>`), never `enroll.html`.

### 4. Blocks loop
```liquid
<ul class="stats-band__row">
  {%- for block in section.blocks -%}
    <li class="stats-band__item" {{ block.shopify_attributes }}>
      <span class="stats-band__num">{{ block.settings.number }}{% if block.settings.suffix != blank %}<small>{{ block.settings.suffix }}</small>{% endif %}</span>
      <span class="stats-band__label">{{ block.settings.label | escape }}</span>
    </li>
  {%- endfor -%}
</ul>
```

### 5. Multiple block types
```liquid
<ul class="hero__badges">
  {%- for block in section.blocks -%}{%- if block.type == 'badge' -%}
    <li class="hero__badge" {{ block.shopify_attributes }}>…</li>
  {%- endif -%}{%- endfor -%}
</ul>
<div class="hero__logos">
  {%- for block in section.blocks -%}{%- if block.type == 'logo' -%}
    <img … {{ block.shopify_attributes }}>
  {%- endif -%}{%- endfor -%}
</div>
```
Give each block type a `"limit"` and the section a `max_blocks` ≥ the sum.

### 6. Icon select
```liquid
{%- if block.settings.icon_image != blank -%}
  {{ block.settings.icon_image | image_url: width: 92 | image_tag: alt: '', width: 46, height: 38 }}
{%- else -%}
  {%- render 'audience-icon', icon: block.settings.icon -%}
{%- endif -%}
```
`snippets/audience-icon.liquid`:
```liquid
{%- case icon -%}
  {%- when 'students' -%}<svg …>…</svg>
  {%- when 'employers' -%}<svg …>…</svg>
{%- endcase -%}
```

### 7. Textarea → list
```liquid
{%- assign lines = block.settings.items | newline_to_br | split: '<br />' -%}
<ul class="card__list">
  {%- for line in lines -%}{%- assign item = line | strip -%}{%- if item != blank -%}
    <li>{{ item | escape }}</li>
  {%- endif -%}{%- endfor -%}
</ul>
```

### 8. Heading with highlight span
```liquid
<h2>{{ section.settings.heading | escape }}{% if section.settings.highlight != blank %} <span>{{ section.settings.highlight | escape }}</span>{% endif %}</h2>
```

### 9. Accordion ids
```liquid
<button aria-expanded="{% if block.settings.open %}true{% else %}false{% endif %}" aria-controls="faq-{{ block.id }}">…</button>
<div id="faq-{{ block.id }}" {% unless block.settings.open %}hidden{% endunless %}>{{ block.settings.answer }}</div>
```

### 10. Slider clone pass
```liquid
{%- for pass in (1..2) -%}
  {%- for block in section.blocks -%}
    <li class="logos__item"{% if pass == 2 %} aria-hidden="true"{% else %} {{ block.shopify_attributes }}{% endif %}>
      … alt="{% if pass == 1 %}{{ block.settings.alt | escape }}{% endif %}"
    </li>
  {%- endfor -%}
{%- endfor -%}
```

### 11. Video trigger
```liquid
<button type="button" class="play-btn" data-video="{{ block.settings.video_url | escape }}" aria-label="{{ block.settings.play_label | escape }}">…</button>
```
Use a `text` setting when the modal JS also accepts .mp4; `video_url` (YouTube/Vimeo only) otherwise.

### 12. Auto-number with override
```liquid
{%- assign n = block.settings.number | default: forloop.index -%}
<span class="step__num">{% if n < 10 %}0{% endif %}{{ n }}</span>
```

### 13. Native contact form
```liquid
{%- form 'contact', id: 'ContactForm-' | append: section.id, class: 'lead-form' -%}
  {%- if form.posted_successfully? -%}<p role="status">{{ section.settings.success_text | escape }}</p>{%- endif -%}
  {%- if form.errors -%}<div role="alert">{{ form.errors | default_errors }}</div>{%- endif -%}
  <input type="email" name="contact[email]" required …>
  <textarea name="contact[body]">…</textarea>
  <button type="submit">{{ section.settings.button_label | escape }}</button>
{%- endform -%}
```
Extra fields: `name="contact[Field label]"` — they arrive in the store notification email.

### 14. Menu nav with dropdowns
```liquid
{%- for link in section.settings.menu.links -%}
  {%- if link.links.size > 0 -%}
    <li class="nav__item nav__item--drop">
      <button type="button" data-dropdown-toggle aria-expanded="false" aria-controls="drop-{{ link.handle }}">{{ link.title | escape }}</button>
      <ul id="drop-{{ link.handle }}">
        {%- for child in link.links -%}
          <li><a href="{{ child.url }}"{% if child.current %} aria-current="page"{% endif %}>{{ child.title | escape }}</a></li>
        {%- endfor -%}
      </ul>
    </li>
  {%- else -%}
    <li class="nav__item"><a href="{{ link.url }}"{% if link.current %} aria-current="page"{% endif %}>{{ link.title | escape }}</a></li>
  {%- endif -%}
{%- endfor -%}
```

### 15. Footer column from a menu
```liquid
{%- for block in section.blocks -%}{%- if block.type == 'column' -%}
  <div class="footer__col" {{ block.shopify_attributes }}>
    <h2 class="footer__title">{{ block.settings.title | default: block.settings.menu.title | escape }}</h2>
    <ul>
      {%- for link in block.settings.menu.links -%}
        <li><a href="{{ link.url }}"{% if link.current %} aria-current="page"{% endif %}>{{ link.title | escape }}</a></li>
      {%- endfor -%}
    </ul>
  </div>
{%- endif -%}{%- endfor -%}
```

### 16. Location map: vector states + pins (replaces a map image)
Generate the snippet once with `scripts/us-map-svg.mjs`, then:
```liquid
<div class="finder__map" data-finder-map style="--map-land: {{ section.settings.map_land_color }}; --map-border: {{ section.settings.map_border_color }};">
  <div class="finder__canvas" data-finder-canvas>   {%- comment -%} svg + pins only, so pin % never include the popup {%- endcomment -%}
    {%- render 'us-map', label: section.settings.map_label -%}
    <div class="finder__pins" data-finder-pins role="group" aria-label="{{ section.settings.pins_label | escape }}"></div>
  </div>
  <article class="finder__popup" data-finder-popup aria-live="polite">…</article>
</div>
```
```js
const svg = map.querySelector('svg[data-proj]');
const [a, b, c, d, e, f] = svg.dataset.proj.split(',').map(Number);
const vb = svg.viewBox.baseVal;
// raw Albers (USGS 29.5/45.5, origin 37.5N 96W) → X, Y  (see scripts/us-map-svg.mjs)
const pct = (X, Y) => ({ x: (a * X + b * Y + c) / vb.width * 100, y: (d * X + e * Y + f) / vb.height * 100 });
// pins = <button> per location at left/top %, state paths get .has-academies + click → focus that state
```
CSS: `.us-map__state { fill: var(--map-land); stroke: var(--map-border); vector-effect: non-scaling-stroke; }`.
Location data: pull real lat/lng from the client's existing locator (often embedded JSON in the page) rather than geocoding.
