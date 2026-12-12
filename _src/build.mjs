#!/usr/bin/env node
// Builds the rebuilt (Framer-free) pages from _src/data into static HTML.
// Usage:  node _src/build.mjs
// No dependencies. Output files are committed and served as-is by GitHub Pages.
// Folders starting with "_" are not published by GitHub Pages (Jekyll), so _src stays private.

import { readFileSync, writeFileSync, mkdirSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { icons } from "./icons.mjs";

const SRC = dirname(fileURLToPath(import.meta.url));
const ROOT = join(SRC, "..");
const read = (p) => JSON.parse(readFileSync(join(SRC, p), "utf8"));
const site = read("data/site.json");
const props = read("data/properties.json");
const ASSET_VERSION = "20261212";

// ---------- helpers ----------
const esc = (s = "") => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const abs = (p) => site.url + p;

/** Relative prefix from a page's output file to the site root (pages are 1 folder deep). */
function rootPrefix(output) {
  const depth = output.split("/").length - 1;
  return depth === 0 ? "./" : "../".repeat(depth);
}
/** Internal link: root-relative paths become relative so the pages also work in previews. */
function link(href, R) {
  if (/^(https?:|mailto:|tel:|#)/.test(href)) return href;
  if (href === "/") return R + "";
  return R + href.replace(/^\//, "");
}
function srcset(base, widths, R) {
  return widths.map((w) => `${R}assets/img/${base}-${w}.webp ${w}w`).join(", ");
}
function img({ base, widths, alt, sizes, width, height, R, eager = false, cls = "" }) {
  const fallback = widths[Math.min(1, widths.length - 1)];
  return `<img${cls ? ` class="${cls}"` : ""} src="${R}assets/img/${base}-${fallback}.webp" srcset="${srcset(base, widths, R)}" sizes="${sizes}" width="${width}" height="${height}" alt="${esc(alt)}" ${eager ? 'fetchpriority="high" decoding="async"' : 'loading="lazy" decoding="async"'}>`;
}
const chev = `<svg class="nav__chev" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 4.5 6 8l4-3.5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const icon = (name) => `<svg viewBox="0 0 256 256" aria-hidden="true" focusable="false"><path d="${icons[name]}"/></svg>`;

// ---------- shared partials ----------
function head(page, R) {
  const s = page.seo;
  const url = abs(page.path);
  return `<!doctype html>
<html lang="en-PH">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(s.title)}</title>
<meta name="description" content="${esc(s.description)}">
<link rel="canonical" href="${url}">
<meta name="robots" content="index, follow, max-image-preview:large">
<meta name="theme-color" content="#000b5e">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(site.name)}">
<meta property="og:locale" content="en_PH">
<meta property="og:title" content="${esc(s.title)}">
<meta property="og:description" content="${esc(s.description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${abs("/assets/img/" + s.ogImage)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="${s.ogImageHeight || 675}">
<meta property="og:image:alt" content="${esc(s.ogImageAlt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(s.title)}">
<meta name="twitter:description" content="${esc(s.description)}">
<meta name="twitter:image" content="${abs("/assets/img/" + s.ogImage)}">
<meta name="twitter:image:alt" content="${esc(s.ogImageAlt)}">
<link rel="icon" href="${R}assets/img/site/favicon-light-48.png" media="(prefers-color-scheme: light)">
<link rel="icon" href="${R}assets/img/site/favicon-dark-48.png" media="(prefers-color-scheme: dark)">
<link rel="apple-touch-icon" href="${R}assets/img/site/apple-touch-icon-180.png">
<link rel="preload" href="${R}assets/fonts/geist-latin-var.woff2" as="font" type="font/woff2" crossorigin>
${page.preloadHero || ""}
<link rel="stylesheet" href="${R}assets/css/site.css?v=${ASSET_VERSION}">
<script type="application/ld+json">
${JSON.stringify(page.jsonld, null, 1)}
</script>
<!-- Google Analytics (GA4), same property as the existing site. Loads after the page is interactive. -->
<script>
window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag("js",new Date());gtag("config","G-40NHKG1VW7");
window.addEventListener("load",function(){setTimeout(function(){var s=document.createElement("script");s.async=true;s.src="https://www.googletagmanager.com/gtag/js?id=G-40NHKG1VW7";document.head.appendChild(s)},1500)});
</script>
</head>`;
}

function header(page, R) {
  const items = site.nav.map((n, i) => {
    if (!n.menu) {
      const current = n.href === page.navCurrent ? ' aria-current="page"' : "";
      return `<li class="nav__item"><a class="nav__link" href="${link(n.href, R)}"${current}>${esc(n.label)}</a></li>`;
    }
    const sub = n.menu.map((m) => `<li><a href="${link(m.href, R)}"${m.external ? ' target="_blank" rel="noopener"' : ""}${m.href === page.path ? ' aria-current="page"' : ""}>${esc(m.label)}${m.note ? `<small>${esc(m.note)}</small>` : ""}</a></li>`).join("");
    return `<li class="nav__item nav__item--menu"><button class="nav__toggle" type="button" aria-expanded="false" aria-controls="menu-${i}">${esc(n.label)} ${chev}</button><ul class="nav__menu" id="menu-${i}">${sub}</ul></li>`;
  }).join("\n      ");
  return `<a class="skip-link" href="#main">Skip to content</a>
<header class="site-header">
  <div class="site-header__inner">
    <a class="site-header__logo" href="${link("/", R)}" aria-label="Property Palette home">
      <picture><source srcset="${R}assets/img/site/logo-white-340.webp" type="image/webp"><img src="${R}assets/img/site/logo-white-340.png" width="160" height="51" alt="Property Palette"></picture>
    </a>
    <nav class="nav" aria-label="Main">
      <button class="nav__burger" type="button" aria-expanded="false" aria-label="Open menu"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h18M3 12h18M3 17h18" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></button>
      <ul class="nav__list">
      ${items}
      </ul>
    </nav>
  </div>
</header>`;
}

function footer(R) {
  const social = site.social.map((s) => `<li><a href="${s.url}"${s.url.startsWith("http") ? ' target="_blank" rel="noopener"' : ""} aria-label="${esc(s.name)}"><img src="${R}assets/img/site/social-${s.icon}-100.webp" width="40" height="40" alt="" loading="lazy"></a></li>`).join("");
  const cols = site.footer.map((c) => `<div><p class="site-footer__heading">${esc(c.title)}</p><ul>${c.links.map((l) => `<li><a href="${link(l.href, R)}">${esc(l.label)}</a></li>`).join("")}</ul></div>`).join("\n        ");
  return `<footer class="site-footer">
  <div class="wrap wrap--wide">
    <div class="site-footer__grid">
      <div class="site-footer__brand">
        <img src="${R}assets/img/site/logo-white-340.webp" width="170" height="54" alt="Property Palette" loading="lazy">
        <p>${esc(site.tagline)}</p>
        <div class="site-footer__people">${site.people.map((p) => `<p>${esc(p)}</p>`).join("")}</div>
        <ul class="social">${social}</ul>
      </div>
      <div class="site-footer__cols">
        ${cols}
        <div><p class="site-footer__heading">Contact</p><address style="font-style:normal"><ul>
          <li><a href="mailto:${site.email}">${site.email}</a></li>
          <li><a href="tel:${site.phoneE164}">${site.phoneDisplay}</a></li>
          <li>${esc(site.city)}, Philippines</li>
        </ul></address></div>
      </div>
    </div>
    <div class="site-footer__bottom"><p>${esc(site.copyright)}</p><p>${esc(site.signature)}</p></div>
  </div>
</footer>
<script src="${R}assets/js/site.js?v=${ASSET_VERSION}" defer></script>
</body>
</html>
`;
}

function card(slug, R, { headingTag = "h3", feature = false, sizes } = {}) {
  const p = props[slug];
  if (!p) throw new Error("Unknown property card: " + slug);
  const w = Math.max(...p.w);
  const pic = img({ base: p.img, widths: p.w, alt: p.alt, sizes: sizes || "(max-width: 809px) 100vw, (max-width: 999px) 50vw, 415px", width: w, height: Math.round(w * p.ratio), R });
  return `<a class="card${feature ? " card--feature" : ""}" href="${link("/allproperties/" + slug, R)}">
          <div class="card__media">${pic}
            <div class="card__tags"><span class="pill pill--status">${esc(p.status)}</span><span class="pill">${esc(p.type)}</span></div>
            ${feature ? `<div class="card__body"><${headingTag} class="card__title">${esc(p.name)}</${headingTag}><p class="card__address">${esc(p.address)}</p></div>` : ""}
          </div>
          ${feature ? "" : `<${headingTag} class="card__title">${esc(p.name)}</${headingTag}><p class="card__address">${esc(p.address)}</p>`}
        </a>`;
}

function orgNode() {
  return {
    "@type": "RealEstateAgent",
    "@id": site.url + "/#organization",
    name: site.name,
    url: site.url + "/",
    logo: abs("/assets/img/site/logo-white-340.png"),
    image: abs("/assets/img/site/apple-touch-icon-180.png"),
    email: site.email,
    telephone: site.phoneE164,
    address: { "@type": "PostalAddress", addressLocality: site.city, addressRegion: "Cebu", addressCountry: site.country },
    areaServed: "Philippines",
    sameAs: site.social.filter((s) => s.url.startsWith("http")).map((s) => s.url),
  };
}
function websiteNode() {
  return { "@type": "WebSite", "@id": site.url + "/#website", url: site.url + "/", name: site.name, publisher: { "@id": site.url + "/#organization" }, inLanguage: "en-PH" };
}
function breadcrumbNode(page) {
  return {
    "@type": "BreadcrumbList",
    "@id": abs(page.path) + "#breadcrumb",
    itemListElement: page.breadcrumb.map(([name, p], i) => ({ "@type": "ListItem", position: i + 1, name, item: abs(p === "/" ? "/" : p) })),
  };
}

// ---------- templates ----------
function propertyPage(page) {
  const R = rootPrefix(page.output);
  const url = abs(page.path);
  page.navCurrent = null;
  const hero = page.hero;
  page.preloadHero = `<link rel="preload" as="image" type="image/webp" imagesrcset="${srcset(hero.img, hero.w, R)}" imagesizes="(max-width: 1424px) calc(100vw - 80px), 1325px" fetchpriority="high">`;

  const place = {
    "@type": page.schemaType,
    "@id": url + "#property",
    name: page.name,
    description: page.summary,
    url,
    image: [abs("/assets/img/" + page.seo.ogImage)],
    address: { "@type": "PostalAddress", streetAddress: page.address.street, addressLocality: page.address.locality, addressRegion: page.address.region, postalCode: page.address.postalCode, addressCountry: "PH" },
    amenityFeature: page.amenities.map((a) => ({ "@type": "LocationFeatureSpecification", name: a, value: true })),
  };
  if (page.units && page.schemaType === "ApartmentComplex") place.numberOfAccommodationUnits = page.units;
  page.jsonld = {
    "@context": "https://schema.org",
    "@graph": [
      orgNode(), websiteNode(),
      { "@type": "WebPage", "@id": url + "#webpage", url, name: page.seo.title, description: page.seo.description, isPartOf: { "@id": site.url + "/#website" }, about: { "@id": url + "#property" }, primaryImageOfPage: { "@type": "ImageObject", url: abs("/assets/img/" + page.seo.ogImage) }, breadcrumb: { "@id": url + "#breadcrumb" }, inLanguage: "en-PH" },
      place,
      breadcrumbNode(page),
    ],
  };

  const GW = page.galleryW;
  const gallery = page.gallery.map((g) => `<figure${g.wide ? ' class="is-wide"' : ""}>${img({ base: g.img, widths: GW, alt: g.alt, sizes: g.wide ? "(max-width: 1299px) calc(100vw - 80px), 1200px" : "(max-width: 809px) calc(100vw - 40px), (max-width: 1299px) 50vw, 590px", width: 1600, height: 900, R })}</figure>`).join("\n        ");
  const plans = page.plans.length ? `
    <section class="carousel wrap" data-carousel aria-labelledby="plans-title" aria-roledescription="carousel">
      <h2 class="visually-hidden" id="plans-title">${esc(page.plansTitle)}</h2>
      <div class="carousel__track" tabindex="0" aria-label="${esc(page.plansTitle)}, use arrow keys to browse">
        ${page.plans.map((p, i) => `<figure class="carousel__slide" aria-roledescription="slide" aria-label="${i + 1} of ${page.plans.length}">${img({ base: p.img, widths: GW, alt: p.alt, sizes: "(max-width: 1299px) calc(100vw - 80px), 1200px", width: 1600, height: 900, R })}</figure>`).join("\n        ")}
      </div>
      <div class="carousel__controls">
        <button class="carousel__btn" type="button" data-prev aria-label="Previous floor plan"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5 8 12l7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
        <span class="carousel__count" aria-live="polite"></span>
        <button class="carousel__btn" type="button" data-next aria-label="Next floor plan"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
      </div>
    </section>` : "";

  const body = `
<body>
${header(page, R)}
<main id="main">
  <article>
    <section class="intro wrap wrap--narrow" aria-labelledby="property-title">
      <span class="tag">${esc(page.status)}</span>
      <p class="eyebrow">${esc(page.type)}</p>
      <h1 class="intro__title" id="property-title">${esc(page.name)}</h1>
      <div class="intro__text">${page.intro.map((p) => `<p>${esc(p)}</p>`).join("\n        ")}</div>
      <p class="price-label">Price Range</p>
      <p class="price">${esc(page.price)}</p>
    </section>

    <div class="wrap wrap--wide">
      <figure class="hero">
        ${img({ base: hero.img, widths: hero.w, alt: hero.alt, sizes: "(max-width: 1424px) calc(100vw - 80px), 1325px", width: hero.width, height: hero.height, R, eager: true })}
        <figcaption class="hero__title" aria-hidden="true">${esc(page.name)}</figcaption>
      </figure>
    </div>

    <header class="tour wrap">
      <h2 class="tour__title">Let's take a tour</h2>
      <p class="tour__sub">Swipe to discover photos, details and features of the property.</p>
    </header>

    <section class="details wrap" aria-labelledby="details-title">
      <span class="tag">${esc(page.status)}</span>
      <h2 class="details__name" id="details-title">${esc(page.name)}</h2>
      <p class="price-label">Price Range</p>
      <p class="price">${esc(page.price)}</p>
      <p class="details__developer">${esc(page.developer)}</p>
      <p class="details__summary">${esc(page.summary)}</p>

      <div class="details__block">
        <h3 class="section-title">Location</h3>
        <p class="details__address">${esc(page.address.display)}</p>
      </div>
      <div class="details__block">
        <h3 class="section-title">${esc(page.amenitiesTitle)}</h3>
        <ul class="chips">${page.amenities.map((a) => `<li>${esc(a)}</li>`).join("")}</ul>
      </div>
      <div class="details__block">
        <h3 class="section-title">What's around your home?</h3>
        <ol class="nearby">${page.nearby.map((n) => `<li>${esc(n)}</li>`).join("")}</ol>
      </div>
    </section>

    <section class="wrap" aria-labelledby="gallery-title">
      <h2 class="visually-hidden" id="gallery-title">${esc(page.name)} photos</h2>
      <div class="gallery">
        ${gallery}
      </div>
    </section>
    ${plans}
  </article>

  <section class="cta" aria-labelledby="cta-title">
    <h2 class="cta__title" id="cta-title">${esc(page.ctaTitle)}</h2>
    <div class="wrap">
      <div class="cta__grid">
        <div class="values">
          <h2 class="values__title">Integrity Drives Actions</h2>
          <ul class="values__list">
            <li class="values__item"><span class="icon-box">${icon("phone")}</span><div><h3>Customer-centered Service</h3><p>Your goals are our priority. We customize our approach to ensure a smooth and satisfying real estate experience, tailored to meet your expectations.</p></div></li>
            <li class="values__item"><span class="icon-box">${icon("trophy")}</span><div><h3>Excellence</h3><p>Our team’s expertise ensures professionalism and reliability, making your real estate journey seamless, successful, and rewarding every step.</p></div></li>
            <li class="values__item"><span class="icon-box">${icon("handshake")}</span><div><h3>Integrity</h3><p>We believe in open, honest communication and keep your best interests at the heart of everything we do, fostering trust and respect in our interactions.</p></div></li>
          </ul>
        </div>
        <div class="contact-card" id="inquire">
          <div class="contact-card__inner">
            <div class="contact-card__head">
              <span class="contact-card__mark"><img src="${R}assets/img/site/house-mark-96.webp" width="45" height="45" alt="" loading="lazy"></span>
              <h2 class="contact-card__title" id="form-title">Get in touch</h2>
            </div>
            <form class="contact-form" action="${site.formEndpoint}" method="post" data-contact-form data-whatsapp="${site.whatsapp}" aria-labelledby="form-title">
              <label><span class="visually-hidden">First name</span><input type="text" name="first_name" placeholder="First Name" autocomplete="given-name" required></label>
              <label><span class="visually-hidden">Last name</span><input type="text" name="last_name" placeholder="Last Name" autocomplete="family-name"></label>
              <label><span class="visually-hidden">Contact number</span><input type="tel" name="contact_number" placeholder="Contact Number" autocomplete="tel" inputmode="tel" required></label>
              <label><span class="visually-hidden">Email</span><input type="email" name="email" placeholder="Email" autocomplete="email"></label>
              <label><span class="visually-hidden">Property</span><input type="text" name="property" placeholder="Property" value="${esc(page.name)}"></label>
              <label><span class="visually-hidden">Message</span><textarea name="message" placeholder="Type your message..."></textarea></label>
              <input class="hp" type="text" name="_honey" tabindex="-1" autocomplete="off" aria-hidden="true">
              <button class="contact-form__submit" type="submit">Submit Now</button>
              <p class="contact-form__status" role="status" aria-live="polite"></p>
            </form>
          </div>
        </div>
      </div>
    </div>
  </section>

  <section class="related" aria-labelledby="related-title">
    <div class="wrap wrap--wide">
      <h2 class="related__title" id="related-title">Related Properties</h2>
      <ul class="card-grid">
        ${page.related.map((s) => `<li>${card(s, R)}</li>`).join("\n        ")}
      </ul>
    </div>
  </section>
</main>
${footer(R)}`;
  return head(page, R) + body;
}

function locationPage(page) {
  const R = rootPrefix(page.output);
  const url = abs(page.path);
  page.navCurrent = null;
  const all = [page.featured, ...page.listings];
  page.jsonld = {
    "@context": "https://schema.org",
    "@graph": [
      orgNode(), websiteNode(),
      { "@type": "CollectionPage", "@id": url + "#webpage", url, name: page.seo.title, description: page.seo.description, isPartOf: { "@id": site.url + "/#website" }, about: { "@type": "Place", name: "Cebu, Philippines" }, primaryImageOfPage: { "@type": "ImageObject", url: abs("/assets/img/" + page.seo.ogImage) }, breadcrumb: { "@id": url + "#breadcrumb" }, mainEntity: { "@id": url + "#listings" }, inLanguage: "en-PH" },
      { "@type": "ItemList", "@id": url + "#listings", name: "Properties in Cebu", numberOfItems: all.length, itemListElement: all.map((s, i) => ({ "@type": "ListItem", position: i + 1, name: props[s].name, url: abs("/allproperties/" + s) })) },
      breadcrumbNode(page),
    ],
  };
  const f = props[page.featured];
  page.preloadHero = `<link rel="preload" as="image" type="image/webp" imagesrcset="${srcset(f.img, f.w, R)}" imagesizes="(max-width: 1424px) calc(100vw - 80px), 1325px" fetchpriority="high">`;
  const featuredImg = img({ base: f.img, widths: f.w, alt: f.alt, sizes: "(max-width: 1424px) calc(100vw - 80px), 1325px", width: 1600, height: 928, R, eager: true });
  const featured = card(page.featured, R, { feature: true, headingTag: "h3" }).replace(/<img[^>]*>/, featuredImg);

  const inv = page.invest;
  const why = page.why;
  const body = `
<body>
${header(page, R)}
<main id="main">
  <header class="loc-head wrap">
    <p class="loc-head__eyebrow">${esc(page.eyebrow)}</p>
    <h1>${esc(page.h1)}</h1>
  </header>

  <section class="loc-list wrap wrap--wide" aria-labelledby="listings-title">
    <h2 class="visually-hidden" id="listings-title">Properties for sale in Cebu</h2>
    ${featured}
    <ul class="card-grid">
      ${page.listings.map((s) => `<li>${card(s, R)}</li>`).join("\n      ")}
    </ul>
  </section>

  <section class="invest wrap wrap--wide" aria-labelledby="invest-title">
    <h2 class="section-title" id="invest-title">${esc(inv.title)}</h2>
    <h3>${esc(inv.question)}</h3>
    <ol>${inv.points.map(([t, d]) => `<li><strong>${esc(t)}</strong> – ${esc(d)}</li>`).join("")}</ol>
    <p class="invest__closing">${esc(inv.closing)}</p>
  </section>

  <section class="why" aria-labelledby="why-title">
    <div class="wrap wrap--wide">
      <div class="why__head">
        <p class="why__eyebrow">${esc(why.eyebrow)}</p>
        <h2 class="why__title" id="why-title">${esc(why.title)}</h2>
        <p class="why__lead">${esc(why.lead)}</p>
      </div>
      <ul class="why__grid">
        ${why.items.map(([ic, t, d]) => `<li><span class="icon-box">${icon(ic)}</span><h3>${esc(t)}</h3><p>${esc(d)}</p></li>`).join("\n        ")}
      </ul>
    </div>
  </section>
</main>
${footer(R)}`;
  return head(page, R) + body;
}

// ---------- run ----------
const pagesDir = join(SRC, "data/pages");
for (const file of readdirSync(pagesDir).filter((f) => f.endsWith(".json"))) {
  const page = read("data/pages/" + file);
  const html = page.template === "property" ? propertyPage(page) : locationPage(page);
  const out = join(ROOT, page.output);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, html);
  const t = page.seo.title.length, d = page.seo.description.length;
  console.log(`${page.output}  title ${t} chars${t > 65 ? " (long)" : ""}, description ${d} chars${d > 160 ? " (long)" : ""}`);
}
