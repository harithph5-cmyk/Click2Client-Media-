'use strict';

// Readable Google Sheets copy of each shop's records, through the Apps Script in
// ../google-apps-script.gs. The database stays the source of truth: if Google is
// slow or down, billing is unaffected and the copy is retried a minute later.
// ponytail: rewrites a shop's whole sheet after a change; send only new rows if shops grow large.

const URL_ = () => (process.env.VYABARAM_SHEETS_URL || '').trim();
const SECRET = () => (process.env.VYABARAM_SHEETS_SECRET || '').trim();
const enabled = () => Boolean(URL_() && SECRET());

const QUERIES = {
  Bills: 'SELECT invoice_no, invoice_date, customer_name, customer_phone, invoice_type, subtotal, discount, tax_total, grand_total, amount_paid, balance_due, payment_status, payment_mode, bill_status, created_at FROM invoices WHERE shop_id = ? ORDER BY id',
  'Bill Items': 'SELECT inv.invoice_no, ii.product_name, ii.qty, ii.unit, ii.unit_price, ii.gst_rate, ii.line_total FROM invoice_items ii JOIN invoices inv ON inv.id = ii.invoice_id WHERE inv.shop_id = ? ORDER BY ii.id',
  Products: 'SELECT sku, barcode, name, name_ta, category, unit, purchase_price, selling_price, gst_rate, stock_qty, low_stock_threshold FROM products WHERE shop_id = ? ORDER BY id',
  Suppliers: 'SELECT name, contact_person, phone, gstin, category, address, balance_payable FROM suppliers WHERE shop_id = ? ORDER BY id',
  Expenses: 'SELECT expense_date, title, category, amount, payment_mode, reference, notes FROM expenses WHERE shop_id = ? ORDER BY id',
};

const dirty = new Set();
let database = null;
let timer = null;
let flushing = false;

async function syncShop(db, shopId) {
  const shop = await db.prepare('SELECT id, business_name, phone FROM shops WHERE id = ?').get(shopId);
  if (!shop) return;
  const tabs = {};
  for (const [name, sql] of Object.entries(QUERIES)) {
    const rows = await db.prepare(sql).all(shopId);
    const header = sql.slice(7, sql.indexOf(' FROM ')).split(', ').map((c) => c.replace(/^\w+\./, ''));
    tabs[name] = [header, ...rows.map((r) => header.map((h) => r[h] ?? ''))];
  }
  const res = await fetch(URL_(), {
    method: 'POST',
    body: JSON.stringify({ secret: SECRET(), shop, tabs }),
    signal: AbortSignal.timeout(60_000),
  });
  const reply = await res.json().catch(() => ({}));
  if (!res.ok || !reply.ok) throw new Error(reply.error || `Apps Script answered ${res.status}`);
}

async function flush() {
  if (flushing || !database) return;
  flushing = true;
  try {
    for (const shopId of [...dirty]) {
      dirty.delete(shopId);
      try {
        await syncShop(database, shopId);
      } catch (err) {
        dirty.add(shopId);
        console.warn(`[Vyabaram] Google Sheets copy for shop ${shopId} will be retried: ${err.message}`);
      }
    }
  } finally {
    flushing = false;
  }
}

function markDirty(shopId) {
  if (enabled()) dirty.add(Number(shopId));
}

/** Called once the database is ready. Re-copies every shop, in case a restart lost pending changes. */
async function start(db) {
  if (!enabled() || timer) return;
  database = db;
  for (const s of await db.prepare('SELECT id FROM shops').all()) markDirty(s.id);
  timer = setInterval(flush, 60_000);
  timer.unref();
}

module.exports = { start, markDirty, flush, enabled };
