# Property Palette

The website at https://propertypaletteph.com, hosted on GitHub Pages. Plain HTML, CSS and JavaScript with no build step: anything merged to `main` is live a minute or two later.

| Folder | What it holds |
| --- | --- |
| `allproperties/`, `blog/`, `location/`, `property-type/` | One folder per page, each with an `index.html` |
| `assets/css/` | `site.css` for every page, plus one file per page type |
| `assets/css/typography.css` | The type scale: every heading, paragraph, label and button size on the site is set here |
| `assets/js/site.js` | Menu, search, photo viewer, statistics and forms |
| `assets/js/finder.js`, `assets/css/finder.css` | The Property Finder on the home page and its results on All Properties |
| `assets/data/search.json` | What the site search and the Property Finder look through |
| `tools/search-facts.py` | Refreshes the prices, sizes, rooms and status the Property Finder filters by |
| `tools/card-prices.py` | Writes the "From ₱7.6M · 24–182 sqm" line on every property card |
| `assets/projects/`, `assets/img/` | Photos, each in a few sizes |
| `assets/icons/logo.png` | The official logo. `python3 tools/make-icons.py` makes every browser, phone and Windows icon from it |
| `manifest.json`, `browserconfig.xml` | Name, colors and icons used when the site is installed or pinned |
| `assets/share/` | The picture shown when a page is shared |

## Changing a page
- A project's price appears on its own page. Search the repository for the old price before changing it, because blog posts can mention it too.
- After changing a price, size, status or address on a property page, run `python3 tools/search-facts.py`, then `python3 tools/card-prices.py`, so the Property Finder and every property card show it too. A project with no table of units has its facts at the top of that script.
- After editing `site.css`, `typography.css` or `site.js`, change the `?v=` part of its link on the pages so visitors get the new copy.
- Text sizes come from `typography.css`. Give new text one of its classes (`t-h2`, `t-h3`, `t-h4`, `t-lead`, `t-body`, `t-small`, `t-label`) or use its variables, such as `var(--t-body)`, instead of typing a size.
- A new page also needs an entry in `sitemap.xml` and `assets/data/search.json`, and a card on the lists it belongs to.

## Forms
Every form is emailed through FormSubmit. An inquiry stays in the visitor's browser and is sent again until it is accepted. To also save inquiries in the Google Sheet, put the address of the sheet's web app in `FORM_URL` at the top of `site.js`.
