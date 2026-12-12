# Rebuilt pages (no Framer)

These pages are plain static HTML, built from small data files so the header, footer and
cards live in one place. GitHub Pages serves the built files directly; nothing runs on the server.

| URL | Built file | Data |
| --- | --- | --- |
| `/allproperties/alto-ranudo` | `allproperties/alto-ranudo.html` | `_src/data/pages/alto-ranudo.json` |
| `/allproperties/ashana-coast-residences` | `allproperties/ashana-coast-residences.html` | `_src/data/pages/ashana-coast-residences.json` |
| `/location/cebu` | `location/cebu.html` | `_src/data/pages/location-cebu.json` |

GitHub Pages serves `foo.html` at `/foo`, so the URLs stay clean with no trailing slash and no redirect.

## Editing

1. Change text in the JSON files in `_src/data/` (page content, SEO title, description, keywords,
   related properties). Shared items (navigation, footer, contact details) are in `site.json`;
   property cards are in `properties.json`.
2. Rebuild: `node _src/build.mjs` (Node 18 or newer, no packages to install).
3. Commit the changed JSON **and** the rebuilt `.html` files.

`_src/` starts with an underscore, so GitHub Pages does not publish it.

## Files

```
assets/
  css/site.css        shared styles (colours, type scale and spacing from the Framer design)
  js/site.js          menu, floor-plan carousel, contact form (no libraries)
  fonts/              self-hosted Geist, Manrope, General Sans, Fjalla One, Inter
  img/properties/     original property photos as responsive WebP (640/1024/1600 px)
  img/site/           logo, icons, section backgrounds
  img/og/             1200 px link-preview images (the page's main photo)
_src/
  build.mjs           page templates + build script
  icons.mjs           Phosphor icons used by the original design
  data/               site, property cards and page content
```

## Adding another property page

Copy `_src/data/pages/alto-ranudo.json`, change `slug`, `path`, `output`, the SEO block and content,
add the photos under `assets/img/properties/<slug>/` (WebP at 640, 1024 and 1600 px wide, plus a
1200 px JPG in `assets/img/og/`), add a card entry in `properties.json`, then rebuild.

## Contact form

Submitting opens WhatsApp (+63 938 869 4235) with the inquiry pre-filled and, at the same time, emails a
copy to info@propertypaletteph.com through FormSubmit (formsubmit.co). The first submission triggers a
one-time confirmation email from FormSubmit to that inbox; click its link once to activate delivery.
