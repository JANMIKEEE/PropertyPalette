"""Extra project content from projects.json: sharper photos, price changes, the
units, amenities, floor plan and construction sections, and pages for projects
that are not in Framer. Used by postprocess.py; see seo/README.md."""
import html
import json
import os
import re

ASSETS = "/assets/projects/"
PHOTO_FIELDS = {"hero": "R71da3Gpx", "g1": "BVYszgU4l", "g2": "qL6ow9yhN", "g3": "G3JMgzQo1",
                "g4": "Hs_Mq4g2I", "g5": "slXJ8Fv45", "g6": "ewk7Ul0MV"}
TEXT_FIELDS = {"name": "QkyHq1GPG", "intro": "GcUxa5tWm", "body": "CH8OGj61W", "summary": "Q2FmOpLov",
               "developer": "HTRsthAru", "price": "sS_FvSKp0", "landmarks": "zdWv0qu9T", "address": "fJWEZ1_GI"}
NAV = [("/", "Home"), ("/allproperties/", "All Properties"), ("/about-us/", "About Us"),
       ("/blog/", "Blog"), ("/contact-us/", "Contact Us")]


def esc(s):
    return html.escape(str(s), quote=True)


def load(root):
    return json.load(open(os.path.join(root, "seo", "projects.json"), encoding="utf-8"))


def add_prices(corrections, projects):
    for slug, p in projects.items():
        if "price" in p:
            corrections.setdefault(slug, {}).setdefault("text", []).append(p["price"])


# ------------------------------------------------------------------- photos

def _src(slug, key):
    return "%s%s/%s.webp" % (ASSETS, slug, key)


def _srcset(slug, key, w, h):
    small = round(720 * min(1, w / h))
    return "%s %dw,%s %dw" % (_src(slug, key + "-s"), small, _src(slug, key), w)


def empty_hero_css(src):
    """Top photo for a page whose record has none (swap_photos needs one to swap)."""
    return ('<style>[data-framer-name="Text on Image"] [data-framer-background-image-wrapper]:empty'
            '{background:url(%s) center/cover no-repeat!important}</style>' % src)


def swap_photos(body, d, record, slug, p, resolve):
    """Point the header and gallery photos at the sharper files, both in the
    rendered HTML and in the data Framer's script reads when it takes over."""
    pos = 0
    for key, field in PHOTO_FIELDS.items():
        ref = record.get(field)
        v = resolve(d, ref) if isinstance(ref, int) and ref >= 0 else None
        if not isinstance(v, dict) or "src" not in v:
            continue
        old = d[v["src"]]
        name = old.split("?")[0].rsplit("/", 1)[-1]
        m = next((m for m in re.finditer(r"<img\b[^>]*>", body[pos:]) if name in m.group(0)), None)
        if not m:
            continue
        a, b = pos + m.start(), pos + m.end()
        pos = b
        if key not in p.get("photos", {}) or old == _src(slug, key):
            continue
        w, h = p["photos"][key]
        src, srcset = _src(slug, key), _srcset(slug, key, w, h)
        tag = re.sub(r'\bwidth="\d+"', 'width="%d"' % w, m.group(0), count=1)
        tag = re.sub(r'\bheight="\d+"', 'height="%d"' % h, tag, count=1)
        tag = re.sub(r'\bsrcset="[^"]*"', 'srcset="%s"' % esc(srcset), tag, count=1)
        tag = re.sub(r'\bsrc="[^"]*"', 'src="%s"' % esc(src), tag, count=1)
        body = body[:a] + tag + body[b:]
        pos = a + len(tag)
        n = len(d)
        d.extend([src, srcset, w, h])
        new = dict(v, src=n, srcSet=n + 1, pixelWidth=n + 2, pixelHeight=n + 3)
        d.append(new)
        d.append({"type": d[ref]["type"], "value": n + 4})
        record[field] = n + 5
    return body


# ----------------------------------------------------------------- sections

def _gallery(slug, name, g, tag="h2"):
    out = []
    for key, cap, w, h in g["items"]:
        out.append('<li><button type="button" class="pj-shot" data-full="%s" aria-label="View larger: %s">'
                   '<img src="%s" width="%d" height="%d" loading="lazy" decoding="async" alt="%s"></button><p>%s</p></li>' % (
                       _src(slug, key), esc(cap), _src(slug, key + "-s"), w, h, esc("%s: %s" % (name, cap)), esc(cap)))
    grid = '<ul class="pj-grid">%s</ul>' % "".join(out)
    if g["kind"] == "floors":  # one per floor, so they stay folded
        return '<details class="pj-sec pj-plans pj-floors"><summary>See %d floor plans</summary>%s</details>' % (
            len(g["items"]), grid)
    return '<section class="pj-sec pj-%s"><%s>%s</%s>%s</section>' % (g["kind"], tag, esc(g["title"]), tag, grid)


def _bullets(title, items, tag="h2"):
    return '<div><%s>%s</%s><ul class="pj-list">%s</ul></div>' % (tag, esc(title), tag, "".join("<li>%s</li>" % esc(x) for x in items))


def _facts(facts):
    return '<dl class="pj-facts">%s</dl>' % "".join("<div><dt>%s</dt><dd>%s</dd></div>" % (esc(a), esc(b)) for a, b in facts)


def _units(units, note, tag="h2"):
    head = ["Unit", "Size", "Price"] + (["Reservation fee"] if any(u[3] for u in units) else [])
    rows = "".join("<tr>%s</tr>" % "".join(
        ('<th scope="row">%s</th>' % esc(c)) if i == 0 else '<td data-label="%s">%s</td>' % (
            head[i], esc(c or "Ask us"))
        for i, c in enumerate(u[:len(head)])) for u in units)
    return ('<section class="pj-sec"><%s>Units and prices</%s><table class="pj-table"><thead><tr>%s</tr></thead><tbody>%s</tbody></table>'
            '<p class="pj-note">%s Prices and availability can change without notice.</p></section>' % (
                tag, tag, "".join('<th scope="col">%s</th>' % h for h in head), rows, esc(note)))


def _tower_cards(slug, towers):
    """Side by side, so visitors can tell the towers apart before the details."""
    out = []
    for t in towers:
        key, w, h = t["cover"]
        prices = "".join("<div><dt>%s</dt><dd>%s</dd></div>" % (esc(u[0].split(",")[0]), esc(
            u[2] if u[2] == "Sold out" or u[2].startswith("From") else "From " + u[2].split(" to ")[0])) for u in t["units"])
        out.append('<li class="pj-card"><img src="%s" width="%d" height="%d" loading="lazy" decoding="async" alt="%s"><div><h3>%s</h3><p>%s</p><dl>%s</dl>'
                   '<a class="pj-btn" href="#pj-%s" data-pj-tower>See %s</a></div></li>' % (
                       _src(slug, key), w, h, esc(t["name"]), esc(t["name"]), esc(t["lead"]), prices, t["id"], esc(t["name"])))
    return '<section class="pj-sec"><h2>Choose your tower</h2><ul class="pj-cards">%s</ul></section>' % "".join(out)


def _tower(slug, name, t, note):
    lists = [_bullets(title, t[k], "h3") for k, title in (
        ("features", "Amenities"), ("terms", "Payment terms"), ("finishes", "What comes with the unit")) if t.get(k)]
    return ('<section class="pj-tower" id="pj-%s" aria-labelledby="pj-%s-name"><header><h2 id="pj-%s-name" tabindex="-1">%s</h2><p>%s</p></header>'
            '<div class="pj-inner">%s%s<section class="pj-sec pj-cols">%s</section>%s</div></section>') % (
                t["id"], t["id"], t["id"], esc(t["name"]), esc(t["lead"]), _facts(t["facts"]), _units(t["units"], note, "h3"),
                "".join(lists), "".join(_gallery(slug, t["name"], dict(g, title="%s: %s" % (t["name"], g["title"].lower())), "h3")
                                        for g in t["galleries"]))


def sections(slug, p, name):
    """Two blocks: facts and prices (before the gallery), the rest after the map.
    A project with towers gets a card per tower in the first block and a full
    section per tower in the second."""
    towers = p.get("towers", [])
    top = ['<section class="pj-sec"><h2>Project at a glance</h2>%s</section>' % _facts(p.get("facts", []))]
    if towers:
        top.append(_tower_cards(slug, towers))
    if p.get("units"):
        top.append(_units(p["units"], p.get("note", "")))
    lists = []
    if p.get("terms"):
        lists.append(_bullets("Payment terms", p["terms"]))
    if p.get("finishes"):
        lists.append(_bullets("What comes with the unit" if slug != "danarra-north" else "What comes with the home", p["finishes"]))
    if p.get("extras"):
        lists.append(_bullets("Where to find the amenities", p["extras"]))
    if lists:
        top.append('<section class="pj-sec pj-cols">%s</section>' % "".join(lists))
    rest = [_tower(slug, name, t, p.get("note", "")) for t in towers]
    rest += [_gallery(slug, name, dict(g, title="Shared amenities") if towers and g["kind"] == "amenities" else g)
             for g in p.get("galleries", [])]
    if p.get("website"):
        rest.append('<div class="pj-site"><a class="pj-btn" href="%s" target="_blank" rel="noopener" '
                    'aria-label="View More Details about %s (opens in a new tab)">View More Details</a></div>' % (esc(p["website"]), esc(name)))
    rest.append('<section class="pj-cta"><h2>Interested in %s?</h2><p>Ask us for the latest availability, a sample computation or a site visit.</p>'
                '<div><a class="pj-btn" href="/contact-us/" data-pj-inquire>Send an inquiry</a><a class="pj-btn pj-alt" href="tel:+639388694235">Call +63 938 869 4235</a></div></section>' % esc(name))
    return '<div class="pp-proj pj-top">%s</div>' % "".join(top), '<div class="pp-proj pj-rest">%s</div>' % "".join(rest)


def snippet(slug, p, name):
    """Goes before </body>. project.js places the blocks once Framer's script has
    taken over the page, because Framer would otherwise throw them away."""
    a, b = sections(slug, p, name)
    return ('<link rel="stylesheet" href="/assets/projects/project.css">\n<template id="pp-project">%s%s</template>\n'
            '<script defer src="/assets/projects/project.js"></script>\n') % (a, b)


# ---------------------------------------------------------------- new pages

def build_page(root, slug, p, handover, features, resolve):
    """A page for a project that Framer does not have, made from the exported
    page of another property, without Framer's scripts."""
    new = p["new"]
    s = open(os.path.join(root, "allproperties", new["template"], "index.html"), encoding="utf-8", newline="").read()
    d = json.loads(handover.search(s).group(2))
    r = next(x for x in d if isinstance(x, dict) and features[0] in x)
    old = {k: resolve(d, r[f]) for k, f in TEXT_FIELDS.items()}

    i = s.find('<div id="main"')
    head, body = s[:i], s[i:]
    body = re.sub(r"<!-- pp-track:start[\s\S]*?pp-track:end -->\n?", "", body)
    body = re.sub(r"<script\b[^>]*>[\s\S]*?</script>", "", body)
    head = re.sub(r"<script\b[^>]*>[\s\S]*?</script>", lambda m: "" if re.search(
        r"__framer|framer-appear|events\.framer|framer/|data-framer|pp_lead|ld\+json", m.group(0)) else m.group(0), head)
    head = re.sub(r'<link\b[^>]*modulepreload[^>]*>', "", head)

    # Related properties and the footer keep their own content.
    j = body.find('data-framer-name="RELATED PROPERTIES"')
    own, tail = body[:j], body[j:]
    for n, b in enumerate(new["features"], 1):
        own = re.sub(r'(data-framer-name="PA%d" name="PA%d">.*?<p\b[^>]*>)[^<]*(</p>)' % (n, n),
                     lambda m: m.group(1) + esc(b) + m.group(2), own, count=1, flags=re.S)
    marks = "\n".join("%d. %s" % (n, x) for n, x in enumerate(new["landmarks"], 1))
    for k in ("intro", "body", "summary", "landmarks", "price", "address", "developer", "name"):
        a = html.escape(old[k], quote=False)
        b = html.escape(marks if k == "landmarks" else new[k], quote=False)
        own = own.replace(a, b).replace(a.replace("\n", "\r\n"), b)
    for o in ("RFO", "Pre-Selling"):
        own = own.replace(">%s</p>" % o, ">%s</p>" % new["status"])
    own = re.sub(r">Condominium</(p|h5)>", lambda m: ">%s</%s>" % (esc(new["type"]), m.group(1)), own)
    own = re.sub(r'(<iframe[^>]*src=")[^"]*', lambda m: m.group(1) + "https://maps.google.com/maps?q=%s&amp;z=16&amp;output=embed" % esc(
        new["map"].replace(" ", "+").replace(",", "%2C")), own)
    own = swap_photos(own, d, r, slug, p, resolve)
    # The other property's floor plans; this page has its own plan section.
    a, b = own.find("<iframe"), own.find('data-framer-name="CONTACT"')
    own = own[:a] + re.sub(r"<img\b[^>]*>", "", own[a:b]) + own[b:]

    # Framer animates these in with its script; show them right away instead.
    def show(t):
        t = re.sub(r"opacity:0(\.\d+)?(?=[;\"])", "opacity:1", t)
        return re.sub(r"(opacity:1;)(filter:[^;\"]*;)?transform:[^;\"]*", r"\1transform:none", t)
    own, tail = show(own), show(tail)
    # Its menu and inquiry form need that script too, so they are replaced.
    nav = '<header class="pj-nav"><a href="/" aria-label="Property Palette home"><img src="https://framerusercontent.com/images/wvc84aSiSOSeYunXUZsvlpSwqw.png?scale-down-to=512" width="150" height="48" alt="Property Palette"></a>' \
          '<button type="button" aria-expanded="false" aria-controls="pj-menu">Menu</button><nav id="pj-menu">%s</nav></header>' % "".join(
              '<a href="%s">%s</a>' % x for x in NAV)
    own = re.sub(r"<form\b[\s\S]*?</form>", '<div class="pj-form"><p>Tell us what you are looking for and we will get back to you about %s.</p>'
                 '<a class="pj-btn" href="/contact-us/">Send an inquiry</a><a class="pj-btn pj-alt" href="tel:+639388694235">Call +63 938 869 4235</a>'
                 '<a class="pj-btn pj-alt" href="https://m.me/propertypaletteph">Message us</a></div>' % esc(new["name"]), own)
    own = re.sub(r'<header\b[\s\S]*?</header>', "", own)
    k = own.find('data-framer-name="Text on Image"')
    own = own[:k] + re.sub(r'(<div class="[^"]*)("[^>]*style=")[^"]*("><h1\b[^>]*>)[\s\S]*?</h1>',
                           lambda m: m.group(1) + " pj-title" + m.group(2) + m.group(3) + esc(new["name"]) + "</h1>", own[k:], count=1)
    gt = own.find(">") + 1
    own = own[:gt] + nav + own[gt:]

    def link(m):
        h = m.group(1)
        if not h.startswith("."):
            return m.group(0)
        t = "/allproperties/" + h[2:] if h.startswith("./") else "/" + h[3:]
        return 'href="%s"' % (t if t.endswith("/") else t + "/")
    s = head + re.sub(r'href="(\.[^"]*)"', link, own + tail)
    s = re.sub(r"<title>.*?</title>", lambda m: "<title>%s</title>" % esc(new["title"]), s, count=1, flags=re.S)
    s = re.sub(r'(<meta name="description" content=)"[^"]*"', lambda m: '%s"%s"' % (m.group(1), esc(new["description"])), s)
    image = "https://propertypaletteph.com" + _src(slug, "hero")
    s = re.sub(r'(<meta (?:property="og:image"|name="twitter:image") content=)"[^"]*"', lambda m: '%s"%s"' % (m.group(1), image), s)
    return s.replace("<body", '<body data-pj-static', 1)
