// Adds the "Meet John and Hannah" and "Key Features" sections to the home page,
// right after Framer's FEATURED section. See seo/README.md.
(function () {
  var icon = function (d) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  };
  var card = function (title, body, d) {
    return '<article class="pp-card"><span class="pp-ico">' + icon(d) + '</span><div><h3>' + title + '</h3><p>' + body + '</p></div></article>';
  };
  var HTML =
    '<section class="pp-meet" aria-labelledby="pp-meet-title"><div class="pp-in">' +
      '<figure class="pp-photo"><img src="/assets/home/john-hannah-studio.webp" width="1134" height="1300" loading="lazy" decoding="async" alt="John and Hannah of Property Palette"></figure>' +
      '<div><span class="pp-tag">Meet John and Hannah</span>' +
        '<h2 id="pp-meet-title">Bringing You<br>Closer to Home</h2>' +
        '<p class="pp-lead">We’ll guide you through property options, share our site visit insights, and help you compare locations, features, prices, and payment terms so you can decide with confidence.</p>' +
        '<blockquote>“We didn’t know where to start, but you made the entire journey easier.”</blockquote>' +
        '<ul><li><a href="tel:+639388694235"><span>' + icon('<path d="M6.5 3.5h3l1.5 4-2 1.5a11 11 0 0 0 6 6l1.5-2 4 1.5v3a2 2 0 0 1-2 2A15.5 15.5 0 0 1 4.5 5.500a2 2 0 0 1 2-2z"/>') + '</span>+63 938 869 4235</a></li>' +
        '<li><a href="mailto:info@propertypaletteph.com"><span>' + icon('<rect x="3.5" y="5.5" width="17" height="13" rx="1.5"/><path d="m4 7 8 6 8-6"/>') + '</span>info@propertypaletteph.com</a></li></ul>' +
        '<a class="pp-btn" href="/about-us/">More About Us</a></div>' +
    '</div></section>' +
    '<section class="pp-key" aria-labelledby="pp-key-title"><div class="pp-in">' +
      '<header><h2 id="pp-key-title">Key Features That<br>Set Our Approach Apart</h2>' +
      '<p>We provide comprehensive real estate solutions that simplify property searches, support smart investments, and help you find the right spaces for living and business.</p></header>' +
      '<div class="pp-grid">' +
        card('Property Sales', 'Find your ideal home or sell your property with ease. Our personalized services connect buyers and sellers, ensuring a smooth and profitable transaction.', '<path d="M3.5 11 12 4l8.5 7"/><path d="M6 9.500V20h12V9.5"/><path d="M10 20v-5.500h4V20"/>') +
        '<figure><img src="/assets/home/john-hannah-palms.webp" width="1101" height="1440" loading="lazy" decoding="async" alt="John and Hannah standing side by side"></figure>' +
        card('Rental Service', 'Whether residential or commercial, we make renting easy with expert guidance and personalized support from property marketing to lease agreements.', '<circle cx="8" cy="15.5" r="4.5"/><path d="m11.3 12.2 8.2-8.2"/><path d="m16 7.5 3 3"/>') +
        card('Property Investment', 'Explore the best real estate investment opportunities with expert guidance, personalized advice, and strategic planning to make informed and profitable decisions.', '<path d="M4 20h16"/><path d="M6.5 20v-5M12 20v-8M17.5 20V9"/><path d="m5 10 5-4 3 2 6-5"/><path d="M15.5 3H19v3.5"/>') +
        card('Loan Assistance', 'Receive expert guidance in finding the right financing options for your property, ensuring a smooth, hassle-free, and completely stress-free purchasing experience.', '<path d="M6 3.500h8.500L19 8v12.500H6z"/><path d="M14 3.500V8.500h5"/><path d="m9.5 14.5 2 2 4-4"/>') +
      '</div></div></section>';

  var fiber = function (el) {
    return !!el && Object.keys(el).some(function (k) { return k.indexOf('__reactFiber$') === 0; });
  };
  var started = Date.now();

  function add() {
    if (document.querySelector('.pp-home')) return;
    var featured = document.querySelector('#main section[data-framer-name="FEATURED"]');
    if (!featured) return;
    // Framer must finish taking over the page first, or it would discard the addition.
    var last = document.querySelector('#main section[data-framer-name="FOOTER"]');
    if (!(fiber(featured) && fiber(last)) && Date.now() - started < 10000) return;
    var box = document.createElement('div');
    box.className = 'pp-home';
    box.innerHTML = HTML;
    featured.after(box);
  }

  var css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = '/assets/home/sections.css';
  css.onload = css.onerror = function () {
    add();
    // Also covers visitors who reach the home page from another page.
    setInterval(add, 400);
  };
  document.head.appendChild(css);
})();
