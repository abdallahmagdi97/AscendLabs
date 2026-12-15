// A read-only checkout preview for signed-out visitors (Paymob's merchant review): ?plan=<code>&interval=month|year.
// Prices come from the backend's public price list, the same catalog the real checkout charges from. This page collects nothing,
// loads no payment script and creates no checkout session or payment; the real checkout stays behind sign-in.

const CATALOG = 'https://ascend-labs-crm-backend-production.up.railway.app/api/billing/public-catalog';
const APPS = { crm: 'https://app.ascend-labs.cc', campaigns: 'https://campaigns.ascend-labs.cc', whatsapp: 'https://campaigns.ascend-labs.cc' };
const params = new URLSearchParams(location.search);
const code = params.get('plan') || '';
const interval = params.get('interval') === 'year' ? 'year' : 'month';
const $ = (sel) => document.querySelector(sel);

function show(view) {
  document.querySelectorAll('[data-view]').forEach((el) => { el.hidden = el.getAttribute('data-view') !== view; });
}

/** Piasters as "EGP 2,699.00". */
export function egp(minor) {
  return 'EGP ' + (minor / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** VAT on a net amount in piasters, rounded half up: the backend's BillingMoney.WithVat. */
export function vatOf(netMinor, basisPoints) {
  return Math.floor((netMinor * basisPoints + 5000) / 10000);
}

async function run() {
  let catalog;
  try {
    const res = await fetch(CATALOG, { credentials: 'omit' });
    if (!res.ok) throw new Error(String(res.status));
    catalog = await res.json();
  } catch (e) {
    show('error');
    return;
  }
  const plan = (catalog.plans || []).find((p) => p.code === code);
  const net = plan && (interval === 'year' ? plan.annualEgpMinor : plan.monthlyEgpMinor);
  // Self-serve plans only: Developer CRM is billed by invoice and has no Buy now.
  if (!plan || plan.code.startsWith('dev-') || typeof net !== 'number' || typeof catalog.vatBasisPoints !== 'number') {
    show('invalid');
    return;
  }
  const vat = vatOf(net, catalog.vatBasisPoints);
  $('[data-plan-name]').textContent = plan.name;
  $('[data-plan]').textContent = plan.name;
  $('[data-interval]').textContent = interval === 'year' ? 'Yearly' : 'Monthly';
  $('[data-subtotal]').textContent = egp(net);
  $('[data-vat-label]').textContent = 'VAT (' + catalog.vatBasisPoints / 100 + '%)';
  $('[data-vat]').textContent = egp(vat);
  $('[data-total]').textContent = egp(net + vat);
  $('[data-renews]').textContent = 'Renews every ' + interval + ' at ' + egp(net + vat) + ' including VAT until you cancel.';
  const app = APPS[plan.product];
  if (app) {
    $('[data-buy-link]').href = app + '/checkout/start?product=' + encodeURIComponent(plan.product) +
      '&plan=' + encodeURIComponent(plan.code) + '&interval=' + interval;
  }
  document.title = plan.name + ' checkout preview (Test Mode) — Ascend Labs';
  show('preview');
}

run();
