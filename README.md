# WIL Beauty Essentials

*Quality in Every Glow.*

A responsive e-commerce storefront for WIL Beauty Essentials, a UAE beauty retailer. It's a static site: plain HTML, CSS and JavaScript generated from two data files. There are no frameworks and no dependencies, so it can be hosted anywhere, including from a subfolder.

## What's included

| Page | Path |
| --- | --- |
| Homepage (hero, trust strip, categories, Ujooba feature, bestsellers, Glow Edit, new arrivals, deals, brands, promise, newsletter) | `/` |
| Shop All, with working filters and sorting | `/shop/` |
| Category pages (6) | `/category/skincare/` etc. |
| Deals | `/deals/` |
| Brand pages | `/brands/ujooba/` etc. |
| Product pages (gallery, quantity, tabs, recommendations) | `/product/<slug>/` |
| Search | `/search/?q=...` |
| Cart (also a slide-out drawer on every page) | `/cart/` |
| Wishlist | `/wishlist/` |
| Checkout (Shipping, Payment, Review) | `/checkout/` |
| Order confirmation | `/order-confirmation/` |
| Account, About, Contact, Delivery & Returns, FAQs, Privacy, Terms, 404 | |

**Working features:** search by name, brand, category or type; filters by category, product type, brand, skin type, price and availability, with live counts and shareable URLs (e.g. `category/skincare/?type=Serums`); sorting; add to cart; quantity changes; remove; demo promo code `GLOW10`; delivery fee with a free-delivery threshold; wishlist; a demo checkout with UAE emirate selector and mobile validation; order confirmation and demo order history. The cart, wishlist, saved address and demo orders are stored in the browser (localStorage), so they survive a refresh.

**Not real yet (by design):** no payments are taken. Card payment is shown as "coming soon", and the checkout is clearly labelled as a demo. The newsletter and contact forms confirm on screen but don't send anything.

## Project structure

```
src/
  data/site.json        Store settings: delivery fee, threshold, promo, trust strip, categories, contact
  data/products.json    Product catalogue (add or edit products here)
  assets/css/styles.css Design system and all page styles
  assets/js/card.js     Shared product card + icons (used by the build and the browser)
  assets/js/app.js      Cart, wishlist, drawer, filters, search, checkout
  assets/img/           brand/, products/, categories/ (WebP, responsive sizes)
  assets/fonts/         Self-hosted Cormorant Garamond + Inter (OFL)
scripts/build.mjs       Generates the site
scripts/serve.mjs       Local preview server (serves from a subfolder)
wil-beauty-essentials/  Built site, ready to upload (generated; don't edit by hand)
```

## Run it locally

Needs Node 18 or newer.

```bash
npm run build     # generates wil-beauty-essentials/
npm run serve     # http://localhost:4173/wil-beauty-essentials/
```

## Deploying

Every link and asset path is **relative**, so the `wil-beauty-essentials/` folder works at a domain root, in any subfolder, or on a subdomain without changes. After moving it, update `baseUrl` in `src/data/site.json` and rebuild. That value is only used for canonical links, Open Graph tags, the sitemap and the 404 page.

### Option A: GitHub Pages (workflow included)

1. Pages on a private repository needs a paid GitHub plan, so either make this repository public or upgrade.
2. Go to **Settings > Pages > Build and deployment > Source** and choose **GitHub Actions**.
3. Go to **Actions > Deploy to GitHub Pages > Run workflow** (after this, every push to `main` deploys).
4. The site appears at `https://delfwebx.github.io/wilbeautyessentials/`.

### Option B: wilbe.delfstudio.com (the live address)

`delfstudio.com` itself runs on Shopify, so the site lives on a subdomain instead, set up the same way as tools.delfstudio.com. The DNS for delfstudio.com is on the Namecheap hosting nameservers, so records are managed in **cPanel > Zone Editor**.

1. Complete Option A.
2. In **Settings > Pages > Custom domain**, enter `wilbe.delfstudio.com` and save. Tick **Enforce HTTPS** once GitHub offers it.
3. In cPanel > Zone Editor > delfstudio.com, add a `CNAME` record: name `wilbe`, value `delfwebx.github.io`.
4. `baseUrl` in `src/data/site.json` is already `https://wilbe.delfstudio.com/`, and the build writes the matching `CNAME` file.

### Option C: any web host or cPanel

Run `npm run build`, then upload the **contents** of `wil-beauty-essentials/` into a folder on your host (e.g. `public_html/wil-beauty-essentials/`). There's no server code to configure.

## Editing products

Add an entry to `src/data/products.json`:

```json
{
  "slug": "brand-product-name",
  "name": "Product Name",
  "brand": "Brand",
  "demo": false,
  "category": "skincare",
  "type": "Serums",
  "skinTypes": ["Dry", "Sensitive"],
  "price": 49,
  "compareAt": 59,
  "inStock": true,
  "featured": true,
  "added": "2026-12-20",
  "short": "One-line summary.",
  "description": "Full description from the seller.",
  "highlights": ["Up to three short highlights"],
  "inside": ["Set contents"],
  "benefits": ["Seller-provided benefit statements"],
  "howTo": "Directions for use",
  "ingredients": "Full ingredient list",
  "images": [
    { "file": "products/brand-product-name-1-{w}.webp", "widths": [480, 960], "alt": "Describe the photo" }
  ]
}
```

- `category` must be one of the slugs in `site.json`.
- `compareAt` (optional) puts the product on the Deals page with a "Save x%" badge.
- For images, save WebP files at each width in `widths`, using `{w}` in the file name. Square photos work best for product cards.
- Empty `howTo`, `ingredients` or `inside` show a "to be confirmed by the seller" note rather than invented content.

Then run `npm run build`.

## Placeholders to replace before launch

- **Demo products:** every product with `"demo": true` (17 items across the four demo brands Rose Atelier, Lumina, Petal & Co and Dune & Bloom) is a placeholder with an illustrated pack shot, labelled "Demo product" on the site. Delete them or replace them with real stock.
- **Ujooba details:** `howTo` and `ingredients` are blank because they weren't supplied. The 4-in-1 "What's inside" list is based on what's visible on the pack.
- **Category tiles** (`assets/img/categories/`) are illustrated placeholders. Swap them for photos at the same file names (400 and 800 px wide, square).
- **Contact:** add an email and WhatsApp number in `site.json` > `contact`.
- **Policies:** Delivery & Returns, Privacy and Terms are drafts.
- **Payments:** connect a payment provider (e.g. Stripe, Telr, Network International or Shopify checkout) before taking real orders. The site never collects card details.
- **Reviews:** no ratings are shown, because there are no real reviews yet.

## Image credits

- Ujooba product photos: supplied by the seller, used unaltered (the responsive sizes and detail views are resized and cropped copies; originals are kept as `*-original.webp`).
- Logo, hero and Glow Collection images: WIL Beauty Essentials brand banners.
- Demo product and category illustrations: generated for this project.
- Fonts: Cormorant Garamond and Inter, SIL Open Font License.
