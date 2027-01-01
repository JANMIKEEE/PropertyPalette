"""Puts the starting price and unit sizes on every property card, such as
"From ₱7.6M · 24–182 sqm", and in assets/data/featured.json, which the small featured
card in the corner of the pages reads. Run it after tools/search-facts.py:

    python3 tools/card-prices.py

The figures come from the facts in assets/data/search.json. A project without a
published price or size shows only what is published.
"""
import json
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
LINE = re.compile(r'<p class="card-facts">.*?</p>')
CARD = re.compile(r'<a [^>]*href="/allproperties/[^"/]+/"[^>]*>.*?</a>', re.S)
ADDRESS = re.compile(r'(<div class="pp-(?:m9zj43|2ppawf)"[^>]*><p [^>]*>[^<]*</p>)')


def millions(pesos):
    return '₱' + f'{pesos / 1e6:.1f}'.replace('.0', '') + 'M'


def facts(entry):
    f = entry['f']
    if f.get('o'):
        return 'Sold out'
    units = f.get('u', [])
    priced = [u for u in units if 'p' in u]
    # Only the lots have a price: the floor area of the homes next to it would mislead.
    if priced and all(u['t'] == 'lot-only' for u in priced):
        units = []
    sizes = [n for unit in units for n in unit.get('a') or []]
    tops = [unit['x'] for unit in units if 'x' in unit]
    parts = []
    if f.get('p'):
        parts.append('From ' + millions(f['p'][0]))
    if sizes:
        low, high = (int(n + .5) for n in (min(sizes), max(sizes)))
        parts.append(f'{low}–{high} sqm' if high > low else f'{low} sqm')
    if tops:
        # "Up to" units: a range only when the smallest known size is below all of them
        low, high = (int(v + .5) for v in (min(sizes + tops), max(sizes + tops)))
        text = f'{low}–{high} sqm' if sizes and min(sizes) < min(tops) else f'Up to {high} sqm'
        parts[len(parts) - bool(sizes):] = [text]
    if not f.get('p'):
        parts.insert(0, 'Price on request')
    return ' · '.join(parts)


entries = json.loads((ROOT / 'assets/data/search.json').read_text())
TEXT = {e['u']: facts(e) for e in entries if 'f' in e}
cards = pages = 0
for page in ROOT.rglob('*.html'):
    old = page.read_text()

    def add(match):
        global cards
        card = LINE.sub('', match[0])
        if '<img' not in card:
            return match[0]
        url = re.search(r'href="([^"]+)"', card)[1]
        card, n = ADDRESS.subn(lambda m: m[1] + f'<p class="card-facts">{TEXT[url]}</p>', card)
        assert n == 1, (page, url, n)
        cards += 1
        return card

    new = CARD.sub(add, old)
    if new != old:
        page.write_text(new)
        pages += 1
# The featured card shows these projects in this order.
FEATURED = {
    'costa-mira-beachtown-mactan': 'Lapu-Lapu City, Cebu', 'aruga': 'Lapu-Lapu City, Cebu',
    'the-wave-towers': 'Cebu IT Park, Cebu City', 'solinea': 'Cebu Business Park, Cebu City',
}
NAMES = {e['u']: e['t'] for e in entries}
picks = []
for slug, place in FEATURED.items():
    url = f'/allproperties/{slug}/'
    image = next(p for p in (f'assets/covers/{slug}-640.webp', f'assets/img/{slug}-512.webp') if (ROOT / p).exists())
    picks.append({'url': url, 'name': NAMES[url], 'place': place, 'price': TEXT[url].split(' · ')[0], 'image': '/' + image})
(ROOT / 'assets/data/featured.json').write_text(json.dumps(picks, ensure_ascii=False, indent=1) + '\n')
print(f'{cards} cards, {pages} pages changed')
