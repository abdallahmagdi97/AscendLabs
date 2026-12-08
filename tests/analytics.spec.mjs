import { test, expect } from '@playwright/test';

// Cookieless events (demo_click, form_success) in assets/site.js. They are off by default (`var eventsOn = false`).
// The enabled path is tested by serving a copy of site.js with the switch flipped; Vercel's script is stubbed, nothing leaves the machine.
const STUB = 'window.__va = (window.vaq || []).map(function (a) { return [].slice.call(a); }); window.va = function () { window.__va.push([].slice.call(arguments)); };';

async function stubbed(page, { on }) {
  const requests = [];
  page.on('request', (r) => { if (/_vercel|insights/.test(r.url())) requests.push(r.url()); });
  await page.route('**/_vercel/insights/script.js', (r) => r.fulfill({ contentType: 'text/javascript', body: STUB }));
  if (on) {
    await page.route(/\/assets\/site\.js/, async (route) => {
      const res = await route.fetch();
      const body = (await res.text()).replace('var eventsOn = false;', 'var eventsOn = true;');
      await route.fulfill({ response: res, body });
    });
  }
  return requests;
}

// Like Vercel's own script, the stub takes over the queued calls once it has loaded.
async function events(page) {
  await page.waitForFunction(() => Array.isArray(window.__va));
  return page.evaluate(() => window.__va.map((a) => a[1]));
}
// Keep the click on the page so the recorded events can be read.
async function stayOnPage(page) {
  await page.evaluate(() => document.addEventListener('click', (e) => { if (e.target.closest('a')) e.preventDefault(); }, true));
}

test('inert by default: no analytics script, no request, no queue, no cookie', async ({ page, context }) => {
  const requests = await stubbed(page, { on: false });
  await page.goto('/business-suite.html');
  await stayOnPage(page);
  await page.locator('a[href*="contact.html"]:visible').first().click();
  expect(requests).toEqual([]);
  expect(await page.evaluate(() => typeof window.va + typeof window.vaq)).toBe('undefinedundefined');
  await expect(page.locator('script[src*="_vercel"]')).toHaveCount(0);
  expect(await context.cookies()).toEqual([]);
});

test('empty Cloudflare beacon token: no beacon script is added', async ({ page }) => {
  await page.goto('/index.html');
  await expect(page.locator('script[src*="cloudflareinsights"]')).toHaveCount(0);
});

test('enabled: Book a Demo sends demo_click with page and product only', async ({ page }) => {
  const requests = await stubbed(page, { on: true });
  await page.goto('/broker-crm.html');
  await stayOnPage(page);
  await page.getByRole('link', { name: /Book a Demo/ }).first().click();
  expect(await events(page)).toEqual([{ name: 'demo_click', data: { page: '/broker-crm.html', product: 'broker-crm' } }]);
  expect(requests.length).toBe(1);
});

test('enabled: hyphenated product values and a link with no product', async ({ page }) => {
  await stubbed(page, { on: true });
  await page.goto('/business-suite.html');
  await stayOnPage(page);
  await page.getByRole('link', { name: /Request early access/ }).first().click();
  expect(await events(page)).toEqual([{ name: 'demo_click', data: { page: '/business-suite.html', product: 'developer-crm' } }]);
  await page.goto('/about.html');
  await stayOnPage(page);
  await page.locator('a[href$="contact.html"]:visible').first().click();
  expect(await events(page)).toEqual([{ name: 'demo_click', data: { page: '/about.html', product: 'general' } }]);
});

test('enabled: contact form success sends form_success without any typed content', async ({ page }) => {
  await stubbed(page, { on: true });
  await page.route('**/api/public/contact', (r) => r.fulfill({ status: 202, contentType: 'application/json', body: '{}' }));
  await page.route('**/challenges.cloudflare.com/**', (r) => r.abort());
  await page.route('**/contact.html*', async (route) => {
    const res = await route.fetch();
    // Turnstile is blocked here, so serve the form without its site key.
    const body = (await res.text()).replace(/data-turnstile-sitekey="[^"]*"/, '');
    await route.fulfill({ response: res, body });
  });
  await page.goto('/contact.html?product=developer-crm&intent=demo');
  await page.fill('#f-name', 'Sara Secret');
  await page.fill('#f-email', 'sara.secret@example.com');
  await page.fill('#f-company', 'Secret Co');
  await page.selectOption('#f-role', { index: 1 });
  await page.selectOption('#f-product', 'broker-crm');
  await page.fill('#f-message', 'private words');
  await page.locator('#form-submit').click();
  await expect(page.locator('#form-success')).toBeVisible();
  const ev = await events(page);
  expect(ev).toEqual([{ name: 'form_success', data: { page: '/contact.html', mode: 'api' } }]);
  expect(JSON.stringify(ev)).not.toMatch(/secret|private|example\.com/i);
});
