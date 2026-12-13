/* WIL Beauty Essentials storefront behaviour. Cart, wishlist and demo orders live in localStorage. */
(function () {
  'use strict';
  var W = window.WIL, C = window.WIL_CATALOG;
  var ROOT = document.documentElement.getAttribute('data-root') || './';
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var BY = {};
  C.products.forEach(function (p) { BY[p.slug] = p; });

  // ---------- storage ----------
  var KEY = { cart: 'wil.cart.v1', wish: 'wil.wishlist.v1', promo: 'wil.promo.v1', orders: 'wil.orders.v1', addr: 'wil.address.v1', nl: 'wil.newsletter.v1' };
  function load(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } }

  function getCart() { return load(KEY.cart, []).filter(function (l) { return BY[l.slug] && BY[l.slug].inStock; }); }
  function setCart(c) { save(KEY.cart, c); renderAll(); }
  function addToCart(slug, qty) {
    var p = BY[slug]; if (!p || !p.inStock) return;
    qty = Math.max(1, Math.min(20, parseInt(qty, 10) || 1));
    var c = getCart(), line = c.filter(function (l) { return l.slug === slug; })[0];
    if (line) line.qty = Math.min(20, line.qty + qty); else c.push({ slug: slug, qty: qty });
    setCart(c);
    bump('[data-cart-count]');
    if (!openDrawer()) toast((qty > 1 ? qty + ' x ' : '') + p.name + ' added to your cart');
  }
  function setQty(slug, qty) {
    var c = getCart();
    c.forEach(function (l) { if (l.slug === slug) l.qty = Math.max(1, Math.min(20, qty)); });
    setCart(c);
  }
  function removeLine(slug) {
    setCart(getCart().filter(function (l) { return l.slug !== slug; }));
  }
  function getWish() { return load(KEY.wish, []).filter(function (s) { return BY[s]; }); }
  function toggleWish(slug) {
    var w = getWish(), i = w.indexOf(slug), p = BY[slug];
    if (i > -1) { w.splice(i, 1); toast(p.name + ' removed from your wishlist'); }
    else { w.push(slug); toast(p.name + ' saved to your wishlist'); bump('[data-wish-count]'); }
    save(KEY.wish, w); renderAll();
  }

  function totals(cart) {
    var sub = 0, items = 0;
    cart.forEach(function (l) { sub += BY[l.slug].price * l.qty; items += l.qty; });
    var promo = load(KEY.promo, null), disc = 0;
    if (promo && C.site.demoPromo && promo === C.site.demoPromo.code && sub > 0) disc = Math.round(sub * C.site.demoPromo.percent) / 100;
    var after = sub - disc;
    var free = after >= C.site.freeDeliveryThreshold;
    var delivery = items === 0 || free ? 0 : C.site.deliveryFee;
    return { sub: sub, items: items, disc: disc, promo: disc ? promo : null, delivery: delivery, free: free, total: after + delivery, toFree: Math.max(0, C.site.freeDeliveryThreshold - after) };
  }

  // ---------- UI helpers ----------
  var toastTimer;
  function toast(msg) {
    var t = $('[data-toast]'); if (!t) return;
    t.textContent = msg; t.classList.add('is-on');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.classList.remove('is-on'); }, 2600);
  }
  function bump(sel) { $$(sel).forEach(function (el) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }); }
  function money(n) { return W.money(n); }
  function img(p, size) { var im = p.images[0]; return '<img src="' + W.src(im, ROOT) + '" alt="" width="' + size + '" height="' + size + '" loading="lazy">'; }
  function qtyCtrl(l) {
    return '<div class="qty__ctrl"><button type="button" aria-label="Decrease quantity of ' + W.esc(BY[l.slug].name) + '" data-line-step="-1" data-slug="' + l.slug + '">' + W.icon('minus') + '</button>' +
      '<input type="number" min="1" max="20" value="' + l.qty + '" aria-label="Quantity of ' + W.esc(BY[l.slug].name) + '" data-line-qty data-slug="' + l.slug + '" inputmode="numeric">' +
      '<button type="button" aria-label="Increase quantity of ' + W.esc(BY[l.slug].name) + '" data-line-step="1" data-slug="' + l.slug + '">' + W.icon('plus') + '</button></div>';
  }
  function lineHtml(l) {
    var p = BY[l.slug];
    return '<div class="line"><a href="' + ROOT + 'product/' + p.slug + '/" tabindex="-1" aria-hidden="true">' + img(p, 96) + '</a>' +
      '<div><a class="line__name" href="' + ROOT + 'product/' + p.slug + '/">' + W.esc(p.name) + '</a><p class="line__meta">' + W.esc(p.brand) + ' &middot; ' + money(p.price) + (p.demo ? ' &middot; Demo product' : '') + '</p>' + qtyCtrl(l) + '</div>' +
      '<div class="line__right"><span class="line__total">' + money(p.price * l.qty) + '</span><button type="button" class="remove" data-remove="' + p.slug + '">' + W.icon('trash') + 'Remove</button></div></div>';
  }
  function summaryRows(t, opts) {
    opts = opts || {};
    var h = '<p class="summary__row"><span>Subtotal (' + t.items + ' item' + (t.items === 1 ? '' : 's') + ')</span><span>' + money(t.sub) + '</span></p>';
    if (t.disc) h += '<p class="summary__row"><span>Promo ' + W.esc(t.promo) + ' (demo)</span><span>&minus;' + money(t.disc) + '</span></p>';
    h += '<p class="summary__row"><span>Delivery</span><span>' + (t.items === 0 ? money(0) : t.delivery ? money(t.delivery) : 'Free') + '</span></p>';
    h += '<p class="summary__row summary__row--total"><span>Total</span><span>' + money(t.total) + '</span></p>';
    if (t.items && !opts.noHint) h += '<p class="summary__hint' + (t.free ? ' is-ok' : '') + '">' + (t.free ? 'You have free delivery.' : 'Add ' + money(t.toFree) + ' more for free delivery.') + '</p>';
    return h;
  }

  // ---------- render functions ----------
  function renderCounts() {
    var t = totals(getCart()), w = getWish().length;
    $$('[data-cart-count]').forEach(function (el) { el.textContent = t.items; el.hidden = !t.items; });
    $$('[data-wish-count]').forEach(function (el) { el.textContent = w; el.hidden = !w; });
    var wish = getWish();
    $$('[data-wish]').forEach(function (b) {
      var on = wish.indexOf(b.getAttribute('data-wish')) > -1;
      b.setAttribute('aria-pressed', on);
      var lab = $('[data-wish-label]', b);
      if (lab) lab.textContent = on ? 'Saved to Wishlist' : 'Add to Wishlist';
      else if (BY[b.getAttribute('data-wish')]) b.setAttribute('aria-label', (on ? 'Remove ' : 'Add ') + BY[b.getAttribute('data-wish')].name + (on ? ' from wishlist' : ' to wishlist'));
    });
  }
  function renderDrawer() {
    var body = $('[data-drawer-items]'), foot = $('[data-drawer-foot]'); if (!body) return;
    var c = getCart(), t = totals(c);
    if (!c.length) {
      body.innerHTML = '<div class="empty" style="margin-top:16px"><p>Your cart is empty.</p><a class="btn" href="' + ROOT + 'shop/">Start Shopping</a></div>';
      foot.innerHTML = ''; foot.hidden = true; return;
    }
    foot.hidden = false;
    body.innerHTML = c.map(lineHtml).join('');
    foot.innerHTML = summaryRows(t) + '<a class="btn btn--block btn--lg" href="' + ROOT + 'checkout/">Proceed to Checkout ' + W.icon('arrow') + '</a><a class="btn btn--ghost btn--block" href="' + ROOT + 'cart/">View Cart</a>';
  }
  function renderCartPage() {
    var wrap = $('[data-cart-page]'); if (!wrap) return;
    var c = getCart(), t = totals(c), items = $('[data-cart-items]'), sum = $('[data-cart-summary]');
    if (!c.length) {
      items.innerHTML = '<div class="empty"><p>Your cart is empty.</p><a class="btn" href="' + ROOT + 'shop/">Start Shopping</a></div>';
      sum.hidden = true; return;
    }
    sum.hidden = false;
    items.innerHTML = '<h2 class="visually-hidden">Items</h2>' + c.map(lineHtml).join('') + '<p style="margin-top:16px"><a class="link-arrow" href="' + ROOT + 'shop/">' + 'Continue shopping ' + W.icon('arrow') + '</a></p>';
    var promo = load(KEY.promo, '');
    sum.innerHTML = '<h2>Order Summary</h2>' +
      '<form class="promo-code" data-promo><label class="visually-hidden" for="promo">Promo code</label><input id="promo" name="code" placeholder="Promo code (optional)" value="' + W.esc(promo || '') + '" autocomplete="off"><button class="btn btn--small" type="submit">Apply</button></form>' +
      '<p class="form-note" data-promo-note>' + (t.disc ? 'Demo code applied: ' + C.site.demoPromo.percent + '% off.' : 'Try the demo code ' + W.esc(C.site.demoPromo.code) + '.') + '</p>' +
      summaryRows(t) + '<a class="btn btn--block btn--lg" href="' + ROOT + 'checkout/">Proceed to Checkout ' + W.icon('arrow') + '</a>';
  }
  function renderWishPage() {
    var g = $('[data-wishlist-grid]'); if (!g) return;
    var w = getWish();
    g.innerHTML = w.map(function (s) { return W.card(BY[s], ROOT); }).join('');
    $('[data-wishlist-empty]').hidden = !!w.length;
  }
  function renderAll() { renderCounts(); renderDrawer(); renderCartPage(); renderWishPage(); renderCheckoutSummary(); }

  // ---------- drawer ----------
  var lastFocus;
  function openDrawer() {
    var d = $('#cart-drawer'); if (!d || $('[data-cart-page]') || $('[data-checkout]')) return false;
    lastFocus = document.activeElement;
    renderDrawer(); d.hidden = false; document.body.classList.add('no-scroll');
    $('.drawer__panel', d).focus();
    return true;
  }
  function closeDrawer() {
    var d = $('#cart-drawer'); if (!d || d.hidden) return;
    d.hidden = true; document.body.classList.remove('no-scroll');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function trapFocus(e, container) {
    if (e.key !== 'Tab') return;
    var f = $$('a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])', container).filter(function (el) { return el.offsetParent !== null; });
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  // ---------- mobile menu ----------
  var nav = $('#site-nav'), menuBtn = $('[data-menu-toggle]'), scrim;
  function openMenu() {
    nav.classList.add('is-open'); menuBtn.setAttribute('aria-expanded', 'true'); document.body.classList.add('no-scroll');
    scrim = document.createElement('div'); scrim.className = 'nav-scrim'; scrim.addEventListener('click', closeMenu); nav.parentNode.insertBefore(scrim, nav);
    var first = $('[data-menu-close]', nav); if (first) first.focus();
  }
  function closeMenu() {
    if (!nav.classList.contains('is-open')) return;
    nav.classList.remove('is-open'); menuBtn.setAttribute('aria-expanded', 'false'); document.body.classList.remove('no-scroll');
    if (scrim) scrim.remove(); menuBtn.focus();
  }

  // ---------- global events ----------
  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target : e.target.parentElement;
    var el;
    if ((el = t.closest('[data-add]'))) {
      e.preventDefault();
      var q = 1;
      if (el.hasAttribute('data-add-qty')) { var inp = $('[data-qty] input'); q = inp ? inp.value : 1; }
      addToCart(el.getAttribute('data-add'), q); return;
    }
    if ((el = t.closest('[data-wish]'))) { e.preventDefault(); toggleWish(el.getAttribute('data-wish')); return; }
    if ((el = t.closest('[data-remove]'))) { var s = el.getAttribute('data-remove'); removeLine(s); toast(BY[s].name + ' removed'); return; }
    if ((el = t.closest('[data-line-step]'))) {
      var slug = el.getAttribute('data-slug'), line = getCart().filter(function (l) { return l.slug === slug; })[0];
      if (line) {
        var nq = line.qty + parseInt(el.getAttribute('data-line-step'), 10);
        if (nq < 1) { removeLine(slug); toast(BY[slug].name + ' removed'); } else setQty(slug, nq);
        var again = $('[data-line-step="' + el.getAttribute('data-line-step') + '"][data-slug="' + slug + '"]', el.closest('[data-drawer-items], [data-cart-items]') || document);
        if (again) again.focus();
      }
      return;
    }
    if ((el = t.closest('[data-cart-open]')) && !e.metaKey && !e.ctrlKey && $('#cart-drawer') && !$('[data-cart-page]') && !$('[data-checkout]')) { e.preventDefault(); openDrawer(); return; }
    if (t.closest('[data-drawer-close]')) { closeDrawer(); return; }
    if (t.closest('[data-menu-toggle]')) { openMenu(); return; }
    if (t.closest('[data-menu-close]')) { closeMenu(); return; }
  });
  document.addEventListener('change', function (e) {
    if (e.target.matches('[data-line-qty]')) {
      var v = parseInt(e.target.value, 10);
      if (!v || v < 1) { removeLine(e.target.getAttribute('data-slug')); } else setQty(e.target.getAttribute('data-slug'), v);
    }
  });
  document.addEventListener('keydown', function (e) {
    var d = $('#cart-drawer');
    if (e.key === 'Escape') { closeDrawer(); closeMenu(); closeFilters(); }
    if (d && !d.hidden) trapFocus(e, d);
    if (nav && nav.classList.contains('is-open')) trapFocus(e, nav);
  });
  window.addEventListener('storage', renderAll);

  document.addEventListener('submit', function (e) {
    var f = e.target;
    if (f.matches('[data-promo]')) {
      e.preventDefault();
      var code = (f.code.value || '').trim().toUpperCase();
      if (!code) { save(KEY.promo, null); renderAll(); return; }
      if (code === C.site.demoPromo.code) { save(KEY.promo, code); renderAll(); toast('Demo promo code applied'); }
      else { save(KEY.promo, null); renderAll(); var n = $('[data-promo-note]'); n.textContent = 'That code is not valid.'; n.classList.add('is-error'); }
    }
    if (f.matches('[data-newsletter]')) {
      e.preventDefault();
      var note = $('.form-note', f), em = f.email.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) { note.textContent = 'Please enter a valid email address.'; note.classList.add('is-error'); f.email.focus(); return; }
      save(KEY.nl, em); note.classList.remove('is-error');
      note.textContent = 'Thank you! (Prototype: sign-ups are not sent anywhere yet.)'; f.reset();
    }
    if (f.matches('[data-contact]')) {
      e.preventDefault();
      var cn = $('.form-note', f);
      if (!f.checkValidity()) { cn.textContent = 'Please fill in your name, a valid email and a message.'; cn.classList.add('is-error'); return; }
      cn.classList.remove('is-error'); cn.textContent = 'Thanks for your message. (Prototype: messages are not sent anywhere yet.)'; f.reset();
    }
  });

  // ---------- listing filters ----------
  var listing = $('[data-listing]'), filtersEl = $('#filters');
  function closeFilters() {
    if (filtersEl && filtersEl.classList.contains('is-open')) {
      filtersEl.classList.remove('is-open'); document.body.classList.remove('no-scroll', 'filters-open');
      var tg = $('[data-filters-toggle]'); if (tg) { tg.setAttribute('aria-expanded', 'false'); tg.focus(); }
    }
  }
  if (listing) {
    var grid = $('.grid', listing), cards = $$('.card', grid), sortSel = $('[data-sort]', listing);
    var minI = $('[data-min]', listing), maxI = $('[data-max]', listing);
    var groups = $$('[data-filter]', listing);
    var params = new URLSearchParams(location.search);
    groups.forEach(function (g) {
      var key = g.getAttribute('data-filter'), vals = params.getAll(key);
      $$('input', g).forEach(function (i) { if (vals.indexOf(i.value) > -1) i.checked = true; });
    });
    if (params.get('min')) minI.value = params.get('min');
    if (params.get('max')) maxI.value = params.get('max');
    if (params.get('sort') && $('option[value="' + params.get('sort') + '"]', sortSel)) sortSel.value = params.get('sort');

    var matches = function (card, skip) {
      var ok = true;
      groups.forEach(function (g) {
        var key = g.getAttribute('data-filter'); if (key === skip) return;
        var vals = $$('input:checked', g).map(function (i) { return i.value; });
        if (!vals.length) return;
        var v = key === 'skin' ? card.getAttribute('data-skin').split('|') : [card.getAttribute('data-' + key)];
        if (!v.some(function (x) { return vals.indexOf(x) > -1; })) ok = false;
      });
      var price = parseFloat(card.getAttribute('data-price'));
      if (minI.value !== '' && price < parseFloat(minI.value)) ok = false;
      if (maxI.value !== '' && price > parseFloat(maxI.value)) ok = false;
      return ok;
    };
    var apply = function (push) {
      var shown = 0;
      cards.forEach(function (c) { var m = matches(c); c.hidden = !m; if (m) shown++; });
      // counts per option, given the other filters
      groups.forEach(function (g) {
        var key = g.getAttribute('data-filter');
        $$('label', g).forEach(function (lab) {
          var val = $('input', lab).value, n = 0;
          cards.forEach(function (c) {
            if (!matches(c, key)) return;
            var v = key === 'skin' ? c.getAttribute('data-skin').split('|') : [c.getAttribute('data-' + key)];
            if (v.indexOf(val) > -1) n++;
          });
          $('[data-count]', lab).textContent = n;
        });
      });
      var by = sortSel.value, sorted = cards.slice().sort(function (a, b) {
        var pa = +a.dataset.price, pb = +b.dataset.price;
        if (by === 'price-asc') return pa - pb;
        if (by === 'price-desc') return pb - pa;
        if (by === 'name') return a.dataset.name.localeCompare(b.dataset.name);
        if (by === 'newest') return b.dataset.added.localeCompare(a.dataset.added);
        return a.dataset.order - b.dataset.order;
      });
      sorted.forEach(function (c) { grid.appendChild(c); });
      $('[data-result-count]', listing).textContent = shown;
      $('[data-empty]', listing).hidden = shown > 0;
      // chips + URL
      var chips = [], q = new URLSearchParams();
      groups.forEach(function (g) {
        var key = g.getAttribute('data-filter');
        $$('input:checked', g).forEach(function (i) {
          q.append(key, i.value);
          chips.push('<button type="button" class="chip" data-chip="' + key + '" data-val="' + W.esc(i.value) + '">' + W.esc($('span', i.parentNode).textContent) + W.icon('close') + '<span class="visually-hidden"> remove filter</span></button>');
        });
      });
      if (minI.value) { q.set('min', minI.value); }
      if (maxI.value) { q.set('max', maxI.value); }
      if (minI.value || maxI.value) chips.push('<button type="button" class="chip" data-chip="price">AED ' + (minI.value || 0) + ' to ' + (maxI.value || listing.dataset.priceMax) + W.icon('close') + '<span class="visually-hidden"> remove filter</span></button>');
      if (by !== 'featured') q.set('sort', by);
      $('[data-active-filters]', listing).innerHTML = chips.join('');
      if (push) { var qs = q.toString(); history.replaceState(null, '', location.pathname + (qs ? '?' + qs : '')); }
    };
    listing.addEventListener('change', function (e) { if (e.target.matches('input, select')) apply(true); });
    listing.addEventListener('input', function (e) { if (e.target.matches('[data-min], [data-max]')) apply(true); });
    listing.addEventListener('click', function (e) {
      var chip = e.target.closest('[data-chip]');
      if (chip) {
        var key = chip.getAttribute('data-chip');
        if (key === 'price') { minI.value = ''; maxI.value = ''; }
        else $$('[data-filter="' + key + '"] input', listing).forEach(function (i) { if (i.value === chip.getAttribute('data-val')) i.checked = false; });
        apply(true); return;
      }
      if (e.target.closest('[data-clear]')) {
        $$('[data-filter] input', listing).forEach(function (i) { i.checked = false; });
        minI.value = ''; maxI.value = ''; sortSel.value = 'featured'; apply(true); return;
      }
      if (e.target.closest('[data-filters-toggle]')) {
        filtersEl.classList.add('is-open'); document.body.classList.add('no-scroll', 'filters-open');
        e.target.closest('[data-filters-toggle]').setAttribute('aria-expanded', 'true');
        var f = $('input, button', filtersEl); if (f) f.focus(); return;
      }
      if (e.target.closest('[data-filters-done]')) closeFilters();
    });
    document.addEventListener('click', function (e) {
      if (filtersEl.classList.contains('is-open') && !e.target.closest('#filters') && !e.target.closest('[data-filters-toggle]')) closeFilters();
    });
    apply(false);
  }

  // ---------- product page ----------
  var pdp = $('[data-product]');
  if (pdp) {
    var main = $('.gallery__img', pdp);
    $$('.thumb', pdp).forEach(function (b) {
      b.addEventListener('click', function () {
        $$('.thumb', pdp).forEach(function (x) { x.classList.remove('is-active'); x.setAttribute('aria-pressed', 'false'); });
        b.classList.add('is-active'); b.setAttribute('aria-pressed', 'true');
        main.style.opacity = .3;
        main.srcset = b.getAttribute('data-srcset'); main.src = b.getAttribute('data-full'); main.alt = b.getAttribute('data-alt');
        main.style.objectPosition = '';
        main.onload = function () { main.style.opacity = 1; };
      });
    });
    var qi = $('[data-qty] input', pdp);
    $$('[data-qty] [data-step]', pdp).forEach(function (b) {
      b.addEventListener('click', function () { qi.value = Math.max(1, Math.min(20, (parseInt(qi.value, 10) || 1) + parseInt(b.getAttribute('data-step'), 10))); });
    });
    if (qi) qi.addEventListener('change', function () { qi.value = Math.max(1, Math.min(20, parseInt(qi.value, 10) || 1)); });
  }
  var tabs = $('[data-tabs]');
  if (tabs) {
    var tl = $$('[role="tab"]', tabs);
    var select = function (t) {
      tl.forEach(function (x) { var on = x === t; x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1; $('#' + x.getAttribute('aria-controls')).hidden = !on; });
    };
    tl.forEach(function (t, i) {
      t.addEventListener('click', function () { select(t); });
      t.addEventListener('keydown', function (e) {
        var n = null;
        if (e.key === 'ArrowRight') n = tl[(i + 1) % tl.length];
        if (e.key === 'ArrowLeft') n = tl[(i - 1 + tl.length) % tl.length];
        if (e.key === 'Home') n = tl[0];
        if (e.key === 'End') n = tl[tl.length - 1];
        if (n) { e.preventDefault(); select(n); n.focus(); }
      });
    });
  }


  // ---------- hero carousel ----------
  var hero = $('[data-hero]');
  if (hero) {
    var slides = $$('[data-slide]', hero), dots = $$('[data-hero-dot]', hero), track = $('[data-hero-track]', hero);
    var pauseBtn = $('[data-hero-pause]', hero);
    var interval = parseInt(hero.getAttribute('data-interval'), 10) || 8000;
    var cur = 0, timer = null, hovering = false, focused = false, userPaused = false;
    var show = function (n, fromUser) {
      n = (n + slides.length) % slides.length;
      if (n === cur) return;
      slides.forEach(function (sl, i) {
        var on = i === n;
        sl.classList.toggle('is-active', on);
        if (on) { sl.removeAttribute('aria-hidden'); sl.removeAttribute('inert'); }
        else { sl.setAttribute('aria-hidden', 'true'); sl.setAttribute('inert', ''); }
        $$('a', sl).forEach(function (a) { if (on) a.removeAttribute('tabindex'); else a.setAttribute('tabindex', '-1'); });
      });
      dots.forEach(function (d, i) { if (i === n) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current'); });
      track.setAttribute('aria-live', fromUser ? 'polite' : 'off');
      cur = n;
    };
    var stop = function () { clearTimeout(timer); timer = null; };
    var start = function () {
      stop();
      if (userPaused || hovering || focused || document.hidden) return;
      timer = setTimeout(function () { show(cur + 1, false); start(); }, interval);
    };
    $('[data-hero-prev]', hero).addEventListener('click', function () { show(cur - 1, true); start(); });
    $('[data-hero-next]', hero).addEventListener('click', function () { show(cur + 1, true); start(); });
    dots.forEach(function (d) { d.addEventListener('click', function () { show(+d.getAttribute('data-hero-dot'), true); start(); }); });
    pauseBtn.addEventListener('click', function () {
      userPaused = !userPaused;
      pauseBtn.setAttribute('aria-pressed', userPaused);
      pauseBtn.setAttribute('aria-label', userPaused ? 'Play slideshow' : 'Pause slideshow');
      start();
    });
    hero.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { hovering = true; stop(); } });
    hero.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') { hovering = false; start(); } });
    hero.addEventListener('focusin', function (e) {
      // pause for keyboard focus only, so a tap on the arrows doesn't stop the slideshow on phones
      var kb = true; try { kb = e.target.matches(':focus-visible'); } catch (err) { /* older browsers */ }
      if (kb) { focused = true; stop(); }
    });
    hero.addEventListener('focusout', function (e) { if (!hero.contains(e.relatedTarget)) { focused = false; start(); } });
    document.addEventListener('visibilitychange', start);
    hero.addEventListener('keydown', function (e) {
      if (e.target.closest('.hero__controls') && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        e.preventDefault(); show(cur + (e.key === 'ArrowRight' ? 1 : -1), true);
      }
    });
    // touch swipe
    var sx = null, sy = null;
    track.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    track.addEventListener('touchend', function (e) {
      if (sx === null) return;
      var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) { show(cur + (dx < 0 ? 1 : -1), true); start(); }
      sx = sy = null;
    }, { passive: true });
    start();
  }

  // ---------- search page ----------
  var sg = $('[data-search-grid]');
  if (sg) {
    var q = (new URLSearchParams(location.search).get('q') || '').trim();
    $('#q2').value = q; if ($('#q')) $('#q').value = q;
    var terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    var res = !terms.length ? [] : C.products.filter(function (p) {
      var hay = [p.name, p.brand, p.categoryName, p.type, (p.skinTypes || []).join(' ')].join(' ').toLowerCase().replace(/&/g, 'and');
      return terms.every(function (t) { return hay.indexOf(t.replace(/&/g, 'and')) > -1; });
    });
    sg.innerHTML = res.map(function (p) { return W.card(p, ROOT); }).join('');
    $('[data-search-summary]').textContent = !terms.length ? 'Type a product, brand or category to search.' : res.length + ' result' + (res.length === 1 ? '' : 's') + ' for “' + q + '”';
    $('[data-search-empty]').hidden = !!res.length;
    if (terms.length) document.title = 'Search: ' + q + ' | ' + C.site.name;
  }

  // ---------- checkout ----------
  var co = $('[data-checkout]');
  function renderCheckoutSummary() {
    var s = $('[data-checkout-summary]'); if (!s) return;
    var c = getCart(), t = totals(c);
    s.innerHTML = '<h2>Order Summary</h2>' + (c.length ? '<div class="mini-lines">' + c.map(function (l) {
      var p = BY[l.slug];
      return '<div class="mini-line">' + img(p, 54) + '<span>' + W.esc(p.name) + '<br><small>Qty ' + l.qty + '</small></span><b>' + money(p.price * l.qty) + '</b></div>';
    }).join('') + '</div>' + summaryRows(t) + '<p style="margin-top:12px"><a href="' + ROOT + 'cart/">Edit cart</a></p>' : '<p>Your cart is empty.</p><a class="btn btn--block" href="' + ROOT + 'shop/">Start Shopping</a>');
  }
  if (co) {
    var form = $('[data-checkout-form]');
    var saved = load(KEY.addr, null);
    if (saved) ['name', 'mobile', 'email', 'emirate', 'area', 'address'].forEach(function (k) { if (saved[k] && form[k]) form[k].value = saved[k]; });
    if (!getCart().length) { $$('.step', form).forEach(function (s) { s.disabled = true; }); }
    var showErr = function (input, msg) {
      var f = input.closest('.field'); if (!f) return;
      f.classList.add('has-error'); input.setAttribute('aria-invalid', 'true');
      var er = $('.error', f); if (!er) { er = document.createElement('small'); er.className = 'error'; er.id = input.id + '-err'; f.appendChild(er); }
      er.textContent = msg; input.setAttribute('aria-describedby', er.id);
    };
    var clearErr = function (input) {
      var f = input.closest('.field'); if (!f) return;
      f.classList.remove('has-error'); input.removeAttribute('aria-invalid');
      var er = $('.error', f); if (er) er.remove();
      if (input.id === 'f-mobile') input.setAttribute('aria-describedby', 'f-mobile-hint'); else input.removeAttribute('aria-describedby');
    };
    var validateShipping = function () {
      var bad = null;
      $$('[data-step="1"] [required]', form).forEach(function (i) {
        clearErr(i);
        var v = i.value.trim(), msg = '';
        if (!v) msg = 'This field is required.';
        else if (i.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) msg = 'Enter a valid email address.';
        else if (i.name === 'mobile' && !/^0?5\d\s?\d{3}\s?\d{4}$/.test(v)) msg = 'Enter a UAE mobile number, for example 50 123 4567.';
        if (msg) { showErr(i, msg); bad = bad || i; }
      });
      if (bad) bad.focus();
      return !bad;
    };
    var go = function (n) {
      $$('.step', form).forEach(function (s) { s.hidden = s.getAttribute('data-step') !== String(n); });
      $$('[data-step-ind]', co).forEach(function (li) {
        var k = +li.getAttribute('data-step-ind');
        li.classList.toggle('is-current', k === n); li.classList.toggle('is-done', k < n);
        if (k === n) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
      });
      if (n === 3) {
        var d = new FormData(form);
        $('[data-review]').innerHTML = '<div class="review__box"><h3>Deliver to</h3><p>' + W.esc(d.get('name')) + '<br>' + W.esc(d.get('address')) + ', ' + W.esc(d.get('area')) + ', ' + W.esc(d.get('emirate')) + '<br>+971 ' + W.esc(d.get('mobile')) + ' &middot; ' + W.esc(d.get('email')) + '</p></div>' +
          '<div class="review__box"><h3>Payment</h3><p>Cash on delivery (demo)</p></div>';
      }
      var title = $('[data-step="' + n + '"] .step__title', form);
      title.setAttribute('tabindex', '-1'); title.focus();
      co.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    form.addEventListener('click', function (e) {
      var b = e.target.closest('[data-next]'); if (!b) return;
      var n = +b.getAttribute('data-next');
      var current = +$('.step:not([hidden])', form).getAttribute('data-step');
      if (n > current && current === 1 && !validateShipping()) return;
      go(n);
    });
    form.addEventListener('input', function (e) { if (e.target.closest('.has-error')) clearErr(e.target); });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var err = $('[data-form-error]');
      var c = getCart();
      if (!c.length) { err.textContent = 'Your cart is empty.'; return; }
      if (!validateShipping()) { go(1); return; }
      if (!form.agree.checked) { err.textContent = 'Please tick the box to confirm this is a demo order.'; form.agree.focus(); return; }
      err.textContent = '';
      var d = new FormData(form), t = totals(c);
      var addr = { name: d.get('name'), mobile: d.get('mobile'), email: d.get('email'), emirate: d.get('emirate'), area: d.get('area'), address: d.get('address') };
      if (form.save.checked) save(KEY.addr, addr); else save(KEY.addr, null);
      var id = 'WIL-' + Date.now().toString(36).toUpperCase().slice(-6) + Math.floor(Math.random() * 90 + 10);
      var order = {
        id: id, date: new Date().toISOString(), address: addr, notes: d.get('notes') || '', payment: 'Cash on delivery (demo)',
        lines: c.map(function (l) { var p = BY[l.slug]; return { slug: l.slug, name: p.name, price: p.price, qty: l.qty }; }),
        totals: { sub: t.sub, disc: t.disc, promo: t.promo, delivery: t.delivery, total: t.total }
      };
      var orders = load(KEY.orders, []); orders.unshift(order); save(KEY.orders, orders.slice(0, 20));
      save(KEY.cart, []); save(KEY.promo, null);
      location.href = ROOT + 'order-confirmation/?order=' + encodeURIComponent(id);
    });
  }

  // ---------- confirmation + account ----------
  var cf = $('[data-confirmation]');
  if (cf) {
    var id = new URLSearchParams(location.search).get('order');
    var o = load(KEY.orders, []).filter(function (x) { return x.id === id; })[0];
    if (!o) {
      cf.innerHTML = '<p class="page__lead">We could not find that order on this device.</p><a class="btn" href="' + ROOT + 'shop/">Continue Shopping</a>';
    } else {
      cf.innerHTML = '<div class="confirm"><div class="confirm__head">' + W.icon('check') + '<div><p><strong>Your demo order ' + W.esc(o.id) + ' has been placed.</strong></p><p>This was a demo: no payment was taken and nothing will be dispatched.</p></div></div>' +
        '<div class="two-col"><div class="review__box"><h3>Items</h3>' + o.lines.map(function (l) { return '<p class="summary__row"><span>' + W.esc(l.name) + ' &times; ' + l.qty + '</span><span>' + money(l.price * l.qty) + '</span></p>'; }).join('') +
        '<p class="summary__row"><span>Subtotal</span><span>' + money(o.totals.sub) + '</span></p>' + (o.totals.disc ? '<p class="summary__row"><span>Promo (demo)</span><span>&minus;' + money(o.totals.disc) + '</span></p>' : '') +
        '<p class="summary__row"><span>Delivery</span><span>' + (o.totals.delivery ? money(o.totals.delivery) : 'Free') + '</span></p><p class="summary__row summary__row--total"><span>Total</span><span>' + money(o.totals.total) + '</span></p></div>' +
        '<div class="review__box"><h3>Delivery details</h3><p>' + W.esc(o.address.name) + '<br>' + W.esc(o.address.address) + '<br>' + W.esc(o.address.area) + ', ' + W.esc(o.address.emirate) + '<br>+971 ' + W.esc(o.address.mobile) + '<br>' + W.esc(o.address.email) + '</p><h3 style="margin-top:14px">Payment</h3><p>' + W.esc(o.payment) + '</p></div></div>' +
        '<div class="hero__ctas" style="margin-top:24px"><a class="btn" href="' + ROOT + 'shop/">Continue Shopping</a><a class="btn btn--ghost" href="' + ROOT + 'account/">View Demo Orders</a></div></div>';
    }
  }
  var oh = $('[data-order-history]');
  if (oh) {
    var os = load(KEY.orders, []);
    if (os.length) oh.innerHTML = '<ul class="list-check">' + os.map(function (o) {
      return '<li>' + W.icon('check') + '<span><a href="' + ROOT + 'order-confirmation/?order=' + encodeURIComponent(o.id) + '">' + W.esc(o.id) + '</a> &middot; ' + new Date(o.date).toLocaleDateString('en-AE') + ' &middot; ' + money(o.totals.total) + '</span></li>';
    }).join('') + '</ul>';
  }

  renderAll();
})();
