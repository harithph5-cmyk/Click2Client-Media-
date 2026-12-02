'use strict';

const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { URL } = require('node:url');
const { getDb, isoDateDaysAgo, isoDateDaysAhead } = require('./db');
const sheets = require('./sheets');
const { generateInsights, answerBusinessQuestion } = require('./insights');
const {
  IS_PROD,
  ADMIN_PASSWORD,
  hashPassword,
  verifyPassword,
  timingSafeMatch,
  createToken,
  verifyToken,
  extractBearer,
  checkRateLimit,
  securityHeaders,
  isLocked,
  recordFailure,
  clearFailures,
  passwordVersion
} = require('./auth');

const PORT = Number(process.env.PORT || 4100);
const PUBLIC_DIR = path.join(__dirname, '..', 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json; charset=utf-8'
};

function clientIp(req) {
  return String(req.ip || req.socket.remoteAddress || 'unknown');
}

function isHttpsRequest(req) {
  return req.headers['x-forwarded-proto'] === 'https' || Boolean(req.socket.encrypted);
}

function sendJson(req, res, status, data) {
  const payload = JSON.stringify(data);
  res.writeHead(status, {
    ...securityHeaders(isHttpsRequest(req)),
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
    'Cache-Control': 'no-store'
  });
  res.end(payload);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', chunk => {
      size += chunk.length;
      if (size > 2 * 1024 * 1024) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON payload'));
      }
    });
    req.on('error', reject);
  });
}

function sanitizeShop(row) {
  if (!row) return null;
  const { password_hash, ...safe } = row;
  return safe;
}

async function getShopProfile(db, shopId) {
  return sanitizeShop(await db.prepare('SELECT * FROM shops WHERE id = ?').get(shopId));
}

function calculateInvoiceTotals(items, invoiceType, taxMode, discount) {
  let subtotal = 0;
  let taxTotal = 0;
  const computedItems = [];

  for (const item of items) {
    const qty = Number(item.qty || 0);
    const unitPrice = Number(item.unit_price || 0);
    if (qty <= 0 || unitPrice < 0) continue;

    const rate = invoiceType === 'GST' ? Number(item.gst_rate || 0) : 0;
    const taxable = Number((qty * unitPrice).toFixed(2));
    const tax = Number(((taxable * rate) / 100).toFixed(2));
    const lineTotal = Number((taxable + tax).toFixed(2));
    subtotal += taxable;
    taxTotal += tax;

    computedItems.push({
      product_id: item.product_id ? Number(item.product_id) : null,
      product_name: String(item.product_name || 'Item').trim(),
      hsn_code: String(item.hsn_code || '').trim(),
      unit: String(item.unit || 'pcs').trim(),
      qty,
      unit_price: unitPrice,
      gst_rate: rate,
      taxable_amount: taxable,
      tax_amount: tax,
      line_total: lineTotal
    });
  }

  subtotal = Number(subtotal.toFixed(2));
  taxTotal = Number(taxTotal.toFixed(2));
  const cgst = taxMode === 'INTRA' ? Number((taxTotal / 2).toFixed(2)) : 0;
  const sgst = taxMode === 'INTRA' ? Number((taxTotal - cgst).toFixed(2)) : 0;
  const igst = taxMode === 'INTER' ? taxTotal : 0;
  const grandTotal = Math.max(0, Number((subtotal + taxTotal - discount).toFixed(2)));

  return { computedItems, subtotal, cgst, sgst, igst, taxTotal, grandTotal };
}

async function nextInvoiceNumber(db, shopId, prefixRaw) {
  const prefix = (prefixRaw || 'VYB').toUpperCase();
  const year = new Date().getFullYear();
  const row = await db.prepare('SELECT COUNT(*) AS cnt FROM invoices WHERE shop_id = ?').get(shopId);
  let seq = Number(row.cnt || 0) + 1;
  let candidate = `${prefix}-${year}-${String(seq).padStart(3, '0')}`;
  while (await db.prepare('SELECT 1 FROM invoices WHERE shop_id = ? AND invoice_no = ?').get(shopId, candidate)) {
    seq += 1;
    candidate = `${prefix}-${year}-${String(seq).padStart(3, '0')}`;
  }
  return candidate;
}

async function buildReport(db, shopId, period) {
  let days = 30;
  if (period === 'daily') days = 1;
  else if (period === 'weekly') days = 7;
  else if (period === 'monthly') days = 30;
  else if (period === 'all') days = 3650;

  const startDate = days === 1 ? isoDateDaysAgo(0) : isoDateDaysAgo(days - 1);

  const summary = await db.prepare(`
    SELECT
      COUNT(*) AS invoice_count,
      COALESCE(SUM(subtotal), 0) AS subtotal,
      COALESCE(SUM(discount), 0) AS discount_total,
      COALESCE(SUM(cgst_total), 0) AS cgst_total,
      COALESCE(SUM(sgst_total), 0) AS sgst_total,
      COALESCE(SUM(igst_total), 0) AS igst_total,
      COALESCE(SUM(tax_total), 0) AS tax_total,
      COALESCE(SUM(grand_total), 0) AS revenue,
      COALESCE(SUM(amount_paid), 0) AS collected,
      COALESCE(SUM(balance_due), 0) AS pending_dues
    FROM invoices
    WHERE shop_id = ? AND bill_status = 'Active' AND invoice_date >= ?
  `).get(shopId, startDate);

  const expSummary = await db.prepare(`
    SELECT COUNT(*) AS expense_count, COALESCE(SUM(amount), 0) AS total_expenses
    FROM expenses
    WHERE shop_id = ? AND expense_date >= ?
  `).get(shopId, startDate);

  const dailyTrend = await db.prepare(`
    SELECT invoice_date AS date, COUNT(*) AS count, ROUND(SUM(grand_total), 2) AS revenue
    FROM invoices
    WHERE shop_id = ? AND bill_status = 'Active' AND invoice_date >= ?
    GROUP BY invoice_date
    ORDER BY invoice_date ASC
  `).all(shopId, startDate);

  const expenseByCategory = await db.prepare(`
    SELECT category, COUNT(*) AS count, ROUND(SUM(amount), 2) AS total
    FROM expenses
    WHERE shop_id = ? AND expense_date >= ?
    GROUP BY category
    ORDER BY total DESC
  `).all(shopId, startDate);

  const gstByRate = await db.prepare(`
    SELECT
      ii.gst_rate,
      ROUND(SUM(ii.taxable_amount), 2) AS taxable_value,
      ROUND(SUM(ii.tax_amount), 2) AS tax_amount,
      ROUND(SUM(ii.line_total), 2) AS total_value
    FROM invoice_items ii
    JOIN invoices inv ON inv.id = ii.invoice_id
    WHERE inv.shop_id = ? AND inv.bill_status = 'Active' AND inv.invoice_date >= ?
    GROUP BY ii.gst_rate
    ORDER BY ii.gst_rate ASC
  `).all(shopId, startDate);

  const topItems = await db.prepare(`
    SELECT
      ii.product_name,
      SUM(ii.qty) AS qty_sold,
      ROUND(SUM(ii.line_total), 2) AS revenue
    FROM invoice_items ii
    JOIN invoices inv ON inv.id = ii.invoice_id
    WHERE inv.shop_id = ? AND inv.bill_status = 'Active' AND inv.invoice_date >= ?
    GROUP BY ii.product_name
    ORDER BY revenue DESC
    LIMIT 6
  `).all(shopId, startDate);

  const revenue = Number(summary.revenue || 0);
  const expenses = Number(expSummary.total_expenses || 0);
  const netProfit = Number((revenue - expenses).toFixed(2));
  const avgBill = summary.invoice_count > 0 ? Number((revenue / summary.invoice_count).toFixed(2)) : 0;

  return {
    period,
    start_date: startDate,
    summary: {
      ...summary,
      total_expenses: expenses,
      expense_count: expSummary.expense_count,
      net_profit: netProfit,
      avg_bill_value: avgBill
    },
    daily_trend: dailyTrend,
    expense_by_category: expenseByCategory,
    gst_by_rate: gstByRate,
    top_items: topItems
  };
}

function serveStatic(req, res, pathname) {
  const target = pathname === '/' ? 'index.html' : pathname === '/admin' ? 'admin.html' : pathname;
  let filePath = path.join(PUBLIC_DIR, target);
  const resolved = path.resolve(filePath);
  if (!resolved.startsWith(path.resolve(PUBLIC_DIR))) {
    res.writeHead(403, securityHeaders(isHttpsRequest(req)));
    res.end('Forbidden');
    return;
  }
  if (!fs.existsSync(resolved) || fs.statSync(resolved).isDirectory()) {
    filePath = path.join(PUBLIC_DIR, 'index.html');
  } else {
    filePath = resolved;
  }
  const ext = path.extname(filePath).toLowerCase();
  const mime = MIME_TYPES[ext] || 'application/octet-stream';
  const cacheHeader = ext === '.html' || path.basename(filePath) === 'sw.js'
    ? 'no-cache'
    : 'public, max-age=3600';
  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(404, securityHeaders(isHttpsRequest(req)));
      res.end('Not Found');
      return;
    }
    res.writeHead(200, {
      ...securityHeaders(isHttpsRequest(req)),
      'Content-Type': mime,
      'Cache-Control': cacheHeader
    });
    res.end(content);
  });
}

async function handleApi(req, res, urlObj) {
  const pathname = urlObj.pathname;
  const method = req.method;

  try {
    const db = await getDb();
    // Public health check
    if (method === 'GET' && pathname === '/api/health') {
      return sendJson(req, res, 200, { status: 'ok', app: 'Vyabaram', storage: db.kind, sheets_copy: sheets.enabled(), multi_tenant: true, timestamp: new Date().toISOString() });
    }

    // ==================== SHOP AUTHENTICATION ====================
    if (method === 'POST' && pathname === '/api/auth/login') {
      if (!checkRateLimit(`login:${clientIp(req)}`, 60)) {
        return sendJson(req, res, 429, { error: 'Too many login attempts. Please wait 15 minutes.' });
      }
      const b = await readBody(req);
      const phone = String(b.phone || '').replace(/\D/g, '').slice(-10);
      const password = String(b.password || '');
      const ip = clientIp(req);
      const lockedMsg = { error: 'Too many wrong passwords. Try again after 15 minutes, or ask your Vyabaram admin to reset the password.' };
      const row = await db.prepare('SELECT * FROM shops WHERE phone = ?').get(phone);
      if (isLocked(phone, ip)) return sendJson(req, res, 429, lockedMsg);
      if (!row || !verifyPassword(password, row.password_hash)) {
        const left = recordFailure(phone, ip);
        if (left === 0) {
          console.warn(`[Vyabaram] login locked: mobile ending ${phone.slice(-4)} from ${ip}`);
          return sendJson(req, res, 429, lockedMsg);
        }
        return sendJson(req, res, 401, { error: `Invalid mobile number or password${left === 1 ? '. 1 attempt left before a 15-minute lock.' : ''}` });
      }
      clearFailures(phone, ip);
      const shop = sanitizeShop(row);
      const token = createToken({ role: 'shop', shopId: shop.id, pv: passwordVersion(row.password_hash) });
      return sendJson(req, res, 200, { token, shop });
    }

    // ==================== ADMIN AUTH & API ====================
    if (method === 'POST' && pathname === '/api/admin/login') {
      if (!checkRateLimit(`admin:${clientIp(req)}`, 15)) {
        return sendJson(req, res, 429, { error: 'Too many admin login attempts. Try again later.' });
      }
      const b = await readBody(req);
      if (!ADMIN_PASSWORD) {
        return sendJson(req, res, 503, { error: 'Admin password is not loaded on the server. Redeploy the website after adding VYABARAM_ADMIN_PASSWORD.' });
      }
      if (!timingSafeMatch(String(b.password || '').trim(), ADMIN_PASSWORD)) {
        return sendJson(req, res, 401, { error: 'Incorrect admin password' });
      }
      return sendJson(req, res, 200, { token: createToken({ role: 'admin' }, 24 * 60 * 60 * 1000) });
    }

    if (pathname.startsWith('/api/admin/')) {
      const adminPayload = verifyToken(extractBearer(req));
      if (!adminPayload || adminPayload.role !== 'admin') {
        return sendJson(req, res, 401, { error: 'Admin authentication required' });
      }

      if (method === 'POST' && pathname === '/api/admin/shops') {
        const b = await readBody(req);
        const businessName = String(b.business_name || '').trim();
        const ownerName = String(b.owner_name || '').trim();
        const phone = String(b.phone || '').replace(/\D/g, '').slice(-10);
        const password = String(b.password || '');
  
        if (!businessName || phone.length < 10 || password.length < 6) {
          return sendJson(req, res, 400, { error: 'Shop name, 10-digit mobile number, and password (min 6 chars) are required' });
        }
        const exists = await db.prepare('SELECT id FROM shops WHERE phone = ?').get(phone);
        if (exists) {
          return sendJson(req, res, 409, { error: 'A shop with this mobile number already exists. Use a different number.' });
        }
  
        const trialEnd = isoDateDaysAhead(7);
        const info = await db.prepare(`
          INSERT INTO shops (
            business_name, business_name_ta, owner_name, shop_type, phone, password_hash,
            gstin, address, subscription_plan, subscription_valid_until
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'vyabaram_149', ?)
        `).run(
          businessName,
          String(b.business_name_ta || '').trim(),
          ownerName || businessName,
          String(b.shop_type || 'Grocery / Super Mart').trim(),
          phone,
          hashPassword(password),
          String(b.gstin || '').trim().toUpperCase(),
          String(b.address || 'Madurai, Tamil Nadu').trim(),
          trialEnd
        );
  
        return sendJson(req, res, 201, { shop: await getShopProfile(db, info.lastInsertRowid) });
      }

      if (method === 'GET' && pathname === '/api/admin/shops') {
        const shops = await db.prepare('SELECT id, business_name, owner_name, phone, subscription_valid_until FROM shops ORDER BY id DESC').all();
        return sendJson(req, res, 200, { shops, storage: db.kind, sheets_copy: sheets.enabled() });
      }

      const resetMatch = pathname.match(/^\/api\/admin\/shops\/(\d+)\/password$/);
      if (method === 'POST' && resetMatch) {
        const password = String((await readBody(req)).password || '');
        if (password.length < 6) return sendJson(req, res, 400, { error: 'Password must be at least 6 characters' });
        const info = await db.prepare('UPDATE shops SET password_hash = ? WHERE id = ?').run(hashPassword(password), Number(resetMatch[1]));
        if (!info.changes) return sendJson(req, res, 404, { error: 'Shop not found' });
        clearFailures((await db.prepare('SELECT phone FROM shops WHERE id = ?').get(Number(resetMatch[1]))).phone);
        return sendJson(req, res, 200, { reset: true });
      }

      const adminApproveMatch = pathname.match(/^\/api\/admin\/subscribers\/(\d+)\/(approve|reject)$/);
      if (method === 'POST' && adminApproveMatch) {
        const id = Number(adminApproveMatch[1]);
        const decision = adminApproveMatch[2];
        const sub = await db.prepare('SELECT * FROM admin_subscribers WHERE id = ?').get(id);
        if (!sub) return sendJson(req, res, 404, { error: 'Subscriber not found' });

        const todayStr = isoDateDaysAgo(0);
        if (decision === 'approve') {
          const baseDate = sub.next_recharge_date && new Date(sub.next_recharge_date) > new Date(todayStr)
            ? new Date(sub.next_recharge_date)
            : new Date(todayStr);
          baseDate.setDate(baseDate.getDate() + 30);
          const newValidUntil = baseDate.toISOString().slice(0, 10);

          await db.prepare(`
            UPDATE admin_subscribers
            SET verification_status = 'Approved', last_paid_date = ?, next_recharge_date = ?, pending_utr = '', pending_txn_id = ''
            WHERE id = ?
          `).run(todayStr, newValidUntil, id);

          if (sub.pending_txn_id) {
            await db.prepare("UPDATE subscription_payments SET status = 'Paid', valid_until = ? WHERE txn_id = ?")
              .run(newValidUntil, sub.pending_txn_id);
          }

          if (sub.shop_id) {
            await db.prepare("UPDATE shops SET subscription_plan = 'vyabaram_149', subscription_valid_until = ? WHERE id = ?")
              .run(newValidUntil, sub.shop_id);
          } else {
            await db.prepare("UPDATE shops SET subscription_plan = 'vyabaram_149', subscription_valid_until = ? WHERE phone = ?")
              .run(newValidUntil, sub.phone);
          }
          return sendJson(req, res, 200, { approved: true, next_recharge_date: newValidUntil });
        } else {
          await db.prepare(`
            UPDATE admin_subscribers
            SET verification_status = 'Rejected', pending_utr = '', pending_txn_id = ''
            WHERE id = ?
          `).run(id);
          if (sub.pending_txn_id) {
            await db.prepare("UPDATE subscription_payments SET status = 'Rejected', valid_until = '-' WHERE txn_id = ?")
              .run(sub.pending_txn_id);
          }
          return sendJson(req, res, 200, { rejected: true });
        }
      }

      if (method === 'GET' && pathname === '/api/admin/subscribers') {
        const todayMs = new Date(isoDateDaysAgo(0)).getTime();
        const rows = await db.prepare(`
          SELECT * FROM admin_subscribers
          ORDER BY CASE WHEN verification_status = 'Pending Approval' THEN 0 ELSE 1 END, next_recharge_date ASC, id DESC
        `).all();
        const subscribers = rows.map(r => {
          const endMs = new Date(r.next_recharge_date).getTime();
          const daysLeft = Math.ceil((endMs - todayMs) / (1000 * 60 * 60 * 24));
          const status = r.verification_status === 'Pending Approval'
            ? 'Pending Approval'
            : daysLeft < 0 ? 'Expired' : daysLeft <= 5 ? 'Expiring Soon' : 'Active';
          return { ...r, days_left: daysLeft, status };
        });
        const activeCount = subscribers.filter(s => s.status === 'Active' || s.status === 'Expiring Soon').length;
        const pendingCount = subscribers.filter(s => s.status === 'Pending Approval').length;
        const expiringSoon = subscribers.filter(s => s.status === 'Expiring Soon').length;
        return sendJson(req, res, 200, {
          stats: {
            total_subscribers: subscribers.length,
            active_subscribers: activeCount,
            pending_approvals: pendingCount,
            expiring_soon: expiringSoon,
            monthly_revenue: activeCount * 149
          },
          subscribers
        });
      }

      return sendJson(req, res, 404, { error: 'Admin endpoint not found' });
    }

    // ==================== REQUIRE SHOP AUTH FOR ALL STORE APIs ====================
    const shopPayload = verifyToken(extractBearer(req));
    if (!shopPayload || shopPayload.role !== 'shop' || !shopPayload.shopId) {
      return sendJson(req, res, 401, { error: 'Please sign in to your Vyabaram shop account' });
    }
    const shopId = Number(shopPayload.shopId);
    const shopRow = await db.prepare('SELECT * FROM shops WHERE id = ?').get(shopId);
    if (!shopRow || shopPayload.pv !== passwordVersion(shopRow.password_hash)) {
      return sendJson(req, res, 401, { error: 'Please sign in to your Vyabaram shop account' });
    }
    const shopProfile = sanitizeShop(shopRow);

    if (method !== 'GET') res.on('finish', () => { if (res.statusCode < 400) sheets.markDirty(shopId); });

    if (method === 'GET' && pathname === '/api/auth/me') {
      return sendJson(req, res, 200, { shop: shopProfile });
    }

    // Dashboard (strictly isolated to shopId)
    if (method === 'GET' && pathname === '/api/dashboard') {
      const today = isoDateDaysAgo(0);
      const monthStart = isoDateDaysAgo(29);

      const todaySales = await db.prepare(`
        SELECT COUNT(*) AS count, COALESCE(SUM(grand_total), 0) AS total
        FROM invoices WHERE shop_id = ? AND bill_status = 'Active' AND invoice_date = ?
      `).get(shopId, today);

      const monthSales = await db.prepare(`
        SELECT COUNT(*) AS count, COALESCE(SUM(grand_total), 0) AS total, COALESCE(SUM(tax_total), 0) AS gst
        FROM invoices WHERE shop_id = ? AND bill_status = 'Active' AND invoice_date >= ?
      `).get(shopId, monthStart);

      const monthExpenses = await db.prepare(`
        SELECT COALESCE(SUM(amount), 0) AS total FROM expenses WHERE shop_id = ? AND expense_date >= ?
      `).get(shopId, monthStart);

      const stockStats = await db.prepare(`
        SELECT
          COUNT(*) AS total_products,
          SUM(CASE WHEN stock_qty <= low_stock_threshold THEN 1 ELSE 0 END) AS low_stock_count,
          ROUND(COALESCE(SUM(stock_qty * purchase_price), 0), 2) AS stock_value
        FROM products WHERE shop_id = ?
      `).get(shopId);

      const recentInvoices = await db.prepare(`
        SELECT id, invoice_no, customer_name, customer_phone, invoice_type, grand_total, balance_due, payment_status, payment_mode, bill_status, invoice_date
        FROM invoices
        WHERE shop_id = ?
        ORDER BY id DESC
        LIMIT 6
      `).all(shopId);

      const lowStockItems = await db.prepare(`
        SELECT id, sku, name, name_ta, category, stock_qty, low_stock_threshold, unit
        FROM products
        WHERE shop_id = ? AND stock_qty <= low_stock_threshold
        ORDER BY stock_qty ASC
        LIMIT 6
      `).all(shopId);

      const last7Days = [];
      for (let i = 6; i >= 0; i--) {
        const dt = isoDateDaysAgo(i);
        const s = await db.prepare("SELECT COALESCE(SUM(grand_total), 0) AS total FROM invoices WHERE shop_id = ? AND bill_status = 'Active' AND invoice_date = ?").get(shopId, dt);
        const e = await db.prepare('SELECT COALESCE(SUM(amount), 0) AS total FROM expenses WHERE shop_id = ? AND expense_date = ?').get(shopId, dt);
        last7Days.push({ date: dt, sales: Number(s.total || 0), expenses: Number(e.total || 0) });
      }

      return sendJson(req, res, 200, {
        kpis: {
          today_sales: Number(todaySales.total || 0),
          today_invoices: Number(todaySales.count || 0),
          month_sales: Number(monthSales.total || 0),
          month_invoices: Number(monthSales.count || 0),
          month_gst: Number(monthSales.gst || 0),
          month_expenses: Number(monthExpenses.total || 0),
          month_profit: Number((Number(monthSales.total || 0) - Number(monthExpenses.total || 0)).toFixed(2)),
          total_products: Number(stockStats.total_products || 0),
          low_stock_count: Number(stockStats.low_stock_count || 0),
          stock_value: Number(stockStats.stock_value || 0)
        },
        recent_invoices: recentInvoices,
        low_stock_items: lowStockItems,
        last_7_days: last7Days,
        settings: shopProfile
      });
    }

    // PRODUCTS (isolated to shopId)
    if (method === 'GET' && pathname === '/api/products') {
      const search = (urlObj.searchParams.get('q') || '').trim().toLowerCase();
      const filter = urlObj.searchParams.get('filter') || 'all';
      let rows = await db.prepare(`
        SELECT p.*, s.name AS supplier_name
        FROM products p
        LEFT JOIN suppliers s ON s.id = p.supplier_id AND s.shop_id = p.shop_id
        WHERE p.shop_id = ?
        ORDER BY p.id DESC
      `).all(shopId);
      if (search) {
        rows = rows.filter(r =>
          r.name.toLowerCase().includes(search) ||
          (r.name_ta || '').toLowerCase().includes(search) ||
          r.sku.toLowerCase().includes(search) ||
          (r.barcode || '').toLowerCase().includes(search) ||
          (r.category || '').toLowerCase().includes(search)
        );
      }
      if (filter === 'low') {
        rows = rows.filter(r => Number(r.stock_qty) <= Number(r.low_stock_threshold));
      } else if (filter === 'out') {
        rows = rows.filter(r => Number(r.stock_qty) <= 0);
      }
      return sendJson(req, res, 200, { products: rows });
    }

    if (method === 'POST' && pathname === '/api/products') {
      const b = await readBody(req);
      if (!b.name || b.selling_price === undefined) {
        return sendJson(req, res, 400, { error: 'Product name and selling price are required' });
      }
      const sku = (b.sku || `VYB-${Math.floor(1000 + Math.random() * 9000)}`).trim().toUpperCase();
      const barcode = String(b.barcode || `89010${Math.floor(1000 + Math.random() * 9000)}`).trim();
      const info = await db.prepare(`
        INSERT INTO products (shop_id, sku, barcode, name, name_ta, category, hsn_code, unit, purchase_price, selling_price, gst_rate, stock_qty, low_stock_threshold, supplier_id)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        shopId,
        sku,
        barcode,
        String(b.name).trim(),
        String(b.name_ta || '').trim(),
        String(b.category || 'General').trim(),
        String(b.hsn_code || '').trim(),
        String(b.unit || 'pcs').trim(),
        Number(b.purchase_price || 0),
        Number(b.selling_price || 0),
        Number(b.gst_rate || 0),
        Number(b.stock_qty || 0),
        Number(b.low_stock_threshold || 10),
        b.supplier_id ? Number(b.supplier_id) : null
      );
      const created = await db.prepare('SELECT * FROM products WHERE id = ? AND shop_id = ?').get(info.lastInsertRowid, shopId);
      return sendJson(req, res, 201, { product: created });
    }

    const prodAdjustMatch = pathname.match(/^\/api\/products\/(\d+)\/adjust$/);
    if (method === 'POST' && prodAdjustMatch) {
      const id = Number(prodAdjustMatch[1]);
      const b = await readBody(req);
      const qty = Number(b.qty || 0);
      const type = b.type === 'OUT' ? 'OUT' : 'IN';
      if (qty <= 0) return sendJson(req, res, 400, { error: 'Quantity must be greater than 0' });
      const prod = await db.prepare('SELECT * FROM products WHERE id = ? AND shop_id = ?').get(id, shopId);
      if (!prod) return sendJson(req, res, 404, { error: 'Product not found' });
      const delta = type === 'IN' ? qty : -qty;
      await db.prepare('UPDATE products SET stock_qty = CASE WHEN stock_qty + ? < 0 THEN 0 ELSE stock_qty + ? END WHERE id = ? AND shop_id = ?').run(delta, delta, id, shopId);
      await db.prepare('INSERT INTO stock_movements (shop_id, product_id, change_qty, type, reason) VALUES (?, ?, ?, ?, ?)')
        .run(shopId, id, delta, type, String(b.reason || (type === 'IN' ? 'Stock Restock' : 'Stock Adjustment')));
      const updated = await db.prepare('SELECT * FROM products WHERE id = ? AND shop_id = ?').get(id, shopId);
      return sendJson(req, res, 200, { product: updated });
    }

    const prodIdMatch = pathname.match(/^\/api\/products\/(\d+)$/);
    if (prodIdMatch) {
      const id = Number(prodIdMatch[1]);
      if (method === 'DELETE') {
        await db.prepare('DELETE FROM products WHERE id = ? AND shop_id = ?').run(id, shopId);
        return sendJson(req, res, 200, { deleted: true });
      }
    }

    // SUPPLIERS (isolated to shopId)
    if (method === 'GET' && pathname === '/api/suppliers') {
      const rows = await db.prepare(`
        SELECT s.*, (SELECT COUNT(*) FROM products p WHERE p.supplier_id = s.id AND p.shop_id = s.shop_id) AS product_count
        FROM suppliers s
        WHERE s.shop_id = ?
        ORDER BY s.id DESC
      `).all(shopId);
      return sendJson(req, res, 200, { suppliers: rows });
    }

    if (method === 'POST' && pathname === '/api/suppliers') {
      const b = await readBody(req);
      if (!b.name || !b.phone) {
        return sendJson(req, res, 400, { error: 'Supplier name and phone are required' });
      }
      const info = await db.prepare(`
        INSERT INTO suppliers (shop_id, name, contact_person, phone, gstin, category, address, balance_payable, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        shopId,
        String(b.name).trim(),
        String(b.contact_person || '').trim(),
        String(b.phone).trim(),
        String(b.gstin || '').trim().toUpperCase(),
        String(b.category || 'General').trim(),
        String(b.address || '').trim(),
        Number(b.balance_payable || 0),
        String(b.notes || '').trim()
      );
      return sendJson(req, res, 201, { supplier: await db.prepare('SELECT * FROM suppliers WHERE id = ? AND shop_id = ?').get(info.lastInsertRowid, shopId) });
    }

    const supPayMatch = pathname.match(/^\/api\/suppliers\/(\d+)\/payment$/);
    if (method === 'POST' && supPayMatch) {
      const id = Number(supPayMatch[1]);
      const b = await readBody(req);
      const amount = Number(b.amount || 0);
      if (amount <= 0) return sendJson(req, res, 400, { error: 'Amount must be greater than 0' });
      const sup = await db.prepare('SELECT * FROM suppliers WHERE id = ? AND shop_id = ?').get(id, shopId);
      if (!sup) return sendJson(req, res, 404, { error: 'Supplier not found' });
      await db.prepare('UPDATE suppliers SET balance_payable = CASE WHEN balance_payable < ? THEN 0 ELSE balance_payable - ? END WHERE id = ? AND shop_id = ?').run(amount, amount, id, shopId);
      if (b.log_expense) {
        await db.prepare(`
          INSERT INTO expenses (shop_id, title, category, amount, payment_mode, expense_date, reference, notes)
          VALUES (?, ?, 'Stock Purchase', ?, ?, ?, ?, ?)
        `).run(shopId, `Supplier Payment - ${sup.name}`, amount, String(b.payment_mode || 'Bank Transfer'), isoDateDaysAgo(0), `SUP-${sup.id}`, 'Settled supplier payable');
      }
      return sendJson(req, res, 200, { supplier: await db.prepare('SELECT * FROM suppliers WHERE id = ? AND shop_id = ?').get(id, shopId) });
    }

    const supIdMatch = pathname.match(/^\/api\/suppliers\/(\d+)$/);
    if (supIdMatch && method === 'DELETE') {
      await db.prepare('DELETE FROM suppliers WHERE id = ? AND shop_id = ?').run(Number(supIdMatch[1]), shopId);
      return sendJson(req, res, 200, { deleted: true });
    }

    // INVOICES (isolated to shopId)
    if (method === 'GET' && pathname === '/api/invoices') {
      const rows = await db.prepare('SELECT * FROM invoices WHERE shop_id = ? ORDER BY id DESC').all(shopId);
      return sendJson(req, res, 200, { invoices: rows });
    }

    if (method === 'POST' && pathname === '/api/invoices') {
      const b = await readBody(req);
      const clientRef = String(b.client_ref || '').slice(0, 64) || null;
      const items = Array.isArray(b.items) ? b.items : [];
      if (items.length === 0) {
        return sendJson(req, res, 400, { error: 'At least one line item is required' });
      }

      const invoiceType = b.invoice_type === 'NON_GST' ? 'NON_GST' : 'GST';
      const taxMode = b.tax_mode === 'INTER' ? 'INTER' : 'INTRA';
      const discount = Math.max(0, Number(b.discount || 0));
      const invoiceDate = b.invoice_date || isoDateDaysAgo(0);

      const { computedItems, subtotal, cgst, sgst, igst, taxTotal, grandTotal } = calculateInvoiceTotals(items, invoiceType, taxMode, discount);
      if (computedItems.length === 0) {
        return sendJson(req, res, 400, { error: 'Valid items with quantity > 0 are required' });
      }

      const amountPaid = b.amount_paid !== undefined && b.amount_paid !== ''
        ? Math.min(grandTotal, Math.max(0, Number(b.amount_paid)))
        : grandTotal;
      const balanceDue = Number((grandTotal - amountPaid).toFixed(2));
      const paymentStatus = balanceDue <= 0.01 ? 'Paid' : amountPaid > 0 ? 'Partial' : 'Unpaid';
      const paymentBreakdown = b.payment_breakdown && typeof b.payment_breakdown === 'object'
        ? JSON.stringify(b.payment_breakdown)
        : String(b.payment_breakdown || '');
      const offerLabel = String(b.offer_label || '').trim();

      const { invoiceId, repeat } = await db.transaction(async (db) => {
      await db.lockShop(shopId);
      const earlier = clientRef && await db.prepare('SELECT id FROM invoices WHERE shop_id = ? AND client_ref = ?').get(shopId, clientRef);
      if (earlier) return { invoiceId: earlier.id, repeat: true };
      const invoiceNo = await nextInvoiceNumber(db, shopId, shopProfile.invoice_prefix);
      const invInfo = await db.prepare(`
        INSERT INTO invoices (
          shop_id, invoice_no, customer_name, customer_phone, customer_gstin,
          invoice_type, tax_mode, subtotal, discount, offer_label, cgst_total, sgst_total, igst_total,
          tax_total, grand_total, amount_paid, balance_due, payment_status, payment_mode, payment_breakdown, bill_status, notes, invoice_date
        ) VALUES (?, ?, ?, ?, '', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Active', ?, ?)
      `).run(
        shopId, invoiceNo, String(b.customer_name || 'Walk-in Customer').trim(), String(b.customer_phone || '').trim(),
        invoiceType, taxMode, subtotal, discount, offerLabel, cgst, sgst, igst,
        taxTotal, grandTotal, amountPaid, balanceDue, paymentStatus,
        String(b.payment_mode || 'Cash'), paymentBreakdown, String(b.notes || ''), invoiceDate
      );

      const invoiceId = invInfo.lastInsertRowid;
      if (clientRef) await db.prepare('UPDATE invoices SET client_ref = ? WHERE id = ?').run(clientRef, invoiceId);
      const insertItem = db.prepare(`
        INSERT INTO invoice_items (invoice_id, product_id, product_name, hsn_code, unit, qty, unit_price, gst_rate, taxable_amount, tax_amount, line_total)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      const deductStock = db.prepare('UPDATE products SET stock_qty = CASE WHEN stock_qty < ? THEN 0 ELSE stock_qty - ? END WHERE id = ? AND shop_id = ?');
      const logMove = db.prepare('INSERT INTO stock_movements (shop_id, product_id, change_qty, type, reason) VALUES (?, ?, ?, ?, ?)');

      for (const ci of computedItems) {
        await insertItem.run(
          invoiceId, ci.product_id, ci.product_name, ci.hsn_code, ci.unit,
          ci.qty, ci.unit_price, ci.gst_rate, ci.taxable_amount, ci.tax_amount, ci.line_total
        );
        if (ci.product_id) {
          await deductStock.run(ci.qty, ci.qty, ci.product_id, shopId);
          await logMove.run(shopId, ci.product_id, -ci.qty, 'SALE', `Invoice ${invoiceNo}`);
        }
      }
      return { invoiceId };
      });

      const invoice = await db.prepare('SELECT * FROM invoices WHERE id = ? AND shop_id = ?').get(invoiceId, shopId);
      const savedItems = await db.prepare('SELECT * FROM invoice_items WHERE invoice_id = ?').all(invoiceId);
      return sendJson(req, res, repeat ? 200 : 201, { invoice, items: savedItems });
    }

    const invActionMatch = pathname.match(/^\/api\/invoices\/(\d+)\/action$/);
    if (method === 'POST' && invActionMatch) {
      const id = Number(invActionMatch[1]);
      const b = await readBody(req);
      const action = String(b.action || '').toUpperCase();
      if (!['RETURN', 'EXCHANGE', 'CANCEL'].includes(action)) {
        return sendJson(req, res, 400, { error: 'Action must be RETURN, EXCHANGE, or CANCEL' });
      }
      const inv = await db.prepare('SELECT * FROM invoices WHERE id = ? AND shop_id = ?').get(id, shopId);
      if (!inv) return sendJson(req, res, 404, { error: 'Invoice not found' });
      const statusMap = { RETURN: 'Returned', EXCHANGE: 'Exchanged', CANCEL: 'Cancelled' };
      const newBillStatus = statusMap[action];
      const reason = String(b.reason || '').trim();
      const refundAmount = action === 'EXCHANGE'
        ? Math.max(0, Number(b.refund_amount || 0))
        : Number(b.refund_amount !== undefined ? b.refund_amount : inv.amount_paid);
      const replacementNote = String(b.replacement_note || '').trim();

      const blocked = await db.transaction(async (db) => {
      await db.lockShop(shopId);
      const { bill_status: current } = await db.prepare('SELECT bill_status FROM invoices WHERE id = ?').get(id);
      if (current && current !== 'Active') return current;
      const items = await db.prepare('SELECT * FROM invoice_items WHERE invoice_id = ?').all(id);
      const restoreStock = db.prepare('UPDATE products SET stock_qty = stock_qty + ? WHERE id = ? AND shop_id = ?');
      const logMove = db.prepare('INSERT INTO stock_movements (shop_id, product_id, change_qty, type, reason) VALUES (?, ?, ?, ?, ?)');
      for (const it of items) {
        if (it.product_id) {
          await restoreStock.run(it.qty, it.product_id, shopId);
          await logMove.run(shopId, it.product_id, it.qty, action, `${newBillStatus} ${inv.invoice_no}${reason ? `: ${reason}` : ''}`);
        }
      }

      await db.prepare(`
        UPDATE invoices
        SET bill_status = ?, status_reason = ?, refund_amount = ?, balance_due = CASE WHEN ? IN ('Cancelled', 'Returned') THEN 0 ELSE balance_due END
        WHERE id = ? AND shop_id = ?
      `).run(newBillStatus, reason, refundAmount, newBillStatus, id, shopId);

      await db.prepare(`
        INSERT INTO bill_adjustments (invoice_id, action_type, reason, refund_amount, replacement_note)
        VALUES (?, ?, ?, ?, ?)
      `).run(id, newBillStatus, reason, refundAmount, replacementNote);
      });
      if (blocked) return sendJson(req, res, 400, { error: `Invoice is already marked as ${blocked}` });

      const updated = await db.prepare('SELECT * FROM invoices WHERE id = ? AND shop_id = ?').get(id, shopId);
      const adjustments = await db.prepare('SELECT * FROM bill_adjustments WHERE invoice_id = ? ORDER BY id DESC').all(id);
      return sendJson(req, res, 200, { invoice: updated, adjustments });
    }

    const invIdMatch = pathname.match(/^\/api\/invoices\/(\d+)$/);
    if (invIdMatch) {
      const id = Number(invIdMatch[1]);
      if (method === 'GET') {
        const invoice = await db.prepare('SELECT * FROM invoices WHERE id = ? AND shop_id = ?').get(id, shopId);
        if (!invoice) return sendJson(req, res, 404, { error: 'Invoice not found' });
        const items = await db.prepare('SELECT * FROM invoice_items WHERE invoice_id = ?').all(id);
        const adjustments = await db.prepare('SELECT * FROM bill_adjustments WHERE invoice_id = ? ORDER BY id DESC').all(id);
        return sendJson(req, res, 200, { invoice, items, adjustments, settings: shopProfile });
      }
      if (method === 'DELETE') {
        await db.prepare('DELETE FROM invoices WHERE id = ? AND shop_id = ?').run(id, shopId);
        return sendJson(req, res, 200, { deleted: true });
      }
    }

    // EXPENSES (isolated to shopId)
    if (method === 'GET' && pathname === '/api/expenses') {
      const rows = await db.prepare('SELECT * FROM expenses WHERE shop_id = ? ORDER BY expense_date DESC, id DESC').all(shopId);
      return sendJson(req, res, 200, { expenses: rows });
    }

    if (method === 'POST' && pathname === '/api/expenses') {
      const b = await readBody(req);
      if (!b.title || !b.amount) {
        return sendJson(req, res, 400, { error: 'Expense title and amount are required' });
      }
      const info = await db.prepare(`
        INSERT INTO expenses (shop_id, title, category, amount, payment_mode, expense_date, reference, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        shopId,
        String(b.title).trim(),
        String(b.category || 'Misc').trim(),
        Number(b.amount),
        String(b.payment_mode || 'Cash').trim(),
        b.expense_date || isoDateDaysAgo(0),
        String(b.reference || '').trim(),
        String(b.notes || '').trim()
      );
      return sendJson(req, res, 201, { expense: await db.prepare('SELECT * FROM expenses WHERE id = ? AND shop_id = ?').get(info.lastInsertRowid, shopId) });
    }

    const expIdMatch = pathname.match(/^\/api\/expenses\/(\d+)$/);
    if (expIdMatch && method === 'DELETE') {
      await db.prepare('DELETE FROM expenses WHERE id = ? AND shop_id = ?').run(Number(expIdMatch[1]), shopId);
      return sendJson(req, res, 200, { deleted: true });
    }

    // AI INSIGHTS (isolated to shopId)
    if (method === 'GET' && pathname === '/api/insights') {
      return sendJson(req, res, 200, await generateInsights(db, shopId));
    }

    if (method === 'POST' && pathname === '/api/insights/ask') {
      const b = await readBody(req);
      const answer = await answerBusinessQuestion(db, shopId, b.question || '', b.lang || 'en');
      return sendJson(req, res, 200, { answer });
    }

    // REPORTS (isolated to shopId)
    if (method === 'GET' && pathname === '/api/reports') {
      const period = urlObj.searchParams.get('period') || 'monthly';
      return sendJson(req, res, 200, await buildReport(db, shopId, period));
    }

    // SUBSCRIPTIONS (isolated to shopId)
    if (method === 'GET' && pathname === '/api/subscriptions') {
      const payments = await db.prepare('SELECT * FROM subscription_payments WHERE shop_id = ? ORDER BY id DESC LIMIT 20').all(shopId);
      const monthBills = await db.prepare(`
        SELECT COUNT(*) AS cnt FROM invoices WHERE shop_id = ? AND invoice_date >= ?
      `).get(shopId, isoDateDaysAgo(30));
      const productCnt = await db.prepare('SELECT COUNT(*) AS cnt FROM products WHERE shop_id = ?').get(shopId);

      const validUntil = shopProfile.subscription_valid_until || '';
      let daysRemaining = 0;
      if (validUntil) {
        const todayMs = new Date(isoDateDaysAgo(0)).getTime();
        const endMs = new Date(validUntil).getTime();
        daysRemaining = Math.ceil((endMs - todayMs) / (1000 * 60 * 60 * 24));
      }

      return sendJson(req, res, 200, {
        plan: {
          id: 'vyabaram_149',
          name: 'Vyabaram Monthly Plan',
          price: 149,
          cycle: 'monthly',
          bill_limit: 500,
          product_limit: 500
        },
        usage: {
          bills_this_month: Number(monthBills.cnt || 0),
          products_count: Number(productCnt.cnt || 0)
        },
        current_plan: shopProfile.subscription_plan || 'vyabaram_149',
        valid_until: validUntil,
        days_remaining: daysRemaining,
        nearing_recharge: daysRemaining <= 5,
        payments
      });
    }

    if (method === 'POST' && pathname === '/api/subscriptions/pay') {
      const b = await readBody(req);
      const amount = 149;
      const paymentMethod = String(b.payment_method || 'UPI').trim();
      const paymentRef = String(b.payment_ref || '').trim();
      if (paymentRef.length < 6) {
        return sendJson(req, res, 400, { error: 'Please enter a valid UPI UTR / Transaction Reference ID (at least 6 characters)' });
      }
      const todayStr = isoDateDaysAgo(0);
      const txnId = `VYB-149-${Date.now().toString().slice(-6)}`;

      await db.prepare(`
        INSERT INTO subscription_payments (shop_id, txn_id, plan_id, plan_name, billing_cycle, amount, payment_method, payment_ref, status, valid_until)
        VALUES (?, ?, 'vyabaram_149', 'Vyabaram Monthly Plan (₹149)', 'monthly', ?, ?, ?, 'Pending Verification', 'Awaiting Approval')
      `).run(shopId, txnId, amount, paymentMethod, paymentRef);

      const currentValid = shopProfile.subscription_valid_until || todayStr;
      const existingSub = await db.prepare('SELECT id FROM admin_subscribers WHERE shop_id = ? OR phone = ?').get(shopId, shopProfile.phone);
      if (existingSub) {
        await db.prepare(`
          UPDATE admin_subscribers
          SET shop_id = ?, business_name = ?, owner_name = ?, phone = ?, gstin = ?, area = ?, verification_status = 'Pending Approval', pending_utr = ?, pending_txn_id = ?
          WHERE id = ?
        `).run(shopId, shopProfile.business_name, shopProfile.owner_name, shopProfile.phone, shopProfile.gstin, shopProfile.address, paymentRef, txnId, existingSub.id);
      } else {
        await db.prepare(`
          INSERT INTO admin_subscribers (shop_id, business_name, owner_name, phone, gstin, area, plan_name, amount, payment_method, last_paid_date, next_recharge_date, verification_status, pending_utr, pending_txn_id)
          VALUES (?, ?, ?, ?, ?, ?, 'Vyabaram Monthly (₹149)', 149, ?, ?, ?, 'Pending Approval', ?, ?)
        `).run(shopId, shopProfile.business_name, shopProfile.owner_name, shopProfile.phone, shopProfile.gstin, shopProfile.address, paymentMethod, todayStr, currentValid, paymentRef, txnId);
      }

      const payments = await db.prepare('SELECT * FROM subscription_payments WHERE shop_id = ? ORDER BY id DESC LIMIT 20').all(shopId);
      return sendJson(req, res, 201, {
        txn_id: txnId,
        status: 'Pending Verification',
        amount,
        valid_until: currentValid,
        payments
      });
    }

    // SHOP PROFILE SETTINGS (isolated to shopId)
    if (method === 'GET' && pathname === '/api/settings') {
      return sendJson(req, res, 200, { settings: shopProfile });
    }

    if (method === 'PUT' && pathname === '/api/settings') {
      const b = await readBody(req);
      await db.prepare(`
        UPDATE shops SET
          business_name = ?,
          business_name_ta = ?,
          owner_name = ?,
          shop_type = ?,
          gstin = ?,
          address = ?,
          upi_id = ?,
          shop_upi_qr = ?,
          invoice_prefix = ?,
          default_invoice_type = ?,
          language = ?
        WHERE id = ?
      `).run(
        b.business_name !== undefined ? String(b.business_name).trim() : shopProfile.business_name,
        b.business_name_ta !== undefined ? String(b.business_name_ta).trim() : shopProfile.business_name_ta,
        b.owner_name !== undefined ? String(b.owner_name).trim() : shopProfile.owner_name,
        b.shop_type !== undefined ? String(b.shop_type).trim() : shopProfile.shop_type,
        b.gstin !== undefined ? String(b.gstin).trim().toUpperCase() : shopProfile.gstin,
        b.address !== undefined ? String(b.address).trim() : shopProfile.address,
        b.upi_id !== undefined ? String(b.upi_id).trim() : shopProfile.upi_id,
        b.shop_upi_qr !== undefined ? String(b.shop_upi_qr) : shopProfile.shop_upi_qr,
        b.invoice_prefix !== undefined ? String(b.invoice_prefix).trim().toUpperCase() : shopProfile.invoice_prefix,
        b.default_invoice_type !== undefined ? String(b.default_invoice_type) : shopProfile.default_invoice_type,
        b.language !== undefined ? String(b.language) : shopProfile.language,
        shopId
      );
      return sendJson(req, res, 200, { settings: await getShopProfile(db, shopId) });
    }

    return sendJson(req, res, 404, { error: 'API endpoint not found' });
  } catch (err) {
    console.error('[Vyabaram API Error]', err);
    return sendJson(req, res, 500, { error: 'Internal server error' });
  }
}

function handler(req, res) {
    const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    if (urlObj.pathname.startsWith('/api/')) {
      handleApi(req, res, urlObj);
    } else {
      serveStatic(req, res, urlObj.pathname);
    }
}

function createServer() {
  return http.createServer(handler);
}

function getLanUrls(port) {
  const urls = [];
  const nets = os.networkInterfaces();
  for (const entries of Object.values(nets)) {
    for (const net of entries || []) {
      if (net.family === 'IPv4' && !net.internal) {
        urls.push(`http://${net.address}:${port}`);
      }
    }
  }
  return urls;
}

if (require.main === module) {
  const server = createServer();
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`\n  Vyabaram – Ungal Vyabaram, Ungal Kaiyil!`);
    console.log(`  Desktop: http://localhost:${PORT}`);
    for (const u of getLanUrls(PORT)) {
      console.log(`  Mobile (same Wi-Fi): ${u}`);
    }
    console.log('');
  });
}

module.exports = { createServer, handler };
