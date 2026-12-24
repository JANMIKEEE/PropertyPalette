#!/usr/bin/env python3
"""SEO post-processing for the Property Palette static export.

The site is exported from Framer and uploaded to this repository. A fresh
export brings back the problems this script fixes, so run it after every
export, from the repository root:

    python3 seo/postprocess.py            # rewrite pages in place
    python3 seo/postprocess.py --check    # report what would change, write nothing

It is idempotent: running it twice gives the same result.

What it does, in <head> and just before </body> only, except step 8 (layout,
design and animations are never touched):

  1. Removes the render-blocking script loaded from the Framer staging host
     (propertypaletteph.framer.wiki).
  2. Removes "noindex" from pages that should be in Google (blog articles,
     listings, location pages). 404, thank-you and privacy pages stay noindex.
  3. Sets one canonical URL and og:url per page on propertypaletteph.com
     (exports from the staging host point them at framer.wiki).
  4. Replaces generic or duplicated titles and meta descriptions:
     - pages listed in seo/page-overrides.json get those values;
     - blog articles get their own headline and opening paragraph.
     Open Graph and Twitter tags are kept in step. Property pages that lack
     them get them, and share the property's own header photo when the export
     has no image or only the site-wide one ("own_photo" in the overrides
     forces this).
  5. Replaces the hand-made JSON-LD blocks with one accurate @graph per page:
     WebSite, RealEstateAgent, WebPage/CollectionPage, BreadcrumbList, and
     BlogPosting or ApartmentComplex/Residence where the page supports it.
     Only facts visible on the page or in the site footer are used.
  6. Removes the duplicate GA4 install (two configs = every page view counted
     twice) and keeps Framer's own GA4 snippet.
  7. Adds a small inquiry-tracking script (GA4 events, see seo/README.md).
  8. Applies seo/content-corrections.json: property details that are still wrong
     in Framer. This is the one step that edits the rendered page. It changes
     the page HTML and the data Framer hydrates from together, so both agree.
  9. Regenerates sitemap.xml from the indexable pages.
"""
import argparse
import datetime
import glob
import html
import json
import os
import re
import sys
import urllib.parse
from urllib.parse import quote

sys.dont_write_bytecode = True
import projects  # noqa: E402  (seo/projects.py)

SITE = "https://propertypaletteph.com"
GA_ID = "G-40NHKG1VW7"
ORG_ID = SITE + "/#organization"
WEBSITE_ID = SITE + "/#website"
LOGO = SITE + "/assets/logo.png"
NOINDEX_PATHS = {"/404.html", "/thank-you/", "/privacy-policy/"}
SAME_AS = [
    "https://facebook.com/propertypaletteph",
    "https://instagram.com/propertypaletteph",
    "https://tiktok.com/@propertypaletteph",
    "https://youtube.com/@propertypaletteph",
]
AREAS = ["Cebu", "Metro Manila", "Cavite", "Laguna", "Bulacan", "Iloilo",
         "Cagayan de Oro", "Camarines Sur", "Albay"]
LOCATION_NAMES = {
    "cebu": "Cebu", "ncr": "Metro Manila", "cavite": "Cavite", "laguna": "Laguna",
    "bulacan": "Bulacan", "iloilo": "Iloilo", "cagayandeoro": "Cagayan de Oro",
    "bicol": "Bicol",
}
TYPE_NAMES = {
    "condominium": "Condominium", "houseandlot": "House and Lot",
    "highendproperties": "High-End Properties", "officespace": "Office Spaces",
}
GENERIC_TITLES = {
    "Property Palette Blog", "Property Palette Real Estate",
    "Property Palette - All Real Estate Property Listings",
}
GENERIC_DESC_PREFIXES = (
    "Stay updated with the latest real estate news",
    "Welcome to Property Palette! We make finding",
    "Explore a wide portfolio of properties curated",
)

# Images every property page carries (logo, call-to-action banner, avatar).
SHARED_IMAGES = ("wvc84aSiSOSeYunXUZsvlpSwqw", "zsrMrfA0nkI9fNoe9vM5cNO79Y", "N63z3wupOArmK7LSDZjOK9lk")

START, END = "<!-- pp-seo:start -->", "<!-- pp-seo:end -->"
TSTART, TEND = "<!-- pp-track:start -->", "<!-- pp-track:end -->"


def esc(s):
    return html.escape(s, quote=True)


def text(fragment):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", fragment))).strip()


def trim(s, n=158):
    s = re.sub(r"\s+", " ", s).strip()
    if len(s) <= n:
        return s
    cut = s[: n - 1].rsplit(" ", 1)[0].rstrip(",;:–-")
    return cut + "…"


def page_path(root, f):
    rel = os.path.relpath(f, root).replace(os.sep, "/")
    if rel == "index.html":
        return "/"
    if rel.endswith("/index.html"):
        return "/" + rel[: -len("index.html")]
    return "/" + rel


def url_for(path):
    return SITE + quote(path, safe="/()-._~!$&'*+,;=:@")


def main_html(s):
    i = s.find('<div id="main"')
    return s[i:] if i >= 0 else ""


def visible_items(s):
    """Text items of the rendered page, in order, split on tags."""
    body = main_html(s)
    body = re.sub(r"<(script|style)\b[\s\S]*?</\1>", " ", body)
    parts = [text(x) for x in re.split(r"<[^>]+>", body)]
    return [p for p in parts if p]


# ---------------------------------------------------------------- page facts

def property_facts(s):
    items = visible_items(s)
    try:
        i = items.index("Contact Us")
    except ValueError:
        return None
    status, ptype, name = items[i + 1: i + 4]
    paras = [text(p) for p in re.findall(r"<p\b[^>]*>([\s\S]*?)</p>", main_html(s))]
    intro = next((p for p in paras if len(p) > 120 and p.startswith(name.split()[0])), "")
    if not intro:
        intro = next((p for p in paras if len(p) > 120), "")
    locs = [k for k, x in enumerate(items) if x == "Location"]
    addr = items[locs[-1] + 1] if locs else ""
    # The first image that is not site furniture is the property's own header photo.
    imgs = re.findall(r'<img\b[^>]*?\bsrc="(https://framerusercontent\.com/images/[^"?]+)', main_html(s))[:4]
    photo = imgs[2] if len(imgs) > 2 and not any(x in imgs[2] for x in SHARED_IMAGES) else ""
    return {"status": status, "type": ptype, "name": name, "intro": intro, "address": addr, "photo": photo}


def parse_address(addr):
    addr = addr.replace("CIty", "City")
    parts = [p.strip() for p in addr.split(",") if p.strip()]
    postal = None
    if parts:
        m = re.match(r"^(.*?)\s*(\d{4})$", parts[-1])
        if m:
            postal = m.group(2)
            parts[-1] = m.group(1).strip()
            if not parts[-1]:
                parts.pop()
    out = {"@type": "PostalAddress", "addressCountry": "PH"}
    if parts:
        city = next((p for p in reversed(parts) if "City" in p or p in ("Liloan", "Minglanilla", "Consolacion", "Compostela", "Baliwag", "Dasmariñas", "San Pedro", "Calamba", "Oton")), parts[-1])
        idx = parts.index(city)
        out["addressLocality"] = city
        if idx + 1 < len(parts):
            out["addressRegion"] = ", ".join(parts[idx + 1:])
        if idx > 0:
            out["streetAddress"] = ", ".join(parts[:idx])
    if postal:
        out["postalCode"] = postal
    return out


def blog_facts(s, slug):
    items = visible_items(s)
    facts = {}
    # The CMS record for this article is serialized in the page; the first
    # "date" value after the article's slug query is its publication date.
    k = s.find('\\"value\\":\\"%s\\"' % slug)
    if k < 0:
        k = 0
    seg = s[k:k + 200000]
    m = re.search(r'"date","(\d{4}-\d{2}-\d{2})T', seg)
    if m:
        facts["date"] = m.group(1)
    m = re.search(r'"responsiveimage",\{"src":\d+[^}]*\},"(https://framerusercontent\.com/images/[^"]+)"', seg)
    if m:
        facts["image"] = m.group(1).split("?")[0]
    try:
        i = items.index("Contact Us")
        cat, title = items[i + 1], items[i + 2]
        facts["category"], facts["headline"] = cat, title
    except (ValueError, IndexError):
        pass
    h2 = re.search(r"<h2\b[^>]*>([\s\S]*?)</h2>", main_html(s))
    if h2 and not facts.get("headline"):
        facts["headline"] = text(h2.group(1))
    paras = [text(p) for p in re.findall(r"<p\b[^>]*>([\s\S]*?)</p>", main_html(s))]
    facts["lead"] = " ".join([p for p in paras if len(p) > 80][:2])
    return facts


# ------------------------------------------------------------ head editing

def strip_tag(s, pattern):
    return re.sub(pattern, "", s, flags=re.I | re.S)


def get_meta(s, attr, key):
    m = re.search(r'<meta %s="%s" content=\s*"(.*?)"' % (attr, re.escape(key)), s, re.S)
    return html.unescape(re.sub(r"\s+", " ", m.group(1))).strip() if m else None


def set_meta(s, attr, key, value):
    pat = r'(<meta %s="%s" content=)\s*"(.*?)"' % (attr, re.escape(key))
    if re.search(pat, s, re.S):
        return re.sub(pat, lambda m: m.group(1) + '"' + esc(value) + '"', s, count=1, flags=re.S)
    return s


def put_meta(s, attr, key, value):
    """Like set_meta, but adds the tag before </head> when it is missing."""
    if re.search(r'<meta %s="%s" content=' % (attr, re.escape(key)), s):
        return set_meta(s, attr, key, value)
    return s.replace("</head>", '<meta %s="%s" content="%s">\n</head>' % (attr, key, esc(value)), 1)


def remove_extra_meta(s, attr, key):
    pat = r'\s*<meta %s="%s" content=\s*"[^"]*"\s*/?>' % (attr, re.escape(key))
    found = list(re.finditer(pat, s, re.S))
    for m in reversed(found[1:]):
        s = s[: m.start()] + s[m.end():]
    return s


def dedupe_ga(s):
    configs = re.findall(r"gtag\('config',\s*'%s'\)" % GA_ID, s)
    loaders = re.findall(r'<script async src="https://www\.googletagmanager\.com/gtag/js\?id=%s"></script>' % GA_ID, s)
    if len(configs) <= 1 and len(loaders) <= 1:
        return s
    # Hand-added block near the top of <head>: comment + loader + inline config.
    hand = re.compile(
        r"\s*<!-- Global site tag \(gtag\.js\) - Google Analytics -->\s*"
        r'<script async src="https://www\.googletagmanager\.com/gtag/js\?id=%s"></script>\s*'
        r"<script>\s*window\.dataLayer = window\.dataLayer \|\| \[\];\s*"
        r"function gtag\(\)\{window\.dataLayer\.push\(arguments\);\}\s*"
        r"gtag\('js', new Date\(\)\);\s*gtag\('config', '%s'\);\s*</script>" % (GA_ID, GA_ID))
    if len(configs) > 1:
        s = hand.sub("", s, count=1)
    # Two identical async loaders left: keep the last (Framer's).
    loaders = list(re.finditer(r'[ \t]*<script async src="https://www\.googletagmanager\.com/gtag/js\?id=%s"></script>\n?' % GA_ID, s))
    for m in reversed(loaders[:-1]):
        s = s[: m.start()] + s[m.end():]
    return s


def jsonld(graph):
    data = json.dumps({"@context": "https://schema.org", "@graph": graph}, ensure_ascii=False, separators=(",", ":"))
    data = data.replace("</", "<\\/")
    return '<script type="application/ld+json">\n' + data + "\n</script>"


def org_node():
    return {
        "@type": "RealEstateAgent",
        "@id": ORG_ID,
        "name": "Property Palette",
        "alternateName": "Property Palette PH",
        "url": SITE + "/",
        "logo": LOGO,
        "image": LOGO,
        "telephone": "+63 938 869 4235",
        "email": "info@propertypaletteph.com",
        "address": {"@type": "PostalAddress", "addressLocality": "Cebu City", "addressCountry": "PH"},
        "areaServed": [{"@type": "AdministrativeArea", "name": a} for a in AREAS],
        "sameAs": SAME_AS,
    }


def website_node():
    return {"@type": "WebSite", "@id": WEBSITE_ID, "url": SITE + "/", "name": "Property Palette",
            "alternateName": "Property Palette PH", "publisher": {"@id": ORG_ID}, "inLanguage": "en-PH"}


def breadcrumbs(url, trail):
    return {"@type": "BreadcrumbList", "@id": url + "#breadcrumb",
            "itemListElement": [{"@type": "ListItem", "position": i + 1, "name": n, "item": u}
                                for i, (n, u) in enumerate(trail)]}


# ------------------------------------------------------ content corrections

FEATURE_FIELDS = ["lJ2tnvIug", "jtJBui2bF", "yUTb9gatC", "B6W3YFRl1", "QVmdeb9Oh", "y_Qv8iPyw", "a7TvtzAC5", "tTnJblFVa", "xGZmf3Zsh", "fUinNgTJP", "NROqrfhhj", "iggZL3QGg", "tClMb1Uxc", "zBdGy1FR6", "DDOztq9S2"]
STATUS_FIELD, SLUG_FIELD = "wocF8Sapx", "UhEKaGAK1"
STATUS_IDS = {"RFO": "fQectAuK8", "Pre-Selling": "TaJVb8zw2"}
HANDOVER = re.compile(r'(<script type="framer/handover" id="__framer__handoverData">)(.*?)(</script>)', re.S)


def _resolve(d, i):
    """Value behind a field reference in Framer's flattened page data."""
    v = d[i]
    if isinstance(v, dict) and set(v) == {"type", "value"}:
        v = d[v["value"]]
    return v


def _assign(d, record, field, value):
    # Append instead of overwriting: other records may share the old entry.
    d.append(value)
    d.append({"type": d[record[field]]["type"], "value": len(d) - 1})
    record[field] = len(d) - 1


def _fix_record(d, record, c, full):
    for field in list(record):
        if field in FEATURE_FIELDS or not isinstance(record[field], int) or record[field] < 0:
            continue
        v = _resolve(d, record[field])
        if isinstance(v, str):
            new = v
            for a, b in c.get("text", []):
                if b not in new or not b:
                    new = new.replace(a, b)
            if new != v and isinstance(d[record[field]], dict):
                _assign(d, record, field, new)
    want = STATUS_IDS.get(c.get("status"))
    if want and STATUS_FIELD in record and _resolve(d, record[STATUS_FIELD]) != want:
        _assign(d, record, STATUS_FIELD, want)
    if full and "features" in c:
        now = [_resolve(d, record[k]) for k in FEATURE_FIELDS]
        if now == c["features"]["from"]:
            for k, v in zip(FEATURE_FIELDS, c["features"]["to"]):
                _assign(d, record, k, v)


def _fix_html(h, c):
    for a, b in c.get("text", []):
        a, b = html.escape(a, quote=False), html.escape(b, quote=False)
        if b not in h or not b:
            # Some exports keep the CMS's Windows line endings in the HTML.
            h = h.replace(a, b).replace(a.replace("\n", "\r\n"), b)
    return h


def correct_content(s, path, corrections, project_data):
    m = HANDOVER.search(s)
    i = s.find('<div id="main"')
    if not m or i < 0:
        return s
    d = json.loads(m.group(2))
    before = json.dumps(d)
    body = s[i:m.start()]
    own = re.match(r"^/allproperties/([^/]+)/$", path)
    c = corrections.get(own.group(1)) if own else None
    if c:
        record = next(x for x in d if isinstance(x, dict) and FEATURE_FIELDS[0] in x)
        if "features" in c and [_resolve(d, record[k]) for k in FEATURE_FIELDS] == c["features"]["from"]:
            for n, v in enumerate(c["features"]["to"], 1):
                body = re.sub(r'(data-framer-name="PA%d" name="PA%d">.*?<p\b[^>]*>)[^<]*(</p>)' % (n, n),
                              lambda k: k.group(1) + html.escape(v, quote=False) + k.group(2), body, count=1, flags=re.S)
        if c.get("status"):
            # The page's own badge sits before its title; related cards come later.
            j = body.find("Let's take a tour")
            other = [k for k in STATUS_IDS if k != c["status"]][0]
            body = body[:j].replace(">%s</p>" % other, ">%s</p>" % c["status"]) + body[j:]
        body = _fix_html(body, c)
        _fix_record(d, record, c, True)
    if own and own.group(1) in project_data:
        record = next(x for x in d if isinstance(x, dict) and FEATURE_FIELDS[0] in x)
        body = projects.swap_photos(body, d, record, own.group(1), project_data[own.group(1)], _resolve)
    # Cards for corrected properties on listing pages.
    for x in [x for x in d if isinstance(x, dict) and SLUG_FIELD in x]:
        slug = _resolve(d, x[SLUG_FIELD])
        if isinstance(slug, str) and slug in corrections:
            _fix_record(d, x, corrections[slug], False)

    def card(k):
        cc = corrections.get(k.group(1))
        if not cc:
            return k.group(0)
        t = _fix_html(k.group(0), cc)
        if cc.get("status"):
            for o in STATUS_IDS:
                t = t.replace(">%s</p>" % o, ">%s</p>" % cc["status"])
        return t
    body = re.sub(r'<a\b[^>]*href="[^"]*?/([a-z0-9-]+)/?"[^>]*>.*?</a>', card, body, flags=re.S)
    data = m.group(2) if json.dumps(d) == before else json.dumps(d, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    return s[:i] + body + m.group(1) + data + s[m.end(2):]


# Framer's links are relative and written for addresses without the closing
# slash, but GitHub Pages adds one, so on inner pages they pointed at addresses
# that do not exist (/blog/contact-us). Make each one a full path.
PHONE = "+639388694235"
OLD_ADDRESSES = {  # addresses that Framer still links to: where they are now
    "/blog/long-term-rental-vs-short-term-rental-in-the-philippines/":
        "/blog/long-term-rental-vs.-short-term-rental-in-the-philippines-which-property-strategy-makes-more-sense/",
    "/404/": "/",
}
SHARE_IMAGES = {  # files that do not exist, named in the pages' custom code
    "/assets/property-pictures/mantawi-residences.pn": "/assets/property-pictures/mantawi-residences.png",
    "/assets/property-pictures/park-central.jpg": "/assets/property-pictures/park-cental.jpg",
    "/assets/property-pictures/rockwell-makati.jpg": "/assets/property-pictures/rockwell-makati.jpeg",
    "/assets/property-pictures/danarra-north.png": "/assets/projects/danarra-north/g1.webp",
    "https://propertypaletteph.com/assets/property-pictures/avida-riala.png": "https://framerusercontent.com/images/Mj8BMTbpeoeTV39cgsmOlNlAkgA.jpg",
}


def fix_links(s, path):
    base = SITE + (path if path == "/" else path.rstrip("/"))

    def link(m):
        u = urllib.parse.urlsplit(urllib.parse.urljoin(base, html.unescape(m.group(2))))
        p = u.path if u.path.endswith("/") else u.path + "/"
        p = OLD_ADDRESSES.get(p, p)
        return m.group(1) + esc(p + ("?" + u.query if u.query else "") + ("#" + u.fragment if u.fragment else "")) + '"'
    s = re.sub(r'(<a\b[^>]*?\shref=")(\.[^"]*|/[^"/][^"]*)"', link, s)
    s = s.replace('href="tel:+1234567890"', 'href="tel:%s"' % PHONE)
    for wrong, right in SHARE_IMAGES.items():
        s = s.replace(wrong + '"', right + '"')
    return s


# Moving between pages without loading them renders from Framer's servers, which
# can hold older content than this repository. So every link loads the page, and
# visitors always get the version published here.
RELOAD_JS = """
(function(){
 var push=history.pushState,go=false;
 function norm(p){return p.replace(/\\/?$/,'/');}
 var here=norm(location.pathname);
 // Framer intercepts every navigation, page loads included; let ours through.
 if(window.navigation&&navigation.addEventListener)navigation.addEventListener('navigate',function(e){if(go)e.stopImmediatePropagation();});
 // Framer's script can put its relative links back (see fix_links).
 function full(a){
  var h=a.getAttribute('href');
  if(h&&h.charAt(0)==='.'){var u=new URL(h,location.origin+(here==='/'?here:here.slice(0,-1)));a.setAttribute('href',norm(u.pathname)+u.search+u.hash);}
 }
 ['mouseover','touchstart','focusin','contextmenu','auxclick'].forEach(function(n){document.addEventListener(n,function(e){
  var a=e.target.closest&&e.target.closest('a[href]');if(a)full(a);
 },{capture:true,passive:true});});
 document.addEventListener('click',function(e){
  var a=e.target.closest&&e.target.closest('a[href]');if(!a)return;
  full(a);
  if(e.button||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||a.target==='_blank'||a.origin!==location.origin||norm(a.pathname)===here)return;
  e.preventDefault();e.stopPropagation();go=true;location.assign(a.href);
 },true);
 // Search results and the inquiry form change the address without a link.
 function moved(){if(!go&&norm(location.pathname)!==here){go=true;location.reload();}}
 history.pushState=function(){var r=push.apply(this,arguments);moved();return r;};
 setInterval(moved,200);
 window.addEventListener('pageshow',function(e){if(e.persisted)go=false;});
})();
""".strip()

# Sends old and mistyped addresses, such as /blog/contact-us, to the page they
# mean. Runs on the "not found" page only.
OLD_ADDRESS_JS = """
(function(){
 var s=location.pathname.replace(/\\/index\\.html?$/,'').split('/').filter(Boolean),t=[];
 for(var i=1;i<s.length;i++)t.push('/'+s.slice(i).join('/')+'/');
 var last=s[s.length-1],moved=__MOVED__['/'+s.join('/')+'/'];
 if(moved)t.unshift(moved);
 if(last)t.push('/allproperties/'+last+'/','/blog/'+last+'/');
 if(s[0]==='allproperties'||s[0]==='property-type'||s[0]==='location')t.push('/allproperties/');
 if(s[0]==='blog')t.push('/blog/');
 (function next(){
  var u=t.shift();if(!u)return;
  if(u===location.pathname.replace(/\\/?$/,'/'))return next();
  fetch(u,{method:'HEAD'}).then(function(r){if(r.ok)location.replace(u+location.search);else next();},next);
 })();
})();
""".strip()

# Switch for the extra home page sections in assets/home/. Off until the design
# is approved.
HOME_SECTIONS = False

# Switch for everything in projects.json: sharper photos, price changes, extra
# sections and the pages for Mivela and BE Uptown Park. Off until approved.
PROJECT_PAGES = True

# The floor plan carousel under the map is not wanted on any property page. On
# computers Framer gives its column a fixed height, which would leave a gap. On
# every page, because in-site navigation does not load a new document.
NO_CAROUSEL_CSS = ('<style>[data-framer-name="Details wrapper"]{height:auto!important}'
                   '[data-framer-name="Details wrapper"]>div:has([aria-roledescription="carousel"]){display:none!important}</style>')

# Unused feature slots otherwise show as small empty pills.
EMPTY_SLOT_CSS = ('<style>[data-framer-name^="PA"][name^="PA"]:has(p:empty),[data-framer-name^="PA"][name^="PA"]:has(p>br:only-child){display:none}'
                  # Photo slots with no photo in the page's record: hide the gallery
                  # ones. The top one is filled by projects.empty_hero_css.
                  '[data-framer-name^="Image 0"]:has(>[data-framer-background-image-wrapper]:empty){display:none}'
                  # Keep long names inside the top photo, where they show at 2.6x.
                  '[data-framer-name="Text on Image"]>div:has(>h1){max-width:35%}'
                  '[data-framer-name="Text on Image"] h1{white-space:normal!important;text-align:center!important;line-height:1.05!important}</style>')


# ------------------------------------------------------------------ main

def process(root, f, overrides, today, corrections, project_data):
    path = page_path(root, f)
    s = open(f, encoding="utf-8", newline="").read()
    orig = s
    url = url_for(path) if path != "/404.html" else None
    indexable = path not in NOINDEX_PATHS
    info = {"path": path, "url": url, "indexable": indexable}

    # 8. content corrections (first, so titles and structured data see them)
    s = correct_content(s, path, corrections, project_data)

    # 1. staging-host script
    s = re.sub(r"<script type='text/javascript' src='https://propertypaletteph\.framer\.wiki/[^']*'></script>", "", s)

    # 2. robots
    if indexable:
        s = strip_tag(s, r'\s*<meta name="robots" content="noindex"\s*/?>')

    # 3. canonical + og:url (re-added in the managed block)
    s = strip_tag(s, r'\s*<link rel="canonical" href="[^"]*"[^>]*>')
    s = strip_tag(s, r'\s*<meta property="og:url" content="[^"]*"\s*/?>')

    # remove the previous managed block and the hand-made JSON-LD
    s = re.sub(r"\n?" + re.escape(START) + r"[\s\S]*?" + re.escape(END), "", s)
    s = re.sub(re.escape(TSTART) + r"[\s\S]*?" + re.escape(TEND) + r"\n?", "", s)
    head_end = s.find('<div id="main"')
    head, rest = s[:head_end], s[head_end:]
    head = re.sub(r'\s*(<!--[^>]*-->\s*)?<script type="application/ld\+json">[\s\S]*?</script>(\s*<!-- END SITE NAME -->)?', "", head)

    # 4. title / description
    head = remove_extra_meta(head, "name", "description")
    t = re.search(r"<title>(.*?)</title>", head, re.S)
    title = html.unescape(t.group(1)).strip() if t else ""
    desc = get_meta(head, "name", "description") or ""
    ov = overrides.get(path, {})
    kind = ("home" if path == "/" else
            "property" if re.match(r"^/allproperties/[^/]+/$", path) else
            "article" if re.match(r"^/blog/[^/]+/$", path) else
            "location" if path.startswith("/location/") else
            "ptype" if path.startswith("/property-type/") else
            "listing" if path in ("/allproperties/", "/blog/") else "page")
    facts = {}
    if kind == "property":
        facts = property_facts(s) or {}
    elif kind == "article":
        facts = blog_facts(s, path.strip("/").split("/")[-1])
    new_title, new_desc = ov.get("title"), ov.get("description")
    if kind == "article":
        if title in GENERIC_TITLES and facts.get("headline"):
            h = facts["headline"]
            new_title = new_title or (h if len(h) > 48 else h + " | Property Palette")
        if (not desc or desc.startswith(GENERIC_DESC_PREFIXES)) and facts.get("lead"):
            new_desc = new_desc or trim(facts["lead"])
    if kind == "property" and not new_desc and desc.startswith(GENERIC_DESC_PREFIXES) and facts.get("intro"):
        new_desc = trim(facts["intro"])
    if new_title and new_title != title:
        head = head.replace(t.group(0), "<title>" + esc(new_title) + "</title>", 1)
        title = new_title
    if new_desc and new_desc != desc:
        desc = new_desc
    head = set_meta(head, "name", "description", desc)
    for attr, key, val in (("property", "og:title", title), ("name", "twitter:title", title),
                           ("property", "og:description", desc), ("name", "twitter:description", desc)):
        head = set_meta(head, attr, key, val)
    image = get_meta(head, "property", "og:image")
    if kind == "property":
        # Missing or site-wide sharing image: use the property's own photo.
        if not image or "framerusercontent.com/assets/" in image or ov.get("own_photo"):
            image = facts.get("photo") or image
        for attr, key, val in (("property", "og:type", "website"), ("property", "og:title", title),
                               ("property", "og:description", desc), ("name", "twitter:card", "summary_large_image"),
                               ("name", "twitter:title", title), ("name", "twitter:description", desc)):
            head = put_meta(head, attr, key, val)
        if image:
            head = put_meta(head, "property", "og:image", image)
            head = put_meta(head, "name", "twitter:image", image)
    if kind == "article":
        if facts.get("image") and (not image or "framerusercontent.com/assets/" in image):
            image = facts["image"]
            head = set_meta(head, "property", "og:image", image)
            head = set_meta(head, "name", "twitter:image", image)
        head = set_meta(head, "property", "og:type", "article")

    # 6. GA4
    head = dedupe_ga(head)

    # 5. structured data
    graph = [website_node(), org_node()]
    if url:
        page_type = {"home": "WebPage", "property": "WebPage", "article": "WebPage",
                     "location": "CollectionPage", "ptype": "CollectionPage",
                     "listing": "CollectionPage"}.get(kind, "WebPage")
        if path == "/about-us/":
            page_type = "AboutPage"
        if path == "/contact-us/":
            page_type = "ContactPage"
        page = {"@type": page_type, "@id": url + "#webpage", "url": url, "name": title,
                "description": desc, "isPartOf": {"@id": WEBSITE_ID}, "inLanguage": "en-PH"}
        if image:
            page["primaryImageOfPage"] = {"@type": "ImageObject", "url": image}
        if kind == "home":
            page["about"] = {"@id": ORG_ID}
        trail = [("Home", SITE + "/")]
        if kind == "property":
            trail += [("All Properties", url_for("/allproperties/")), (facts.get("name") or title, url)]
        elif kind == "article":
            trail += [("Blog", url_for("/blog/")), (facts.get("headline") or title, url)]
        elif kind == "location":
            trail += [(LOCATION_NAMES.get(path.strip("/").split("/")[-1], title), url)]
        elif kind == "ptype":
            trail += [(TYPE_NAMES.get(path.strip("/").split("/")[-1], title), url)]
        elif kind != "home":
            trail += [(title.split("|")[0].split(" - ")[0].strip(), url)]
        if kind != "home":
            graph.append(breadcrumbs(url, trail))
            page["breadcrumb"] = {"@id": url + "#breadcrumb"}
        graph.append(page)
        if kind == "property" and facts.get("name"):
            intro = facts.get("intro", "").lower()
            ptype = facts.get("type", "")
            if ptype == "Condominium" or (ptype == "High-End Property" and "condominium" in intro):
                rtype = "ApartmentComplex"
            elif ptype == "House and Lot" or "house-and-lot" in intro or "subdivision" in intro:
                rtype = "Residence"
            else:
                rtype = "Place"
            res = {"@type": rtype, "@id": url + "#property", "name": facts["name"], "url": url,
                   "description": trim(facts.get("intro") or desc, 300)}
            if image:
                res["image"] = image
            if facts.get("address"):
                res["address"] = parse_address(facts["address"])
            graph.append(res)
            page["mainEntity"] = {"@id": url + "#property"}
            info["property_name"] = facts["name"]
        if kind == "article" and facts.get("headline"):
            post = {"@type": "BlogPosting", "@id": url + "#article", "headline": facts["headline"][:110],
                    "description": desc, "mainEntityOfPage": {"@id": url + "#webpage"},
                    "author": {"@id": ORG_ID}, "publisher": {"@id": ORG_ID}, "inLanguage": "en-PH"}
            if image:
                post["image"] = image
            if facts.get("date"):
                post["datePublished"] = facts["date"]
            if facts.get("category"):
                post["articleSection"] = facts["category"]
            graph.append(post)

    block = [START]
    if url:
        block.append('<link rel="canonical" href="%s">' % esc(url))
        block.append('<meta property="og:url" content="%s">' % esc(url))
    block.append('<meta property="og:site_name" content="Property Palette">')
    block.append('<meta property="og:locale" content="en_PH">')
    if not get_meta(head, "property", "og:image") and image:
        block.append('<meta property="og:image" content="%s">' % esc(image))
    if url:
        guard = HEAD_GUARD_JS.replace("__CFG__", json.dumps({
            "o": SITE, "p": url[len(SITE):], "t": title, "d": desc,
            "ni": sorted(NOINDEX_PATHS)}, ensure_ascii=False).replace("</", "<\\/"))
        block.append("<script>" + guard + "</script>")
    block.append("<script>" + RELOAD_JS + "</script>")
    if path == "/404.html":
        block.append("<script>" + OLD_ADDRESS_JS.replace("__MOVED__", json.dumps(OLD_ADDRESSES)) + "</script>")
    # Cards and search entries for projects that are not in Framer. Not deferred:
    # it has to be in place before Framer's script starts.
    if project_data:
        block.append('<script src="/assets/projects/listings.js"></script>')
    block.append(NO_CAROUSEL_CSS)
    if kind == "property":
        block.append(EMPTY_SLOT_CSS)
        own = project_data.get(path.strip("/").split("/")[-1])
        if own and own.get("empty_hero"):
            block.append(projects.empty_hero_css(own["empty_hero"]))
    # Extra home page sections; on every page because in-site navigation to the
    # home page does not load a new document.
    if HOME_SECTIONS:
        block.append('<script defer src="/assets/home/sections.js"></script>')
    block.append(jsonld(graph))
    block.append(END)
    t2 = re.search(r"</title>", head)
    pos = t2.end() if t2 else head.find("<head>") + 6
    head = head[:pos] + "\n" + "\n".join(block) + head[pos:]

    # 7. tracking
    page_info = {"type": kind}
    if info.get("property_name"):
        page_info["property"] = info["property_name"]
    tracker = TRACKING_JS.replace("__PAGE__", json.dumps(page_info, ensure_ascii=False).replace("</", "<\\/"))
    slug = path.strip("/").split("/")[-1]
    extra = projects.snippet(slug, project_data[slug], facts.get("name") or title) if kind == "property" and slug in project_data else ""
    snippet = TSTART + "\n" + extra + "<script>" + tracker + "</script>\n" + TEND + "\n</body>"
    b = rest.rfind("</body>")
    if b >= 0:
        rest = rest[:b] + snippet + rest[b + len("</body>"):]

    s = fix_links(head + rest, path)
    info["title"], info["description"], info["changed"] = title, desc, s != orig
    return s, info


# Framer's runtime rewrites <title>, the description and the canonical after the
# page loads (it still believes the site lives on propertypaletteph.framer.wiki).
# Google indexes the rendered page, so this guard puts the correct values back
# whenever Framer changes them. Title and description are only enforced on the
# URL the page was loaded for, so client-side navigation keeps Framer's values.
HEAD_GUARD_JS = r"""
(function(){
 var c=__CFG__,busy=false;
 function norm(p){return /\.html$/.test(p)||p.slice(-1)==='/'?p:p+'/';}
 function meta(sel){return document.querySelector(sel);}
 function fix(){
  if(busy)return;busy=true;
  try{
   var path=norm(location.pathname),url=c.o+path;
   var links=document.querySelectorAll('link[rel="canonical"]');
   for(var i=1;i<links.length;i++)links[i].parentNode.removeChild(links[i]);
   var l=links[0];
   if(!l){l=document.createElement('link');l.rel='canonical';document.head.appendChild(l);}
   if(l.getAttribute('href')!==url)l.setAttribute('href',url);
   var og=meta('meta[property="og:url"]');if(og&&og.getAttribute('content')!==url)og.setAttribute('content',url);
   if(c.ni.indexOf(path)<0){
    var r=document.querySelectorAll('meta[name="robots"]');
    for(var j=0;j<r.length;j++)if(/noindex/i.test(r[j].getAttribute('content')||''))r[j].parentNode.removeChild(r[j]);
   }
   if(path===c.p){
    if(document.title!==c.t)document.title=c.t;
    var d=meta('meta[name="description"]');if(d&&d.getAttribute('content')!==c.d)d.setAttribute('content',c.d);
   }
  }finally{busy=false;}
 }
 fix();
 if(window.MutationObserver)new MutationObserver(fix).observe(document.head,{childList:true,subtree:true,attributes:true,characterData:true});
})();
""".strip()


TRACKING_JS = r"""
(function(){
 if(window.__ppTrack)return;window.__ppTrack=1;
 var page=__PAGE__,lastSubmit=0;
 function send(name,params){
  params=params||{};params.page_type=page.type;
  if(page.property)params.property_name=page.property;
  window.dataLayer=window.dataLayer||[];
  if(typeof window.gtag!=='function'){window.gtag=function(){window.dataLayer.push(arguments);};}
  window.gtag('event',name,params);
 }
 function method(h){
  if(/^tel:/i.test(h))return'phone';
  if(/^sms:/i.test(h))return'sms';
  if(/^mailto:/i.test(h)||/mail\.google\.com/i.test(h))return'email';
  if(/wa\.me\/|whatsapp\.com/i.test(h))return'whatsapp';
  if(/m\.me\/|messenger\.com/i.test(h))return'messenger';
  return null;
 }
 document.addEventListener('click',function(e){
  var a=e.target&&e.target.closest?e.target.closest('a[href]'):null;if(!a)return;
  var h=a.getAttribute('href')||'',m=method(h);
  if(m){send('contact_click',{contact_method:m,link_url:h.slice(0,100)});return;}
  var u;try{u=new URL(a.href,location.href);}catch(err){return;}
  if(u.host!==location.host)return;
  if(page.type==='article'&&/^\/allproperties\/[^\/]+/.test(u.pathname)){send('blog_to_property_click',{link_url:u.pathname});}
  if(/^\/contact-us/.test(u.pathname)&&!/^\/contact-us/.test(location.pathname)){send('contact_page_click',{link_url:u.pathname});}
 },true);
 document.addEventListener('submit',function(e){
  var f=e.target;if(f&&f.matches&&f.matches('form')){lastSubmit=Date.now();send('form_submit_attempt',{form_page:location.pathname});}
 },true);
 if(window.fetch&&!window.fetch.__pp){
  var of=window.fetch;
  var wrapped=function(input,init){
   var p=of.apply(this,arguments);
   try{
    var u=typeof input==='string'?input:(input&&input.url)||'';
    var post=init&&init.method&&String(init.method).toUpperCase()==='POST';
    if(post&&(Date.now()-lastSubmit<10000||/\/forms?\//i.test(u))){
     p.then(function(r){if(r&&r.ok&&lastSubmit){lastSubmit=0;try{sessionStorage.setItem('pp_lead','1');}catch(err){}send('generate_lead',{lead_source:'website_form',form_page:location.pathname});}}).catch(function(){});
    }
   }catch(err){}
   return p;
  };
  wrapped.__pp=1;window.fetch=wrapped;
 }
 if(page.type==='property'){
  send('view_property',{});
  // Pre-fill the inquiry form's "Property" field so the lead arrives tagged.
  var tries=0,iv=setInterval(function(){
   var el=document.querySelector('form input[name="Property"]');
   if(el&&!el.value&&page.property&&document.activeElement!==el){
    var set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
    set.call(el,page.property);el.dispatchEvent(new Event('input',{bubbles:true}));
   }
   if(el||++tries>40)clearInterval(iv);
  },250);
 }
 if(/^\/thank-you/.test(location.pathname)){
  var had=false;try{had=sessionStorage.getItem('pp_lead')==='1';sessionStorage.removeItem('pp_lead');}catch(err){}
  if(!had)send('generate_lead',{lead_source:'thank_you_page'});
 }
 if(page.type==='article'){
  var fired=false;
  window.addEventListener('scroll',function(){
   if(fired)return;var d=document.documentElement;
   if((window.scrollY+window.innerHeight)/Math.max(d.scrollHeight,1)>0.75){fired=true;send('article_read',{article_path:location.pathname});}
  },{passive:true});
 }
})();
""".strip()


def write_sitemap(root, infos, today, check):
    urls = sorted((i for i in infos if i["indexable"] and i["url"]), key=lambda i: (i["path"] != "/", i["path"].count("/"), i["path"]))
    lines = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for i in urls:
        lines.append("  <url>\n    <loc>%s</loc>\n    <lastmod>%s</lastmod>\n  </url>" % (esc(i["url"]), today))
    lines.append("</urlset>\n")
    out = "\n".join(lines)
    p = os.path.join(root, "sitemap.xml")
    old = open(p, encoding="utf-8").read() if os.path.exists(p) else ""
    old_urls = re.findall(r"<loc>(.*?)</loc>", old)
    new_urls = re.findall(r"<loc>(.*?)</loc>", out)
    if old_urls != new_urls and not check:
        open(p, "w", encoding="utf-8").write(out)
    return len(urls), old_urls != new_urls


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--root", default=os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    ap.add_argument("--projects", action="store_true", help="apply projects.json even while PROJECT_PAGES is off (for previews)")
    args = ap.parse_args()
    root = args.root
    overrides = json.load(open(os.path.join(root, "seo", "page-overrides.json"), encoding="utf-8"))
    corrections = json.load(open(os.path.join(root, "seo", "content-corrections.json"), encoding="utf-8"))
    corrections.pop("_comment", None)
    today = datetime.date.today().isoformat()
    project_data = projects.load(root) if PROJECT_PAGES or args.projects else {}
    projects.add_prices(corrections, project_data)
    if not args.check:
        for slug, p in project_data.items():
            if "new" in p:
                d = os.path.join(root, "allproperties", slug)
                os.makedirs(d, exist_ok=True)
                page = projects.build_page(root, slug, p, HANDOVER, FEATURE_FIELDS, _resolve)
                open(os.path.join(d, "index.html"), "w", encoding="utf-8", newline="").write(page)
    files = sorted(glob.glob(os.path.join(root, "**", "index.html"), recursive=True))
    files = [f for f in files if "/assets/" not in f.replace(os.sep, "/") and "/.git/" not in f]
    files.append(os.path.join(root, "404.html"))
    infos, changed = [], 0
    for f in files:
        new, info = process(root, f, overrides, today, corrections, project_data)
        infos.append(info)
        if info["changed"]:
            changed += 1
            if not args.check:
                open(f, "w", encoding="utf-8", newline="").write(new)
    n, sm = write_sitemap(root, infos, today, args.check)
    print("%d pages scanned, %d %s; sitemap: %d URLs%s" % (
        len(files), changed, "would change" if args.check else "updated", n,
        " (changed)" if sm else ""))
    json.dump(infos, open(os.path.join(root, "seo", "pages-report.json"), "w", encoding="utf-8"), indent=1, ensure_ascii=False)
    return 0


if __name__ == "__main__":
    sys.exit(main())
