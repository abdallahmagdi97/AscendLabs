import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

// What Paymob's merchant review checks: company and contact details and policy links on every page and on checkout, EGP prices from the
// same catalog checkout charges from, VAT shown before paying, and a visible Test Mode while Paymob is in sandbox.
const PAGES = ['index', 'products', 'pricing', 'about', 'contact', 'business-suite', 'broker-crm', 'developer-crm', 'agent', 'whatsapp-campaigns',
  'privacy', 'terms', 'refund', 'acceptable-use', '404'];
const ADDRESS = 'Ascend Labs Programs LLC, Office 208, Plus Mall, 5th Settlement, Cairo, Egypt';
const CORS = { 'access-control-allow-origin': '*' };

// The backend's public catalog (piasters, net of VAT). A few values differ from the static HTML so the test sees them rendered.
const CATALOG = {
  vatBasisPoints: 1250,
  plans: [
    ['email-starter', 'campaigns', 104900, 1049000], ['email-growth', 'campaigns', 269900, 2699000], ['email-business', 'campaigns', 544900, 5449000],
    ['whatsapp-essentials', 'whatsapp', 159900, 1599000], ['whatsapp-growth', 'whatsapp', 324900, 3249000], ['whatsapp-business', 'whatsapp', 544900, 5449000],
    ['crm-starter', 'crm', 111150, 1111100], ['crm-growth', 'crm', 269900, 2699000], ['crm-business', 'crm', 544900, 5449000],
    ['dev-crm-launch', 'crm', 544900, 5231000], ['dev-crm-starter', 'crm', 1369900, 13151000], ['dev-crm-growth', 'crm', 2469900, 23711000],
    ['dev-crm-business', 'crm', 3844900, 36911000], ['dev-crm-corporate', 'crm', 6594900, 63311000], ['dev-crm-enterprise', 'crm', 13744900, 131951000],
  ].map(([code, product, monthlyEgpMinor, annualEgpMinor]) => ({ code, product, name: code, monthlyEgpMinor, annualEgpMinor, limits: {} })),
  promotions: [{ code: 'founders-club', planCode: 'email-growth', priceEgpMinor: 199900, promoMonths: 12 }],
};

function session(extra) {
  return {
    id: 'sess1', status: 'open', product: 'campaigns', plan: 'email-growth', planName: 'Email Growth', interval: 'month',
    netEgpMinor: 269900, vatEgpMinor: 37786, vatBasisPoints: 1400, totalEgpMinor: 307686,
    subtotalAmount: 'EGP 2,699', vatAmount: 'EGP 377.86', totalAmount: 'EGP 3,076.86',
    promo: null, buyerName: 'Test Buyer', buyerEmail: 'buyer@example.test', buyerPhone: '+201000000000', testMode: true,
    returnUrl: 'https://campaigns.ascend-labs.cc/billing', expiresAt: '2030-01-01T00:00:00Z', kind: 'purchase', checkEgpMinor: null, currentCard: null,
    ...extra,
  };
}

async function openCheckout(page, view) {
  await page.route(/cdn\.jsdelivr\.net|fonts\.googleapis\.com/, (r) => r.abort());
  await page.route(/\/api\/billing\/checkout-sessions\/sess1\/events/, (r) => r.fulfill({ status: 204, headers: CORS, body: '' }));
  await page.route(/\/api\/billing\/checkout-sessions\/sess1$/, (r) => r.fulfill({ status: 200, headers: CORS, contentType: 'application/json', body: JSON.stringify(view) }));
  await page.goto('/checkout.html?s=sess1');
  await expect(page.locator('[data-view="checkout"]')).toBeVisible();
}

for (const name of PAGES) {
  test(`${name}: footer has the policies, contact and the registered company address`, async ({ page }) => {
    await page.route(/railway\.app/, (r) => r.abort());
    await page.goto(`/${name}.html`);
    const footer = page.locator('footer.site-footer');
    for (const href of ['refund.html', 'privacy.html', 'contact.html']) await expect(footer.locator(`a[href$="${href}"]`).first()).toBeVisible();
    await expect(footer).toContainText(ADDRESS);
    await expect(footer.locator('a[href="mailto:info@ascend-labs.cc"]')).toBeVisible();
    await expect(footer.locator('a[href^="https://wa.me/201114415927"]')).toContainText('WhatsApp (messages only)');
    await expect(page.locator('a[href^="tel:"]')).toHaveCount(0);
    expect(await page.locator('footer.site-footer').innerText()).not.toMatch(/(^|\n)\s*Cairo, Egypt\s*(\n|$)/);
  });
}

test('contact page shows the company details and a WhatsApp message link, no phone-call link', async ({ page }) => {
  await page.goto('/contact.html');
  const details = page.locator('[data-company-details]');
  await expect(details).toContainText(ADDRESS);
  await expect(details.locator('a[href="https://wa.me/201114415927"]')).toBeVisible();
  await expect(page.locator('a[href^="tel:"]')).toHaveCount(0);
});

test('JSON-LD addresses match the registered address', async () => {
  for (const name of ['index', 'about', 'contact', 'products']) {
    const html = readFileSync(`${name}.html`, 'utf8');
    const org = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1])).find((d) => d['@type'] === 'Organization');
    expect(org.legalName, name).toBe('Ascend Labs Programs LLC');
    expect(org.address, name).toMatchObject({ streetAddress: 'Office 208, Plus Mall, 5th Settlement', addressLocality: 'Cairo', addressCountry: 'EG' });
  }
});

test('pricing: prices render from the public catalog (every plan, both intervals, Founder’s Club, VAT rate)', async ({ page }) => {
  await page.route(/\/api\/billing\/public-catalog/, (r) => r.fulfill({ status: 200, headers: CORS, contentType: 'application/json', body: JSON.stringify(CATALOG) }));
  await page.route(/\/api\/billing\/founders-club/, (r) => r.abort());
  await page.goto('/pricing.html');
  await expect(page.locator('html')).toHaveAttribute('data-catalog', 'loaded');
  const fmt = (m) => (m / 100).toLocaleString('en-US', { minimumFractionDigits: m % 100 ? 2 : 0, maximumFractionDigits: m % 100 ? 2 : 0 });
  for (const p of CATALOG.plans) {
    await expect(page.locator(`.plan-price[data-plan-code="${p.code}"][data-interval="month"]`), p.code).toHaveText(`EGP ${fmt(p.monthlyEgpMinor)}`);
    await expect(page.locator(`.plan-price[data-plan-code="${p.code}"][data-interval="year"]`), p.code).toHaveText(`EGP ${fmt(p.annualEgpMinor)}`);
  }
  await expect(page.locator('.plan-price[data-plan-code="crm-starter"][data-interval="month"]')).toHaveText('EGP 1,111.50');
  for (const el of await page.locator('[data-promo-code="founders-club"]').all()) await expect(el).toHaveText('1,999');
  await expect(page.locator('[data-vat-rate]')).toHaveText('12.5%');
  await expect(page.locator('main')).toContainText('excluding VAT');
});

test('pricing: keeps the static EGP prices when the catalog cannot be read', async ({ page }) => {
  await page.route(/railway\.app/, (r) => r.fulfill({ status: 503, headers: CORS, body: '' }));
  await page.goto('/pricing.html');
  await expect(page.locator('html')).toHaveAttribute('data-catalog', 'static');
  await expect(page.locator('.plan-price[data-plan-code="crm-starter"][data-interval="month"]')).toHaveText('EGP 1,049');
  await expect(page.locator('.plan-price[data-plan-code="dev-crm-enterprise"][data-interval="year"]')).toHaveText('EGP 1,319,510');
  await expect(page.locator('[data-promo-code="founders-club"]').first()).toHaveText('2,149');
  await expect(page.locator('[data-vat-rate]')).toHaveText('14%');
});

test('pricing: Test Mode notice is visible and Buy now still goes to the app checkout', async ({ page }) => {
  await page.route(/railway\.app/, (r) => r.abort());
  await page.goto('/pricing.html');
  await expect(page.locator('[data-test-mode-notice]')).toBeVisible();
  await expect(page.locator('[data-test-mode-notice]')).toContainText('Online checkout is in Test Mode while payments are being verified');
  await expect(page.locator('#crm a[data-buy]').first()).toHaveAttribute('href', /^https:\/\/app\.ascend-labs\.cc\/checkout\/start\?/);
});

test('no USD, dollar sign, exchange rate or live card-payment claim on pricing and checkout', async ({ page }) => {
  for (const f of ['pricing.html', 'checkout.html', 'assets/checkout.js']) {
    const src = readFileSync(f, 'utf8');
    expect(src, f).not.toMatch(/\bUSD\b|usdMinor|fxSource|exchange rate|Central Bank/i);
  }
  expect(readFileSync('pricing.html', 'utf8')).not.toMatch(/Pay by card on our secure checkout page/);
  await page.route(/railway\.app/, (r) => r.abort());
  await page.goto('/pricing.html');
  expect(await page.locator('body').innerText()).not.toMatch(/\$|\bUSD\b|exchange rate/i);
  await page.unrouteAll();
  await openCheckout(page, session());
  expect(await page.locator('body').innerText()).not.toMatch(/\$|\bUSD\b|exchange rate/i);
});

test('checkout: plan, interval, subtotal, VAT and total before the card step; total equals totalEgpMinor', async ({ page }) => {
  const v = session();
  await openCheckout(page, v);
  await expect(page.locator('[data-plan-name]')).toHaveText('Email Growth · monthly');
  await expect(page.locator('[data-plan]')).toHaveText('Email Growth');
  await expect(page.locator('[data-interval]')).toHaveText('Monthly');
  await expect(page.locator('[data-subtotal]')).toHaveText('EGP 2,699 / month');
  await expect(page.locator('[data-vat-label]')).toHaveText('VAT (14%)');
  await expect(page.locator('[data-vat]')).toHaveText('EGP 377.86');
  const total = 'EGP ' + (v.totalEgpMinor / 100).toLocaleString('en-US', { minimumFractionDigits: 2 });
  expect(total).toBe(v.totalAmount);
  await expect(page.locator('[data-total]')).toHaveText(total);
  await expect(page.locator('[data-continue]')).toHaveText(`Continue to pay ${total}`);
  await expect(page.locator('[data-pay]')).toBeHidden();
  await expect(page.locator('.checkout-consent')).toContainText('plan price plus VAT, in Egyptian pounds (EGP)');
});

test('checkout: Test Mode banner shows only when the session is in test mode', async ({ page }) => {
  await openCheckout(page, session());
  await expect(page.locator('[data-test-mode]')).toBeVisible();
  await expect(page.locator('[data-test-mode]')).toContainText('no real money is charged');
  await page.unrouteAll();
  await openCheckout(page, session({ testMode: false }));
  await expect(page.locator('[data-test-mode]')).toBeHidden();
});

test('checkout: a card update shows only the check amount', async ({ page }) => {
  await openCheckout(page, session({
    kind: 'card_update', plan: 'email-growth', netEgpMinor: 1000, vatEgpMinor: 0, vatBasisPoints: 0, totalEgpMinor: 1000,
    subtotalAmount: 'EGP 10', vatAmount: 'EGP 0', totalAmount: 'EGP 10', checkEgpMinor: 1000,
    currentCard: { brand: 'Visa', last4: '4242', expiryMonth: 4, expiryYear: 29 },
  }));
  await expect(page.locator('[data-plan-name]')).toHaveText('Update your card');
  await expect(page.locator('[data-check-text]')).toContainText('We charge EGP 10 to check the new card');
  await expect(page.locator('.checkout-summary')).toBeHidden();
  await expect(page.locator('[data-continue]')).toHaveText('Check and save card');
});

test('checkout: policy links, contact and company address under the form', async ({ page }) => {
  await openCheckout(page, session());
  const links = page.locator('.checkout-links');
  for (const href of ['/refund.html', '/privacy.html', '/contact.html']) await expect(links.locator(`a[href="${href}"]`)).toBeVisible();
  await expect(page.locator('.checkout-company')).toContainText(ADDRESS);
  await expect(page.locator('.checkout-company a[href="https://wa.me/201114415927"]')).toBeVisible();
  await expect(page.locator('a[href^="tel:"]')).toHaveCount(0);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test('checkout preview: Brokerage Growth shows EGP 2,699.00 + EGP 377.86 VAT = EGP 3,076.86 from the public catalog', async ({ page }) => {
  const live = { ...CATALOG, vatBasisPoints: 1400 };
  const requests = [];
  page.on('request', (r) => requests.push(r.url()));
  await page.route(/\/api\/billing\/public-catalog/, (r) => r.fulfill({ status: 200, headers: CORS, contentType: 'application/json', body: JSON.stringify(live) }));
  await page.goto('/checkout-preview.html?plan=crm-growth&interval=month');
  await expect(page.locator('[data-view="preview"]')).toBeVisible();
  await expect(page.locator('[data-interval]')).toHaveText('Monthly');
  await expect(page.locator('[data-subtotal]')).toHaveText('EGP 2,699.00');
  await expect(page.locator('[data-vat-label]')).toHaveText('VAT (14%)');
  await expect(page.locator('[data-vat]')).toHaveText('EGP 377.86');
  await expect(page.locator('[data-total]')).toHaveText('EGP 3,076.86');
  await expect(page.locator('[data-preview-banner]')).toContainText('does not collect card details and does not create a payment');
  const links = page.locator('.checkout-links');
  for (const [name, href] of [['Refund policy', '/refund.html'], ['Privacy policy', '/privacy.html'], ['Contact us', '/contact.html']]) {
    await expect(links.getByRole('link', { name })).toHaveAttribute('href', href);
  }
  await expect(page.locator('[data-buy-link]')).toHaveAttribute('href', 'https://app.ascend-labs.cc/checkout/start?product=crm&plan=crm-growth&interval=month');
  // Read-only: no form fields, no Paymob script, no checkout-session or payment request.
  await expect(page.locator('input, select, textarea, form, iframe')).toHaveCount(0);
  expect(requests.filter((u) => /paymob|checkout-sessions/.test(u))).toEqual([]);
});

test('checkout preview: yearly interval, unknown and invoice-only plans, catalog down', async ({ page }) => {
  await page.route(/\/api\/billing\/public-catalog/, (r) => r.fulfill({ status: 200, headers: CORS, contentType: 'application/json', body: JSON.stringify({ ...CATALOG, vatBasisPoints: 1400 }) }));
  await page.goto('/checkout-preview.html?plan=crm-growth&interval=year');
  await expect(page.locator('[data-total]')).toHaveText('EGP 30,768.60');
  for (const plan of ['nope', 'dev-crm-launch']) {
    await page.goto(`/checkout-preview.html?plan=${plan}`);
    await expect(page.locator('[data-view="invalid"]'), plan).toBeVisible();
  }
  await page.unrouteAll();
  await page.route(/railway\.app/, (r) => r.fulfill({ status: 503, headers: CORS, body: '' }));
  await page.goto('/checkout-preview.html?plan=crm-growth');
  await expect(page.locator('[data-view="error"]')).toBeVisible();
});

test('pricing: each Buy now has a signed-out checkout preview link that follows the billing period', async ({ page }) => {
  await page.route(/railway\.app/, (r) => r.abort());
  await page.goto('/pricing.html');
  await expect(page.locator('a[data-preview]')).toHaveCount(await page.locator('a[data-buy]').count());
  const growth = page.locator('#crm a[data-preview][data-plan="crm-growth"]');
  await expect(growth).toHaveAttribute('href', 'checkout-preview.html?plan=crm-growth&interval=month');
  await page.locator('[data-period="yearly"]').first().click();
  await expect(growth).toHaveAttribute('href', 'checkout-preview.html?plan=crm-growth&interval=year');
});
