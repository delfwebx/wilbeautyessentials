// Static site generator for WIL Beauty Essentials.
// Reads src/data/*.json, writes a complete static site to ./wil-beauty-essentials/
// Every link and asset path is relative, so the folder works from any subdirectory or domain.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'src');
const OUT = path.join(ROOT, process.env.OUT_DIR || 'wil-beauty-essentials');

const site = JSON.parse(fs.readFileSync(path.join(SRC, 'data/site.json'), 'utf8'));
const products = JSON.parse(fs.readFileSync(path.join(SRC, 'data/products.json'), 'utf8'));
const heroSlides = JSON.parse(fs.readFileSync(path.join(SRC, 'data/hero-slides.json'), 'utf8'));
// A "|" in a headline marks the preferred line break; labels use the plain text
heroSlides.forEach(sl => { sl.label = sl.headline.replace(/\s*\|\s*/g, ' '); });

// Load the shared card/icon helpers (same file the browser uses)
vm.runInThisContext(fs.readFileSync(path.join(SRC, 'assets/js/card.js'), 'utf8'));
const { icon, esc, money, card, picture } = globalThis.WIL;

// ---------- normalise data ----------
const catBySlug = Object.fromEntries(site.categories.map(c => [c.slug, c]));
const slugify = s => s.toLowerCase().replace(/&/g, 'and').replace(/[éè]/g, 'e').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
products.forEach((p, i) => {
  p.order = i;
  p.brandSlug = slugify(p.brand);
  p.categoryName = catBySlug[p.category].name;
  if (!p.images) {
    p.images = [{ file: `products/${p.slug}-{w}.webp`, widths: [400, 800], alt: `${p.name}, placeholder product illustration` }];
  }
  p.highlights = p.highlights || [];
  p.inside = p.inside || [];
  p.benefits = p.benefits || [];
});
const brands = [...new Map(products.map(p => [p.brandSlug, { slug: p.brandSlug, name: p.brand, demo: p.demo }])).values()];

// ---------- file helpers ----------
function rmrf(d) { fs.rmSync(d, { recursive: true, force: true }); }
function copyDir(a, b) {
  fs.mkdirSync(b, { recursive: true });
  for (const e of fs.readdirSync(a, { withFileTypes: true })) {
    const s = path.join(a, e.name), t = path.join(b, e.name);
    e.isDirectory() ? copyDir(s, t) : fs.copyFileSync(s, t);
  }
}
rmrf(OUT);
const pages = [];
function write(rel, html) {
  const file = path.join(OUT, rel.endsWith('.html') ? rel : path.join(rel, 'index.html'));
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
  pages.push(rel);
}

// ---------- layout ----------
const NAV = [
  { label: 'Home', href: '', key: 'home' },
  { label: 'Shop All', href: 'shop/', key: 'shop' },
  ...site.categories.map(c => ({ label: c.name, href: `category/${c.slug}/`, key: c.slug, types: [...new Set(products.filter(p => p.category === c.slug).map(p => p.type))] })),
  { label: 'Deals', href: 'deals/', key: 'deals', cls: 'nav__deals' }
];

function header(root, active) {
  const nav = NAV.map(n => {
    const cur = n.key === active ? ' aria-current="page"' : '';
    if (n.types && n.types.length) {
      return `<li class="nav__item has-menu"><a class="nav__link" href="${root}${n.href}"${cur}>${esc(n.label)}${icon('chevron', 'nav__caret')}</a>
        <ul class="nav__menu">
          <li><a href="${root}${n.href}">All ${esc(n.label)}</a></li>
          ${n.types.map(t => `<li><a href="${root}${n.href}?type=${encodeURIComponent(t)}">${esc(t)}</a></li>`).join('')}
        </ul></li>`;
    }
    return `<li class="nav__item"><a class="nav__link ${n.cls || ''}" href="${root}${n.href}"${cur}>${esc(n.label)}</a></li>`;
  }).join('');
  return `
<a class="skip-link" href="#main">Skip to content</a>
<div class="announce"><p>${icon('sparkle')}${esc(site.announcement)}</p></div>
<header class="site-header">
  <div class="container header__row">
    <button type="button" class="icon-btn header__menu-btn" aria-label="Open menu" aria-controls="site-nav" aria-expanded="false" data-menu-toggle>${icon('menu')}</button>
    <a class="logo" href="${root}" aria-label="${esc(site.name)}, home">
      <img src="${root}assets/img/brand/logo-440.webp" srcset="${root}assets/img/brand/logo-220.webp 220w, ${root}assets/img/brand/logo-440.webp 440w" sizes="240px" width="240" height="65" alt="${esc(site.name)}: ${esc(site.tagline)}">
    </a>
    <form class="search" action="${root}search/" method="get" role="search">
      <label class="visually-hidden" for="q">Search products</label>
      ${icon('search', 'search__icon')}
      <input id="q" name="q" type="search" placeholder="Search for skincare, makeup, haircare and more..." autocomplete="off">
      <button class="visually-hidden" type="submit">Search</button>
    </form>
    <nav class="header__actions" aria-label="Account">
      <a class="action" href="${root}account/">${icon('user')}<span>Sign In</span></a>
      <a class="action" href="${root}wishlist/">${icon('heart')}<span>Wishlist</span><b class="count" data-wish-count hidden>0</b></a>
      <a class="action" href="${root}cart/" data-cart-open>${icon('bag')}<span>Cart</span><b class="count" data-cart-count hidden>0</b></a>
    </nav>
  </div>
  <nav class="nav" id="site-nav" aria-label="Main">
    <div class="container">
      <div class="nav__mobile-head">
        <img src="${root}assets/img/brand/logo-220.webp" width="160" height="43" alt="">
        <button type="button" class="icon-btn" aria-label="Close menu" data-menu-close>${icon('close')}</button>
      </div>
      <ul class="nav__list">${nav}</ul>
    </div>
  </nav>
</header>`;
}

function footer(root) {
  return `
<section class="newsletter" aria-labelledby="nl-title">
  <div class="container newsletter__inner">
    <div>
      <h2 id="nl-title" class="display">Join the Glow List</h2>
      <p>New arrivals, restocks and beauty edits, straight to your inbox.</p>
    </div>
    <form class="newsletter__form" data-newsletter novalidate>
      <label class="visually-hidden" for="nl-email">Email address</label>
      <input id="nl-email" type="email" name="email" placeholder="Your email address" autocomplete="email" required>
      <button class="btn" type="submit">Subscribe</button>
      <p class="form-note" role="status" aria-live="polite"></p>
    </form>
  </div>
</section>
<footer class="site-footer">
  <div class="container footer__grid">
    <div class="footer__brand">
      <img src="${root}assets/img/brand/logo-440.webp" width="200" height="54" alt="${esc(site.name)}" loading="lazy">
      <p>Curated beauty essentials from UAE and international manufacturers and wholesalers, for every routine.</p>
    </div>
    <div>
      <h2 class="footer__title">Shop</h2>
      <ul>
        <li><a href="${root}shop/">Shop All</a></li>
        ${site.categories.map(c => `<li><a href="${root}category/${c.slug}/">${esc(c.name)}</a></li>`).join('')}
        <li><a href="${root}deals/">Deals</a></li>
      </ul>
    </div>
    <div>
      <h2 class="footer__title">Customer Care</h2>
      <ul>
        <li><a href="${root}contact/">Contact Us</a></li>
        <li><a href="${root}delivery-returns/">Delivery &amp; Returns</a></li>
        <li><a href="${root}faq/">FAQs</a></li>
        <li><a href="${root}account/">My Account</a></li>
        <li><a href="${root}wishlist/">Wishlist</a></li>
      </ul>
    </div>
    <div>
      <h2 class="footer__title">About</h2>
      <ul>
        <li><a href="${root}about/">Our Story</a></li>
        <li><a href="${root}brands/ujooba/">Ujooba</a></li>
        <li><a href="${root}privacy-policy/">Privacy Policy</a></li>
        <li><a href="${root}terms/">Terms &amp; Conditions</a></li>
      </ul>
    </div>
  </div>
  <div class="container footer__bottom">
    <p>&copy; ${new Date().getFullYear()} ${esc(site.name)}. All prices in AED.</p>
    <p class="footer__demo">Prototype store: checkout is a demo, no payments are taken and no orders are dispatched.</p>
  </div>
</footer>
<div class="drawer" id="cart-drawer" hidden>
  <div class="drawer__scrim" data-drawer-close></div>
  <aside class="drawer__panel" role="dialog" aria-modal="true" aria-labelledby="drawer-title" tabindex="-1">
    <div class="drawer__head">
      <h2 id="drawer-title" class="display">Your Cart</h2>
      <button type="button" class="icon-btn" aria-label="Close cart" data-drawer-close>${icon('close')}</button>
    </div>
    <div class="drawer__body" data-drawer-items></div>
    <div class="drawer__foot" data-drawer-foot></div>
  </aside>
</div>
<div class="toast" role="status" aria-live="polite" data-toast></div>`;
}

function layout({ path: rel, title, description, active, body, bodyClass = '', ogImage, jsonld, noindex, rootOverride }) {
  const depth = rel.endsWith('.html') ? 0 : rel.split('/').filter(Boolean).length;
  const root = rootOverride || '../'.repeat(depth) || './';
  const canonical = site.baseUrl + (rel.endsWith('.html') ? '' : rel);
  const fullTitle = title ? `${title} | ${site.name}` : `${site.name} | ${site.tagline}`;
  const og = ogImage ? site.baseUrl + ogImage : site.baseUrl + 'assets/img/brand/og-image.jpg';
  return `<!DOCTYPE html>
<html lang="en" data-root="${root}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(description)}">
${noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${canonical}">`}
<meta name="theme-color" content="#fbf2ee">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(site.name)}">
<meta property="og:title" content="${esc(fullTitle)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${og}">
<meta property="og:locale" content="en_AE">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/png" href="${root}assets/img/brand/favicon-64.png">
<link rel="apple-touch-icon" href="${root}assets/img/brand/apple-touch-icon.png">
<link rel="preload" href="${root}assets/fonts/cormorant-garamond-latin-600-italic.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${root}assets/fonts/inter-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${root}assets/css/styles.css?v=${BUILD}">
${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld)}</script>` : ''}
</head>
<body class="${bodyClass}">
${header(root, active)}
<main id="main" tabindex="-1">
${body(root)}
</main>
${footer(root)}
<script src="${root}assets/js/card.js?v=${BUILD}"></script>
<script src="${root}assets/js/catalog.js?v=${BUILD}"></script>
<script src="${root}assets/js/app.js?v=${BUILD}"></script>
</body>
</html>
`;
}
const BUILD = Date.now().toString(36);

const crumbs = (root, items) => `<nav class="breadcrumb" aria-label="Breadcrumb"><ol>
  <li><a href="${root}">Home</a></li>
  ${items.map((it, i) => i === items.length - 1 ? `<li aria-current="page">${esc(it.label)}</li>` : `<li><a href="${root}${it.href}">${esc(it.label)}</a></li>`).join('')}
</ol></nav>`;

const grid = (root, list, cls = '') => `<div class="grid ${cls}">${list.map(p => card(p, root)).join('')}</div>`;
const catImg = (root, c, eager) => `<img src="${root}assets/img/categories/${c.image}-400.webp" srcset="${root}assets/img/categories/${c.image}-400.webp 400w, ${root}assets/img/categories/${c.image}-800.webp 800w" sizes="(max-width: 640px) 45vw, 200px" width="400" height="400" alt=""${eager ? '' : ' loading="lazy"'} decoding="async">`;

// ---------- home ----------
const bestsellers = products.filter(p => p.bestseller || p.featured).slice(0, 10);
const newest = [...products].sort((a, b) => b.added.localeCompare(a.added)).slice(0, 5);
const deals = products.filter(p => p.compareAt && p.compareAt > p.price);
const ujooba = products.filter(p => p.brand === 'Ujooba');

write('', layout({
  path: '', active: 'home',
  description: 'WIL Beauty Essentials: curated skincare, makeup, bath and body, haircare, fragrance and beauty tools, delivered across the UAE. Prices in AED.',
  jsonld: { '@context': 'https://schema.org', '@type': 'Store', name: site.name, slogan: site.tagline, url: site.baseUrl, currenciesAccepted: 'AED', areaServed: 'AE' },
  body: root => `
<section class="hero" aria-roledescription="carousel" aria-label="Featured" data-hero data-interval="8000">
  <h1 class="visually-hidden">${esc(site.name)}: ${esc(site.tagline)}</h1>
  <div class="hero__track" aria-live="off" data-hero-track>
    ${heroSlides.map((sl, i) => `
    <div class="hero__slide${i === 0 ? ' is-active' : ''}" role="group" aria-roledescription="slide" aria-label="${i + 1} of ${heroSlides.length}: ${esc(sl.label)}" id="hero-slide-${i + 1}"${i === 0 ? '' : ' aria-hidden="true" inert'} style="background:${sl.background}" data-slide>
      <div class="hero__media">
        <img class="hero__scene" src="${root}assets/img/${sl.image.file}" width="${sl.image.width}" height="${sl.image.height}" alt="${esc(sl.imageAlt)}" style="object-position:${sl.image.position}"${i === 0 ? ' fetchpriority="high"' : ''} decoding="async">
        ${(() => {
          const fp = sl.feature && products.find(x => x.slug === sl.feature);
          if (!fp) return '';
          return `<a class="hero__feature" href="${root}product/${fp.slug}/"${i === 0 ? '' : ' tabindex="-1"'}>
          <img src="${root}assets/img/${fp.images[0].file.replace('{w}', fp.images[0].widths[0])}" alt="" width="96" height="96" loading="lazy">
          <span><small>Featured</small><b>${esc(fp.name)}</b><em>${money(fp.price)}</em></span>
        </a>`;
        })()}
      </div>
      <div class="container hero__inner">
        <div class="hero__copy">
          <p class="eyebrow">${esc(sl.eyebrow)}</p>
          <h2 class="display hero__title">${sl.headline.split('|').map(t => esc(t.trim())).join(' <br>')}</h2>
          <img class="hero__swoosh" src="${root}assets/img/hero/pink-swoosh.svg" alt="" width="900" height="220" aria-hidden="true">
          <p class="hero__text">${esc(sl.description)}</p>
          <div class="hero__ctas">
            <a class="btn" href="${root}${sl.href}"${i === 0 ? '' : ' tabindex="-1"'}>${esc(sl.ctaLabel)} ${icon('arrow')}</a>
          </div>
        </div>
      </div>
    </div>`).join('')}
  </div>
  <div class="hero__controls">
    <button type="button" class="hero__arrow" data-hero-prev aria-label="Previous slide" aria-controls="${heroSlides.map((_, i) => 'hero-slide-' + (i + 1)).join(' ')}">${icon('chevronLeft')}</button>
    <div class="hero__dots" role="group" aria-label="Choose a slide">
      ${heroSlides.map((sl, i) => `<button type="button" class="hero__dot" data-hero-dot="${i}" aria-label="Slide ${i + 1}: ${esc(sl.label)}"${i === 0 ? ' aria-current="true"' : ''} aria-controls="hero-slide-${i + 1}"></button>`).join('')}
    </div>
    <button type="button" class="hero__arrow" data-hero-next aria-label="Next slide" aria-controls="${heroSlides.map((_, i) => 'hero-slide-' + (i + 1)).join(' ')}">${icon('chevronRight')}</button>
    <button type="button" class="hero__pause" data-hero-pause aria-label="Pause slideshow" aria-pressed="false">${icon('pause', 'i-pause')}${icon('play', 'i-play')}</button>
  </div>
</section>

<section class="trust" aria-label="Why shop with us">
  <div class="container trust__grid">
    ${site.trust.map(t => `<div class="trust__item">${icon(t.icon)}<div><p class="trust__title">${esc(t.title)}</p><p class="trust__text">${esc(t.text)}</p></div></div>`).join('')}
  </div>
</section>

<section class="section" aria-labelledby="cat-title">
  <div class="container">
    <div class="section__head">
      <h2 id="cat-title" class="display">Shop by Category</h2>
      <a class="link-arrow" href="${root}shop/">View All Categories ${icon('arrow')}</a>
    </div>
    <ul class="cats">
      ${site.categories.map(c => `<li><a class="cat" href="${root}category/${c.slug}/">${catImg(root, c)}<span>${esc(c.name)}</span></a></li>`).join('')}
    </ul>
  </div>
</section>

<section class="section section--tight" aria-labelledby="ujooba-title">
  <div class="container">
    <div class="feature">
      <div class="feature__copy">
        <p class="feature__brand">Ujooba</p>
        <h2 id="ujooba-title" class="display">Beauty Collection</h2>
        <p class="feature__lead">Complete beauty care sets for brighter, smoother-looking skin.</p>
        <ul class="ticks">
          <li>${icon('check')}Cleansing</li><li>${icon('check')}Brightening care</li><li>${icon('check')}Hydration</li>
        </ul>
        <a class="btn" href="${root}brands/ujooba/">Shop Ujooba ${icon('arrow')}</a>
      </div>
      <div class="feature__media">
        ${ujooba.map((p, i) => `<a href="${root}product/${p.slug}/" class="feature__shot feature__shot--${i + 1}">${picture(p.images[0], root, '(max-width: 900px) 45vw, 300px', { alt: p.name })}<span>${esc(p.name.replace('Ujooba ', ''))}<b>${money(p.price)}</b></span></a>`).join('')}
      </div>
    </div>
  </div>
</section>

<section class="section" aria-labelledby="best-title">
  <div class="container">
    <div class="section__head">
      <div><h2 id="best-title" class="display">Bestsellers</h2><p class="section__sub">Customer favourites and our featured picks.</p></div>
      <a class="link-arrow" href="${root}shop/">View All ${icon('arrow')}</a>
    </div>
    ${grid(root, bestsellers, 'grid--5 grid--scroll')}
  </div>
</section>

<section class="section section--blush" aria-labelledby="edit-title">
  <div class="container promo">
    <div class="promo__media">
      <img src="${root}assets/img/brand/glow-collection-800.webp" srcset="${root}assets/img/brand/glow-collection-800.webp 800w, ${root}assets/img/brand/glow-collection-1600.webp 1600w" sizes="(max-width: 900px) 100vw, 55vw" width="1600" height="800" alt="WIL Beauty Essentials glow collection: cream, serum, perfume and brush" loading="lazy">
    </div>
    <div class="promo__copy">
      <p class="eyebrow">The Glow Edit</p>
      <h2 id="edit-title" class="display">Quality in Every Glow</h2>
      <p>Skincare, fragrance and beauty tools chosen to work together. Build a routine that feels like a treat, every day.</p>
      <div class="hero__ctas">
        <a class="btn" href="${root}category/skincare/">Shop Skincare</a>
        <a class="btn btn--ghost" href="${root}category/fragrance/">Shop Fragrance</a>
      </div>
    </div>
  </div>
</section>

<section class="section" aria-labelledby="new-title">
  <div class="container">
    <div class="section__head">
      <div><h2 id="new-title" class="display">New Arrivals</h2><p class="section__sub">Just landed on our shelves.</p></div>
      <a class="link-arrow" href="${root}shop/?sort=newest">Shop New ${icon('arrow')}</a>
    </div>
    ${grid(root, newest, 'grid--5 grid--scroll')}
  </div>
</section>

<section class="section section--tight" aria-labelledby="deal-title">
  <div class="container">
    <div class="deals-band">
      <div class="deals-band__copy">
        <p class="eyebrow">Limited time</p>
        <h2 id="deal-title" class="display">Deals of the Week</h2>
        <p>Selected favourites at special prices while stocks last.</p>
        <a class="btn" href="${root}deals/">Shop Deals ${icon('arrow')}</a>
      </div>
      <div class="deals-band__list">${deals.slice(0, 3).map(p => card(p, root)).join('')}</div>
    </div>
  </div>
</section>

<section class="section" aria-labelledby="brand-title">
  <div class="container">
    <div class="section__head">
      <div><h2 id="brand-title" class="display">Featured Brands</h2><p class="section__sub">From UAE and international manufacturers and wholesalers.</p></div>
    </div>
    <ul class="brands">
      ${brands.map(b => `<li><a class="brand-tile" href="${root}brands/${b.slug}/"><span class="brand-tile__name">${esc(b.name)}</span><span class="brand-tile__meta">${b.demo ? 'Demo brand' : 'Shop the range'}</span></a></li>`).join('')}
    </ul>
  </div>
</section>

<section class="section section--cream" aria-labelledby="promise-title">
  <div class="container promise">
    <img class="promise__emblem" src="${root}assets/img/brand/emblem-240.webp" width="240" height="123" alt="" loading="lazy">
    <h2 id="promise-title" class="display">The WIL Promise</h2>
    <div class="promise__grid">
      <div>${icon('shield')}<h3>Carefully sourced</h3><p>We work with UAE and international manufacturers and wholesalers we trust.</p></div>
      <div>${icon('leaf')}<h3>Honest product info</h3><p>Descriptions come from the brand or seller, and we flag anything still to be confirmed.</p></div>
      <div>${icon('gift')}<h3>Made for gifting</h3><p>Beauty sets and edits that make thoughtful gifts for every occasion.</p></div>
    </div>
  </div>
</section>`
}));

// ---------- listing pages ----------
function listingPage({ rel, active, title, h1, blurb, list, crumbsList, banner, description, showCategory }) {
  const types = [...new Set(list.map(p => p.type))].sort();
  const brandsL = [...new Set(list.map(p => p.brand))].sort();
  const skins = [...new Set(list.flatMap(p => p.skinTypes || []))].sort();
  const cats = showCategory ? site.categories.filter(c => list.some(p => p.category === c.slug)) : [];
  const maxP = Math.ceil(Math.max(...list.map(p => p.price)) / 10) * 10;
  const group = (key, label, opts, fmt = o => o) => opts.length < 2 ? '' : `
    <fieldset class="filter" data-filter="${key}">
      <legend>${label}</legend>
      ${opts.map(o => `<label class="check"><input type="checkbox" value="${esc(o)}"><span>${esc(fmt(o))}</span><em data-count></em></label>`).join('')}
    </fieldset>`;
  write(rel, layout({
    path: rel, active, title, description,
    body: root => `
<section class="page-banner">
  <div class="container page-banner__inner">
    <div>
      ${crumbsList(root)}
      <h1 class="display">${esc(h1)}</h1>
      <p>${esc(blurb)}</p>
    </div>
    ${banner ? `<div class="page-banner__img">${banner(root)}</div>` : ''}
  </div>
</section>
<section class="section section--listing">
  <div class="container listing" data-listing data-price-max="${maxP}">
    <button type="button" class="btn btn--ghost btn--small filters-toggle" aria-controls="filters" aria-expanded="false" data-filters-toggle>${icon('filter')}Filters</button>
    <aside class="filters" id="filters" aria-label="Product filters">
      <div class="filters__head"><h2>Filters</h2><button type="button" class="link-btn" data-clear>Clear all</button></div>
      ${group('category', 'Categories', cats.map(c => c.slug), s => catBySlug[s].name)}
      ${group('type', 'Product type', types)}
      ${group('brand', 'Brand', brandsL)}
      ${group('skin', 'Skin type', skins)}
      <fieldset class="filter">
        <legend>Price (AED)</legend>
        <div class="price-range">
          <label><span class="visually-hidden">Minimum price</span><input type="number" min="0" max="${maxP}" step="1" placeholder="0" data-min inputmode="numeric"></label>
          <span aria-hidden="true">to</span>
          <label><span class="visually-hidden">Maximum price</span><input type="number" min="0" max="${maxP}" step="1" placeholder="${maxP}" data-max inputmode="numeric"></label>
        </div>
      </fieldset>
      <fieldset class="filter" data-filter="stock">
        <legend>Availability</legend>
        <label class="check"><input type="checkbox" value="in"><span>In stock</span><em data-count></em></label>
        <label class="check"><input type="checkbox" value="out"><span>Out of stock</span><em data-count></em></label>
      </fieldset>
      <button type="button" class="btn btn--block filters__done" data-filters-done>Show results</button>
    </aside>
    <div class="listing__main">
      <div class="listing__bar">
        <p class="listing__count" role="status" aria-live="polite"><span data-result-count>${list.length}</span> products</p>
        <label class="sort">Sort by:
          <select data-sort>
            <option value="featured">Best selling</option>
            <option value="newest">Newest</option>
            <option value="price-asc">Price: low to high</option>
            <option value="price-desc">Price: high to low</option>
            <option value="name">Name: A to Z</option>
          </select>
        </label>
      </div>
      <div class="active-filters" data-active-filters></div>
      ${grid(root, list, 'grid--listing')}
      <div class="empty" data-empty hidden>
        <p>No products match these filters.</p>
        <button type="button" class="btn btn--ghost" data-clear>Clear filters</button>
      </div>
    </div>
  </div>
</section>`
  }));
}

listingPage({
  rel: 'shop/', active: 'shop', title: 'Shop All Beauty Essentials', h1: 'Shop All',
  blurb: 'Every product in one place. Filter by category, brand, skin type and price.',
  description: 'Shop all beauty essentials at WIL Beauty Essentials: skincare, makeup, bath and body, haircare, fragrance and beauty tools in the UAE.',
  list: products, showCategory: true,
  crumbsList: root => crumbs(root, [{ label: 'Shop All' }])
});
for (const c of site.categories) {
  listingPage({
    rel: `category/${c.slug}/`, active: c.slug, title: `${c.name}`, h1: c.name, blurb: c.blurb,
    description: `Shop ${c.name.toLowerCase()} at WIL Beauty Essentials. ${c.blurb} Delivered across the UAE, prices in AED.`,
    list: products.filter(p => p.category === c.slug),
    crumbsList: root => crumbs(root, [{ label: 'Shop All', href: 'shop/' }, { label: c.name }]),
    banner: root => catImg(root, c, true)
  });
}
listingPage({
  rel: 'deals/', active: 'deals', title: 'Deals', h1: 'Deals',
  blurb: 'Special prices on selected favourites, while stocks last.',
  description: 'Beauty deals at WIL Beauty Essentials: special prices on skincare, makeup, haircare and more in the UAE.',
  list: deals, showCategory: true,
  crumbsList: root => crumbs(root, [{ label: 'Deals' }])
});
for (const b of brands) {
  const list = products.filter(p => p.brandSlug === b.slug);
  listingPage({
    rel: `brands/${b.slug}/`, active: '', title: b.name, h1: b.name === 'Ujooba' ? 'Ujooba Beauty Collection' : b.name,
    blurb: b.name === 'Ujooba' ? 'Beauty care sets for brighter, clearer and smoother-looking skin.' : 'Demo brand used to preview the store layout. Products will be replaced before launch.',
    description: `Shop ${b.name} at WIL Beauty Essentials, delivered across the UAE.`,
    list, showCategory: true,
    crumbsList: root => crumbs(root, [{ label: 'Brands', href: 'shop/' }, { label: b.name }]),
    banner: b.name === 'Ujooba' ? root => picture(ujooba[1].images[0], root, '320px', { alt: '', eager: true }) : null
  });
}

// ---------- product pages ----------
const TBC = 'To be confirmed by the seller. Until then, please follow the directions printed on the pack.';
for (const p of products) {
  const rel = `product/${p.slug}/`;
  const sale = p.compareAt && p.compareAt > p.price;
  const recs = [...products.filter(x => x.slug !== p.slug && x.category === p.category), ...products.filter(x => x.slug !== p.slug && x.category !== p.category && (x.featured || x.bestseller))].slice(0, 5);
  const tabs = [
    ['description', 'Description', `<p>${esc(p.description)}</p>${p.demo ? '<p class="note">This is a demo product with a placeholder image. It is shown to preview the store and is not for sale.</p>' : ''}`],
    ['inside', "What's Inside", p.inside.length ? `<ul class="list-check">${p.inside.map(i => `<li>${icon('check')}${esc(i)}</li>`).join('')}</ul>` : `<p>${p.demo ? 'Single product.' : TBC}</p>`],
    ['benefits', 'Key Benefits', p.benefits.length ? `<ul class="list-check">${p.benefits.map(i => `<li>${icon('check')}${esc(i)}</li>`).join('')}</ul><p class="note">Benefit statements are provided by the brand or seller. They are not medical claims and results vary from person to person.</p>` : `<p>${p.demo ? 'Placeholder content for a demo product.' : TBC}</p>`],
    ['how', 'How to Use', `<p>${esc(p.howTo || (p.demo ? 'Placeholder content for a demo product.' : TBC))}</p><p class="note">Patch test before first use. Avoid contact with eyes. Stop use if irritation occurs. Keep out of reach of children.</p>`],
    ['ingredients', 'Ingredients', `<p>${esc(p.ingredients || (p.demo ? 'Placeholder content for a demo product.' : 'Full ingredient list to be confirmed by the seller. Please check the pack before use, especially if you have allergies or sensitive skin.'))}</p>`],
    ['delivery', 'Delivery & Returns', `<p>We deliver across all seven emirates. Delivery is AED ${site.deliveryFee} per order, free on orders over AED ${site.freeDeliveryThreshold}. Delivery times and the returns policy will be confirmed before launch; see <a href="${'{root}'}delivery-returns/">Delivery &amp; Returns</a>.</p>`]
  ];
  write(rel, layout({
    path: rel, active: p.category, title: p.name,
    description: `${p.name} by ${p.brand}, ${money(p.price)}. ${p.short} Shop at WIL Beauty Essentials, UAE delivery.`,
    ogImage: 'assets/img/' + p.images[0].file.replace('{w}', p.images[0].widths.at(-1)),
    jsonld: {
      '@context': 'https://schema.org', '@type': 'Product', name: p.name, brand: { '@type': 'Brand', name: p.brand },
      description: p.description, image: site.baseUrl + 'assets/img/' + p.images[0].file.replace('{w}', p.images[0].widths.at(-1)), sku: p.slug,
      offers: { '@type': 'Offer', priceCurrency: 'AED', price: p.price.toFixed(2), availability: p.inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock', url: site.baseUrl + rel }
    },
    body: root => `
<div class="container">
  ${crumbs(root, [{ label: p.categoryName, href: `category/${p.category}/` }, ...(p.brand === 'Ujooba' ? [{ label: 'Ujooba', href: 'brands/ujooba/' }] : []), { label: p.name }])}
</div>
<section class="pdp container" data-product="${esc(p.slug)}">
  <div class="gallery">
    <div class="gallery__main">
      ${picture(p.images[0], root, '(max-width: 900px) 100vw, 560px', { eager: true, cls: 'gallery__img', w: 960, h: 960 })}
      ${p.demo ? '<span class="badge badge--demo gallery__badge">Demo product</span>' : ''}
    </div>
    ${p.images.length > 1 ? `<div class="gallery__thumbs" role="group" aria-label="Product images">
      ${p.images.map((im, i) => `<button type="button" class="thumb${i === 0 ? ' is-active' : ''}" aria-label="Show image ${i + 1} of ${p.images.length}" aria-pressed="${i === 0}" data-full="${root}assets/img/${im.file.replace('{w}', im.widths.at(-1))}" data-srcset="${esc(globalThis.WIL.srcset(im, root))}" data-alt="${esc(im.alt)}">${picture(im, root, '90px', { alt: '' })}</button>`).join('')}
    </div>` : ''}
  </div>
  <div class="pdp__info">
    <a class="pdp__brand" href="${root}brands/${p.brandSlug}/">${esc(p.brand)}</a>
    <h1 class="display pdp__title">${esc(p.name)}</h1>
    <p class="pdp__short">${esc(p.short)}</p>
    <p class="pdp__price"><span class="price">${money(p.price)}</span>${sale ? ` <s class="price--was">${money(p.compareAt)}</s><span class="badge badge--sale">Save ${Math.round((1 - p.price / p.compareAt) * 100)}%</span>` : ''}</p>
    <p class="pdp__stock ${p.inStock ? 'is-in' : 'is-out'}">${p.inStock ? icon('check') + 'In stock' : 'Out of stock'}</p>
    ${p.highlights.length ? `<ul class="pdp__highlights">${p.highlights.map((h, i) => `<li>${icon(['sparkle', 'leaf', 'heart'][i % 3])}${esc(h)}</li>`).join('')}</ul>` : ''}
    <div class="pdp__buy">
      <div class="qty" data-qty>
        <span class="qty__label" id="qty-label">Quantity</span>
        <div class="qty__ctrl">
          <button type="button" aria-label="Decrease quantity" data-step="-1">${icon('minus')}</button>
          <input type="number" value="1" min="1" max="20" aria-labelledby="qty-label" inputmode="numeric">
          <button type="button" aria-label="Increase quantity" data-step="1">${icon('plus')}</button>
        </div>
      </div>
      <button type="button" class="btn btn--block btn--lg" data-add="${esc(p.slug)}" data-add-qty${p.inStock ? '' : ' disabled'}>${p.inStock ? `Add to Cart ${icon('arrow')}` : 'Out of stock'}</button>
      <button type="button" class="btn btn--ghost btn--block" data-wish="${esc(p.slug)}" aria-pressed="false">${icon('heart')}<span data-wish-label>Add to Wishlist</span></button>
    </div>
    <ul class="pdp__assure">
      <li>${icon('truck')}Free UAE delivery over AED ${site.freeDeliveryThreshold}</li>
      <li>${icon('shield')}${p.demo ? 'Demo listing, not for sale' : 'Sourced from trusted suppliers'}</li>
    </ul>
  </div>
</section>
<section class="container tabs" data-tabs>
  <div class="tabs__list" role="tablist" aria-label="Product information">
    ${tabs.map(([id, label], i) => `<button type="button" role="tab" id="tab-${id}" aria-controls="panel-${id}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${esc(label)}</button>`).join('')}
  </div>
  ${tabs.map(([id, label, html], i) => `<div class="tabs__panel" role="tabpanel" id="panel-${id}" aria-labelledby="tab-${id}" tabindex="0"${i === 0 ? '' : ' hidden'}><h2 class="visually-hidden">${esc(label)}</h2>${html.replaceAll('{root}', root)}</div>`).join('')}
</section>
<section class="section" aria-labelledby="rec-title">
  <div class="container">
    <div class="section__head"><h2 id="rec-title" class="display">You May Also Like</h2></div>
    ${grid(root, recs, 'grid--5 grid--scroll')}
  </div>
</section>`
  }));
}

// ---------- utility pages ----------
const simple = (rel, title, description, inner, opts = {}) => write(rel, layout({
  path: rel, title, description, active: '', noindex: opts.noindex,
  body: root => `<div class="container">${crumbs(root, [{ label: title }])}</div>
<section class="container page ${opts.cls || ''}">
  <h1 class="display page__title">${esc(opts.h1 || title)}</h1>
  ${typeof inner === 'function' ? inner(root) : inner}
</section>`
}));

simple('cart/', 'Your Cart', 'Review the items in your WIL Beauty Essentials cart.', root => `
<div class="cart" data-cart-page>
  <div class="cart__items" data-cart-items></div>
  <aside class="summary" data-cart-summary aria-label="Order summary"></aside>
</div>`, { noindex: true, cls: 'page--wide' });

simple('wishlist/', 'Wishlist', 'Your saved beauty favourites.', root => `
<p class="page__lead">Products you have saved on this device.</p>
<div class="grid grid--listing" data-wishlist-grid></div>
<div class="empty" data-wishlist-empty hidden><p>Your wishlist is empty. Tap the heart on any product to save it here.</p><a class="btn" href="${root}shop/">Start Shopping</a></div>`, { noindex: true, cls: 'page--wide' });

simple('search/', 'Search', 'Search WIL Beauty Essentials products by name, brand or category.', root => `
<form class="search search--page" action="./" method="get" role="search">
  <label class="visually-hidden" for="q2">Search products</label>
  ${icon('search', 'search__icon')}
  <input id="q2" name="q" type="search" placeholder="Search products, brands or categories">
  <button class="btn btn--small" type="submit">Search</button>
</form>
<p class="page__lead" data-search-summary role="status" aria-live="polite"></p>
<div class="grid grid--listing" data-search-grid></div>
<div class="empty" data-search-empty hidden><p>Try another word, or browse a category:</p>
<ul class="chips">${site.categories.map(c => `<li><a class="chip" href="${root}category/${c.slug}/">${esc(c.name)}</a></li>`).join('')}</ul></div>`, { noindex: true, cls: 'page--wide' });

simple('checkout/', 'Checkout', 'Secure checkout for WIL Beauty Essentials.', root => `
<div class="demo-banner" role="note">${icon('shield')}<p><strong>Demo checkout.</strong> No payment is taken and no order is sent. A real payment provider will be connected before launch.</p></div>
<div class="checkout" data-checkout>
  <div class="checkout__main">
    <ol class="steps" aria-label="Checkout progress">
      <li class="is-current" data-step-ind="1"><span>1</span>Shipping</li>
      <li data-step-ind="2"><span>2</span>Payment</li>
      <li data-step-ind="3"><span>3</span>Review</li>
    </ol>
    <form class="checkout__form" novalidate data-checkout-form>
      <fieldset class="step" data-step="1">
        <legend class="step__title">Shipping Information</legend>
        <div class="fields">
          <div class="field field--full"><label for="f-name">Full name <abbr title="required">*</abbr></label><input id="f-name" name="name" autocomplete="name" required></div>
          <div class="field"><label for="f-mobile">Mobile number <abbr title="required">*</abbr></label>
            <div class="phone"><span class="phone__cc" aria-hidden="true">+971</span><input id="f-mobile" name="mobile" type="tel" inputmode="tel" autocomplete="tel-national" placeholder="50 123 4567" required pattern="^0?5[0-9]\\s?[0-9]{3}\\s?[0-9]{4}$" aria-describedby="f-mobile-hint"></div>
            <small id="f-mobile-hint">UAE mobile, for example 50 123 4567</small></div>
          <div class="field"><label for="f-email">Email address <abbr title="required">*</abbr></label><input id="f-email" name="email" type="email" autocomplete="email" required></div>
          <div class="field"><label for="f-emirate">Emirate <abbr title="required">*</abbr></label>
            <select id="f-emirate" name="emirate" required><option value="">Select emirate</option>${site.emirates.map(e => `<option>${esc(e)}</option>`).join('')}</select></div>
          <div class="field"><label for="f-area">Area / community <abbr title="required">*</abbr></label><input id="f-area" name="area" autocomplete="address-level2" required placeholder="e.g. Silicon Oasis"></div>
          <div class="field field--full"><label for="f-address">Building, street and apartment <abbr title="required">*</abbr></label><input id="f-address" name="address" autocomplete="street-address" required placeholder="Building name, street, apartment or villa number"></div>
          <div class="field field--full"><label for="f-notes">Delivery notes <span class="optional">(optional)</span></label><textarea id="f-notes" name="notes" rows="2" placeholder="Landmark, preferred delivery time"></textarea></div>
          <label class="check field--full"><input type="checkbox" name="save" checked><span>Save these details on this device for next time</span></label>
        </div>
        <button type="button" class="btn btn--lg btn--block" data-next="2">Continue to Payment ${icon('arrow')}</button>
      </fieldset>
      <fieldset class="step" data-step="2" hidden>
        <legend class="step__title">Payment Method</legend>
        <div class="pay-options">
          <label class="pay"><input type="radio" name="payment" value="cod" checked><span><strong>Cash on delivery</strong><small>Pay in cash or by card to the courier on delivery.</small></span></label>
          <label class="pay is-disabled"><input type="radio" name="payment" value="card" disabled><span><strong>Credit or debit card</strong><small>Coming soon. Card payments will be handled by a secure payment provider; this site never stores card details.</small></span></label>
        </div>
        <div class="step__nav"><button type="button" class="btn btn--ghost" data-next="1">Back</button><button type="button" class="btn btn--lg" data-next="3">Review Order ${icon('arrow')}</button></div>
      </fieldset>
      <fieldset class="step" data-step="3" hidden>
        <legend class="step__title">Review &amp; Place Order</legend>
        <div class="review" data-review></div>
        <label class="check"><input type="checkbox" name="agree" required><span>I understand this is a demo order and agree to the <a href="${root}terms/">terms</a>.</span></label>
        <p class="form-error" data-form-error role="alert"></p>
        <div class="step__nav"><button type="button" class="btn btn--ghost" data-next="2">Back</button><button type="submit" class="btn btn--lg">Place Demo Order</button></div>
      </fieldset>
    </form>
  </div>
  <aside class="summary" data-checkout-summary aria-label="Order summary"></aside>
</div>`, { noindex: true, cls: 'page--wide' });

simple('order-confirmation/', 'Order Confirmation', 'Your WIL Beauty Essentials order confirmation.', root => `<div data-confirmation></div>`, { noindex: true, h1: 'Thank You!' });

simple('account/', 'Sign In', 'Sign in to your WIL Beauty Essentials account.', root => `
<div class="account">
  <div class="panel">
    <h2>Customer accounts are coming soon</h2>
    <p>For now you can shop and check out as a guest. Your cart, wishlist and saved delivery details are kept on this device.</p>
    <div class="hero__ctas"><a class="btn" href="${root}shop/">Continue Shopping</a><a class="btn btn--ghost" href="${root}wishlist/">View Wishlist</a></div>
  </div>
  <div class="panel">
    <h2>Demo orders on this device</h2>
    <div data-order-history><p>No orders yet.</p></div>
  </div>
</div>`, { noindex: true });

const contactBits = () => {
  const c = site.contact;
  const lines = [];
  if (c.email) lines.push(`<li>${icon('chat')}<a href="mailto:${esc(c.email)}">Email us</a></li>`);
  if (c.whatsapp) lines.push(`<li>${icon('chat')}<a href="https://wa.me/${esc(c.whatsapp.replace(/\D/g, ''))}">Chat on WhatsApp</a></li>`);
  return lines.length ? `<ul class="list-icons">${lines.join('')}</ul>` : '<p class="note">Email and WhatsApp details will be added here before launch.</p>';
};
simple('contact/', 'Contact Us', 'Get in touch with WIL Beauty Essentials customer care.', root => `
<div class="two-col">
  <div>
    <p class="page__lead">Questions about a product, an order or delivery? We are happy to help.</p>
    ${contactBits()}
    <p><strong>Customer care hours:</strong> ${esc(site.contact.hours)}</p>
  </div>
  <form class="panel contact-form" data-contact novalidate>
    <div class="field"><label for="c-name">Name</label><input id="c-name" name="name" autocomplete="name" required></div>
    <div class="field"><label for="c-email">Email</label><input id="c-email" type="email" name="email" autocomplete="email" required></div>
    <div class="field"><label for="c-msg">Message</label><textarea id="c-msg" name="message" rows="4" required></textarea></div>
    <button class="btn" type="submit">Send Message</button>
    <p class="form-note" role="status" aria-live="polite"></p>
  </form>
</div>`);

simple('about/', 'Our Story', 'About WIL Beauty Essentials: curated beauty essentials sourced from UAE and international manufacturers and wholesalers.', root => `
<img class="about__banner" src="${root}assets/img/brand/banner-logo-1600.webp" width="1600" height="533" alt="WIL Beauty Essentials logo with a pink lily: Quality in Every Glow." loading="lazy">
<div class="prose">
  <p class="page__lead">WIL Beauty Essentials is a UAE beauty store bringing together skincare, makeup, bath and body, haircare, fragrance and beauty tools in one place.</p>
  <p>We source products from manufacturers and wholesalers in the UAE and abroad, and we describe each product using information from the brand or seller. Where a detail still needs confirming, we say so rather than guess.</p>
  <p>Our promise is simple: <em>Quality in Every Glow.</em></p>
</div>`);

simple('delivery-returns/', 'Delivery & Returns', 'Delivery and returns information for WIL Beauty Essentials in the UAE.', `
<div class="prose">
  <h2>Delivery</h2>
  <p>We deliver to all seven emirates. Delivery costs AED ${site.deliveryFee} per order and is free on orders over AED ${site.freeDeliveryThreshold}.</p>
  <p class="note">Delivery times, courier details and cut-off times will be confirmed before launch.</p>
  <h2>Returns</h2>
  <p>For hygiene reasons, opened beauty products may not be returnable. Unopened products in their original packaging may be eligible for return.</p>
  <p class="note">The full returns policy will be published here before launch.</p>
</div>`);

simple('faq/', 'FAQs', 'Frequently asked questions about shopping at WIL Beauty Essentials.', root => `
<div class="faq">
  ${[
    ['Where do you deliver?', `Across the UAE, to all seven emirates. Delivery is AED ${site.deliveryFee}, free over AED ${site.freeDeliveryThreshold}.`],
    ['Are your products authentic?', 'We source from manufacturers and wholesalers we trust. Product descriptions come from the brand or seller.'],
    ['How do I pay?', 'At launch you will be able to pay cash on delivery or by card through a secure payment provider. This prototype uses a demo checkout and does not take payments.'],
    ['Why do some products say "Demo product"?', 'They are placeholders used to preview the store layout and are not for sale. They will be replaced with real stock before launch.'],
    ['Can I save products for later?', `Yes. Tap the heart on any product to add it to your <a href="${root}wishlist/">wishlist</a>.`]
  ].map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${a}</p></details>`).join('')}
</div>`);

simple('privacy-policy/', 'Privacy Policy', 'Privacy policy for WIL Beauty Essentials.', `
<div class="prose">
  <p class="note">Draft for the prototype. Replace with a reviewed privacy policy before launch.</p>
  <p>This prototype stores your cart, wishlist, saved delivery details and demo orders only in your browser's local storage on this device. Nothing is sent to a server. You can clear it at any time by clearing your browser's site data.</p>
</div>`);

simple('terms/', 'Terms & Conditions', 'Terms and conditions for WIL Beauty Essentials.', `
<div class="prose">
  <p class="note">Draft for the prototype. Replace with reviewed terms before launch.</p>
  <p>This website is a working prototype. Demo orders are not processed, no payment is taken and no goods are dispatched. Products marked "Demo product" are placeholders and are not for sale. Prices and availability shown are for preview purposes.</p>
</div>`);

write('404.html', layout({
  path: '404.html', title: 'Page not found', description: 'Page not found.', noindex: true, active: '',
  // 404 is served for any missing path, so it links from the site's absolute base path
  rootOverride: new URL(site.baseUrl).pathname,
  body: root => `<section class="container page page--center"><h1 class="display page__title">Page not found</h1><p class="page__lead">The page you are looking for has moved or no longer exists.</p><div class="hero__ctas"><a class="btn" href="${root}">Back to Home</a><a class="btn btn--ghost" href="${root}shop/">Shop All</a></div></section>`
}));

// ---------- assets ----------
copyDir(path.join(SRC, 'assets'), path.join(OUT, 'assets'));
const catalog = {
  site: { name: site.name, deliveryFee: site.deliveryFee, freeDeliveryThreshold: site.freeDeliveryThreshold, demoPromo: site.demoPromo, emirates: site.emirates },
  categories: site.categories.map(c => ({ slug: c.slug, name: c.name })),
  products: products.map(p => ({ slug: p.slug, name: p.name, brand: p.brand, demo: p.demo, category: p.category, categoryName: p.categoryName, type: p.type, skinTypes: p.skinTypes, price: p.price, compareAt: p.compareAt, inStock: p.inStock, added: p.added, order: p.order, images: p.images.slice(0, 1) }))
};
fs.writeFileSync(path.join(OUT, 'assets/js/catalog.js'), '/* Generated by scripts/build.mjs from src/data. Do not edit. */\nwindow.WIL_CATALOG = ' + JSON.stringify(catalog) + ';\n');

// sitemap + robots (relative to baseUrl)
const indexable = pages.filter(p => !['cart/', 'wishlist/', 'search/', 'checkout/', 'order-confirmation/', 'account/', '404.html'].includes(p));
fs.writeFileSync(path.join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${indexable.map(p => `  <url><loc>${site.baseUrl}${p}</loc></url>`).join('\n')}\n</urlset>\n`);
fs.writeFileSync(path.join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${site.baseUrl}sitemap.xml\n`);
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');
// Custom domain for GitHub Pages (taken from baseUrl)
const host = new URL(site.baseUrl).hostname;
if (!host.endsWith('github.io')) fs.writeFileSync(path.join(OUT, 'CNAME'), host + '\n');

console.log(`Built ${pages.length} pages into ${path.relative(ROOT, OUT)}/`);
