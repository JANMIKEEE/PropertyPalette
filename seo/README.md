# SEO post-processing

The site is designed in Framer and exported into this repository, which GitHub
Pages serves at https://propertypaletteph.com. Every export brings back a few
problems that hurt search visibility, so `seo/postprocess.py` fixes them after
each export.

## After every Framer export

This now runs automatically: `.github/workflows/seo-postprocess.yml` runs the
script on every push to `main`, commits the result and asks GitHub Pages to
rebuild. Uploading a fresh export is enough. To run it by hand instead:

```bash
python3 seo/postprocess.py --check   # optional: see how many pages would change
python3 seo/postprocess.py           # apply the fixes, regenerate sitemap.xml
git add -A && git commit -m "Export from Framer + SEO post-processing"
```

The script edits `<head>`, adds one script before `</body>`, and applies the
property details in `content-corrections.json` to the Framer-rendered page.
Design, layout and animations stay exactly as exported. Running it twice changes
nothing the second time.

## What it fixes

| Problem in the export | Fix |
| --- | --- |
| 76 blog articles carried `<meta name="robots" content="noindex">` | Removed (kept on 404, thank-you and privacy pages) |
| Canonical and `og:url` pointed at `propertypaletteph.framer.wiki`, or were missing | One canonical per page on `https://propertypaletteph.com/.../` (with the trailing slash GitHub Pages redirects to) |
| Framer's runtime rewrites the title and canonical after load | A small guard script restores the correct values; Google indexes the rendered page |
| A render-blocking script from `propertypaletteph.framer.wiki` | Removed |
| 40 pages titled "Property Palette Blog" or "Property Palette Real Estate", 72 duplicate descriptions | Unique titles and descriptions from `page-overrides.json` or the article's own headline and opening |
| GA4 installed twice on 61 pages (every page view counted twice) | Hand-added copy removed, Framer's GA4 kept |
| JSON-LD only on 39 pages, with the wrong URL | One `@graph` per page: WebSite, RealEstateAgent, WebPage/CollectionPage, BreadcrumbList, BlogPosting, ApartmentComplex/Residence |
| `sitemap.xml` had duplicates, a broken `<loc>` tag and missed most pages | Regenerated from all indexable pages |

To change a page's title or description, edit `page-overrides.json` (keyed by
URL path) and rerun the script. Better still, set it in Framer's page or CMS
SEO settings so the export already carries it.

## Correcting property details

`content-corrections.json` holds details that are wrong in Framer, keyed by the
property's URL name. Each entry applies only while the export still shows the
`from` value, so once the same change is made in Framer it does nothing and can
be deleted.

## Links

Framer's links are relative and broke on inner pages, because GitHub Pages adds a
slash to every address. The script makes them full paths. `OLD_ADDRESSES` in
`postprocess.py` holds addresses Framer still links to and where they are now.
Two small scripts go with this: one makes every link load the page, since Framer
otherwise shows content from its own servers that can be older than this
repository, and one on the "not found" page sends old addresses to the right page.

## Extra home page sections

"Meet John and Hannah" and "Key Features" are not in Framer. They live in
`assets/home/` (`sections.js` for the text, `sections.css` for the design) and
are placed after Framer's section named `FEATURED`. If that section is renamed
in Framer, update the name in `sections.js`. `HOME_SECTIONS` in
`postprocess.py` turns them on or off; they are off until the design is approved.

## Extra project page sections

`projects.json` holds unit prices, payment terms, finishes, photos and floor
plans for 16 projects, keyed by the property's URL name. `projects.py` turns
each entry into sections on the property page, updates its price range, and
replaces blurry gallery photos with the files in `assets/projects/<name>/`.
Entries marked `new` (Mivela Garden Residences, BE Uptown Park) have no Framer
page, so the script builds one for them. Every price note names the date of its
price list: update both together. A project with `towers` (Costa Mira, North Grove)
gets a card for each tower and a section per tower with its own units, terms,
photos and floor plans.

`PROJECT_PAGES` in `postprocess.py` turns all of this on or off.

## Cards and search for projects that are not in Framer

`assets/projects/listings.js` adds Mivela Garden Residences and BE Uptown Park to
the home page, All Properties, Condominium and Cebu lists, and to the site
search. It copies a card Framer has drawn. When a project is added in Framer
itself, remove it from this file or it shows twice.

## GA4 events added

| Event | Fires when | Useful parameters |
| --- | --- | --- |
| `generate_lead` | A Framer inquiry form submission succeeds (Framer's form API answers OK) | `form_page`, `property_name` |
| `form_submit_attempt` | Someone presses the form's submit button | `form_page` |
| `contact_click` | Click on a phone, SMS, email, WhatsApp or Messenger link | `contact_method`, `property_name` |
| `contact_page_click` | Click on a link to the Contact page | `link_url` |
| `view_property` | A property page loads | `property_name` |
| `blog_to_property_click` | A blog reader clicks through to a property page | `link_url` |
| `article_read` | A blog reader scrolls past 75% of an article | `article_path` |

On property pages the script also pre-fills the inquiry form's "Property" field
with the property's name (visitors can still edit it), so each lead arrives
tagged with the project.

In GA4 Admin: mark `generate_lead` and `contact_click` as key events, and
register `property_name`, `contact_method` and `form_page` as event-scoped
custom dimensions so they show in reports.
