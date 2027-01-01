/* Property Palette: menu, search, lists, forms and small effects. No libraries. */
(function () {
  'use strict';
  var d = document, w = window;
  // Where inquiry forms send to. See README.md, "Inquiry forms".
  var FORM_URL = '', MAIL_URL = 'https://formsubmit.co/ajax/info@propertypaletteph.com';
  var all = function (s, r) { return [].slice.call((r || d).querySelectorAll(s)); };
  var calm = function () { return w.matchMedia('(prefers-reduced-motion: reduce)').matches; };

  /* menu */
  var nav = d.querySelector('.nav'), menu = nav && nav.querySelector('nav'), burger = nav && nav.querySelector('.nav-toggle');
  var wide = w.matchMedia('(min-width:1100px)'), home = d.body.dataset.page === 'home';
  function subs(keep) {
    all('.nav-sub', nav).forEach(function (s) {
      var on = s === keep;
      s.classList.toggle('open', on);
      s.firstElementChild.setAttribute('aria-expanded', on);
    });
  }
  function showMenu(on) {
    nav.classList.toggle('menu', on);
    burger.setAttribute('aria-expanded', on);
    if (!on) subs();
  }
  if (nav) {
    burger.addEventListener('click', function () { showMenu(!nav.classList.contains('menu')); });
    all('.nav-sub', nav).forEach(function (s) {
      var timer;
      s.addEventListener('pointerenter', function (e) { if (wide.matches && e.pointerType === 'mouse') { clearTimeout(timer); subs(s); } });
      s.addEventListener('pointerleave', function (e) { if (wide.matches && e.pointerType === 'mouse') timer = setTimeout(function () { if (s.classList.contains('open')) subs(); }, 180); });
      s.firstElementChild.addEventListener('click', function (e) {
        // A mouse has already opened it by pointing at it.
        var mouse = e.detail && wide.matches && (e.pointerType ? e.pointerType === 'mouse' : w.matchMedia('(hover:hover)').matches);
        subs(s.classList.contains('open') && !mouse ? null : s);
      });
    });
    d.addEventListener('click', function (e) { if (!nav.contains(e.target)) showMenu(false); });
    d.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      var open = nav.querySelector('.nav-sub.open');
      if (open) { subs(); open.firstElementChild.focus(); } else if (nav.classList.contains('menu')) { showMenu(false); burger.focus(); }
    });
    var onScroll = function () {
      var y = w.scrollY;
      nav.classList.toggle('small', y > 60);
      grow(y);
    };
    w.addEventListener('scroll', onScroll, { passive: true });
  }

  /* the project's name shrinks over the top photo while scrolling */
  var title = d.querySelector('[data-name="Text on Image"] [data-title]');
  function grow(y) {
    if (!title || calm()) return;
    var photo = title.parentElement, start = Math.min(2.6, 0.92 * photo.offsetWidth / title.offsetWidth, 0.9 * photo.offsetHeight / title.offsetHeight) || 1;
    title.style.setProperty('--grow', Math.max(1, start - y * 0.00169).toFixed(3));
  }
  if (nav) onScroll();
  w.addEventListener('load', function () { grow(w.scrollY); });

  /* parts slide in as they come into view */
  var seen = 'IntersectionObserver' in w && new IntersectionObserver(function (list) {
    list.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -6% 0px' });
  all('[data-in]').forEach(function (e) { if (seen) seen.observe(e); else e.classList.add('in'); });

  /* longer lists */
  d.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-load-more]');
    if (!b) return;
    var list = b.closest('.cards-list'), more = all('[data-more]:not([data-open])', list);
    more.slice(0, 9).forEach(function (c, i) {
      c.setAttribute('data-open', '');
      if (!i) { var a = c.querySelector('a'); if (a) a.focus({ preventScroll: true }); }
    });
    if (more.length <= 9) (b.closest('.cards-list > *') || b).remove();
  });

  /* questions and services */
  function row(e) {
    var q = e.target.closest && e.target.closest('[data-row]');
    if (!q || e.target.closest('a')) return;
    var on = q.classList.toggle('open');
    q.querySelector('[aria-expanded]').setAttribute('aria-expanded', on);
  }
  d.addEventListener('click', row);
  d.addEventListener('keydown', function (e) {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[data-row] [role=button]')) { e.preventDefault(); row(e); }
  });

  /* search */
  var box, input, out, index;
  function find() {
    var words = input.value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/\s+/).filter(Boolean);
    out.innerHTML = '';
    if (!words.length || !index) return;
    var hits = index.map(function (p) {
      var name = p.k.slice(0, p.t.length), score = 0;
      for (var i = 0; i < words.length; i++) {
        var at = p.k.indexOf(words[i]);
        if (at < 0) return null;
        score += (name.indexOf(words[i]) === 0 ? 0 : name.indexOf(words[i]) > 0 ? 1 : 3) + (p.p ? 0 : 4);
      }
      return { p: p, s: score };
    }).filter(Boolean).sort(function (a, b) { return a.s - b.s; }).slice(0, 12);
    if (!hits.length) { var no = d.createElement('p'); no.textContent = 'Nothing found. Try a project name, city or developer.'; out.appendChild(no); return; }
    var ul = d.createElement('ul');
    hits.forEach(function (h) {
      var li = d.createElement('li'), a = d.createElement('a'), s = d.createElement('small');
      a.href = h.p.u; a.textContent = h.p.t; s.textContent = h.p.s; a.appendChild(s); li.appendChild(a); ul.appendChild(li);
    });
    out.appendChild(ul);
  }
  d.addEventListener('click', function (e) {
    if (!(e.target.closest && e.target.closest('[data-search]'))) return;
    if (!box) {
      box = d.createElement('dialog');
      box.className = 'search';
      box.setAttribute('aria-label', 'Search');
      box.innerHTML = '<form><svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M229.66,218.34l-50.07-50.06a88.11,88.11,0,1,0-11.31,11.31l50.06,50.07a8,8,0,0,0,11.32-11.32ZM40,112a72,72,0,1,1,72,72A72.08,72.08,0,0,1,40,112Z"/></svg><input type="text" enterkeyhint="search" placeholder="Search..." aria-label="Search by property and location" autocomplete="off"><button type="button" aria-label="Close search">×</button></form><div aria-live="polite"></div>';
      d.body.appendChild(box);
      input = box.querySelector('input'); out = box.querySelector('div');
      input.addEventListener('input', find);
      box.addEventListener('click', function (e) { if (e.target === box || e.target.closest('button')) box.close(); });
      box.querySelector('form').addEventListener('submit', function (e) {
        e.preventDefault(); e.stopPropagation();
        var a = out.querySelector('a'); if (a) location.href = a.href;
      });
      fetch('/assets/data/search.json').then(function (r) { return r.json(); }).then(function (j) { index = j; find(); });
    }
    box.showModal(); input.focus();
  });

  /* photo viewer on project pages */
  var shots = [], at = 0, view, img, cap;
  function show(i) {
    at = (i + shots.length) % shots.length;
    var s = shots[at];
    img.src = s.dataset.full; img.alt = s.querySelector('img').alt;
    cap.textContent = s.parentNode.querySelector('p').textContent + ' (' + (at + 1) + ' of ' + shots.length + ')';
  }
  function openShot(shot) {
    if (!view) {
      view = d.createElement('dialog');
      view.className = 'pj-box';
      view.setAttribute('aria-label', 'Photo viewer');
      view.innerHTML = '<img alt=""><p aria-live="polite"></p><button type="button" class="pj-x" aria-label="Close">×</button><button type="button" class="pj-prev" aria-label="Previous photo">‹</button><button type="button" class="pj-next" aria-label="Next photo">›</button>';
      d.body.appendChild(view);
      img = view.querySelector('img'); cap = view.querySelector('p');
      view.addEventListener('click', function (e) {
        if (e.target.className === 'pj-prev') show(at - 1);
        else if (e.target.className === 'pj-next') show(at + 1);
        else if (e.target !== img && e.target !== cap) view.close();
      });
      view.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowLeft') show(at - 1);
        if (e.key === 'ArrowRight') show(at + 1);
      });
      var x = 0;
      view.addEventListener('touchstart', function (e) { x = e.touches[0].clientX; }, { passive: true });
      view.addEventListener('touchend', function (e) {
        var move = e.changedTouches[0].clientX - x;
        if (Math.abs(move) > 50) show(at + (move < 0 ? 1 : -1));
      });
    }
    shots = all('.pj-shot', shot.closest('.pj-grid'));
    show(shots.indexOf(shot));
    view.showModal();
  }
  d.addEventListener('click', function (e) {
    if (!e.target.closest) return;
    var shot = e.target.closest('.pj-shot');
    if (shot) return openShot(shot);
    var jump = e.target.closest('[data-pj-tower]'), tower = jump && d.getElementById(jump.hash.slice(1));
    if (tower) {
      e.preventDefault();
      tower.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' });
      tower.querySelector('h2').focus({ preventScroll: true });
      return;
    }
    var ask = e.target.closest('[data-pj-inquire]'), form = ask && all('form[data-inquiry=inquiry]').filter(function (f) { return f.offsetHeight; })[0];
    if (form) { e.preventDefault(); form.scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' }); }
  });

  /* contact buttons and the visit invitation */
  var talk = d.getElementById('message-us-button'), ways = d.getElementById('talk'), pop = d.getElementById('custom-popup-overlay');
  /* The icon bounces, calms down and stops, in one animation so that nothing jumps between the stages.
     First visit: 15 s strong, soft until 60 s. Every page opened after that: 5 s strong, soft until 20 s.
     The last seconds of each fade out. */
  var hop = null;
  function bounce(strong, total) {
    var icon = talk.firstElementChild, frames = [], t = 0, ease = 2.5, fade = Math.min(8, total / 3);
    var mix = function (a, b, k) { return a + (b - a) * k; };
    var smooth = function (x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
    var frame = function (at, y, turn, squash, curve) {
      if (at <= total) frames.push({ offset: at / total, easing: curve, transform: 'translateY(' + -y.toFixed(2) + 'px) rotate(' + turn.toFixed(2) + 'deg) scale(' + (1 + squash).toFixed(3) + ',' + (1 - squash * 1.15).toFixed(3) + ')' });
    };
    var up = 'cubic-bezier(.25,.65,.45,1)', down = 'cubic-bezier(.55,0,.75,.4)';
    while (t < total - 0.5) {
      var k = 1 - smooth((t - strong + ease / 2) / ease); // 1 is strong, 0 is soft
      var size = 1 - smooth((t - total + fade) / fade), long = mix(1.875, 1, k);
      frame(t, 0, 0, 0.12 * k * size, up);
      frame(t + long * mix(0.21, 0.32, k), mix(13, 38, k) * size, -9 * k * size, 0, down);
      frame(t + long * mix(0.42, 0.58, k), 0, 0, 0.09 * k * size, up);
      frame(t + long * mix(0.58, 0.78, k), mix(6, 17, k) * size, 8 * k * size, 0, down);
      if (k < 1) frame(t + long * mix(0.74, 0.995, k), 0, 0, 0, 'linear');
      t += long;
    }
    frames = frames.filter(function (f, n) { return !n || f.offset > frames[n - 1].offset; });
    frames.push({ offset: 1, transform: 'none' });
    icon.style.transformOrigin = '50% 100%';
    hop = icon.animate(frames, { duration: total * 1000 });
    hop.onfinish = function () { hop = null; };
  }
  function settle() { // stop where it stands and sit down softly
    if (!hop) return;
    var icon = talk.firstElementChild, now = getComputedStyle(icon).transform;
    hop.cancel(); hop = null;
    icon.animate([{ transform: now }, { transform: 'none' }], { duration: 250, easing: 'ease-out' });
  }
  if (talk && talk.firstElementChild.animate && !calm()) {
    talk.firstElementChild.decode().then(function () { // starts once the icon can be seen
      var first = false;
      try { first = !localStorage.getItem('pp-first-visit'); localStorage.setItem('pp-first-visit', '1'); } catch (e) { /* storage is switched off */ }
      if (first) bounce(15, 60); else bounce(5, 20);
    }, function () {});
  }
  if (talk && ways.showModal) {
    var shut = function () {
      if (!ways.open || ways.classList.contains('closing')) return;
      ways.classList.add('closing');
      setTimeout(function () { ways.classList.remove('closing'); ways.close(); }, calm() ? 0 : 190);
    };
    talk.addEventListener('click', function () {
      settle();
      d.documentElement.style.paddingRight = w.innerWidth - d.documentElement.clientWidth + 'px'; // keeps the page still while its scroll bar is hidden
      ways.showModal();
    });
    ways.addEventListener('close', function () { d.documentElement.style.paddingRight = ''; });
    ways.addEventListener('cancel', function (e) { e.preventDefault(); shut(); });
    ways.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (e.target === ways) { // the padding counts as the pop-up, only the blurred page around it closes it
        var r = ways.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) shut();
      } else if (b && b.hasAttribute('data-close')) shut();
      else if (b) copy(b, b.lastElementChild, 'Copy');
    });
  }
  function copy(b, label, before) {
    var say = function (t) { label.textContent = t; b.classList.add('said'); clearTimeout(b.wait); b.wait = setTimeout(function () { label.textContent = before; b.classList.remove('said'); }, 2500); };
    var old = function () { // for in-app browsers that block the newer way
      var t = d.createElement('textarea'), done;
      t.value = b.dataset.copy; t.readOnly = true; t.style.cssText = 'position:fixed;opacity:0';
      ways.appendChild(t); t.select();
      try { done = d.execCommand('copy'); } catch (e) { done = false; }
      t.remove(); b.focus();
      say(done ? 'Copied' : 'Try again');
    };
    if (navigator.clipboard) navigator.clipboard.writeText(b.dataset.copy).then(function () { say('Copied'); }, old);
    else old();
  }
  /* Viber: browsers do nothing when the app is missing, so if the page is still showing, offer the number and message */
  var viber = ways && ways.querySelector('a.viber'), help;
  function viberHelp() {
    if (!help) {
      help = d.createElement('dialog');
      help.className = 'viber-help';
      help.setAttribute('aria-labelledby', 'viber-title');
      help.innerHTML = '<h2 id="viber-title">Message us on Viber</h2>' +
        '<p>If Viber didn’t open, it may not be installed on this device. You can add our number in Viber on your phone.</p>' +
        '<p class="viber-row"><strong>+63 938 869 4235</strong><button type="button" data-copy="+639388694235">Copy number</button></p>' +
        '<p class="viber-row"><span>I want to schedule a property presentation</span><button type="button" data-copy="I want to schedule a property presentation">Copy message</button></p>' +
        '<p class="viber-acts"><a href="viber://chat?number=%2B639388694235">Open Viber</a><a href="https://www.viber.com/download/" target="_blank" rel="noopener">Get Viber</a><button type="button" data-close>Close</button></p>';
      d.body.appendChild(help);
      help.addEventListener('click', function (e) {
        var b = e.target.closest('button');
        if (e.target === help || (b && b.hasAttribute('data-close'))) return help.close();
        if (!b) return;
        var done = function () { b.textContent = 'Copied'; }, fail = function () { b.textContent = 'Select and copy'; };
        if (navigator.clipboard) navigator.clipboard.writeText(b.dataset.copy).then(done, fail); else fail();
      });
    }
    if (help.showModal && !help.open) help.showModal();
  }
  if (viber) viber.addEventListener('click', function () {
    setTimeout(function () { if (d.hidden) return; if (ways.open) ways.close(); viberHelp(); }, 1500);
  });
  if (pop) {
    setTimeout(function invite() { if (ways && ways.open) return setTimeout(invite, 10000); pop.style.display = 'flex'; }, 10000);
    pop.addEventListener('click', function (e) { if (e.target.closest('button')) pop.style.display = 'none'; });
  }

  /* carousels: they scroll by touch, trackpad or keyboard; the buttons and dots are added here */
  var ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="';
  all('[data-car]').forEach(function (car) {
    var track = car.querySelector('.car-track'), bar = d.createElement('div'), pages = 0;
    track.tabIndex = 0; track.setAttribute('role', 'region'); track.setAttribute('aria-label', car.dataset.car);
    bar.className = 'car-nav';
    bar.innerHTML = '<button type="button" aria-label="Previous: ' + car.dataset.car + '">' + ARROW + 'm15 5-7 7 7 7"/></svg></button><span class="car-dots" aria-hidden="true"></span><button type="button" aria-label="Next: ' + car.dataset.car + '">' + ARROW + 'm9 5 7 7-7 7"/></svg></button>';
    car.appendChild(bar);
    var back = bar.firstElementChild, next = bar.lastElementChild, dots = bar.children[1];
    var step = function () { return track.children[1].offsetLeft - track.children[0].offsetLeft; };
    var shown = function () { return Math.max(1, Math.round(track.clientWidth / step())); };
    function mark() {
      var room = track.scrollWidth - track.clientWidth, count = Math.max(1, track.children.length - shown() + 1);
      var at = room > 1 ? Math.round(track.scrollLeft / room * (count - 1)) : 0;
      if (count !== pages) { pages = count; dots.innerHTML = new Array(count + 1).join('<i></i>'); }
      all('i', dots).forEach(function (i, n) { i.className = n === at ? 'on' : ''; });
      bar.hidden = room < 2;
      back.disabled = track.scrollLeft < 2; next.disabled = track.scrollLeft > room - 2;
    }
    function go(way) { track.scrollBy({ left: way * step() * shown(), behavior: calm() ? 'auto' : 'smooth' }); }
    back.addEventListener('click', function () { go(-1); });
    next.addEventListener('click', function () { go(1); });
    var wait; track.addEventListener('scroll', function () { if (!wait) wait = requestAnimationFrame(function () { wait = 0; mark(); }); }, { passive: true });
    if (w.ResizeObserver) new ResizeObserver(mark).observe(track); else w.addEventListener('resize', mark);
    mark();
  });

  /* Featured property card, lower left until the visitor drags it somewhere else. In its corner it steps
     aside for forms, the search panel and the footer. Once closed it stays away for the rest of the visit. */
  var gone = function () { try { return sessionStorage.getItem('pp-pick-closed'); } catch (e) { return 0; } };
  var skip = /^\/(contact-us|join-us|thank-you|privacy-policy|404)/.test(location.pathname) || !d.querySelector('.nav');
  if (!skip && !gone() && w.IntersectionObserver && w.fetch) setTimeout(function () {
    fetch('/assets/data/featured.json?v=1').then(function (r) { return r.json(); }).then(function (list) {
      list = list.filter(function (x) { return x.url !== location.pathname; });
      var box = d.createElement('aside'), at = 0, held = false;
      box.className = 'pick'; box.setAttribute('aria-label', 'Featured properties');
      box.innerHTML = '<div class="pick-view"><div class="pick-track">' + list.concat(list[0]).map(function (x) {
        return '<a href="' + x.url + '"><img src="' + x.image + '" width="96" height="88" alt=""><div><small>Featured property</small><b>' + x.name + '</b><span>' + x.place + '<br>' + x.price + '</span></div></a>';
      }).join('') + '</div></div><button type="button" class="pick-move" aria-label="Move this card with the arrow keys, or drag it"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.500 3h.01M5.500 8h.01M5.500 13h.01M10.500 3h.01M10.500 8h.01M10.500 13h.01"/></svg></button><button type="button" class="pick-x" aria-label="Close featured properties"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m2 2 12 12M14 2 2 14"/></svg></button>';
      d.body.appendChild(box);
      var row = box.querySelector('.pick-track'), cards = all('a', row);
      function place(n, still) {
        row.style.transition = still ? 'none' : ''; row.style.transform = 'translateX(' + -100 * n + '%)';
        cards.forEach(function (c, i) { c.inert = i !== n; });
      }
      place(0, true);
      var turn = setInterval(function () {
        if (held || d.hidden || !box.classList.contains('show')) return;
        if (at === list.length) { at = 0; place(0, true); void row.offsetWidth; } // the last card is a copy of the first
        place(++at);
      }, 3000);
      box.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') held = true; });
      box.addEventListener('pointerleave', function () { held = false; });
      box.addEventListener('focusin', function () { held = box.matches(':focus-within') && !!box.querySelector(':focus-visible'); });
      box.addEventListener('focusout', function () { held = false; });
      var moved = null, shut = false, busy = function () { // is the card on top of the first heading after the cover, a form, a filter, a carousel button or the footer?
        var r = box.getBoundingClientRect(), x = box.offsetLeft, y = box.offsetTop;
        return avoid.some(function (e) {
          var q = e.getBoundingClientRect();
          return q.width && q.left < x + r.width + 8 && q.right > x - 8 && q.top < y + r.height + 8 && q.bottom > y - 8;
        });
      };
      var avoid = all('#group h2, form, footer, .fd-more, .car-nav, .pj-cta, iframe');
      function check() {
        if (shut) return;
        var on = d.activeElement, typing = on && /^(INPUT|TEXTAREA|SELECT)$/.test(on.tagName) && w.innerWidth < 1100;
        box.classList.toggle('show', !typing && (!!moved || !busy())); // where the visitor put it, it stays
      }
      var due = 0, soon = function () { if (!due) due = setTimeout(function () { due = 0; check(); }, 120); };
      w.addEventListener('scroll', soon, { passive: true });
      d.addEventListener('focusin', soon); d.addEventListener('focusout', soon); d.addEventListener('click', soon);

      /* dragging, by mouse, finger or the arrow keys */
      function put(x, y) {
        x = Math.max(8, Math.min(d.documentElement.clientWidth - box.offsetWidth - 8, x));
        y = Math.max(8, Math.min(w.innerHeight - box.offsetHeight - 8, y));
        box.style.left = x + 'px'; box.style.top = y + 'px'; box.style.bottom = 'auto';
        // kept as a share of the free space, so that it also fits after the screen is turned
        moved = [x / Math.max(1, d.documentElement.clientWidth - box.offsetWidth), y / Math.max(1, w.innerHeight - box.offsetHeight)];
      }
      function back() { var m = moved; if (m) put(m[0] * (d.documentElement.clientWidth - box.offsetWidth), m[1] * (w.innerHeight - box.offsetHeight)); moved = m; soon(); }
      function keep() { try { sessionStorage.setItem('pp-pick-place', JSON.stringify(moved)); } catch (e) { /* storage is switched off */ } }
      try { moved = JSON.parse(sessionStorage.getItem('pp-pick-place')); } catch (e) { /* starts in its corner */ }
      var grab = null, dragged = false;
      box.addEventListener('pointerdown', function (e) {
        dragged = false;
        if (e.button || !e.isPrimary || e.target.closest('.pick-x')) return;
        grab = { id: e.pointerId, x: e.clientX, y: e.clientY, left: box.offsetLeft, top: box.offsetTop };
      });
      w.addEventListener('pointermove', function (e) {
        if (!grab || e.pointerId !== grab.id) return;
        var x = e.clientX - grab.x, y = e.clientY - grab.y;
        if (!dragged) {
          if (Math.abs(x) + Math.abs(y) < 7) return;
          dragged = held = true; box.classList.add('drag');
          try { box.setPointerCapture(e.pointerId); } catch (er) { /* the pointer is gone */ }
        }
        put(grab.left + x, grab.top + y);
      });
      function drop(e) {
        if (!grab || e.pointerId !== grab.id) return;
        grab = null;
        if (dragged) { box.classList.remove('drag'); held = e.pointerType === 'mouse'; keep(); }
      }
      w.addEventListener('pointerup', drop); w.addEventListener('pointercancel', drop);
      box.addEventListener('dragstart', function (e) { e.preventDefault(); });
      box.addEventListener('click', function (e) { if (dragged && !e.target.closest('.pick-x')) { e.preventDefault(); e.stopPropagation(); dragged = false; } }, true);
      box.querySelector('.pick-move').addEventListener('keydown', function (e) {
        var s = { ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -24], ArrowDown: [0, 24] }[e.key];
        if (s) { e.preventDefault(); put(box.offsetLeft + s[0], box.offsetTop + s[1]); keep(); }
      });
      w.addEventListener('resize', back);
      back(); check();
      box.querySelector('.pick-x').addEventListener('click', function () {
        try { sessionStorage.setItem('pp-pick-closed', '1'); } catch (e) { /* storage is switched off */ }
        clearInterval(turn); shut = true; w.removeEventListener('scroll', soon); w.removeEventListener('resize', back); box.classList.remove('show');
        setTimeout(function () { box.remove(); }, 500);
      });
    }).catch(function () { /* the page works without it */ });
  }, 2500);

  /* statistics (Google Analytics) */
  var page = { type: d.body.dataset.page, property: d.body.dataset.property };
  function send(name, p) {
    p = p || {}; p.page_type = page.type;
    if (page.property) p.property_name = page.property;
    if (w.gtag) w.gtag('event', name, p);
  }
  d.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    var h = a.getAttribute('href'), m = /^tel:/i.test(h) ? 'phone' : /^sms:/i.test(h) ? 'sms' : /^viber:/i.test(h) ? 'viber' : /^mailto:|mail\.google\.com/i.test(h) ? 'email' : /wa\.me\/|whatsapp\.com/i.test(h) ? 'whatsapp' : /m\.me\/|messenger\.com/i.test(h) ? 'messenger' : '';
    if (m) return send('contact_click', { contact_method: m, link_url: h.slice(0, 100) });
    if (a.host !== location.host) return;
    if (page.type === 'article' && /^\/allproperties\/[^/]+/.test(a.pathname)) send('blog_to_property_click', { link_url: a.pathname });
    if (/^\/contact-us/.test(a.pathname) && page.type !== 'contact-us') send('contact_page_click', { link_url: a.pathname });
  }, true);
  if (page.type === 'property') send('view_property');
  if (page.type === 'article') {
    var read = function () {
      var r = d.documentElement;
      if ((w.scrollY + w.innerHeight) / r.scrollHeight > 0.75) { w.removeEventListener('scroll', read); send('article_read', { article_path: location.pathname }); }
    };
    w.addEventListener('scroll', read, { passive: true });
  }

  /* inquiry forms: an inquiry is kept in this browser until the server confirms it is saved */
  var KEEP = 'pp-unsent';
  function unsent(list) {
    try {
      if (!list) return JSON.parse(localStorage.getItem(KEEP)) || [];
      if (list.length) localStorage.setItem(KEEP, JSON.stringify(list.slice(-10))); else localStorage.removeItem(KEEP);
    } catch (e) { /* storage is switched off */ }
    return list || [];
  }
  function call(url, options, tries) {
    var began = Date.now(), stop = w.AbortController && new AbortController(), timer = setTimeout(function () { if (stop) stop.abort(); }, 30000);
    options.method = 'POST'; options.keepalive = true; options.signal = stop ? stop.signal : undefined;
    return fetch(url, options)
      .then(function (r) { return r.json(); })
      .then(function (r) { clearTimeout(timer); if (!r || !(r.ok || String(r.success) === 'true')) throw Error((r && (r.error || r.message)) || 'not saved'); })
      .catch(function (err) {
        clearTimeout(timer);
        if (tries < 2 || err.message === 'missing_contact' || (url === MAIL_URL && Date.now() - began > 4000)) throw err;
        return new Promise(function (go) { setTimeout(go, 1500); }).then(function () { return call(url, options, tries - 1); });
      });
  }
  // The email notification, sent by FormSubmit. The subject and the first line name the page it came from.
  function mail(body) {
    var x = {}, out = { _template: 'table', _captcha: 'false' };
    new URLSearchParams(body).forEach(function (v, k) { x[k] = v; });
    out._subject = 'Property Palette Website Inquiry – ' + x['Page Title'];
    if (x.Email) out._replyto = x.Email;
    [['Source Page', x['Page Title']], ['Name', [x['First Name'], x['Last Name']].join(' ').trim()], ['Email', x.Email], ['Contact Number', x['Contact Number']],
      ['Message', x.Message], ['Property', x.Property], ['Location', x.Location], ['Property Type', x['Property Type']],
      ['Wants to Join As', x.Role], ['Based In', x['Based In']], ['Time Available', x.Time], ['Education', x.Education], ['Facebook', x.Facebook], ['Page Link', x.Page]
    ].forEach(function (f) { if (f[1]) out[f[0]] = f[1]; });
    return { headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, referrerPolicy: 'origin', body: JSON.stringify(out) };
  }
  var WAYS = {
    // FormSubmit often delivers the email but answers late or not at all. A request that is still open after
    // 6 seconds without an error counts as sent: asking again would email the same inquiry twice.
    mail: function (body, tries) {
      return Promise.race([call(MAIL_URL, mail(body), tries), new Promise(function (sent) { setTimeout(sent, 6000); })]);
    },
    sheet: function (body, tries) { return call(FORM_URL, { body: new URLSearchParams(body) }, tries); }
  };
  // Sends an inquiry each way that is still open. Works when at least one way has worked. The others get 8 more seconds,
  // because leaving the page in the middle of a request could send the same inquiry twice.
  function deliver(x, tries) {
    return new Promise(function (yes, no) {
      var left = x.todo.length, worked = false;
      x.todo.slice().forEach(function (way) {
        WAYS[way](x.body, tries).then(function () { return true; }, function (err) { return err.message === 'missing_contact'; }).then(function (done) {
          if (done) {
            unsent(unsent().map(function (y) {
              if (y.ref === x.ref) y.todo = y.todo.filter(function (t) { return t !== way; });
              return y;
            }).filter(function (y) { return y.todo.length; }));
            worked = true;
            setTimeout(yes, 8000);
          }
          left -= 1;
          if (!left) (worked ? yes : no)();
        });
      });
    });
  }
  unsent(unsent().filter(function (x) { return x.todo && Date.now() - x.at < 14 * 864e5; }))
    .forEach(function (x) {
      // a minute's wait, so an inquiry that is still on its way is not sent again
      setTimeout(function () { deliver(x, 1).catch(function () { /* tried again on the next page */ }); }, Math.max(0, x.at + 60000 - Date.now()));
    });
  try { if (page.type === 'property' && page.property) sessionStorage.setItem('pp-seen', page.property); } catch (e) { /* storage is switched off */ }

  // The name of this page as it appears in the email: "Home Page", "Home Newsletter", "Contact Us", "The Wave Towers"...
  function sourcePage(news) {
    var names = { home: 'Home', blog: 'Blog', 'contact-us': 'Contact Us', 'join-us': 'Join Us' };
    var name = page.property || names[page.type] || d.title.split(/ [|–-] /)[0];
    if (name === 'Costa Mira Beachtown Mactan') name = 'Costa Mira';
    if (news) return name + ' Newsletter';
    return name === 'Home' ? 'Home Page' : name;
  }

  all('form[data-inquiry]').forEach(function (f) {
    var prop = f.querySelector('[name=Property]'), ref;
    if (prop && page.property) prop.value = page.property;
    var trap = d.createElement('input');
    trap.name = 'pp_site'; trap.tabIndex = -1; trap.autocomplete = 'off'; trap.setAttribute('aria-hidden', 'true');
    f.appendChild(trap);
    var note = d.createElement('p');
    note.className = 'form-note'; note.setAttribute('role', 'status'); note.hidden = true;
    f.appendChild(note);
    var say = function (html) { note.hidden = false; note.innerHTML = html; };
    // coming back with the Back button: the form is ready to use again
    w.addEventListener('pageshow', function (e) { if (e.persisted) { f.querySelector('[type=submit]').disabled = false; note.hidden = true; ref = null; } });
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var b = f.querySelector('[type=submit]');
      if (trap.value || b.disabled) return;
      var data = new URLSearchParams(new FormData(f)), news = f.dataset.inquiry === 'newsletter', join = f.dataset.inquiry === 'application';
      ref = ref || Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
      data.delete('pp_site');
      if (!prop && !news && !join) try {
        var seen = sessionStorage.getItem('pp-seen');
        if (seen) data.set('Property', seen + ' (last page viewed)');
      } catch (err) { /* storage is switched off */ }
      data.set('Form', f.dataset.inquiry); data.set('Page', location.origin + location.pathname);
      data.set('Page Title', sourcePage(news)); data.set('Reference', ref);
      send('form_submit_attempt', { form_page: location.pathname });
      var body = data.toString();
var item = { ref: ref, at: Date.now(), body: body, todo: FORM_URL ? ['mail', 'sheet'] : ['mail'] };
      unsent(unsent().filter(function (x) { return x.ref !== ref; }).concat(item));
      var sorry = function () {
        b.disabled = false;
        say('Sorry, this did not go through yet. Please press the button again, <a href="tel:+639388694235">call +63 938 869 4235</a> or <a href="https://m.me/propertypaletteph">message us</a>.');
      };
      b.disabled = true; say('Sending…');
      deliver(item, 3).then(function () {
        ref = null;
        send(news ? 'newsletter_signup' : join ? 'team_application' : 'generate_lead', { lead_source: 'website_form', form_page: location.pathname });
        location.href = '/thank-you/';
      }, sorry);
    });
  });
})();
