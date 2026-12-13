/* Shared helpers: used by the static build (Node) and in the browser. */
(function (g) {
  var I = {
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c1.2-3.8 4-5.5 7.5-5.5s6.3 1.7 7.5 5.5"/>',
    heart: '<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20Z"/>',
    bag: '<path d="M5.5 8h13l-1 12.5h-11Z"/><path d="M9 10V6.5a3 3 0 0 1 6 0V10"/>',
    truck: '<path d="M2.5 6.5h11v9h-11Z"/><path d="M13.5 9.5h4l3 3v3h-7"/><circle cx="6.5" cy="17" r="1.8"/><circle cx="17" cy="17" r="1.8"/>',
    shield: '<path d="M12 3 4.5 6v5.5c0 4.5 3.2 8 7.5 9.5 4.3-1.5 7.5-5 7.5-9.5V6Z"/><path d="m8.8 12 2.2 2.2 4.4-4.4"/>',
    card: '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h4"/>',
    chat: '<path d="M4.5 12a7.5 7.5 0 1 1 3 6l-3.5 1 1-3.3A7.4 7.4 0 0 1 4.5 12Z"/><path d="M9 11h.01M12 11h.01M15 11h.01"/>',
    chevron: '<path d="m7 10 5 5 5-5"/>',
    chevronLeft: '<path d="m14.5 6-6 6 6 6"/>',
    chevronRight: '<path d="m9.5 6 6 6-6 6"/>',
    pause: '<path d="M9 6v12M15 6v12"/>',
    play: '<path d="M8 5.5v13l10.5-6.5Z"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    filter: '<path d="M4 6h16M7 12h10M10 18h4"/>',
    sparkle: '<path d="M12 3.5 13.8 10l6.7 2-6.7 2L12 20.5 10.2 14l-6.7-2 6.7-2Z"/>',
    gift: '<rect x="4" y="9" width="16" height="11" rx="1"/><path d="M3 9h18M12 9v11M12 9c-2-4-6-4-6-1.5S10 9 12 9Zm0 0c2-4 6-4 6-1.5S14 9 12 9Z"/>',
    leaf: '<path d="M5 19c0-8 5-13 14-14-1 9-6 14-14 14Z"/><path d="M5 19 13 11"/>'
  };
  function icon(name, cls) {
    return '<svg class="icon ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + (I[name] || '') + '</svg>';
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function money(n) {
    return 'AED ' + Number(n).toFixed(2);
  }
  function srcset(im, root) {
    return im.widths.map(function (w) {
      return root + 'assets/img/' + im.file.replace('{w}', w) + ' ' + w + 'w';
    }).join(', ');
  }
  function src(im, root, which) {
    var w = which === 'large' ? im.widths[im.widths.length - 1] : im.widths[0];
    return root + 'assets/img/' + im.file.replace('{w}', w);
  }
  function picture(im, root, sizes, opts) {
    opts = opts || {};
    return '<img src="' + src(im, root) + '" srcset="' + srcset(im, root) + '" sizes="' + (sizes || '(max-width: 640px) 50vw, 260px') +
      '" alt="' + esc(opts.alt != null ? opts.alt : im.alt) + '" width="' + (opts.w || 600) + '" height="' + (opts.h || 600) + '"' +
      (opts.eager ? ' fetchpriority="high"' : ' loading="lazy"') + ' decoding="async"' +
      (im.pos ? ' style="object-position:' + im.pos + '"' : '') + (opts.cls ? ' class="' + opts.cls + '"' : '') + '>';
  }
  function card(p, root, opts) {
    opts = opts || {};
    var url = root + 'product/' + p.slug + '/';
    var sale = p.compareAt && p.compareAt > p.price;
    var badges = '';
    if (p.demo) badges += '<span class="badge badge--demo">Demo product</span>';
    if (sale) badges += '<span class="badge badge--sale">Save ' + Math.round((1 - p.price / p.compareAt) * 100) + '%</span>';
    if (!p.inStock) badges += '<span class="badge badge--out">Out of stock</span>';
    return '<article class="card" data-slug="' + esc(p.slug) + '" data-name="' + esc(p.name.toLowerCase()) + '" data-brand="' + esc(p.brand) +
      '" data-category="' + esc(p.category) + '" data-type="' + esc(p.type) + '" data-skin="' + esc((p.skinTypes || []).join('|')) +
      '" data-price="' + p.price + '" data-stock="' + (p.inStock ? 'in' : 'out') + '" data-added="' + esc(p.added || '') + '" data-order="' + (p.order || 0) + '">' +
      '<div class="card__media">' +
      '<a href="' + url + '" class="card__img" tabindex="-1" aria-hidden="true">' + picture(p.images[0], root, opts.sizes) + '</a>' +
      '<div class="card__badges">' + badges + '</div>' +
      '<button type="button" class="card__wish" data-wish="' + esc(p.slug) + '" aria-pressed="false" aria-label="Add ' + esc(p.name) + ' to wishlist">' + icon('heart') + '</button>' +
      '</div>' +
      '<div class="card__body">' +
      '<p class="card__brand">' + esc(p.brand) + '</p>' +
      '<h3 class="card__title"><a href="' + url + '">' + esc(p.name) + '</a></h3>' +
      '<p class="card__price"><span class="price">' + money(p.price) + '</span>' + (sale ? ' <s class="price--was">' + money(p.compareAt) + '</s>' : '') + '</p>' +
      '<p class="card__stock ' + (p.inStock ? 'is-in' : 'is-out') + '">' + (p.inStock ? icon('check') + 'In stock' : 'Out of stock') + '</p>' +
      '<button type="button" class="btn btn--small btn--block card__add" data-add="' + esc(p.slug) + '"' + (p.inStock ? '' : ' disabled') + '>' +
      (p.inStock ? icon('bag') + 'Add to Cart' : 'Unavailable') + '</button>' +
      '</div></article>';
  }
  g.WIL = g.WIL || {};
  g.WIL.icon = icon; g.WIL.esc = esc; g.WIL.money = money; g.WIL.card = card; g.WIL.picture = picture; g.WIL.srcset = srcset; g.WIL.src = src;
})(typeof window !== 'undefined' ? window : globalThis);
