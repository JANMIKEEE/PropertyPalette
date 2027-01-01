/* Property Finder: search panel on the home page, results on All Properties.
   It reads the property entries of /assets/data/search.json (see tools/search-facts.py). No libraries. */
(function () {
  'use strict';
  var d = document, w = window, form = d.querySelector('.finder');
  if (!form) return;
  var field = form.elements, onHome = d.body.dataset.page === 'home', RESULTS = '/allproperties/';
  var KEYS = ['q', 'type', 'location', 'min', 'max', 'beds', 'area_min', 'area_max', 'status', 'developer'];
  var MORE = ['type', 'min', 'max', 'beds', 'area_min', 'area_max', 'status', 'developer'];
  var TYPES = { 'condominium': 'Condominium', 'house-and-lot': 'House and Lot', 'high-end': 'High-End', 'office-space': 'Office Space' };
  // Kinds of unit in search.json: the words a visitor can search for, and the filter each one belongs to.
  var KINDS = { 'condominium': 'Condominium', 'house-and-lot': 'House and Lot', 'townhouse': 'Townhouse House and Lot', 'lot-only': 'Lot Only House and Lot', 'office-space': 'Office Space Commercial Property', 'commercial': 'Commercial Property' };
  var UNDER = { 'townhouse': 'house-and-lot', 'lot-only': 'house-and-lot' };
  // The location menu's order
  var PLACES = ['Cebu', 'Metro Manila', 'Bacolod', 'Bicol', 'Bulacan', 'Cagayan de Oro', 'Cavite', 'Davao', 'Iloilo', 'Laguna'];
  var STATUS = { 'pre-selling': 'Pre-Selling', 'ready': 'Ready for Occupancy' };
  var HIDE = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 4 8 8M12 4l-8 8"/></svg>';
  var list = [], ready = false, EMPTY = {};
  KEYS.forEach(function (k) { EMPTY[k] = ''; });
  var all = function (s, r) { return [].slice.call((r || d).querySelectorAll(s)); };
  var plain = function (s) { return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, ''); };
  var make = function (tag, cls, txt) { var e = d.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  var pesos = function (n) { return '₱' + (n / 1e6).toFixed(2).replace(/\.?0+$/, '') + 'M'; };
  var sqm = function (n) { return String(+(+n).toFixed(2)); };
  var plural = function (n) { return n + (n === 1 ? ' property' : ' properties'); };

  /* ---- matching ---- */
  // Each test answers 1 for yes, 0 for no and -1 when the page does not say.
  function overlap(range, low, high) { return range ? +((high == null || range[0] <= high) && (low == null || range[1] >= low)) : -1; }
  function worst(a, b) { return a === 0 || b === 0 ? 0 : Math.min(a, b); }

  function unitFits(p, u, f) {
    var ok = 1, home = u.t !== 'commercial' && u.t !== 'office-space' && u.t !== 'lot-only';
    if (f.type) {
      if (f.type === 'high-end') ok = p.f.h ? 1 : 0;
      else if ((UNDER[u.t] || u.t) !== f.type && !(p.f.k && p.f.k.indexOf(f.type) >= 0)) ok = 0;
    }
    if (ok && f.beds !== '') {
      var want = +f.beds;
      ok = u.b ? +u.b.some(function (b) { return want === 4 ? b >= 4 : b === want; }) : home ? -1 : 0;
    }
    if (ok && (f.area_min || f.area_max)) ok = worst(ok, u.t === 'lot-only' ? 0 : overlap(u.a, f.area_min || null, f.area_max || null));
    return ok;
  }

  function match(p, f) {
    var x = p.f, words = plain(f.q).split(/\s+/).filter(Boolean);
    if (words.length && !words.every(function (s) { return p[f.wide ? 'deep' : 'near'].indexOf(s) >= 0; })) return null;
    if (f.location && x.r !== f.location) return null;
    if (f.status && x.s.length && x.s.indexOf(f.status) < 0) return null;
    var stage = f.status && !x.s.length ? -1 : 1; // the page does not say
    if (f.developer && x.d.indexOf(f.developer) < 0) return null;
    var low = f.min || null, high = f.max || null, byUnit = f.beds !== '' || f.area_min || f.area_max;
    if (x.o && (byUnit || low || high)) return null;
    var fits = x.u.map(function (u) { return unitFits(p, u, f); });
    var kept = fits.filter(Boolean).length, some = x.u.length > kept, priced = x.u.some(function (u) { return u.p; }), best = 0, units = [];
    if (!kept) return null;
    x.u.forEach(function (u, i) {
      var ok = fits[i];
      if (ok && (low || high)) {
        if (u.p) ok = worst(ok, overlap(u.p, low, high));
        else if (x.p) {
          // Only the price range of the whole project is known.
          var inside = (!low || x.p[0] >= low) && (!high || x.p[1] <= high), wide = u.b && u.b.length > 1 && f.beds !== '';
          if (!overlap(x.p, low, high)) ok = priced ? -1 : 0;
          else ok = worst(ok, !(some || wide) || (inside && !priced) ? 1 : -1);
        } else ok = -1;
      }
      ok = worst(ok, stage);
      if (ok) { units.push([ok, u]); if (ok === 1) best = 1; else if (!best) best = -1; }
    });
    return best ? { p: p, sure: best === 1, units: units.filter(function (u) { return u[0] === best; }).map(function (u) { return u[1]; }) } : null;
  }

  function search(f) {
    var run = function () { return list.map(function (p) { return match(p, f); }).filter(Boolean); };
    f.wide = false;
    var hits = run();
    // Nothing by name, place, developer or unit: look through the descriptions too.
    if (!hits.length && f.q) { f.wide = true; hits = run(); }
    return { sure: hits.filter(function (h) { return h.sure; }), maybe: hits.filter(function (h) { return !h.sure; }) };
  }

  /* ---- the form ---- */
  function read() {
    var f = {};
    KEYS.forEach(function (k) { f[k] = field[k].value.trim(); });
    ['min', 'max', 'area_min', 'area_max'].forEach(function (k) { f[k] = +f[k] > 0 ? +f[k] : ''; });
    // A minimum above the maximum is read the other way round.
    [['min', 'max'], ['area_min', 'area_max']].forEach(function (r) { if (f[r[0]] && f[r[1]] && f[r[0]] > f[r[1]]) { var t = f[r[0]]; f[r[0]] = f[r[1]]; f[r[1]] = t; } });
    return f;
  }
  function chosen(f) { return KEYS.filter(function (k) { return f[k] !== ''; }); }
  function query(f, sort) {
    var s = new URLSearchParams();
    chosen(f).forEach(function (k) { s.set(k, f[k]); });
    if (sort) s.set('sort', sort);
    s = s.toString();
    return s ? '?' + s : '';
  }
  function set(k, v) {
    var e = field[k];
    if (e.tagName === 'SELECT' && v !== '' && !all('option', e).some(function (o) { return o.value === String(v); })) {
      if ((k === 'min' || k === 'max') && +v > 0) e.add(new Option(pesos(+v), v)); else v = '';
    }
    e.value = v;
  }
  function options(k, names) {
    var e = field[k], was = e.value;
    while (e.options.length > 1) e.remove(1);
    names.forEach(function (n) { e.add(new Option(n, n)); });
    e.value = names.indexOf(was) < 0 ? '' : was;
  }
  function tally(of) {
    var n = {};
    list.forEach(function (p) { [].concat(of(p) || []).forEach(function (v) { n[v] = (n[v] || 0) + 1; }); });
    return n;
  }
  function range(low, high, say, unit) { return (low && high ? say(low) + ' to ' + say(high) : low ? 'From ' + say(low) : 'Up to ' + say(high)) + (unit || ''); }
  function labels(f) {
    var out = [], add = function (txt, keys) { out.push({ t: txt, k: keys }); };
    if (f.q) add('“' + f.q + '”', ['q']);
    if (f.type) add(TYPES[f.type], ['type']);
    if (f.location) add(f.location, ['location']);
    if (f.min || f.max) add(range(f.min, f.max, pesos), ['min', 'max']);
    if (f.beds !== '') add(f.beds === '0' ? 'Studio' : f.beds === '4' ? '4 bedrooms or more' : f.beds + (f.beds === '1' ? ' bedroom' : ' bedrooms'), ['beds']);
    if (f.area_min || f.area_max) add(range(f.area_min, f.area_max, sqm, ' sqm'), ['area_min', 'area_max']);
    if (f.status) add(STATUS[f.status], ['status']);
    if (f.developer) add(f.developer, ['developer']);
    return out;
  }
  function chips(ul, f) {
    ul.textContent = '';
    labels(f).forEach(function (l) {
      var li = make('li'), b = make('button', '', l.t);
      b.type = 'button';
      b.setAttribute('aria-label', 'Remove filter: ' + l.t);
      b.insertAdjacentHTML('beforeend', HIDE);
      b.addEventListener('click', function () { l.k.forEach(function (k) { set(k, ''); }); update(); field[l.k[0]].focus({ preventScroll: true }); });
      li.appendChild(b); ul.appendChild(li);
    });
  }

  // On the home page the filters open under the cover photo, so they are outside the form there.
  var more = d.getElementById('fd-more'), count = more.querySelector('.fd-count'), clear = more.querySelector('[data-clear]'), moreButton = form.querySelector('[data-more-filters]');
  function showMore(on) {
    more.hidden = !on;
    moreButton.setAttribute('aria-expanded', on);
    moreButton.querySelector('span').textContent = on ? 'Fewer filters' : 'More filters';
  }
  function update() {
    if (!ready) return;
    var f = read(), used = chosen(f), found = search(f), n = found.sure.length;
    KEYS.forEach(function (k) { field[k].classList.toggle('on', f[k] !== ''); });
    clear.hidden = !used.length;
    moreButton.querySelector('b').textContent = used.filter(function (k) { return MORE.indexOf(k) >= 0; }).length || '';
    count.textContent = '';
    if (n || !used.length) { count.appendChild(make('strong', '', plural(n))); count.appendChild(d.createTextNode(!used.length ? ' to explore' : n === 1 ? ' matches' : ' match')); }
    else count.textContent = found.maybe.length ? 'No exact match, ' + found.maybe.length + ' possible' : 'No match yet. Try fewer filters.';
    chips(more.querySelector('.fd-chips'), onHome ? f : EMPTY);
    if (!onHome) results(f, found, used.length);
  }

  /* ---- results on All Properties ---- */
  var bar = d.querySelector('.found'), cards = {}, box, order = [], sort = bar && bar.querySelector('select');
  if (!onHome) {
    box = d.querySelector('.cards-list');
    order = all('[data-card]', box);
    order.forEach(function (c) { cards[c.querySelector('a').getAttribute('href')] = c; });
    sort.addEventListener('change', update);
  }
  function fit(h, f) {
    // The card already shows the project's starting price and sizes, or that it is sold out
    if (h.p.f.o || !(f.type || f.min || f.max || f.beds !== '' || f.area_min || f.area_max)) return '';
    var u = h.units.slice().sort(function (a, b) { return (a.p ? a.p[0] : 1e12) - (b.p ? b.p[0] : 1e12); })[0], s = [u.n];
    if (u.a) s.push(sqm(u.a[0]) + (u.a[1] > u.a[0] ? ' to ' + sqm(u.a[1]) : '') + ' sqm');
    else if (u.x) s.push('up to ' + sqm(u.x) + ' sqm');
    if (u.p) s.push('from ' + pesos(u.p[0]));
    else s.push(h.p.f.p ? 'project from ' + pesos(h.p.f.p[0]) : 'ask us for the price');
    return s.join(' · ') + (h.units.length > 1 ? ' · +' + (h.units.length - 1) + ' more' : '');
  }
  function cheapest(h) {
    var n = h.units.filter(function (u) { return u.p; }).map(function (u) { return u.p[0]; });
    return n.length ? Math.min.apply(0, n) : h.p.f.p ? h.p.f.p[0] : 0;
  }
  function put(h, f) {
    var c = cards[h.p.u];
    if (!c) return;
    c.classList.add('hit');
    var t = fit(h, f);
    if (t) c.querySelector('a').lastElementChild.appendChild(make('p', 'fd-fit', t));
    box.appendChild(c);
  }
  function note(title, txt, actions) {
    var n = make('div', 'fd-note');
    n.appendChild(make('h3', '', title));
    n.appendChild(make('p', '', txt));
    if (actions) { var row = make('div'); actions.forEach(function (a) { row.appendChild(a); }); n.appendChild(row); }
    box.appendChild(n);
  }
  function link(txt, href) { var a = make('a', '', txt); a.href = href; return a; }
  function button(txt, go) { var b = make('button', '', txt); b.type = 'button'; b.addEventListener('click', go); return b; }
  function reset() {
    KEYS.forEach(function (k) { field[k].value = ''; });
    update();
  }
  function results(f, found, on) {
    all('.fd-note', box).forEach(function (n) { n.remove(); });
    all('.fd-fit', box).forEach(function (n) { n.remove(); });
    var load = box.querySelector('[data-load-more]');
    order.forEach(function (c) { c.classList.remove('hit'); box.appendChild(c); });
    if (load) box.appendChild(load.parentNode);
    d.body.classList.toggle('fd-on', !!on);
    bar.hidden = !on;
    if (on) box.parentNode.classList.add('in');
    history.replaceState(null, '', RESULTS + query(f, on && sort.value) + location.hash);
    if (!on) return;
    var ask = function () { return link('Ask us to find it', '/contact-us/'); }, by = function (a, b) {
      var x = cheapest(a), y = cheapest(b);
      return !x || !y ? !x - !y : sort.value === 'high' ? y - x : x - y;
    };
    if (sort.value) { found.sure.sort(by); found.maybe.sort(by); }
    bar.querySelector('h2').textContent = found.sure.length ? plural(found.sure.length) + ' found' : 'No exact match';
    chips(bar.querySelector('.fd-chips'), f);
    found.sure.forEach(function (h) { put(h, f); });
    if (!found.sure.length) note('Nothing listed matches every filter', 'Remove a filter above or widen your budget. You can also tell us what you need and we will look for it.', [ask(), button('Clear filters', reset)]);
    if (found.maybe.length) {
      note(plural(found.maybe.length) + ' may also fit', 'These match your other filters, but a detail you asked for, such as the price, size or number of rooms, is not published yet. Ask us and we will confirm it.', [link('Ask us about these', '/contact-us/')]);
      found.maybe.forEach(function (h) { put(h, f); });
    }
  }

  /* ---- start ---- */
  moreButton.addEventListener('click', function () {
    showMore(more.hidden);
    if (more.hidden) return;
    var top = (onHome ? more : form).getBoundingClientRect().top - d.querySelector('.nav').offsetHeight - 16;
    if (onHome || w.innerWidth < 810) w.scrollBy({ top: top, behavior: w.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    field.type.focus({ preventScroll: true });
  });
  clear.addEventListener('click', function () { reset(); field.q.focus({ preventScroll: true }); });
  [form, more].forEach(function (x) { if (x === form || onHome) { x.addEventListener('input', update); x.addEventListener('change', update); } });
  form.addEventListener('submit', function (e) {
    e.preventDefault(); e.stopPropagation();
    var f = read();
    if (w.gtag) w.gtag('event', 'search', { search_term: labels(f).map(function (l) { return l.t; }).join(', ').slice(0, 100) || 'all' });
    if (onHome) { history.replaceState({ finder: query(f) }, ''); location.href = RESULTS + query(f); return; }
    update();
    var to = bar.hidden ? d.getElementById('type') : bar;
    to.scrollIntoView({ behavior: w.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    if (!bar.hidden) bar.querySelector('h2').focus({ preventScroll: true });
  });
  function fill() {
    // Coming back to the home page brings the last choices back too.
    var s = new URLSearchParams(onHome && history.state && history.state.finder || location.search);
    KEYS.forEach(function (k) { set(k, (s.get(k) || '').slice(0, 80)); });
    if (sort) { sort.value = s.get('sort') || ''; if (sort.selectedIndex < 0) sort.value = ''; }
    if (MORE.some(function (k) { return field[k].value !== ''; })) showMore(!onHome && w.innerWidth >= 810);
  }
  fetch('/assets/data/search.json?v=8').then(function (r) { return r.json(); }).then(function (j) {
    list = j.filter(function (p) { return p.f; });
    list.forEach(function (p) {
      var x = p.f, kinds = {};
      x.u.forEach(function (u) { kinds[u.t] = 1; });
      p.near = plain([p.t, p.s, x.c, x.r, x.d.join(' '), Object.keys(kinds).map(function (k) { return KINDS[k]; }).join(' '), x.h ? 'High-End Property' : '', x.s.map(function (s) { return STATUS[s]; }).join(' '), x.u.map(function (u) { return u.n; }).join(' ')].join(' '));
      p.deep = p.near + ' ' + plain(p.k);
    });
    // Same order as the cards on All Properties; search.json is alphabetical.
    if (order.length) { var at = {}; order.forEach(function (c, i) { at[c.querySelector('a').getAttribute('href')] = i; }); list.sort(function (a, b) { return at[a.u] - at[b.u]; }); }
    var makers = tally(function (p) { return p.f.d; }), places = tally(function (p) { return p.f.r; });
    options('developer', Object.keys(makers).sort(function (a, b) { return a.localeCompare(b); }));
    options('location', Object.keys(places).sort(function (a, b) { return PLACES.indexOf(a) - PLACES.indexOf(b); }));
    var hints = d.getElementById('fd-hints'), seen = {};
    list.map(function (p) { return p.t; }).concat(Object.keys(makers), Object.keys(tally(function (p) { return p.f.c; }))).forEach(function (n) { if (!seen[n]) { seen[n] = 1; hints.appendChild(new Option('', n)); } });
    ready = true;
    fill(); update();
  }).catch(function () { count.textContent = ''; });
  w.addEventListener('pageshow', function (e) { if (e.persisted) update(); });

  /* the floating "Explore All Properties" button would cover the panel */
  if (onHome && 'IntersectionObserver' in w) {
    var inView = [], eye = new IntersectionObserver(function (es) {
      es.forEach(function (e) { inView = inView.filter(function (x) { return x !== e.target; }); if (e.isIntersecting) inView.push(e.target); });
      d.body.classList.toggle('fd-seen', !!inView.length);
    });
    eye.observe(form); eye.observe(more);
  }
}());
