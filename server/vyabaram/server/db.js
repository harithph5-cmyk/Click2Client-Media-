'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { pgStore, sqliteStore, createPool, preparePostgres } = require('./store');
const sheets = require('./sheets');
const { hashPassword, IS_PROD } = require('./auth');

const { DATA_DIR } = require('./paths');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = process.env.VYABARAM_DB_PATH || path.join(DATA_DIR, 'vyabaram.db');

let opening = null;
let testPool = null;
const usePool = (pool) => { testPool = pool; };

function openSqlite() {
  const db = new DatabaseSync(DB_PATH);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  initSchema(db);
  ensureColumn(db, 'invoices', 'client_ref', 'TEXT');
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS invoices_client_ref ON invoices (shop_id, client_ref)');
  return db;
}

async function open() {
  const url = (process.env.VYABARAM_DATABASE_URL || '').trim();
  let store;
  if (url || testPool) {
    const pool = testPool || createPool(url);
    await preparePostgres(pool, SCHEMA, DB_PATH, openSqlite);
    store = pgStore(pool);
  } else {
    const raw = openSqlite();
    if (process.env.SEED_DEMO_DATA === 'true') seedIfEmpty(raw);
    store = sqliteStore(raw);
  }
  await sheets.start(store);
  return store;
}

// A failed start is retried on the next request. With Postgres configured there is
// deliberately no fallback to the file: bills must never split across two stores.
function getDb() {
  opening ||= open().catch((err) => { opening = null; throw err; });
  return opening;
}

function ensureColumn(db, table, column, definition) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all();
  if (!cols.some(c => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

function isoDateDaysAgo(daysAgo) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function isoDateDaysAhead(daysAhead) {
  return isoDateDaysAgo(-daysAhead);
}

const SCHEMA = `
    CREATE TABLE IF NOT EXISTS shops (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      business_name TEXT NOT NULL,
      business_name_ta TEXT DEFAULT '',
      owner_name TEXT NOT NULL DEFAULT '',
      shop_type TEXT DEFAULT 'Grocery / Super Mart',
      phone TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      gstin TEXT DEFAULT '',
      address TEXT DEFAULT 'Madurai, Tamil Nadu',
      upi_id TEXT DEFAULT '',
      shop_upi_qr TEXT DEFAULT '',
      invoice_prefix TEXT DEFAULT 'VYB',
      default_invoice_type TEXT DEFAULT 'GST',
      language TEXT DEFAULT 'en',
      subscription_plan TEXT DEFAULT 'vyabaram_149',
      subscription_valid_until TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS suppliers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      shop_id INTEGER NOT NULL DEFAULT 1,
      name TEXT NOT NULL,
      contact_person TEXT DEFAULT '',
      phone TEXT NOT NULL,
      gstin TEXT DEFAULT '',
      category TEXT DEFAULT 'General',
      address TEXT DEFAULT '',
      balance_payable REAL DEFAULT 0,
      notes TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      shop_id INTEGER NOT NULL DEFAULT 1,
      sku TEXT NOT NULL,
      barcode TEXT DEFAULT '',
      name TEXT NOT NULL,
      name_ta TEXT DEFAULT '',
      category TEXT DEFAULT 'General',
      hsn_code TEXT DEFAULT '',
      unit TEXT DEFAULT 'pcs',
      purchase_price REAL DEFAULT 0,
      selling_price REAL NOT NULL,
      gst_rate REAL DEFAULT 0,
      stock_qty REAL DEFAULT 0,
      low_stock_threshold REAL DEFAULT 10,
      supplier_id INTEGER REFERENCES suppliers(id) ON DELETE SET NULL,
      created_at TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS stock_movements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      shop_id INTEGER NOT NULL DEFAULT 1,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      change_qty REAL NOT NULL,
      type TEXT NOT NULL,
      reason TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      shop_id INTEGER NOT NULL DEFAULT 1,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      gstin TEXT DEFAULT '',
      address TEXT DEFAULT '',
      city TEXT DEFAULT 'Madurai',
      credit_limit REAL DEFAULT 25000,
      pending_dues REAL DEFAULT 0,
      notes TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS invoices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      shop_id INTEGER NOT NULL DEFAULT 1,
      invoice_no TEXT NOT NULL,
      customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
      customer_name TEXT NOT NULL,
      customer_phone TEXT DEFAULT '',
      customer_gstin TEXT DEFAULT '',
      invoice_type TEXT NOT NULL DEFAULT 'GST',
      tax_mode TEXT NOT NULL DEFAULT 'INTRA',
      subtotal REAL NOT NULL DEFAULT 0,
      discount REAL NOT NULL DEFAULT 0,
      offer_label TEXT DEFAULT '',
      cgst_total REAL NOT NULL DEFAULT 0,
      sgst_total REAL NOT NULL DEFAULT 0,
      igst_total REAL NOT NULL DEFAULT 0,
      tax_total REAL NOT NULL DEFAULT 0,
      grand_total REAL NOT NULL DEFAULT 0,
      amount_paid REAL NOT NULL DEFAULT 0,
      balance_due REAL NOT NULL DEFAULT 0,
      payment_status TEXT NOT NULL DEFAULT 'Paid',
      payment_mode TEXT NOT NULL DEFAULT 'UPI',
      payment_breakdown TEXT DEFAULT '',
      bill_status TEXT NOT NULL DEFAULT 'Active',
      status_reason TEXT DEFAULT '',
      refund_amount REAL DEFAULT 0,
      notes TEXT DEFAULT '',
      invoice_date TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS invoice_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_id INTEGER NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
      product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
      product_name TEXT NOT NULL,
      hsn_code TEXT DEFAULT '',
      unit TEXT DEFAULT 'pcs',
      qty REAL NOT NULL,
      unit_price REAL NOT NULL,
      gst_rate REAL NOT NULL DEFAULT 0,
      taxable_amount REAL NOT NULL,
      tax_amount REAL NOT NULL,
      line_total REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      shop_id INTEGER NOT NULL DEFAULT 1,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      amount REAL NOT NULL,
      payment_mode TEXT DEFAULT 'Cash',
      expense_date TEXT NOT NULL,
      reference TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS bill_adjustments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_id INTEGER NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
      action_type TEXT NOT NULL,
      reason TEXT DEFAULT '',
      refund_amount REAL DEFAULT 0,
      replacement_note TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS subscription_payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      shop_id INTEGER NOT NULL DEFAULT 1,
      txn_id TEXT UNIQUE NOT NULL,
      plan_id TEXT NOT NULL,
      plan_name TEXT NOT NULL,
      billing_cycle TEXT NOT NULL DEFAULT 'monthly',
      amount REAL NOT NULL,
      payment_method TEXT NOT NULL,
      payment_ref TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Pending Verification',
      valid_until TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS admin_subscribers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      shop_id INTEGER DEFAULT NULL,
      business_name TEXT NOT NULL,
      owner_name TEXT DEFAULT '',
      phone TEXT NOT NULL,
      gstin TEXT DEFAULT '',
      area TEXT DEFAULT 'Madurai',
      plan_name TEXT NOT NULL DEFAULT 'Vyabaram Monthly (₹149)',
      amount REAL NOT NULL DEFAULT 149,
      payment_method TEXT DEFAULT 'UPI',
      last_paid_date TEXT NOT NULL,
      next_recharge_date TEXT NOT NULL,
      verification_status TEXT NOT NULL DEFAULT 'Approved',
      pending_utr TEXT DEFAULT '',
      pending_txn_id TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now', 'localtime'))
    );
`;

function initSchema(db) {
  db.exec(SCHEMA);

  // Safe migrations for existing single-tenant databases
  for (const tbl of ['suppliers', 'products', 'stock_movements', 'customers', 'invoices', 'expenses', 'subscription_payments']) {
    ensureColumn(db, tbl, 'shop_id', 'INTEGER NOT NULL DEFAULT 1');
  }
  ensureColumn(db, 'admin_subscribers', 'shop_id', 'INTEGER DEFAULT NULL');
  ensureColumn(db, 'products', 'barcode', "TEXT DEFAULT ''");
  ensureColumn(db, 'invoices', 'offer_label', "TEXT DEFAULT ''");
  ensureColumn(db, 'invoices', 'payment_breakdown', "TEXT DEFAULT ''");
  ensureColumn(db, 'invoices', 'bill_status', "TEXT NOT NULL DEFAULT 'Active'");
  ensureColumn(db, 'invoices', 'status_reason', "TEXT DEFAULT ''");
  ensureColumn(db, 'invoices', 'refund_amount', 'REAL DEFAULT 0');
  ensureColumn(db, 'admin_subscribers', 'verification_status', "TEXT NOT NULL DEFAULT 'Approved'");
  ensureColumn(db, 'admin_subscribers', 'pending_utr', "TEXT DEFAULT ''");
  ensureColumn(db, 'admin_subscribers', 'pending_txn_id', "TEXT DEFAULT ''");

  // Helpful multi-tenant indexes
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_products_shop ON products(shop_id);
    CREATE INDEX IF NOT EXISTS idx_invoices_shop_date ON invoices(shop_id, invoice_date);
    CREATE INDEX IF NOT EXISTS idx_expenses_shop_date ON expenses(shop_id, expense_date);
    CREATE INDEX IF NOT EXISTS idx_suppliers_shop ON suppliers(shop_id);
    CREATE INDEX IF NOT EXISTS idx_subpay_shop ON subscription_payments(shop_id);
  `);

  // Migrate legacy settings into Shop #1 if products exist but shops table is empty
  const shopCnt = db.prepare('SELECT COUNT(*) AS cnt FROM shops').get();
  const prodCnt = db.prepare('SELECT COUNT(*) AS cnt FROM products').get();
  if (shopCnt.cnt === 0 && prodCnt.cnt > 0) {
    const legacyRows = db.prepare('SELECT key, value FROM settings').all();
    const map = {};
    for (const r of legacyRows) map[r.key] = r.value;
    db.prepare(`
      INSERT INTO shops (
        id, business_name, business_name_ta, owner_name, shop_type, phone, password_hash,
        gstin, address, upi_id, shop_upi_qr, invoice_prefix, default_invoice_type,
        language, subscription_plan, subscription_valid_until
      ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'vyabaram_149', ?)
    `).run(
      map.business_name || 'Meenakshi Super Mart & Traders',
      map.business_name_ta || 'மீனாட்சி சூப்பர் மார்ட் & டிரேடர்ஸ்',
      map.owner_name || 'Karthik Sundaram',
      map.shop_type || 'Grocery / Super Mart',
      map.phone || '9842100123',
      hashPassword('vyabaram123'),
      map.gstin || '33AABCM4821K1Z5',
      map.address || '42, West Masi Street, Madurai, Tamil Nadu - 625001',
      map.upi_id || 'meenakshimart@okaxis',
      map.shop_upi_qr || '',
      map.invoice_prefix || 'VYB',
      map.default_invoice_type || 'GST',
      map.language || 'en',
      map.subscription_valid_until || isoDateDaysAhead(4)
    );
    db.prepare('UPDATE admin_subscribers SET shop_id = 1 WHERE phone = ?').run(map.phone || '9842100123');
  }

  db.exec(`UPDATE products SET barcode = '89010' || printf('%04d', id) WHERE barcode IS NULL OR barcode = ''`);
}

function seedIfEmpty(db) {
  const row = db.prepare('SELECT COUNT(*) AS cnt FROM shops').get();
  if (row && row.cnt > 0) return;

  const validSoon = isoDateDaysAhead(4);
  const shopId = db.prepare(`
    INSERT INTO shops (
      business_name, business_name_ta, owner_name, shop_type, phone, password_hash,
      gstin, address, upi_id, invoice_prefix, default_invoice_type, language,
      subscription_plan, subscription_valid_until
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'VYB', 'GST', 'en', 'vyabaram_149', ?)
  `).run(
    'Meenakshi Super Mart & Traders',
    'மீனாட்சி சூப்பர் மார்ட் & டிரேடர்ஸ்',
    'Karthik Sundaram',
    'Grocery / Super Mart',
    '9842100123',
    hashPassword('vyabaram123'),
    '33AABCM4821K1Z5',
    '42, West Masi Street, Madurai, Tamil Nadu - 625001',
    'meenakshimart@okaxis',
    validSoon
  ).lastInsertRowid;

  const insertSupplier = db.prepare(`
    INSERT INTO suppliers (shop_id, name, contact_person, phone, gstin, category, address, balance_payable, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const s1 = insertSupplier.run(shopId, 'Pandian Agro & Rice Mills', 'Muthuvel P.', '9842155601', '33AAACP9012D1Z2', 'Grains & Rice', 'Mattuthavani Ring Road, Madurai', 18500, 'Weekly rice & dal supply').lastInsertRowid;
  const s2 = insertSupplier.run(shopId, 'Kaveri Edible Oils Distributors', 'Senthil Kumar', '9842177822', '33AABCK4431H1Z8', 'Oils & Spices', 'Simmakkal Main Road, Madurai', 9200, 'Idhayam & Gold Winner stockist').lastInsertRowid;
  const s3 = insertSupplier.run(shopId, 'Vaigai Textiles & Handlooms', 'Anitha R.', '9443011290', '33AACCV2219M1Z4', 'Textiles', 'Vilakkuthoon, Madurai', 14000, 'Sungudi sarees & cotton dhotis').lastInsertRowid;
  const s4 = insertSupplier.run(shopId, 'South TN FMCG Wholesale', 'Prabhu N.', '9789023411', '33AADCS7765P1Z1', 'FMCG & Beverages', 'Kappalur SIDCO, Madurai', 6400, 'Coffee, tea, biscuits & soaps').lastInsertRowid;

  const insertProduct = db.prepare(`
    INSERT INTO products (shop_id, sku, barcode, name, name_ta, category, hsn_code, unit, purchase_price, selling_price, gst_rate, stock_qty, low_stock_threshold, supplier_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const products = [
    ['VYB-101', '890100001', 'Ponni Boiled Rice 25kg', 'பொன்னி புழுங்கல் அரிசி 25 கிலோ', 'Groceries', '1006', 'bag', 1320, 1520, 5, 24, 10, s1],
    ['VYB-102', '890100002', 'Idhayam Gingelly Oil 1L', 'இதயம் நல்லெண்ணெய் 1 லிட்டர்', 'Oils', '1515', 'ltr', 335, 385, 5, 6, 12, s2],
    ['VYB-103', '890100003', 'Aachi Sambar Powder 500g', 'ஆச்சி சாம்பார் பொடி 500 கிராம்', 'Spices', '0910', 'pkt', 142, 175, 5, 42, 15, s2],
    ['VYB-104', '890100004', 'Toor Dal Premium 1kg', 'துவரம் பருப்பு 1 கிலோ', 'Groceries', '0713', 'kg', 148, 178, 0, 35, 12, s1],
    ['VYB-105', '890100005', 'Kumbakonam Filter Coffee 500g', 'கும்பகோணம் பில்டர் காபி 500 கிராம்', 'Beverages', '0901', 'pkt', 260, 320, 5, 8, 10, s4],
    ['VYB-106', '890100006', 'Madurai Sungudi Cotton Saree', 'மதுரை சுங்குடி காட்டன் சேலை', 'Textiles', '5208', 'pcs', 620, 850, 5, 19, 8, s3],
    ['VYB-107', '890100007', 'Pure Cotton Zari Dhoti', 'சுத்த காட்டன் ஜரிகை வேட்டி', 'Textiles', '5208', 'pcs', 310, 440, 5, 4, 8, s3],
    ['VYB-108', '890100008', 'Gold Winner Sunflower Oil 1L', 'கோல்ட் வின்னர் சன்ஃபிளவர் எண்ணெய் 1L', 'Oils', '1512', 'ltr', 132, 158, 5, 50, 15, s2],
    ['VYB-109', '890100009', 'Sakthi Turmeric Powder 200g', 'சக்தி மஞ்சள் தூள் 200 கிராம்', 'Spices', '0910', 'pkt', 56, 72, 5, 55, 15, s2],
    ['VYB-110', '890100010', 'Mysore Sandal Soap Pack (3)', 'மைசூர் சாண்டல் சோப் (3)', 'Personal Care', '3401', 'pkt', 155, 195, 18, 5, 10, s4],
    ['VYB-111', '890100011', 'Stainless Steel Tiffin Carrier', 'ஸ்டெயின்லெஸ் ஸ்டீல் டிபன் கேரியர்', 'Homeware', '7323', 'pcs', 390, 520, 12, 14, 5, s4],
    ['VYB-112', '890100012', 'Organic Jaggery (Vellam) 1kg', 'இயற்கை வெல்லம் 1 கிலோ', 'Groceries', '1701', 'kg', 78, 105, 0, 3, 10, s1]
  ];
  const productIds = [];
  for (const p of products) {
    productIds.push(insertProduct.run(shopId, ...p).lastInsertRowid);
  }

  const sampleInvoices = [
    {
      no: 'VYB-2026-001', daysAgo: 14, type: 'GST', mode: 'UPI',
      items: [
        { pid: productIds[0], name: 'Ponni Boiled Rice 25kg', hsn: '1006', unit: 'bag', qty: 4, price: 1520, gst: 5 },
        { pid: productIds[1], name: 'Idhayam Gingelly Oil 1L', hsn: '1515', unit: 'ltr', qty: 6, price: 385, gst: 5 }
      ]
    },
    {
      no: 'VYB-2026-002', daysAgo: 8, type: 'NON_GST', mode: 'Cash',
      items: [
        { pid: productIds[7], name: 'Gold Winner Sunflower Oil 1L', hsn: '1512', unit: 'ltr', qty: 10, price: 158, gst: 0 },
        { pid: productIds[4], name: 'Kumbakonam Filter Coffee 500g', hsn: '0901', unit: 'pkt', qty: 4, price: 320, gst: 0 }
      ]
    },
    {
      no: 'VYB-2026-003', daysAgo: 2, type: 'GST', mode: 'Card',
      items: [
        { pid: productIds[5], name: 'Madurai Sungudi Cotton Saree', hsn: '5208', unit: 'pcs', qty: 3, price: 850, gst: 5 },
        { pid: productIds[10], name: 'Stainless Steel Tiffin Carrier', hsn: '7323', unit: 'pcs', qty: 2, price: 520, gst: 12 }
      ]
    },
    {
      no: 'VYB-2026-004', daysAgo: 0, type: 'GST', mode: 'UPI',
      items: [
        { pid: productIds[0], name: 'Ponni Boiled Rice 25kg', hsn: '1006', unit: 'bag', qty: 2, price: 1520, gst: 5 },
        { pid: productIds[3], name: 'Toor Dal Premium 1kg', hsn: '0713', unit: 'kg', qty: 5, price: 178, gst: 0 }
      ]
    }
  ];

  const insertInv = db.prepare(`
    INSERT INTO invoices (
      shop_id, invoice_no, customer_name, invoice_type, tax_mode, subtotal, discount,
      cgst_total, sgst_total, igst_total, tax_total, grand_total, amount_paid, balance_due,
      payment_status, payment_mode, bill_status, invoice_date
    ) VALUES (?, ?, 'Walk-in Customer', ?, 'INTRA', ?, 0, ?, ?, 0, ?, ?, ?, 0, 'Paid', ?, 'Active', ?)
  `);
  const insertInvItem = db.prepare(`
    INSERT INTO invoice_items (invoice_id, product_id, product_name, hsn_code, unit, qty, unit_price, gst_rate, taxable_amount, tax_amount, line_total)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const inv of sampleInvoices) {
    let subtotal = 0;
    let taxTotal = 0;
    const computedItems = inv.items.map(it => {
      const taxable = Number((it.qty * it.price).toFixed(2));
      const rate = inv.type === 'GST' ? it.gst : 0;
      const tax = Number(((taxable * rate) / 100).toFixed(2));
      const lineTotal = Number((taxable + tax).toFixed(2));
      subtotal += taxable;
      taxTotal += tax;
      return { ...it, rate, taxable, tax, lineTotal };
    });
    const cgst = Number((taxTotal / 2).toFixed(2));
    const sgst = Number((taxTotal - cgst).toFixed(2));
    const grandTotal = Number((subtotal + taxTotal).toFixed(2));
    const invId = insertInv.run(shopId, inv.no, inv.type, subtotal, cgst, sgst, taxTotal, grandTotal, grandTotal, inv.mode, isoDateDaysAgo(inv.daysAgo)).lastInsertRowid;
    for (const ci of computedItems) {
      insertInvItem.run(invId, ci.pid, ci.name, ci.hsn, ci.unit, ci.qty, ci.price, ci.rate, ci.taxable, ci.tax, ci.lineTotal);
    }
  }

  const insertExp = db.prepare(`
    INSERT INTO expenses (shop_id, title, category, amount, payment_mode, expense_date, reference, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const expenses = [
    ['Shop Monthly Rent - West Masi St', 'Rent', 12000, 'Bank Transfer', isoDateDaysAgo(18), 'RENT', 'Monthly lease'],
    ['TANGEDCO Electricity Bill', 'Electricity', 3450, 'UPI', isoDateDaysAgo(10), 'EB-8821', 'Commercial meter'],
    ['Mattuthavani Auto Delivery', 'Transport', 1250, 'Cash', isoDateDaysAgo(4), 'TRP-104', 'Stock unloading'],
    ['Daily Tea & Shop Upkeep', 'Misc', 420, 'Cash', isoDateDaysAgo(0), 'DAILY', 'Misc']
  ];
  for (const e of expenses) {
    insertExp.run(shopId, ...e);
  }

  const insSub = db.prepare(`
    INSERT INTO admin_subscribers (shop_id, business_name, owner_name, phone, gstin, area, plan_name, amount, payment_method, last_paid_date, next_recharge_date)
    VALUES (?, ?, ?, ?, ?, ?, 'Vyabaram Monthly (₹149)', 149, ?, ?, ?)
  `);
  insSub.run(shopId, 'Meenakshi Super Mart & Traders', 'Karthik Sundaram', '9842100123', '33AABCM4821K1Z5', 'West Masi Street, Madurai', 'UPI', isoDateDaysAgo(26), validSoon);
  insSub.run(null, 'Sri Murugan Textiles', 'Senthil Nathan', '9443122334', '33AACCS8812L1Z2', 'South Avani Moola St, Madurai', 'UPI', isoDateDaysAgo(12), isoDateDaysAhead(18));
  insSub.run(null, 'Madurai Famous Bakery & Sweets', 'Selvam R.', '9789011445', '', 'Anna Nagar, Madurai', 'UPI', isoDateDaysAgo(5), isoDateDaysAhead(25));
}

module.exports = { getDb, usePool, isoDateDaysAgo, isoDateDaysAhead };
