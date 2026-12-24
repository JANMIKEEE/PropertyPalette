// Places a property page's extra sections (built by seo/projects.py) and opens
// their photos full size. See seo/README.md.
(function () {
  var tpl = document.getElementById('pp-project');
  if (!tpl) return;
  var page = location.pathname, started = Date.now();
  var fixed = document.body.hasAttribute('data-pj-static');
  var ready = function (el) {
    return fixed || (!!el && Object.keys(el).some(function (k) { return k.indexOf('__reactFiber$') === 0; }));
  };

  function add() {
    if (location.pathname !== page) return document.body.classList.remove('pj-nocar');
    if (tpl.hasAttribute('data-hide-carousel')) document.body.classList.add('pj-nocar');
    var main = document.querySelector('#main [data-framer-name="Main wrapper"] [data-framer-name="Details wrapper"]');
    var gallery = main && main.querySelector('[data-framer-name="Gallery"]');
    var last = document.querySelector('#main section[data-framer-name="FOOTER"]');
    var details = main && main.querySelector('[data-framer-name="Details + Utility + Location"]');
    if (!gallery || !details || !last) return;
    var wrap = main.closest('[data-framer-name="Main wrapper"]');
    var top = document.querySelector('.pj-top'), rest = document.querySelector('.pj-rest');
    if (top && rest) return place(top, details, rest, wrap);
    // Framer must finish taking over the page first, or it would discard the addition.
    if (!(ready(gallery) && ready(last)) && Date.now() - started < 10000) return;
    var part = tpl.content.cloneNode(true);
    top = top || part.querySelector('.pj-top');
    rest = rest || part.querySelector('.pj-rest');
    place(top, details, rest, wrap);
    details.after(top);
    wrap.after(rest);
  }
  // Framer sorts the page's parts with CSS order, differently on each screen size.
  function place(top, details, rest, wrap) {
    top.style.order = getComputedStyle(details).order;
    rest.style.order = getComputedStyle(wrap).order;
  }

  var shots = [], at = 0, box, img, cap;
  function show(i) {
    at = (i + shots.length) % shots.length;
    var s = shots[at];
    img.src = s.dataset.full;
    img.alt = s.querySelector('img').alt;
    cap.textContent = s.parentNode.querySelector('p').textContent + ' (' + (at + 1) + ' of ' + shots.length + ')';
  }
  function open(shot) {
    if (!box) {
      box = document.createElement('dialog');
      box.className = 'pj-box';
      box.setAttribute('aria-label', 'Photo viewer');
      box.innerHTML = '<img alt=""><p aria-live="polite"></p><button type="button" class="pj-x" aria-label="Close">×</button>' +
        '<button type="button" class="pj-prev" aria-label="Previous photo">‹</button><button type="button" class="pj-next" aria-label="Next photo">›</button>';
      document.body.appendChild(box);
      img = box.querySelector('img');
      cap = box.querySelector('p');
      box.addEventListener('click', function (e) {
        if (e.target.className === 'pj-prev') show(at - 1);
        else if (e.target.className === 'pj-next') show(at + 1);
        else if (e.target !== img && e.target !== cap) box.close();
      });
      box.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowLeft') show(at - 1);
        if (e.key === 'ArrowRight') show(at + 1);
      });
      var x = 0;
      box.addEventListener('touchstart', function (e) { x = e.touches[0].clientX; }, { passive: true });
      box.addEventListener('touchend', function (e) {
        var move = e.changedTouches[0].clientX - x;
        if (Math.abs(move) > 50) show(at + (move < 0 ? 1 : -1));
      });
    }
    shots = [].slice.call(shot.closest('.pj-grid').querySelectorAll('.pj-shot'));
    show(shots.indexOf(shot));
    box.showModal();
  }
  function calm() { return matchMedia('(prefers-reduced-motion: reduce)').matches; }
  document.addEventListener('click', function (e) {
    if (!e.target.closest) return;
    var shot = e.target.closest('.pj-shot');
    if (shot) return open(shot);
    var jump = e.target.closest('[data-pj-tower]'), tower = jump && document.getElementById(jump.hash.slice(1));
    if (tower) {
      e.preventDefault();
      tower.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' });
      tower.querySelector('h2').focus({ preventScroll: true });
      return;
    }
    var ask = e.target.closest('[data-pj-inquire]'), form = ask && document.querySelector('#main form');
    if (form) {
      e.preventDefault();
      form.scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' });
    }
    var menu = e.target.closest('.pj-nav button');
    if (menu) menu.setAttribute('aria-expanded', menu.getAttribute('aria-expanded') !== 'true');
  });

  add();
  // Framer can redraw the page, for example when the window changes size.
  setInterval(add, 400);
})();
