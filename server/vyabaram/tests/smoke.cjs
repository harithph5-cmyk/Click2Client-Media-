'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

// Isolated temp DB + clean multi-tenant production verification
const tmpDb = path.join(os.tmpdir(), `vyabaram-test-${Date.now()}.db`);
process.env.VYABARAM_DB_PATH = tmpDb;
process.env.SEED_DEMO_DATA = 'false';
process.env.VYABARAM_ADMIN_PASSWORD = 'test-admin-pass';

const { createServer } = require('../server/index');

async function req(baseUrl, pathname, options = {}) {
  const res = await fetch(`${baseUrl}${pathname}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* non-json */ }
  return { status: res.status, json, text, headers: res.headers };
}

// VYABARAM_TEST_PGLITE=<path to the @electric-sql/pglite folder> runs the same checks on Postgres.
async function usePglite() {
  const dir = process.env.VYABARAM_TEST_PGLITE;
  if (!dir) return;
  const { PGlite } = require(path.join(dir, 'dist', 'index.cjs'));
  const pg = new PGlite({ parsers: { 1700: Number, 20: Number } });
  let free = Promise.resolve(); // PGlite is one connection: hand it to one transaction at a time
  const query = async (sql, params) => {
    const r = await pg.query(sql, params);
    return { rows: r.rows, rowCount: r.affectedRows || r.rows.length };
  };
  require('../server/db').usePool({
    query: (sql, params) => free.then(() => query(sql, params)),
    connect: () => {
      let release;
      const turn = free;
      free = new Promise(resolve => { release = resolve; });
      return turn.then(() => ({ query, release }));
    }
  });
}

async function run() {
  await usePglite();
  const server = createServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Public health, HTML, PWA manifest & square icons
    const health = await req(baseUrl, '/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.json.multi_tenant, true);
    assert.equal(health.headers.get('x-frame-options'), 'DENY');

    const manifest = await req(baseUrl, '/manifest.json');
    assert.equal(manifest.status, 200);
    assert.equal(manifest.json.icons[0].src, '/vyabaram/assets/icon-192.png');

    // 2. Unauthenticated store APIs MUST be blocked (401)
    assert.equal((await req(baseUrl, '/api/products')).status, 401);
    assert.equal((await req(baseUrl, '/api/invoices')).status, 401);
    assert.equal((await req(baseUrl, '/api/settings')).status, 401);

    // 3. No public sign-up; only the admin creates shop accounts
    assert.equal((await req(baseUrl, '/api/auth/register', { method: 'POST', body: '{}' })).status, 401);
    assert.equal((await req(baseUrl, '/api/admin/shops', { method: 'POST', body: '{}' })).status, 401);
    const bossLogin = await req(baseUrl, '/api/admin/login', { method: 'POST', body: JSON.stringify({ password: process.env.VYABARAM_ADMIN_PASSWORD }) });
    const boss = { Authorization: `Bearer ${bossLogin.json.token}` };

    const shopA = { business_name: 'Madurai Shop A', owner_name: 'Owner A', phone: '9842100001', password: 'passwordA123' };
    assert.equal((await req(baseUrl, '/api/admin/shops', { method: 'POST', headers: boss, body: JSON.stringify(shopA) })).status, 201);
    const regA = await req(baseUrl, '/api/auth/login', { method: 'POST', body: JSON.stringify(shopA) });
    assert.equal(regA.status, 200);
    const headersA = { Authorization: `Bearer ${regA.json.token}` };

    const shopB = { business_name: 'Madurai Shop B', owner_name: 'Owner B', phone: '9842100002', password: 'passwordB123' };
    assert.equal((await req(baseUrl, '/api/admin/shops', { method: 'POST', headers: boss, body: JSON.stringify(shopB) })).status, 201);
    const regB = await req(baseUrl, '/api/auth/login', { method: 'POST', body: JSON.stringify(shopB) });
    assert.equal(regB.status, 200);
    const headersB = { Authorization: `Bearer ${regB.json.token}` };
    assert.equal((await req(baseUrl, '/api/admin/shops', { headers: headersA })).status, 401);
    assert.equal((await req(baseUrl, '/api/admin/shops', { headers: boss })).json.shops.length, 2);

    const shopId = (await req(baseUrl, '/api/admin/shops', { headers: boss })).json.shops.find(s => s.phone === shopB.phone).id;
    const reset = (id, password, headers) => req(baseUrl, `/api/admin/shops/${id}/password`, { method: 'POST', headers, body: JSON.stringify({ password }) });
    const login = async password => (await req(baseUrl, '/api/auth/login', { method: 'POST', body: JSON.stringify({ phone: shopB.phone, password }) })).status;
    assert.equal((await reset(shopId, 'newpass123', headersA)).status, 401);
    assert.equal((await reset(shopId, '123', boss)).status, 400);
    assert.equal((await reset(9999, 'newpass123', boss)).status, 404);
    assert.equal((await reset(shopId, 'newpass123', boss)).status, 200);
    assert.equal(await login(shopB.password), 401);
    assert.equal(await login('newpass123'), 200);
    assert.equal((await req(baseUrl, '/api/products', { headers: headersB })).status, 401); // reset signed B out
    headersB.Authorization = `Bearer ${(await req(baseUrl, '/api/auth/login', { method: 'POST', body: JSON.stringify({ phone: shopB.phone, password: 'newpass123' }) })).json.token}`;

    // 20 simultaneous wrong passwords: 2 refusals, then locked, even for the right password
    const burst = await Promise.all(Array.from({ length: 20 }, () => login('wrong-guess')));
    assert.deepEqual([burst.filter(s => s === 401).length, burst.filter(s => s === 429).length], [2, 18]);
    assert.equal(await login('newpass123'), 429);
    assert.equal((await reset(shopId, 'newpass456', boss)).status, 200);
    assert.equal(await login('newpass456'), 200);
    headersB.Authorization = `Bearer ${(await req(baseUrl, '/api/auth/login', { method: 'POST', body: JSON.stringify({ phone: shopB.phone, password: 'newpass456' }) })).json.token}`;

    // 4. Shop A creates product & GST invoice -> verify Shop B sees ZERO of Shop A's data
    const prodA = await req(baseUrl, '/api/products', {
      method: 'POST',
      headers: headersA,
      body: JSON.stringify({
        name: 'Shop A Ponni Rice',
        selling_price: 120,
        purchase_price: 90,
        gst_rate: 12,
        stock_qty: 20
      })
    });
    assert.equal(prodA.status, 201);
    const prodId = prodA.json.product.id;

    const invA = await req(baseUrl, '/api/invoices', {
      method: 'POST',
      headers: headersA,
      body: JSON.stringify({
        invoice_type: 'GST',
        tax_mode: 'INTRA',
        payment_mode: 'UPI',
        items: [{ product_id: prodId, product_name: 'Shop A Ponni Rice', qty: 2, unit_price: 120, gst_rate: 12 }]
      })
    });
    assert.equal(invA.status, 201);
    assert.equal(invA.json.invoice.grand_total, 268.8);

    // Cross-tenant isolation assertions
    const prodsB = await req(baseUrl, '/api/products', { headers: headersB });
    assert.equal(prodsB.json.products.length, 0);

    const invsB = await req(baseUrl, '/api/invoices', { headers: headersB });
    assert.equal(invsB.json.invoices.length, 0);

    const stealInv = await req(baseUrl, `/api/invoices/${invA.json.invoice.id}`, { headers: headersB });
    assert.equal(stealInv.status, 404);

    // 5. Return bill restores stock for Shop A
    const retA = await req(baseUrl, `/api/invoices/${invA.json.invoice.id}/action`, {
      method: 'POST',
      headers: headersA,
      body: JSON.stringify({ action: 'RETURN', reason: 'Damaged pack', refund_amount: 268.8 })
    });
    assert.equal(retA.status, 200);
    assert.equal(retA.json.invoice.bill_status, 'Returned');

    const prodsAAfter = await req(baseUrl, '/api/products', { headers: headersA });
    assert.equal(prodsAAfter.json.products[0].stock_qty, 20);

    // Same bill sent 10 times at once is saved once and takes stock once
    const sale = JSON.stringify({ client_ref: 'bill-ref-1', items: [{ product_id: prodId, product_name: 'Rice', qty: 3, unit_price: 10 }] });
    const sent = await Promise.all(Array.from({ length: 10 }, () => req(baseUrl, '/api/invoices', { method: 'POST', headers: headersA, body: sale })));
    assert.equal(new Set(sent.map(r => r.json.invoice.id)).size, 1);
    assert.equal((await req(baseUrl, '/api/products', { headers: headersA })).json.products[0].stock_qty, 17);

    // 10 shops billing at the same time: every shop sees its own bills only
    const shops = await Promise.all(Array.from({ length: 10 }, async (_, i) => {
      const account = { business_name: `Load ${i}`, owner_name: 'O', phone: `97000000${10 + i}`, password: 'loadpass1' };
      await req(baseUrl, '/api/admin/shops', { method: 'POST', headers: boss, body: JSON.stringify(account) });
      const { json } = await req(baseUrl, '/api/auth/login', { method: 'POST', body: JSON.stringify(account) });
      return { name: account.business_name, headers: { Authorization: `Bearer ${json.token}` } };
    }));
    await Promise.all(shops.flatMap(s => Array.from({ length: 5 }, (_, n) => req(baseUrl, '/api/invoices', {
      method: 'POST', headers: s.headers,
      body: JSON.stringify({ client_ref: `r${n}`, customer_name: s.name, items: [{ product_name: 'x', qty: 1, unit_price: 5 }] })
    }))));
    for (const s of shops) {
      const { invoices } = (await req(baseUrl, '/api/invoices', { headers: s.headers })).json;
      assert.equal(invoices.length, 5);
      assert.ok(invoices.every(i => i.customer_name === s.name));
      assert.equal(new Set(invoices.map(i => i.invoice_no)).size, 5);
    }

    // 6. ₹149 Subscription payment -> Pending Verification -> Admin Approve
    const badSub = await req(baseUrl, '/api/subscriptions/pay', {
      method: 'POST',
      headers: headersA,
      body: JSON.stringify({ payment_method: 'UPI', payment_ref: '' })
    });
    assert.equal(badSub.status, 400);

    const subA = await req(baseUrl, '/api/subscriptions/pay', {
      method: 'POST',
      headers: headersA,
      body: JSON.stringify({ payment_method: 'UPI', payment_ref: '433412345678' })
    });
    assert.equal(subA.status, 201);
    assert.equal(subA.json.status, 'Pending Verification');

    // Admin lock check + approve
    assert.equal((await req(baseUrl, '/api/admin/subscribers')).status, 401);
    const adminLogin = await req(baseUrl, '/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ password: process.env.VYABARAM_ADMIN_PASSWORD })
    });
    assert.equal(adminLogin.status, 200);
    const adminHeaders = { Authorization: `Bearer ${adminLogin.json.token}` };

    const adminSubs = await req(baseUrl, '/api/admin/subscribers', { headers: adminHeaders });
    const pending = adminSubs.json.subscribers.find(s => s.status === 'Pending Approval');
    assert.ok(pending);

    const approve = await req(baseUrl, `/api/admin/subscribers/${pending.id}/approve`, {
      method: 'POST',
      headers: adminHeaders
    });
    assert.equal(approve.status, 200);
    assert.equal(approve.json.approved, true);

    console.log('ALL MULTI-TENANT PRODUCTION TESTS PASSED!');
  } finally {
    server.close();
    try { fs.unlinkSync(tmpDb); } catch { /* ignore */ }
    try { fs.unlinkSync(`${tmpDb}-wal`); } catch { /* ignore */ }
    try { fs.unlinkSync(`${tmpDb}-shm`); } catch { /* ignore */ }
  }
}

run().catch(err => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
