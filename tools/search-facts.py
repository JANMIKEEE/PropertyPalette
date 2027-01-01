#!/usr/bin/env python3
"""Refresh what the property search can filter by.

Reads every page in allproperties/ and writes the facts into the "f" part of that
property's own entry in assets/data/search.json. Run it after changing a price, size,
status or address on a property page:

    python3 tools/search-facts.py

"f" holds:
  r location, c city, s status list, d developer list, h 1 for a High-End Property,
  o 1 when sold out, k property type pages it is on that its units alone would not tell, p [lowest, highest] price in pesos, u unit list.
A unit holds: n name, t type, b bedrooms (0 is a studio),
  a [smallest, largest] floor area in sqm, x largest floor area when the page only says "Up to", p [lowest, highest] price in pesos.
Anything a page does not say is left out. Never fill it with a guess.
"""
import html
import json
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
CONDO, HOUSE, TOWN, LOT = 'condominium', 'house-and-lot', 'townhouse', 'lot-only'
OFFICE, SHOP = 'office-space', 'commercial'  # SHOP is a shophouse

LOCATIONS = {
    'bacolod': 'Bacolod', 'bicol': 'Bicol', 'bulacan': 'Bulacan', 'cagayandeoro': 'Cagayan de Oro',
    'cavite': 'Cavite', 'cebu': 'Cebu', 'davao': 'Davao', 'iloilo': 'Iloilo', 'laguna': 'Laguna', 'ncr': 'Metro Manila',
}
TYPE_PAGES = {'condominium': CONDO, 'houseandlot': HOUSE, 'officespace': OFFICE}
# 'For Sale' is for a project whose stage is not confirmed.
STATUS = {'RFO': ['ready'], 'Pre-Selling': ['pre-selling'], 'For Sale': []}
CITIES = {'Hipodromo Cebu City': 'Cebu City', 'Mandaluyong': 'Mandaluyong City'}
CITY_OF = {'emerald-estates': 'Oton'}
DEVELOPERS = {
    'Wee Community': ['Wee Community Developers'], 'Amaia': ['Amaia Land'], 'HTLand Inc': ['HTLand'],
    'Ovialand Inc': ['Ovialand'], 'Century Properties Inc': ['Century Properties'],
    'Robinsons Land Corporation (RLC)': ['Robinsons Land Corporation'], 'Mont Property': ['The Mont Property Group'],
    'SMDC and Federal Land': ['SM Development Corporation (SMDC)', 'Federal Land'],
    'SM Development Corporation': ['SM Development Corporation (SMDC)'],
}
# Pre-selling projects whose price table also lists finished homes.
ALSO_READY = ['park-place-ii']


def unit(name, kind, beds=None, area=None):
    u = {'n': name, 't': kind}
    if beds is not None:
        u['b'] = beds
    if area:
        u['a'] = area
    return u


def homes(kind, beds, **more):
    names = ['Studio', '1 Bedroom', '2 Bedroom', '3 Bedroom', '4 Bedroom']
    return [unit(names[b], kind, [b], **more) for b in beds]


# Projects without a table of units: only what the text of the page says.
UNITS = {
    'amaia-skies-cubao': [unit('Studio and 1 Bedroom', CONDO, [0, 1], area=[18, 35])],
    'arcenas-highland-residences': [unit('3 to 4 Bedroom home', HOUSE, [3, 4], area=[202, 300])],
    'ashana-coast-residences': [unit('House and lot', HOUSE)],
    'auria-residences': homes(CONDO, [0, 1, 2]),
    'avida-centralis-towers': [unit('Studio to 2 Bedroom', CONDO, [0, 1, 2], area=[23, 38])],
    'avida-towers-verge': [unit('1 Bedroom', CONDO, [1], area=[22.9, 36])],
    'balai-mandaue-central': homes(CONDO, [0, 1, 2]),
    'danarra-south': [unit('House and lot', HOUSE), unit('Townhouse', TOWN), unit('Shophouse', SHOP)],
    'eastland-estate': [unit('House and lot', HOUSE)],
    'emerald-estates': [unit('Townhouse', TOWN)],
    'intalio-estates': [unit('2 to 4 Bedroom home', HOUSE, [2, 3, 4], area=[45, 90])],
    'intalio-flats': homes(CONDO, [0]),
    'lincoln-at-ipi-center': homes(CONDO, [0, 1, 2, 3]),
    'mandani-bay-residential': homes(CONDO, [0, 1, 2, 3]) + [unit('Office', OFFICE)],
    'minglanilla-highlands': [unit('House and lot', HOUSE), unit('Townhouse', TOWN)],
    'one-manresa-place': [unit('Condominium unit', CONDO)],
    'ovialand-santevi': [unit('3 Bedroom home', HOUSE, [3]), unit('3 Bedroom townhouse', TOWN, [3])],
    'ovialand-seriya': [unit('Duplex', HOUSE), unit('Townhouse', TOWN)],
    'park-central-towers': [unit('Condominium unit', CONDO)],
    'phirst-park-calamba': [unit('House and lot', HOUSE)],
    's-residences': homes(CONDO, [1, 2]),
    'sea-residences': homes(CONDO, [1, 2]),
    'southprime-flats': [unit('Studio', CONDO, [0], area=[22, 44])],
    'taft-east-gate': homes(CONDO, [0, 1, 2]),
    'uma-residences': homes(CONDO, [0, 1, 2]),
    'velmiro-heights-consolacion': [unit('House and lot', HOUSE)],
}
# What a row of the table does not say but the floor plan or text on the same page does: bedrooms.
PLANS = {
    '100-west-makati': {'Condominium units': [1, 2]},
    'akina-homes': {'Amelia': 4, 'Imelda': 3, 'Ode': 3, 'Kayla': 2, 'Millie': 2, 'Imee': 2, 'Shophouse': 3},
    'amoa': {'Amita': 2, 'Aruna': 2, 'Asha': 4, 'Asta': 4},
    'be-residences': {'2 Bedroom': 2, 'Garden Suite': 2, 'Condovision': 3},
    'be-uptown-park': {'2 Bedroom': 2},
    'breeza-coves-mactan': {'Townhouse': 3},
    'costa-mira-beachtown-mactan': {'2 Bedroom': 2},
    'futura-monte': {'2 Bedroom': 2},
    'grand-residences': {'2 Bedroom': 2},
    'idesia-dasmarinas': {'Aria': 2, 'Yuri': 2, 'Gaia': 3, 'Hasu': 3, 'Fuji': 3},
    'idesia-san-jose-del-monte': {'Yama': 2, 'Sora': 2},
    'j-tower-residences': {'Garden Villa, 2 Bedroom': 2, '3 Bedroom': 3},
    'kalea-estates': {'Aloha': 2, 'Ohana': 4},
    'park-place-ii': {'': 3},
    'sakura-residences': {'2 Bedroom': 2},
    'the-highline-by-avenir': {'': 0},
    'the-rise-at-monterrazas': {'3 Bedroom Villa': 3},
    'the-suites-at-gorordo': {'2 Bedroom': 2, '3 Bedroom': 3, 'Serviced 2 bedroom': 2},
    'the-wave-towers': {'2 Bedroom Jr': 2, '2 Bedroom': 2, '3 Bedroom, bi-level': 3, '3 Bedroom': 3},
}


def text(markup):
    return ' '.join(html.unescape(re.sub(r'<[^>]+>', ' ', markup)).split())


def pesos(s):
    n = [round(float(x) * 1e6) for x in re.findall(r'(\d+(?:\.\d+)?) ?M\b', s)]
    return [n[0], n[-1]] if n else None


def floor_area(s):
    """'82 sqm floor, 120 to 180 sqm lot' is 82. A size with only a lot area has none."""
    if ' lot' in s and 'floor' not in s and 'indoor' not in s:
        return None
    m = re.search(r'(\d+(?:\.\d+)?)(?: to (\d+(?:\.\d+)?))? sqm', s)
    return [float(m[1]), float(m[2] or m[1])] if m else None


def lines(page):
    main = re.sub(r'<(script|style)\b.*?</\1>', '', page[page.index('id="main"'):], flags=re.S)
    out = html.unescape(re.sub(r'<[^>]+>', '\n', main)).split('\n')
    return [' '.join(x.split()) for x in out if x.strip()][1:]


def table_units(slug, page, house):
    units = []
    for table in re.findall(r'<table.*?</table>', page, re.S):
        rows = [[text(c) for c in re.findall(r'<t[hd][^>]*>(.*?)</t[hd]>', r, re.S)] for r in re.findall(r'<tr.*?</tr>', table, re.S)]
        if rows[0][0] != 'Unit':
            continue
        for name, size, price in (r[:3] for r in rows[1:]):
            low = name.lower()
            if price == 'Sold out' or low.startswith('parking'):
                continue
            kind = LOT if low == 'lot only' else OFFICE if 'office' in low else SHOP if 'shophouse' in low else CONDO
            if low.startswith('house and lot') or 'townhouse' in low:
                house = True
            if kind == CONDO and house:
                kind = TOWN if 'townhouse' in low or 'townhome' in low or low.startswith('aloha') else HOUSE
            m = re.search(r'(\d)[ -]bedroom', low)
            u = unit(name, kind, [int(m[1])] if m else [0] if 'studio' in low else None)
            for start, beds in PLANS.get(slug, {}).items():
                if name.startswith(start):
                    u['b'] = beds if isinstance(beds, list) else [beds]
                    break
            area = None if kind == LOT else floor_area(size)
            if area:
                if size.startswith('Up to'):
                    u['x'] = area[1]
                else:
                    u['a'] = area
            if pesos(price):
                u['p'] = pesos(price)
                if price.startswith('From'):
                    u['from'] = 1
            units.append(u)
    return units


def facts(slug, where, on_pages):
    page = (ROOT / 'allproperties' / slug / 'index.html').read_text()
    t = lines(page)
    badge, kind = t[0], t[1]
    prices = [i for i, x in enumerate(t) if x == 'Price Range']
    price, developer = t[prices[0] + 1], t[prices[1] + 2]
    city = CITY_OF.get(slug) or re.findall(r'"addressCountry":"PH","addressLocality":"([^"]+)"|"addressLocality":"([^"]+)"', page)[-1]
    city = city if isinstance(city, str) else city[0] or city[1]
    f = {'r': where[slug], 'c': CITIES.get(city, city), 'd': DEVELOPERS.get(developer, [developer]),
         's': list(STATUS[badge])}
    if slug in ALSO_READY:
        f['s'].append('ready')
    if kind == 'High-End Property':
        f['h'] = 1
    if 'SOLD OUT' in price:
        f['o'] = 1
    if pesos(price):
        f['p'] = pesos(price)
    units = UNITS.get(slug) or table_units(slug, page, kind == 'House and Lot')
    assert units, slug
    # "From ₱35M" has no top price. For the dearest unit the page's own range gives it.
    open_ended = [u for u in units if u.pop('from', 0)]
    priced = [u for u in units if 'p' in u]
    if open_ended and f.get('p'):
        top = max(priced, key=lambda u: u['p'][0])
        if top in open_ended:
            top['p'][1] = max(top['p'][1], f['p'][1])
    f['u'] = units
    also = [t for t in on_pages if t not in [HOUSE if u['t'] in (TOWN, LOT) else u['t'] for u in units]]
    if also:
        f['k'] = also
    return f


def listed(page):
    return set(re.findall(r'data-card="".*?href="/allproperties/([a-z0-9-]+)/"', page.read_text(), re.S))


def main():
    where = {}
    for folder, name in LOCATIONS.items():
        for slug in re.findall(r'href="/allproperties/([a-z0-9-]+)/"', (ROOT / 'location' / folder / 'index.html').read_text()):
            where[slug] = name
    types = {t: listed(ROOT / 'property-type' / folder / 'index.html') for folder, t in TYPE_PAGES.items()}
    path = ROOT / 'assets' / 'data' / 'search.json'
    entries = json.loads(path.read_text())
    n = 0
    for e in entries:
        if e.get('p'):
            slug = e['u'].split('/')[2]
            e['f'] = facts(slug, where, [t for t, slugs in types.items() if slug in slugs])
            n += 1
    path.write_text(json.dumps(entries, ensure_ascii=False, separators=(',', ':')))
    print(n, 'properties updated')


if __name__ == '__main__':
    main()
