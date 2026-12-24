// Shows projects that are not in Framer in the property lists and the site
// search. It copies a card that Framer has drawn, so the design always matches.
// To list another project, add it to CARDS and to the pages in LISTS.
(function () {
  var CARDS = {
    'mivela-garden-residences': {
      name: 'Mivela Garden Residences', address: 'Banilad, Cebu City, 6000', status: 'RFO', type: 'Condominium', place: 'Cebu',
      image: '/assets/projects/mivela-garden-residences/hero.webp', small: '/assets/projects/mivela-garden-residences/hero-s.webp',
      isNew: true, words: 'Cebu Landmasters ready for occupancy studio one-bedroom Banilad Cebu City'
    },
    'be-uptown-park': {
      name: 'BE Uptown Park', address: 'Juana Osmeña Street, Cebu City, 6000', status: 'Pre-Selling', type: 'Condominium', place: 'Cebu',
      image: '/assets/projects/be-uptown-park/hero.webp', small: '/assets/projects/be-uptown-park/hero-s.webp',
      isNew: true, words: 'BE Residences pre-selling Juana Osmena Capitol Site uptown Cebu City'
    },
    'the-suites-at-gorordo': {
      name: 'The Suites at Gorordo', address: 'Gorordo Avenue, Cebu City, 6000', status: 'RFO', type: 'Condominium', place: 'Cebu',
      image: '/assets/projects/the-suites-at-gorordo/hero.webp', small: '/assets/projects/the-suites-at-gorordo/hero-s.webp',
      isNew: true, words: 'Worldwide Central Properties WCPI Somerset Ascott ready for occupancy Gorordo Archbishop Reyes Cebu City'
    },
    'vitale-suites': {
      name: 'Vitale Suites', address: 'Subangdaku, Mandaue City, 6014', status: 'Pre-Selling', type: 'Condominium', place: 'Cebu',
      image: '/assets/projects/vitale-suites/hero.webp', small: '/assets/projects/vitale-suites/hero-s.webp',
      isNew: true, words: 'Worldwide Central Properties WCPI Citadines Mandaue Ascott pre-selling Hernan Cortes Cabahug Cebu'
    },
    'newtowne-dasmarinas': {
      name: 'Newtowne Dasmariñas', address: 'Anabu Road, Burol, Dasmariñas, Cavite, 4114', status: 'Pre-Selling', type: 'Condominium', place: 'Cavite',
      image: '/assets/projects/newtowne-dasmarinas/hero.webp', small: '/assets/projects/newtowne-dasmarinas/hero-s.webp',
      isNew: true, words: 'Wee Community Developers WeeComm Dasmarinas Cavite studio one-bedroom De La Salle'
    },
    'kalea-estates': {
      name: 'Kalea Estates', address: 'Mansilingan, Bacolod City, 6100', status: 'Pre-Selling', type: 'House and Lot', place: 'Bacolod',
      image: '/assets/projects/kalea-estates/hero.webp', small: '/assets/projects/kalea-estates/hero-s.webp',
      isNew: true, words: 'Wee Community Developers WeeComm Aloha Ohana townhouse Bacolod Negros Occidental'
    },
    'akina-homes': {
      name: 'Akina Homes', address: 'Tangub, Bacolod City, 6100', status: 'Pre-Selling', type: 'House and Lot', place: 'Bacolod',
      image: '/assets/projects/akina-homes/hero.webp', small: '/assets/projects/akina-homes/hero-s.webp',
      isNew: true, words: 'Akina Villas ML&D Development Amelia Imelda Ode Kayla Millie Imee Bacolod Negros Occidental'
    },
    // In Framer, but not among the home page's featured projects. They fill the row.
    '38-park-avenue': {
      name: '38 Park Avenue', address: 'Cebu IT Park, Apas, Cebu City, 6000', status: 'RFO', type: 'High-End Property', place: 'Cebu',
      image: 'https://framerusercontent.com/images/esWOhCUS3BWAG0DNHAueK0o7Ls.png', small: 'https://framerusercontent.com/images/esWOhCUS3BWAG0DNHAueK0o7Ls.png?scale-down-to=1024'
    },
    'solinea': {
      name: 'Solinea', address: 'Cebu Business Park, Cebu City, 6000', status: 'Pre-Selling', type: 'Condominium', place: 'Cebu',
      image: '/assets/projects/solinea/hero.webp', small: '/assets/projects/solinea/hero-s.webp'
    }
  };
  var condos = ['mivela-garden-residences', 'be-uptown-park', 'the-suites-at-gorordo', 'vitale-suites'];
  var homes = ['kalea-estates', 'akina-homes'];
  var all = condos.concat('newtowne-dasmarinas', homes);
  // The cards go in after the first row, so add them in threes to fill it. On
  // the home page the first tag is the place.
  var LISTS = {
    '/': { cards: all.concat('38-park-avenue', 'solinea'), place: true },
    '/allproperties/': { cards: all },
    '/property-type/condominium/': { cards: condos.concat('newtowne-dasmarinas') },
    '/property-type/houseandlot/': { cards: homes },
    '/location/cebu/': { cards: condos }
  };
  var AFTER = 3;
  var url = function (slug) { return '/allproperties/' + slug + '/'; };
  var path = function (p) { return p.replace(/\/?$/, '/'); };
  var news = Object.keys(CARDS).filter(function (k) { return CARDS[k].isNew; });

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
    text(a, 'Status', place ? c.place : c.status);
    text(a, 'Type', c.type);
    // Below the photo: the project's name, then its address.
    var lines = [].filter.call(a.querySelectorAll('h1,h2,h3,h4,h5,h6,p'), function (el) { return !el.closest('[data-framer-name="Tags"]'); });
    lines[0].textContent = c.name;
    lines[1].textContent = c.address;
    return box;
  }

  function add() {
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
