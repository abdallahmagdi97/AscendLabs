# Changes: ready for Paymob's merchant review

Branch `claude/paymob-review`, stacked on `claude/egp-pricing`. Depends on the backend EGP + VAT release (backend PR #157): the checkout reads its new session fields and the pricing page reads the new `GET /api/billing/public-catalog`.
- **Company and contact details:** the footer of every page shows "Ascend Labs Programs LLC, Office 208, Plus Mall, 5th Settlement, Cairo, Egypt" (instead of "Cairo, Egypt"), the email, and WhatsApp as a message link (`https://wa.me/201114415927`, "WhatsApp (messages only)"); there is no `tel:` link. "Contact" reads "Contact us"; the copyright names Ascend Labs Programs LLC. `contact.html` has a "Company details" box. The Organization JSON-LD (index, about, contact, products) adds `legalName` and `streetAddress` "Office 208, Plus Mall, 5th Settlement". Legal pages keep their text (terms already had the address).
- **Pricing from the catalog:** every plan price element carries `data-plan-code` and `data-interval`; `site.js` fetches the public catalog and writes each monthly and yearly price, the Founder's Club price (`data-promo-code="founders-club"`) and the VAT rate (`data-vat-rate`, from `vatBasisPoints`). The static numbers in the HTML equal the catalog and stay when the fetch fails. The hero says "Prices in Egyptian pounds (EGP), excluding VAT. 14% VAT is added and shown at checkout before you pay." FAQ, meta descriptions and the product JSON-LD offers (`valueAddedTaxIncluded: false`) say VAT is excluded. Ascend Agent keeps its static EGP 1,049 / 10,490 (no catalog plan).
- **Checkout:** before the card step it shows Plan, Billing, Subtotal, VAT (rate from the session) and Total, from `netEgpMinor`, `vatEgpMinor` and `totalEgpMinor` (the amount Paymob charges). The USD price row, the CBE exchange-rate line and the exchange-rate consent sentence are gone; the consent now says the card is charged the plan price plus VAT in EGP at each renewal. "Continue to pay EGP …" and Paymob's Pay button show the total. A card update shows only the check amount (`checkEgpMinor`). Under the form: Refund policy, Privacy policy, Terms of service and Contact us (new tab), and the company address, email and WhatsApp link.
- **Test Mode (remove when Paymob is live):**
  - Checkout: the `data-test-mode` banner, shown when the session's `testMode` is true, is larger and reads "TEST MODE — payments use Paymob test cards and no real money is charged."
  - Pricing: one static line, `<p class="test-mode-note" data-test-mode-notice>` in `src/pages/pricing.html` (marked with a `TEST MODE` comment; style `.test-mode-note` in `site.css`), says online checkout is in Test Mode and to pay by invoice and bank transfer meanwhile. Buy now still goes to each app's `/checkout/start`.
  - The "How do I pay today?" FAQ (page and JSON-LD) no longer says to pay by card: online card payment is in test mode and not live yet; we invoice and you pay by bank transfer.
- **Signed-out checkout preview** (follow-up branch `claude/paymob-review-2`): Buy now needs sign-in, so reviewers could not see checkout. `checkout-preview.html?plan=<code>&interval=month|year` (with `assets/checkout-preview.js`) reads the public catalog, the same price list checkout charges from, and shows Plan, Billing, Subtotal, VAT and Total (VAT rounded half up, as `BillingMoney.WithVat`), a Test Mode banner, and Refund, Privacy, Terms and Contact links. It has no form or fields, loads no Paymob script and creates no checkout session or payment. Developer CRM (invoice only) and unknown plans show "not available". Pricing has a "Preview checkout (Test Mode)" link under each Buy now that follows the monthly/yearly toggle. Real checkout still requires sign-in.
- **Address** (same follow-up): changed to the one on the Paymob application, "Ascend Labs Programs LLC, Office 208, Plus Mall, 5th Settlement, Cairo, Egypt", in the footer, contact, privacy, terms, JSON-LD, checkout and the preview.
- **No Paymob Quick Link** was added.
- Tests: `tests/paymob-review.spec.mjs` (footer on every page, checkout links, address, wa.me, no tel:, catalog rendering and static fallback, checkout subtotal/VAT/total from a mocked session, Test Mode banner, card update, no USD/exchange-rate text). The pricing first-screen snapshots are updated for the VAT line.

# Changes: prices in Egyptian pounds

Branch `claude/egp-pricing`. Every SaaS price on the marketing pages is now a fixed price in Egyptian pounds (owner-approved table, 13 Dec 2026), shown as "EGP 1,049". Pricing page plan cards (Brokerage, Developer, Agent, Email, WhatsApp, monthly and yearly), Founder's Club (EGP 2,149 for 12 months, then EGP 2,699), meta/og/twitter descriptions, FAQ and JSON-LD text, and the product pages (index, products, broker-crm, agent, business-suite, developer-crm, whatsapp-campaigns, design-system sample). JSON-LD offers: `price` 1049, `priceCurrency` EGP. "Prices in USD; charged in EGP at the day's CBE rate" now reads "Prices in Egyptian pounds (EGP)". Plan cards show a small "EGP" label; Developer/Brokerage cards (4 columns) use a 30px figure so EGP 1,319,510 fits, and "/ year" wraps as a whole. **Not changed:** the checkout page (`checkout.html`, `assets/checkout.js`) still reads `usdMinor` from the backend session and shows the FX wording; it changes with the backend EGP release.

# Changes: cookieless demo-click and form-success events

Branch `feature/cookieless-analytics`. `assets/site.js` can send two events, `demo_click` (a click on any link to `contact.html`, with the page path and the product slug from the link, `general` if none) and `form_success` (the contact form was sent, with the page path and the mode `api` or `mail`). **Off by default:** `var eventsOn = false`, so no script is added, nothing is queued or sent, no cookie is set, and the CSP is unchanged. The Cloudflare beacon token stays empty.
- **To enable:** set `eventsOn` to `true` in `assets/site.js`, enable Web Analytics for the Vercel project (custom events need a plan that includes them), and update the privacy policy to say the site uses cookieless analytics. The script, `/_vercel/insights/script.js`, is same origin and is added only then.
- **Privacy:** no cookies, no IP address, no query string or hash, nothing typed into a form.
- Cloudflare Web Analytics (the beacon token) counts page views only; it has no custom events, so these events do not go through it.
- Tests: `tests/analytics.spec.mjs` (inert by default; enabled path with Vercel's script stubbed).

# Changes: Anora on the marketing website

Branch `feature/anora-website`. `assets/anora.js` + `assets/anora.css`, added to the marketing pages (not checkout, sign-in or the legal pages). The launcher appears only when the backend's `GET /api/anora/public/status` answers 200, so it stays invisible until Anora is switched on for the website. Public visitors, nothing stored in the browser; each question carries a fresh Turnstile token; answers cite only ascend-labs.cc pages; no server HTML is inserted. Checked in the browser against a mocked stream (escaping, bold, citation allowlist, "Talk to our team" link, layout); not checked against the live backend (Anora is off there).

# Changes: the card-update success text

Branch `fix/card-update-success-text`. From the final review of the card update. After paying (or coming back from the bank while the session was still "paying"), the page showed the plan-purchase success text for a card update. One `showPaid()` now serves every path that reaches the success screen: "Your card is updated. The 10.00 EGP check will be refunded shortly." ("shortly", because the refund starts within a few minutes, not instantly). Checked in the browser with a session that is paying at load and paid on the next poll.

# Changes: the card form was invisible

Branch `fix/pixel-vertical-padding`. Found on the live card-update page: the card fields were not visible. The shared Pixel style set `Vertical_Padding: '0'`, which makes Paymob's card frame collapse to 4px tall (at 8 it only reached 24px; left out it is 120px). Found by mounting the form with each style group in turn on the live page. The option is removed; every other part of the minimal style (fonts, hidden icons and label, placeholders, error texts, button text, colours, radius) renders fine. This also affects plan purchases, which use the same style.

# Changes: the checkout page can update a saved card

Branch `feature/update-card`. Design in the backend repo: `docs/superpowers/specs/2026-11-23-update-saved-card-design.md`.
- **Card-update mode:** the same `/checkout` page, for a session of kind `card_update`. It shows "Update your card", the small check (for example 10.00 EGP) that is refunded straight away, the card now on file, the consent and phone, and the button "Check and save card". Plan and price rows are hidden. Success says "Your card is updated. The 10.00 EGP check is being refunded."; a decline says the current card is still in use. Purchase mode is unchanged.
- **A quieter card form for every use:** one `pixelStyle()` gives Paymob's form the site's dark surface, a hairline border, 8px corners, Inter, no card-brand icons or heading (`HideCardIcons`, `HideCardLabel`), short placeholders (Card number, MM / YY, CVV, Name on card) and plain error texts. Pixel documents no single-line card row, so this is the quietest version of its own layout. To be checked and tuned in the sandbox.
- **Copy fix:** the purchase success note no longer promises a receipt by email (nothing sends one); it says "Your plan is ready to use."
- Checked in the browser with a mocked session at phone width: card-update, purchase and success states.

# Changes: the Ascend checkout page

Branch `feature/checkout-page`. The founder wants buyers to pay on Ascend's own page instead of leaving for Paymob's hosted checkout. The design is in the backend repo, at `docs/superpowers/specs/2026-11-22-own-checkout-design.md`.
- **`/checkout`** (`checkout.html`, `assets/checkout.js`, `assets/checkout.css`): reads `?s=<session>` from the backend and shows the plan, the price and the EGP amount at the CBE rate. It shows the buyer's name and email (read-only), the phone (editable), the card-on-file consent (the same sentence as Campaigns) and, while Paymob is in sandbox, a test-mode banner.
- **Card form:** "Continue to card" opens Paymob's embedded card form, Pixel `paymob-pixel@1.2.10` (published 27 Oct 2026, pinned). The card is saved for renewals (`forceSaveCard`, after the buyer's consent).
- **After paying:** the page asks the backend for the session status every 2 seconds for up to a minute. Only Paymob's verified callback marks it paid.
- **Steps recorded:** opened, consent ticked, card form shown, Pay pressed, a failure reported by Pixel, and leaving the page (with seconds on the page). No card data or typed text.
- **`vercel.json`:** `/checkout` rewrites to `checkout.html`. The checkout page alone gets a wider Content-Security-Policy for Pixel: `cdn.jsdelivr.net` scripts, `*.paymob.com` connections and images, and any `https:` frame or form for the bank's 3-D Secure step, whose host depends on the card's bank. It also gets `Cache-Control: no-store`. Every other page keeps the site-wide policy.
- **Pricing:**
  - Every self-serve plan now has a "Buy now" button: Broker CRM Starter, Growth and Business; Email Starter, Growth and Business; WhatsApp Essentials, Growth and Business. Each goes to its app's `/checkout/start` with the plan and the monthly or yearly choice, and the app creates the checkout session after sign-in.
  - "Book a demo" stays below each button as a link. The "Billed by invoice until online checkout opens" line is removed from those plans.
  - The "How do I pay today?" FAQ (page and JSON-LD) now says card on the checkout page, or an invoice on request.
  - Ascend Agent, Developer CRM and Custom are unchanged; they have no self-serve plan.
- **After the final review:**
  - The page reads the session id even when Paymob appends its result with "?".
  - Returning from the bank with a declined payment shows "did not go through".
  - "Continue" is hidden while the page confirms a payment.
  - `page_left` is sent at most once per page, and never while a payment is under way (the bank's SMS, the 3-D Secure redirect).
  - The Pixel script carries an integrity hash (`sha384-F6sD…`, checked against both npm and jsDelivr), and `script-src` allows only `cdn.jsdelivr.net/npm/paymob-pixel@1.2.10/`.
- **Go-live gates (sandbox, deployed site):**
  - The card fields must sit inside a Paymob-origin frame. Otherwise card data would be in Ascend's page, which is a PCI scope change for the founder to decide.
  - The real 3-D Secure return format.
  - No CSP violations.
- **Still to check on the deployed site:** how the bank step appears, and whether the CSP blocks anything Pixel needs.

# Changes: Email and WhatsApp prices approved

Branch `feature/prices-approved`. The founder approved the Email and WhatsApp prices, notes and features on the pricing page (22 Nov 2026), so the "DRAFT COPY" marker is removed. Nothing visible changes. The "preview draft" notices on the legal pages stay until legal review.

# Changes: one founding offer, the Founder's Club

Branch `feature/founders-club` (growth programme G-02, backend `docs/growth`). The founder chose the backend's Founder's Club as the only founding offer: Ascend Campaigns Email Growth at $39 a month instead of $49 for the first 12 months, 100 places, one per organisation, monthly billing.
- **Removed:** the "50% off your first year on yearly plans, for the first 50 firms and the first 200 agents, until 31 March 2027" notes on the CRM and Agent tabs, which no backend promotion supports.
- **Email tab:** the note and the Email Growth bullet describe the Founder's Club exactly as the backend sells it, without the vague "first 100 eligible customers".
- **FAQ** (page and JSON-LD): "What is the Founder's Club?" replaces the 50% answer.
- **Places left:** reads `/api/billing/founders-club`. It shows "N of 100", "none, the club is full", or "while places last" when the server has no club yet. Before, it stayed stuck on "checking" when the server said "not available". `site.js?v=` bumped on every page.
- **Not changed:** the DRAFT COPY Email/WhatsApp prices, still waiting on the founder's approval.

# Changes: "Start free" paths to the open sign-ups

Branch `feature/start-free` (growth programme G-01, backend `docs/growth`). CRM and Campaigns sign-up were open in production, but the site only offered "Book a demo" and said sign-up opens in January.
- **Header** on every page: "Start free" (primary, to `products.html#start`) and "Book a demo" (secondary). The narrow-screen header button and the mobile menu lead with "Start free".
- **`products.html#start`:** a new "Start free" section with Broker CRM (`app.ascend-labs.cc/signup?model=broker`), Developer CRM (`?model=developer`) and Campaigns (`campaigns.ascend-labs.cc/signup`).
- **Product pages:**
  - Broker CRM and Developer CRM: hero and closing band start with "Start free".
  - Agent: "Try Campaigns free", since Campaigns is the live part of the bundle.
  - CRM chooser cards: a "Start free" link on each.
- **Removed claims that were no longer true:** "Self-serve sign-up opens in January" and "Card payments open with self-serve sign-up".
- **Attribution:** sign-up links (`a[data-signup]`) carry the visitor's first-touch `utm_source/medium/campaign` from `sessionStorage`, so the apps record where sign-ups came from.
- **Not changed (waiting on the founder):**
  - the founding-offer wording, which conflicts with the backend;
  - the DRAFT COPY email/WhatsApp prices;
  - the "14-day free trial, no card" claim, which depends on whether production runs the trial.

# Changes: the real Ascend logo, A-arrow in Electric Blue

Branch `feature/ascend-logo`. The founder asked for the real logo everywhere, with the A-arrow in Electric Blue #2F6BFF, consistent across products.
- **Header, mobile menu and home "suite" card:** `assets/ascend-logo-dark.png`, the blue A with Sand lettering. It replaces the Sand wordmark, and the 404 page's blue one.
- **Footer:** `assets/ascend-mark.png`, the blue A, no longer on a Sand tile.
- **Product tiles:** the letter placeholders (C, B, D, A) are now the blue A with a small product label: CRM, Broker, Developer or Agent (`.pi.pi-brand`). The illustrative app mock-up shows the blue A too.
- **Icons:** `favicon.ico`, `favicon.svg`, `favicon-32.png`, `apple-touch-icon.png` and `icon-192`/`icon-512` (manifest), all with the blue A. The touch and app icons sit on Charcoal.
- **JSON-LD logo:** `assets/ascend-logo-light.png`, the blue A with Charcoal lettering.
- **Old files** (`logo-wordmark*.png`, `logo-mark.png`) are no longer referenced; only the unlinked `project.html` uses `logo.png`. New file names, plus new `?v=` hashes, mean the immutable asset cache cannot keep showing the old artwork.
- **Not changed:** `og-image.png` (the social share image). It needs a redesign with the new logo.

# Changes: Ascend Broker CRM and Ascend Developer CRM

Branch `feature/crm-business-models`. Source: the founder's Broker/Developer CRM PRD of 22 Nov and ADR-003 in the backend's `docs/crm-business-models` (one app host, two product pages).

## What changed

**Content and structure**
- `crm.html` is now the chooser ("Two CRMs. One platform."), with links to both product pages. Its URL is kept, so old links keep working.
- `broker-crm.html`: new. It carries the brokerage content that was on `crm.html`.
- `developer-crm.html`: new.
  - "Available today" lists the shared modules that work now: leads and buyers, assignment, first-response tracking, meetings and site visits, roles, HR.
  - "Coming next" covers projects, units, pricing and payment plans, reservations, contracts, broker network and dashboard. Each carries the "Coming soon" badge.
  - Pricing is on request.
- The Products menu (desktop and mobile) has three cards: Broker CRM (B), Developer CRM (D) and Agent. The footer lists both CRMs. The Sign-in menu and `sign-in.html` read "Ascend CRM — Broker & Developer". Both CRMs open at `app.ascend-labs.cc`, which shows the right product from the account.
- The wording "brokerages and developer sales teams" is replaced everywhere (meta, JSON-LD, copy).
- Pricing:
  - The CRM tab is "Broker CRM" and its plans are unchanged.
  - A note says Developer CRM is priced on request.
  - The "Projects, units & payment plans" row is removed from the Broker comparison.
- Contact form:
  - Product options are Broker CRM, Developer CRM, Agent, "More than one" and "Not sure yet".
  - Old links map as follows: `?product=crm` to Broker CRM; `campaigns`, `email` and `whatsapp` to Agent. The last two were a bug, since they preselected nothing.
  - The backend accepts `broker-crm` and `developer-crm` from the same release.

**Technical**
- `.menu-grid` has three columns, so `site.css` and `site.js` have new `?v=` hashes on every page.
- `sitemap.xml` lists the two new pages, and every `lastmod` is 2026-11-22. `site.webmanifest` describes both CRMs.

**Content I need from the founder**
- Developer CRM pricing, once decided.
- When each Developer CRM module ships, so its "Coming soon" badge can come off.

# Changes: Ascend CRM + Ascend Agent site rewrite

Branch `feature/crm-agent-split`. Source of truth for copy: the founder brief of 2 Nov. Where the brief and the product disagreed, the project owner's decisions below won.

## What changed

**Content and structure**
- `index.html`, `crm.html`, `pricing.html`, `products.html`, `about.html`, `contact.html`: rewritten or edited to the brief (two offers: Ascend CRM for firms, Ascend Agent for agents).
- `agent.html`: new. Follow-ups, Bookings (Coming soon) and Campaigns blocks, with the email mock-up in the `#campaigns` block.
- `campaigns.html`: removed. `vercel.json` sends `/campaigns.html` to `/agent.html#campaigns` with a permanent (308) redirect.
- `terms.html`, `privacy.html`, `refund.html`, `acceptable-use.html`: new preview-only placeholders (noindex, "Preview Draft — Not Legally Binding" notice, `<article class="legal-content" data-legal-status="preview">`). No "you agree" wording anywhere, no consent checkbox linking to them.
- `sign-in.html`: copy updated to Ascend CRM / Ascend Agent (+ Follow-ups, Bookings). Now `noindex` (utility page).
- Header (Products and Sign in menus, mobile menu) and footer are identical on every page.
- "Coming" items carry the existing grey "Coming soon" badge. Product icons are the letters C and A. No store badges, no social proof, no bundles, no scheduler, no Arabic.

**Deviations from the brief (project-owner decisions)**
- Agent reporting reads "Delivery, bounce & unsubscribe reports" (the product does not track opens or clicks). Brief said "engagement" / "see who opened".
- "never a separate bill" dropped: "More tools are on the way. They join Ascend CRM or Ascend Agent."
- Each priced plan shows "Billed by invoice until online checkout opens." Plan user limits (3 / 10 / 25) are in the copy as written but the product does not enforce them yet.
- Founding offer and "self-serve opens in January" kept as written.

**Technical**
- Contact form posts JSON to the Railway API (`/api/public/contact`) with name, email, company, role, product, intent, message, marketingOptIn, website (honeypot), page and any UTM / gclid / fbclid captured in `sessionStorage`. 202 = success, 400 = field error, 429 = rate-limit message, 503 and network errors = `mailto:` fallback. Submit is disabled while sending; status is announced through an `aria-live` region. `method="post"` with a `mailto:` action, so personal data never goes into a URL if JavaScript fails. `?product=` and `?intent=` preselect.
- Reveal bug fixed (see below). `assets/pricing.js` deleted: both pricing panels are static HTML and `site.js` only toggles tabs and the monthly/yearly period.
- `vercel.json`: HSTS, nosniff, Referrer-Policy, X-Frame-Options DENY, Permissions-Policy, a Content-Security-Policy, immutable caching for `/assets/*`, the campaigns redirect. No host redirect and no `cleanUrls`.
- Assets are referenced with `?v=<hash>` so immutable caching is safe. HTML keeps Vercel's default revalidation.
- `404.html` (root-relative links), `robots.txt`, `sitemap.xml` (www URLs, legal pages left out while noindex), `favicon.ico`, SVG / 32 px / apple-touch icons, `site.webmanifest`, 1200x630 `assets/og-image.png`.
- Per-page title, description, canonical and `og:*` / `twitter:*` (summary_large_image). JSON-LD: Organization (home and others), SoftwareApplication (crm, agent), FAQPage (home, pricing, agent), BreadcrumbList (crm, agent).
- Accessibility: focus ring now 3:1 against white, visible on dark surfaces; skip link works on every page (`main` is focusable); real `<table>` for the plan comparison; ARIA tabs with arrow / Home / End on pricing; FAQ as buttons with `aria-expanded`; dropdowns close on Escape and when focus leaves; 44 px tap targets on touch widths; no-JS fallbacks.
- "How it works": 4 columns wide, 2x2 tablet, stacked on phones.

## The reveal bug (verified first, then fixed)
Before: opening the old homepage and jumping to the bottom (`scrollTo` / anchor / restored scroll) left the 5 sections above the viewport at `opacity: 0`, because the observer only revealed elements that intersected. After: content is visible by default; only `.js .reveal` hides, sections above or near the viewport are revealed, a scroll sweep catches fast scrolls, `prefers-reduced-motion`, print and no-JS show everything, and a 1.5 s safety net reveals all if the observer never reports. Same jump now leaves 0 hidden sections.

## Housekeeping notes
- The Node page generator used to produce the shared header/footer is not committed; the repo stays plain static HTML.
- `project.html` (legacy, unlinked, loads a CDN stylesheet) is untouched. The new CSP will block its external stylesheet; consider deleting it.
- Large unused images in `assets/` (for example `plug-mockup.png`, 9.8 MB) are untouched.

## Content I need from the founder
1. Final legal text for Terms, Privacy, Refund and Acceptable Use (blocks checkout and the public launch). The pages are placeholders and are not in the sitemap.
2. Confirmation that the Agent plan limits (1,000 emails, 20 campaigns, 10,000 contacts a month) match what the product enforces.
3. Decision on enforcing the CRM user limits (3 / 10 / 25) before "Up to N users" is sold as a limit.
4. One Agent sign-in URL once one-sign-in across Ascend Agent ships (January). Today "Open app" goes to the Campaigns app.
5. Approval of the social-sharing image and tagline, and a real product screenshot or two to replace the "Illustrative UI" mock-ups when ready.
6. Store-badge links when the apps are live; the Arabic site brief (Phase 5).
7. Confirmation of the claims "30-minute walkthrough", "we usually reply within 24 hours" and "Built in Egypt for property teams in Egypt and the Gulf".
8. How the founding offer is invoiced until Polar discounts exist, so the wording on the demo call matches.
