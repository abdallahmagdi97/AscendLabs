import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

const MARKETING = ['index', 'products', 'pricing', 'about', 'contact', 'business-suite', 'broker-crm', 'developer-crm', 'agent', 'whatsapp-campaigns'];
const OTHER = ['privacy', 'terms', 'refund', 'acceptable-use', '404'];
const ALL = [...MARKETING, ...OTHER];
// The live API is cross-origin from localhost, so its calls fail here; those are not site errors.
const NETWORK_NOISE = /railway\.app|CORS|ERR_FAILED|ERR_CONNECTION|status of 4\d\d|Turnstile|challenges\.cloudflare/i;

function trackErrors(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !NETWORK_NOISE.test(m.text())) errors.push(m.text()); });
  return errors;
}

for (const name of ALL) {
  test(`${name}: no horizontal overflow, no JS errors`, async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto(`/${name}.html`);
    await page.waitForLoadState('load');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });
}

for (const name of ALL.filter((n) => n !== '404')) {
  test(`${name}: SEO basics`, async ({ page }) => {
    await page.goto(`/${name}.html`);
    expect(await page.title()).toMatch(/\S/);
    await expect(page.locator('meta[name="description"]')).toHaveCount(1);
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
    await expect(page.locator('h1')).toHaveCount(1);
  });
}

for (const name of MARKETING) {
  test(`${name}: Anora widget mount kept`, async ({ page }) => {
    await page.goto(`/${name}.html`);
    await expect(page.locator('link[href*="assets/anora.css"]')).toHaveCount(1);
    await expect(page.locator('script[src*="assets/anora.js"]')).toHaveCount(1);
  });
}

test('internal links resolve (no dead pages)', async ({ page, request }) => {
  const seen = new Set();
  for (const name of ALL) {
    await page.goto(`/${name}.html`);
    const hrefs = await page.$$eval('a[href]', (as) => as.map((a) => a.getAttribute('href')));
    for (const h of hrefs) {
      if (/^(https?:|mailto:|tel:|#)/.test(h)) continue;
      seen.add(h.split('#')[0].split('?')[0].replace(/^\//, '') || 'index.html');
    }
  }
  for (const target of seen) {
    const res = await request.get(`/${target}`);
    expect(res.status(), `/${target}`).toBe(200);
  }
});

test('desktop nav and primary CTAs navigate', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop navigation');
  await page.goto('/index.html');
  await page.getByRole('link', { name: 'Pricing', exact: true }).first().click();
  await expect(page).toHaveURL(/pricing\.html/);
  await page.goto('/index.html');
  await page.locator('.hero2').getByRole('link', { name: /Book a Demo/ }).click();
  await expect(page).toHaveURL(/contact\.html/);
  await page.goto('/index.html');
  await page.getByRole('button', { name: /^Products/ }).click();
  await expect(page.locator('#menu-products')).toBeVisible();
  await page.keyboard.press('Escape');
});

test('mobile menu opens and closes', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'mobile navigation');
  await page.goto('/index.html');
  const toggle = page.locator('[data-mobile-toggle]');
  await toggle.click();
  await expect(page.locator('#mobile-menu')).toBeVisible();
  await page.locator('[data-mobile-close]').click();
  await expect(page.locator('#mobile-menu')).toBeHidden();
});

test.describe('reduced motion', () => {
  test.beforeEach(async ({ page }) => { await page.emulateMedia({ reducedMotion: 'reduce' }); });
  test('entrance elements are fully visible and static', async ({ page }) => {
    await page.goto('/index.html');
    expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true);
    const o = await page.evaluate(() => [...document.querySelectorAll('[data-rise]')].map((e) => getComputedStyle(e).opacity + '|' + getComputedStyle(e).animationName));
    expect(o.length).toBeGreaterThan(0);
    for (const v of o) expect(v).toBe('1|none');
  });
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  for (const name of ['index', 'broker-crm', 'agent']) {
    test(`${name}: content is visible and readable`, async ({ page }) => {
      await page.goto(`/${name}.html`);
      await expect(page.locator('h1')).toBeVisible();
      const hidden = await page.evaluate(() => [...document.querySelectorAll('main h2, main h3')].filter((e) => e.closest('[hidden]') === null && getComputedStyle(e).visibility === 'hidden').length);
      expect(hidden).toBe(0);
      const faded = await page.evaluate(() => [...document.querySelectorAll('main [data-rise], main [data-scroll]')].filter((e) => Number(getComputedStyle(e).opacity) < 1).length);
      expect(faded).toBe(0);
    });
  }
});

test('sticky story advances while scrolling (motion allowed)', async ({ page }) => {
  await page.goto('/index.html');
  const story = page.locator('.story');
  await story.scrollIntoViewIfNeeded();
  const steps = page.locator('.story [data-step]');
  const last = (await steps.count()) - 1;
  await steps.nth(last).evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await expect(story).toHaveAttribute('data-active', String(last));
});

test('Coming-soon items are marked on every product page', async ({ page }) => {
  const rowChip = async (url, text) => {
    await page.goto(url);
    const row = page.locator('.row-item', { hasText: text }).first();
    await expect(row.locator('.chip-soon'), `${url} ${text}`).toHaveCount(1);
  };
  await rowChip('/broker-crm.html', 'WhatsApp click-to-chat');
  await rowChip('/broker-crm.html', 'Mobile apps');
  await rowChip('/agent.html', 'Bookings');
  for (const t of ['Holds and reservations', 'Contracts and collections', 'Broker network', 'Developer dashboard', 'Price lists']) await rowChip('/developer-crm.html', t);
  // What exists today in Developer Edition is labelled Early access, not Coming soon.
  await page.goto('/developer-crm.html');
  for (const t of ['Projects, phases and buildings', 'Units and Excel import']) await expect(page.locator('.row-item', { hasText: t }).first().locator('.chip-early')).toHaveCount(1);
});

test('prices shown on product pages match pricing.html', async () => {
  const pricing = readFileSync('pricing.html', 'utf8');
  for (const [file, amounts] of [['index', ['EGP 1,049']], ['broker-crm', ['EGP 1,049', 'EGP 2,699']], ['agent', ['EGP 1,049']]]) {
    const html = readFileSync(`${file}.html`, 'utf8');
    const found = [...html.matchAll(/EGP \d[\d,]*/g)].map((m) => m[0]);
    for (const a of amounts) expect(found, `${file} mentions ${a}`).toContain(a);
    for (const f of found) expect(pricing, `${file} ${f} exists on pricing.html`).toContain(f);
  }
});

test('assets stay within the site Content-Security-Policy', async () => {
  const vercel = JSON.parse(readFileSync('vercel.json', 'utf8'));
  const csp = vercel.headers.find((h) => h.source === '/(.*)').headers.find((h) => h.key === 'Content-Security-Policy').value;
  const dir = (n) => (csp.split(';').map((s) => s.trim()).find((s) => s.startsWith(n + ' ')) || '').split(' ').slice(1);
  const scriptSrc = dir('script-src');
  const styleSrc = dir('style-src');
  for (const name of MARKETING) {
    const html = readFileSync(`${name}.html`, 'utf8');
    for (const [, src] of html.matchAll(/<script[^>]+src="([^"]+)"/g)) {
      if (/^https?:/.test(src)) expect(scriptSrc.some((s) => src.startsWith(s)), `${name} script ${src}`).toBe(true);
    }
    for (const [, href] of html.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/g)) {
      if (/^https?:/.test(href)) expect(styleSrc.some((s) => href.startsWith(s)), `${name} style ${href}`).toBe(true);
    }
    // No inline event handlers or inline scripts (script-src has no 'unsafe-inline').
    expect(html).not.toMatch(/\son(click|load|error)=/i);
    expect([...html.matchAll(/<script(?![^>]*(src=|type="application\/ld\+json"))[^>]*>/g)].length, `${name} inline scripts`).toBe(0);
  }
});

test('checkout and sign-in files are untouched by the redesign', async () => {
  for (const f of ['checkout.html', 'checkout.css', 'checkout.js', 'sign-in.html']) {
    const p = f.endsWith('.html') ? f : `assets/${f}`;
    const html = readFileSync(p, 'utf8');
    expect(html).not.toContain('system.css');
    expect(html).not.toContain('motion.css');
  }
});

test.describe('screenshot regression (reduced motion)', () => {
  test.beforeEach(async ({ page }) => { await page.emulateMedia({ reducedMotion: 'reduce' }); });
  for (const name of ['index', 'products', 'broker-crm', 'agent', 'pricing', 'business-suite', 'developer-crm', 'about', 'contact']) {
    test(`${name}: first screen`, async ({ page }) => {
      await page.route(/railway\.app/, (r) => r.abort());
      await page.goto(`/${name}.html`);
      await page.waitForLoadState('load');
      await page.waitForTimeout(400);
      await expect(page).toHaveScreenshot(`${name}.png`, { animations: 'disabled' });
    });
  }
});

test('WhatsApp Campaigns page: real screenshot, pricing matches, deep link opens the WhatsApp plans', async ({ page }) => {
  await page.goto('/whatsapp-campaigns.html');
  const img = page.locator('.shot img').first();
  await expect(img).toBeVisible();
  expect(await img.evaluate((i) => i.naturalWidth)).toBeGreaterThan(1000);
  const pricing = readFileSync('pricing.html', 'utf8');
  for (const p of ['EGP </span>1,599', 'EGP </span>3,249', 'EGP </span>5,449']) expect(pricing).toContain(p);
  await page.goto('/pricing.html#whatsapp');
  await expect(page.locator('#whatsapp')).toBeVisible();
});

test('fonts are self-hosted (no Google Fonts on marketing pages)', async ({ page }) => {
  for (const name of MARKETING) expect(readFileSync(`${name}.html`, 'utf8')).not.toContain('fonts.googleapis.com');
  await page.goto('/index.html');
  await page.waitForLoadState('load');
  const ok = await page.evaluate(async () => { await document.fonts.ready; return ['Inter', 'Instrument Serif'].every((f) => [...document.fonts].some((x) => x.family.replace(/"/g, '') === f && x.status === 'loaded')); });
  expect(ok).toBe(true);
});

test('Anora: a Turnstile widget that never answers ends in a clear message, not endless typing dots', async ({ page }) => {
  await page.route(/\/api\/anora\/public\/status/, (r) => r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, body: '{}' }));
  await page.route(/challenges\.cloudflare\.com\/turnstile/, (r) => r.fulfill({
    status: 200, contentType: 'text/javascript',
    body: 'window.turnstile={render:function(){return "w1"},execute:function(){},reset:function(){},remove:function(){}};setTimeout(function(){window.__anoraTurnstileReady&&window.__anoraTurnstileReady()},0);',
  }));
  await page.clock.install();
  await page.goto('/index.html');
  await page.locator('.anora-launcher').click();
  await page.locator('.anora-input').fill('Hello');
  await page.locator('.anora-send').click();
  await expect(page.locator('.anora-typing')).toHaveCount(1);
  await page.waitForFunction(() => window.turnstile && typeof window.turnstile.execute === 'function');
  await page.clock.runFor(16000);
  await expect(page.locator('.anora-typing')).toHaveCount(0);
  await expect(page.locator('.anora-msg.anora-assistant').last()).toContainText('could not confirm you are not a robot');
  await expect(page.locator('.anora-input')).toBeEnabled();
});

// ---------- Naming: no customer-facing "CRM" product names (internal identifiers are not text and are not scanned) ----------
const PAGES_BUILT = [...ALL, 'sign-in'];
const FORBIDDEN = [/Ascend CRM/i, /Broker CRM/i, /Developer CRM/i, /For the firm/i, /Sales software for real estate/i];
// Text a visitor or a search engine reads: title, meta content, JSON-LD, image alt text and the visible body.
// Attributes such as href, class, id, data-* and plan codes are not included.
function customerText(html) {
  const title = (html.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || '';
  const metas = [...html.matchAll(/<meta\s+(?:name|property)="[^"]+"\s+content="([^"]*)"/g)].map((m) => m[1]);
  const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  const body = (html.split('<body>')[1] || '')
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ')
    .replace(/<[^>]+>/g, ' ');
  const alts = [...html.matchAll(/\balt="([^"]*)"/g)].map((m) => m[1]);
  return [title, ...metas, ...ld, body, ...alts].join('\n').replace(/&amp;/g, '&').replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ');
}
// The bare word "CRM" may remain only in these search-facing sentences (FAQ questions and answers, meta descriptions, one explainer headline).
const CRM_ALLOWED = [
  /Is Ascend a CRM\?/, /Is Ascend Business Suite a CRM\?/, /everything a real estate CRM does/,
  /A CRM stores contacts\. Ascend runs the brokerage\./, /The real estate CRM, and more/,
];

test('naming: no forbidden customer-facing product names on any built page', async () => {
  for (const name of PAGES_BUILT) {
    const text = customerText(readFileSync(`${name}.html`, 'utf8'));
    for (const re of FORBIDDEN) expect(text, `${name}.html contains ${re}`).not.toMatch(re);
  }
});

test('naming: the word CRM appears only in the allow-listed search-facing sentences', async () => {
  for (const name of PAGES_BUILT) {
    let text = customerText(readFileSync(`${name}.html`, 'utf8'));
    for (const ok of CRM_ALLOWED) text = text.split(new RegExp(ok.source, 'gi')).join(' ');
    expect(text.match(/.{0,40}\bCRMs?\b.{0,40}/g) || [], `${name}.html has CRM outside the allow-list`).toEqual([]);
  }
});

test('naming: every name in the pages comes from src/config/names.json (no unfilled placeholders)', async () => {
  for (const name of PAGES_BUILT) expect(readFileSync(`${name}.html`, 'utf8')).not.toMatch(/\{\{n\./);
});

test('redirect: /crm.html permanently redirects to /business-suite.html (301) and the hub is canonical', async ({ request, page }) => {
  const vercel = JSON.parse(readFileSync('vercel.json', 'utf8'));
  const rule = vercel.redirects.find((r) => r.source === '/crm.html');
  expect(rule).toMatchObject({ destination: '/business-suite.html', statusCode: 301 });
  const res = await request.get('/crm.html', { maxRedirects: 0 });
  expect(res.status()).toBe(301);
  expect(res.headers().location).toBe('/business-suite.html');
  await page.goto('/crm.html');
  await expect(page).toHaveURL(/business-suite\.html$/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://www.ascend-labs.cc/business-suite.html');
  const sitemap = readFileSync('sitemap.xml', 'utf8');
  expect(sitemap).toContain('/business-suite.html');
  expect(sitemap).not.toContain('/crm.html');
  expect(sitemap).not.toContain('2026-11-22');
});

test('contact: ?product= values deep-link to the product select without changing URLs', async ({ page }) => {
  const cases = { crm: 'broker-crm', 'broker-crm': 'broker-crm', 'developer-crm': 'developer-crm', agent: 'agent', email: 'campaigns', whatsapp: 'campaigns', campaigns: 'campaigns' };
  for (const [q, want] of Object.entries(cases)) {
    await page.goto(`/contact.html?product=${q}&intent=quote`);
    await expect(page.locator('#f-product'), q).toHaveValue(want);
    await expect(page.locator('#f-intent')).toHaveValue('quote');
  }
});

test('expanded CRM tiers lead to checkout or custom sales at the seat limit', async ({ page }) => {
  await page.route('**/api/billing/public-catalog', (route) => route.abort());
  await page.goto('/pricing.html#crm');
  const broker = page.getByRole('tabpanel', { name: 'Brokerage Edition' });
  for (const [name, seats, price, plan] of [
    ['Business 50', 50, '26,999', 'crm-business-50'],
    ['Corporate 100', 100, '48,999', 'crm-corporate-100'],
    ['Enterprise 200', 200, '86,999', 'crm-enterprise-200'],
  ]) {
    const card = broker.locator('article').filter({ has: page.getByRole('heading', { name, exact: true }) });
    await expect(card.getByText(`Up to ${seats} users`, { exact: true })).toBeVisible();
    await expect(card.locator('.pv-monthly')).toContainText(price);
    await expect(card.getByRole('link', { name: 'Buy now' })).toHaveAttribute('href', new RegExp(`plan=${plan}`));
  }
  await expect(broker.getByText('More than 200 users', { exact: true })).toBeVisible();
  await expect(broker.getByRole('link', { name: 'Contact sales', exact: true })).toHaveAttribute('href', /product=broker-crm&intent=quote/);

  await page.getByRole('tab', { name: 'Developer Edition' }).click();
  const developers = page.getByRole('tabpanel', { name: 'Developer Edition' });
  const enterprisePlus = developers.locator('article').filter({ has: page.getByRole('heading', { name: 'Enterprise Plus', exact: true }) });
  await expect(enterprisePlus.getByText('Up to 500 users', { exact: true })).toBeVisible();
  await expect(enterprisePlus.locator('.pv-monthly')).toContainText('243,999');
  await page.getByRole('button', { name: 'Yearly', exact: true }).click();
  await expect(enterprisePlus.locator('.pv-yearly')).toContainText('2,342,390');
  await expect(developers.getByRole('link', { name: 'Contact sales for a custom plan' })).toHaveAttribute('href', /product=developer-crm&intent=quote/);
});

test('pricing: honest yearly wording and trial wording', async ({ page }) => {
  const html = readFileSync('pricing.html', 'utf8');
  expect(html).not.toContain('Save up to 20%');
  expect(html).not.toContain('One trial per company, per product');
  expect(html).toContain('One free trial per company');
  expect(html).toContain('Prices in Egyptian pounds (EGP)');
  await page.goto('/pricing.html#developer');
  await expect(page.locator('[data-save-badge]')).toHaveText('Yearly: 20% off');
  await page.goto('/pricing.html#email');
  await expect(page.locator('[data-save-badge]')).toHaveText('Yearly: 2 months free');
});

test('claims: no undated launch promise, no pipeline-board claim, Developer Edition is labelled early access', async () => {
  for (const name of ALL) {
    const text = customerText(readFileSync(`${name}.html`, 'utf8'));
    expect(text, name).not.toMatch(/coming in January/i);
    expect(text, name).not.toMatch(/A board from new enquiry to won deal/i);
    expect(text, name).not.toMatch(/Illustrative UI/);
  }
  for (const name of ['developer-crm', 'business-suite', 'products', 'pricing']) expect(customerText(readFileSync(`${name}.html`, 'utf8')), name).toMatch(/early access/i);
});

test('pricing: every plan tab sits inside the billing toggle, so only the chosen period shows', async ({ page }) => {
  await page.goto('/pricing.html');
  for (const tab of ['crm', 'developer', 'agent', 'email', 'whatsapp']) {
    await page.click(`#tab-${tab}`);
    const panel = page.locator(`#${tab}`);
    expect(await panel.evaluate((el) => !!el.closest('[data-pricing]')), `${tab} is inside [data-pricing]`).toBe(true);
    await expect(panel.locator('.pv-yearly:visible'), `${tab}: no yearly price on monthly`).toHaveCount(0);
    await page.click('[data-period="yearly"]');
    await expect(panel.locator('.pv-monthly:visible'), `${tab}: no monthly price on yearly`).toHaveCount(0);
    await page.click('[data-period="monthly"]');
  }
});
