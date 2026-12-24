// Shows projects that are not in Framer in the property lists and the site
// search. It copies a card that Framer has drawn, so the design always matches.
// To list another project, add it to CARDS and to the pages in LISTS.
(function () {
  var CARDS = {
    'mivela-garden-residences': {
      name: 'Mivela Garden Residences', address: 'Banilad, Cebu City, 6000', status: 'RFO', type: 'Condominium',
      image: '/assets/projects/mivela-garden-residences/hero.webp', small: '/assets/projects/mivela-garden-residences/hero-s.webp',
      isNew: true, words: 'Cebu Landmasters ready for occupancy studio one-bedroom Banilad Cebu City'
    },
    'be-uptown-park': {
      name: 'BE Uptown Park', address: 'Juana Osmeña Street, Cebu City, 6000', status: 'Pre-Selling', type: 'Condominium',
      image: '/assets/projects/be-uptown-park/hero.webp', small: '/assets/projects/be-uptown-park/hero-s.webp',
      isNew: true, words: 'BE Residences pre-selling Juana Osmena Capitol Site uptown Cebu City'
    },
    // In Framer, but not among the home page's featured projects. It fills the row.
    '38-park-avenue': {
      name: '38 Park Avenue', address: 'Cebu IT Park, Apas, Cebu City, 6000', status: 'RFO', type: 'High-End Property',
      image: 'https://framerusercontent.com/images/esWOhCUS3BWAG0DNHAueK0o7Ls.png', small: 'https://framerusercontent.com/images/esWOhCUS3BWAG0DNHAueK0o7Ls.png?scale-down-to=1024'
    }
  };
  var both = ['mivela-garden-residences', 'be-uptown-park'];
  // The cards go in as the second row. On the home page the first tag is the place.
  var LISTS = {
    '/': { cards: both.concat('38-park-avenue'), place: 'Cebu' },
    '/allproperties/': { cards: both },
    '/property-type/condominium/': { cards: both },
    '/location/cebu/': { cards: both }
  };
  var AFTER = 3;
  var url = function (slug) { return '/allproperties/' + slug + '/'; };
  var path = function (p) { return p.replace(/\/?$/, '/'); };
  var news = Object.keys(CARDS).filter(function (k) { return CARDS[k].isNew; });

  // Framer answers every link itself, but does not know these pages.
  if (window.navigation && navigation.addEventListener) {
    navigation.addEventListener('navigate', function (e) {
      var to = new URL(e.destination.url);
      if (to.origin === location.origin && isNew(to.pathname)) e.stopImmediatePropagation();
    });
  }

  // The search results open pages through Framer's own router, which shows "not
  // found" for these, so load them as normal pages.
  function isNew(p) { return news.filter(function (k) { return url(k) === path(p); })[0]; }
  window.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || a.origin !== location.origin || !isNew(a.pathname) || e.button || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    location.assign(url(isNew(a.pathname)));
  }, true);
  var opened = path(location.pathname), leaving = false;
  function openNew() {
    var slug = isNew(location.pathname);
    if (slug && path(location.pathname) !== opened && !leaving) {
      leaving = true;
      location.replace(url(slug));
    }
  }

  // Add the new pages to the index that Framer's search box downloads.
  var get = window.fetch;
  window.fetch = function (input) {
    var asked = get.apply(this, arguments), from = String(input && input.url || input);
    if (!/\/searchIndex-[^/]*\.json/.test(from)) return asked;
    return asked.then(function (res) {
      if (!res.ok) return res;
      return res.clone().json().then(function (index) {
        news.forEach(function (k) {
          var c = CARDS[k];
          index['/allproperties/' + k] = {
            version: 1, title: c.name + ' | Property Palette', description: c.type + ' in ' + c.address, keywords: '',
            h1: [c.name], h2: [c.name], h3: [], h4: [], h5: [c.type], h6: [], p: [c.status, c.address, c.words], codeblock: [], url: '/allproperties/' + k
          };
        });
        return new Response(JSON.stringify(index), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }).catch(function () { return res; });
    });
  };

  function drawn(el) {
    return Object.keys(el).some(function (k) { return k.indexOf('__reactFiber$') === 0; });
  }
  function text(root, name, value) {
    var p = root.querySelector('[data-framer-name="' + name + '"] p');
    if (p) p.textContent = value;
  }
  function card(model, slug, place) {
    var c = CARDS[slug], box = model.cloneNode(true), a = box.querySelector('a'), img = a.querySelector('img');
    box.dataset.ppCard = slug;
    a.href = url(slug);
    [].forEach.call(box.querySelectorAll('[id]'), function (el) { el.removeAttribute('id'); });
    // The model can be copied in the middle of its entrance animation.
    a.style.opacity = 1;
    a.style.transform = 'none';
    img.src = c.image;
    img.srcset = c.small + ' ' + (c.isNew ? 720 : 1024) + 'w, ' + c.image + ' 1920w';
    img.alt = c.name;
    img.loading = 'lazy';
    text(a, 'Status', place || c.status);
    text(a, 'Type', c.type);
    // Below the photo: the project's name, then its address.
    var lines = [].filter.call(a.querySelectorAll('h1,h2,h3,h4,h5,h6,p'), function (el) { return !el.closest('[data-framer-name="Tags"]'); });
    lines[0].textContent = c.name;
    lines[1].textContent = c.address;
    return box;
  }

  function add() {
    openNew();
    var list = LISTS[path(location.pathname)];
    if (!list) return;
    var cards = [].filter.call(document.querySelectorAll('#main a[href*="allproperties/"]'), function (a) {
      return a.offsetHeight > 150 && !a.closest('[data-pp-card]') && a.dataset.framerName !== 'Featured' && drawn(a);
    });
    if (cards.length < AFTER + 2) return;
    // The element that holds the list, found from its last two cards: on phones the
    // big card above the list looks like the others.
    var holder = cards[cards.length - 1].parentElement;
    while (!holder.contains(cards[cards.length - 2])) holder = holder.parentElement;
    cards = cards.filter(function (a) { return holder.contains(a); });
    var model = cards[AFTER - 1];
    if (!model) return;
    while (model.parentElement !== holder) model = model.parentElement;
    // Copied again when Framer changes the design for another screen size.
    var look = model.className + cards[AFTER - 1].className;
    var old = document.querySelectorAll('[data-pp-card]');
    if (old.length === list.cards.length && old[0].dataset.ppLook === look && old[0].parentElement === holder) return;
    [].forEach.call(old, function (el) { el.remove(); });
    var at = model;
    list.cards.forEach(function (slug) {
      var el = card(model, slug, list.place);
      el.dataset.ppLook = look;
      at.after(el);
      at = el;
    });
  }
  document.addEventListener('DOMContentLoaded', function () {
    var css = document.createElement('style');
    css.textContent = '[data-pp-card] img{transition:transform .4s ease}[data-pp-card] a:hover img{transform:scale(1.06)}' +
      '[data-pp-card] [data-framer-name="image"]{overflow:hidden}@media (prefers-reduced-motion:reduce){[data-pp-card] img{transition:none}}';
    document.head.appendChild(css);
    add();
    setInterval(add, 400);
  });
})();
