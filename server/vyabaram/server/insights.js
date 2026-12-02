'use strict';

const { isoDateDaysAgo } = require('./db');

function formatINR(num) {
  return '₹' + Number(num || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

async function generateInsights(db, shopId) {
  const sales30 = await db.prepare(`
    SELECT
      COUNT(*) AS invoice_count,
      COALESCE(SUM(grand_total), 0) AS revenue,
      COALESCE(SUM(tax_total), 0) AS gst_collected
    FROM invoices
    WHERE shop_id = ? AND bill_status = 'Active' AND invoice_date >= ?
  `).get(shopId, isoDateDaysAgo(30));

  const expenses30 = await db.prepare(`
    SELECT COALESCE(SUM(amount), 0) AS total_expenses
    FROM expenses
    WHERE shop_id = ? AND expense_date >= ?
  `).get(shopId, isoDateDaysAgo(30));

  const topProducts = await db.prepare(`
    SELECT
      ii.product_name,
      SUM(ii.qty) AS total_qty,
      ROUND(SUM(ii.line_total), 2) AS total_sales,
      ROUND(SUM((ii.unit_price - COALESCE(p.purchase_price, ii.unit_price * 0.8)) * ii.qty), 2) AS est_profit
    FROM invoice_items ii
    JOIN invoices inv ON inv.id = ii.invoice_id
    LEFT JOIN products p ON p.id = ii.product_id
    WHERE inv.shop_id = ? AND inv.bill_status = 'Active'
    GROUP BY ii.product_name
    ORDER BY total_sales DESC
    LIMIT 5
  `).all(shopId);

  const lowStock = await db.prepare(`
    SELECT id, name, name_ta, stock_qty, low_stock_threshold, purchase_price, unit
    FROM products
    WHERE shop_id = ? AND stock_qty <= low_stock_threshold
    ORDER BY (stock_qty - low_stock_threshold) ASC
  `).all(shopId);

  const paymentSplit = await db.prepare(`
    SELECT payment_mode, COUNT(*) AS cnt, ROUND(SUM(grand_total), 2) AS total
    FROM invoices
    WHERE shop_id = ? AND bill_status = 'Active'
    GROUP BY payment_mode
    ORDER BY total DESC
  `).all(shopId);

  const topExpenseCat = await db.prepare(`
    SELECT category, ROUND(SUM(amount), 2) AS total
    FROM expenses
    WHERE shop_id = ? AND expense_date >= ?
    GROUP BY category
    ORDER BY total DESC
    LIMIT 1
  `).get(shopId, isoDateDaysAgo(30));

  const revenue = Number(sales30.revenue || 0);
  const expenses = Number(expenses30.total_expenses || 0);
  const netProfit = Number((revenue - expenses).toFixed(2));
  const profitMargin = revenue > 0 ? Number(((netProfit / revenue) * 100).toFixed(1)) : 0;

  const restockCost = lowStock.reduce((sum, item) => {
    const reorderQty = Math.max(item.low_stock_threshold * 2 - item.stock_qty, 5);
    return sum + reorderQty * Number(item.purchase_price || 0);
  }, 0);

  const cards = [];

  cards.push({
    id: 'profit-health',
    severity: netProfit >= 0 ? 'positive' : 'warning',
    title_en: netProfit >= 0 ? 'Healthy 30-Day Cash Flow' : 'Expenses Exceed 30-Day Revenue',
    title_ta: netProfit >= 0 ? 'ஆரோக்கியமான 30 நாள் லாபம்' : 'செலவுகள் வருமானத்தை விட அதிகம்',
    summary_en: `Your 30-day revenue is ${formatINR(revenue)} against ${formatINR(expenses)} in expenses, leaving a net surplus of ${formatINR(netProfit)} (${profitMargin}% margin).`,
    summary_ta: `கடந்த 30 நாட்களில் மொத்த விற்பனை ${formatINR(revenue)}, செலவுகள் ${formatINR(expenses)}. நிகர லாபம் ${formatINR(netProfit)} (${profitMargin}%).`,
    action_en: topExpenseCat ? `Largest expense is ${topExpenseCat.category} (${formatINR(topExpenseCat.total)}). Review recurring costs monthly.` : 'Keep logging daily expenses for accurate profit tracking.',
    action_ta: topExpenseCat ? `அதிகபட்ச செலவு: ${topExpenseCat.category} (${formatINR(topExpenseCat.total)}). மாதாந்திர செலவுகளை கண்காணிக்கவும்.` : 'தினசரி செலவுகளை தொடர்ந்து பதிவு செய்யவும்.'
  });

  if (lowStock.length > 0) {
    const names = lowStock.slice(0, 3).map(i => i.name).join(', ');
    cards.push({
      id: 'low-stock',
      severity: 'alert',
      title_en: `${lowStock.length} Items Running Low on Stock`,
      title_ta: `${lowStock.length} பொருட்களின் இருப்பு குறைவாக உள்ளது`,
      summary_en: `Critical items: ${names}${lowStock.length > 3 ? ` +${lowStock.length - 3} more` : ''}. Estimated restock budget needed: ${formatINR(restockCost)}.`,
      summary_ta: `குறைவான இருப்பு: ${names}. மீண்டும் கொள்முதல் செய்ய தோராயமாக ${formatINR(restockCost)} தேவைப்படும்.`,
      action_en: 'Reorder before weekend peak hours to avoid missed billing.',
      action_ta: 'வார இறுதி விற்பனைக்கு முன் சப்ளையர்களிடம் ஆர்டர் செய்யவும்.'
    });
  }

  if (topProducts.length > 0) {
    const star = topProducts[0];
    cards.push({
      id: 'top-seller',
      severity: 'info',
      title_en: `Top Performer: ${star.product_name}`,
      title_ta: `அதிகம் விற்பனையாகும் பொருள்: ${star.product_name}`,
      summary_en: `Generated ${formatINR(star.total_sales)} across ${star.total_qty} units sold, contributing an estimated ${formatINR(star.est_profit)} in gross margin.`,
      summary_ta: `${star.total_qty} அலகுகள் விற்பனையாகி ${formatINR(star.total_sales)} வருவாய் (தோராய லாபம் ${formatINR(star.est_profit)}) ஈட்டியுள்ளது.`,
      action_en: 'Keep extra buffer stock and display prominently at the counter.',
      action_ta: 'இந்த பொருளின் இருப்பை எப்போதும் கூடுதலாக வைத்திருங்கள்.'
    });
  }

  if (paymentSplit.length > 0) {
    const primary = paymentSplit[0];
    cards.push({
      id: 'payment-mix',
      severity: 'info',
      title_en: `Preferred Payment Mode: ${primary.payment_mode}`,
      title_ta: `அதிகம் பயன்படுத்தப்படும் கட்டண முறை: ${primary.payment_mode}`,
      summary_en: `${primary.payment_mode} accounts for ${formatINR(primary.total)} across ${primary.cnt} bills.`,
      summary_ta: `${primary.cnt} பில்களில் ${formatINR(primary.total)} மதிப்பிலான கட்டணம் ${primary.payment_mode} மூலம் பெறப்பட்டுள்ளது.`,
      action_en: 'Upload your GPay QR in My Shop Profile for instant UPI checkouts.',
      action_ta: 'என் கடை விவரம் பிரிவில் உங்கள் GPay QR குறியீட்டை பதிவேற்றவும்.'
    });
  }

  return {
    metrics: {
      revenue_30d: revenue,
      expenses_30d: expenses,
      net_profit_30d: netProfit,
      profit_margin_pct: profitMargin,
      gst_collected_30d: Number(sales30.gst_collected || 0),
      low_stock_count: lowStock.length,
      estimated_restock_cost: Number(restockCost.toFixed(2))
    },
    cards,
    top_products: topProducts,
    low_stock: lowStock,
    payment_split: paymentSplit
  };
}

async function answerBusinessQuestion(db, shopId, questionRaw, lang = 'en') {
  const q = String(questionRaw || '').toLowerCase();
  const isTa = lang === 'ta';
  const insights = await generateInsights(db, shopId);

  if (q.includes('today') || q.includes('இன்று')) {
    const today = await db.prepare(`
      SELECT COUNT(*) AS cnt, COALESCE(SUM(grand_total), 0) AS total
      FROM invoices
      WHERE shop_id = ? AND bill_status = 'Active' AND invoice_date = ?
    `).get(shopId, isoDateDaysAgo(0));
    const expToday = await db.prepare(`
      SELECT COALESCE(SUM(amount), 0) AS total
      FROM expenses
      WHERE shop_id = ? AND expense_date = ?
    `).get(shopId, isoDateDaysAgo(0));
    return isTa
      ? `இன்றைய விற்பனை: ${today.cnt} பில்களில் ${formatINR(today.total)}. இன்றைய செலவு: ${formatINR(expToday.total)}.`
      : `Today's sales stand at ${formatINR(today.total)} across ${today.cnt} bill(s), with ${formatINR(expToday.total)} in expenses recorded today.`;
  }

  if (q.includes('stock') || q.includes('low') || q.includes('இருப்பு')) {
    if (insights.low_stock.length === 0) {
      return isTa ? 'அனைத்து பொருட்களும் போதுமான இருப்பில் உள்ளன!' : 'Great news! All products are currently above their low-stock thresholds.';
    }
    const list = insights.low_stock.slice(0, 5).map(p => `${p.name} (${p.stock_qty} ${p.unit})`).join(', ');
    return isTa
      ? `${insights.low_stock.length} பொருட்கள் குறைவான இருப்பில் உள்ளன: ${list}. மீண்டும் வாங்க தோராயமாக ${formatINR(insights.metrics.estimated_restock_cost)} தேவை.`
      : `You have ${insights.low_stock.length} low-stock item(s): ${list}. Estimated restock cost is ${formatINR(insights.metrics.estimated_restock_cost)}.`;
  }

  if (q.includes('gst') || q.includes('tax') || q.includes('வரி')) {
    const gst = await db.prepare(`
      SELECT COALESCE(SUM(cgst_total),0) AS cgst, COALESCE(SUM(sgst_total),0) AS sgst, COALESCE(SUM(igst_total),0) AS igst, COALESCE(SUM(tax_total),0) AS total
      FROM invoices
      WHERE shop_id = ? AND bill_status = 'Active' AND invoice_date >= ?
    `).get(shopId, isoDateDaysAgo(30));
    return isTa
      ? `கடந்த 30 நாட்களில் வசூலிக்கப்பட்ட மொத்த GST: ${formatINR(gst.total)} (CGST: ${formatINR(gst.cgst)}, SGST: ${formatINR(gst.sgst)}, IGST: ${formatINR(gst.igst)}).`
      : `Last 30 days GST collected: ${formatINR(gst.total)} (CGST: ${formatINR(gst.cgst)}, SGST: ${formatINR(gst.sgst)}, IGST: ${formatINR(gst.igst)}).`;
  }

  if (q.includes('top') || q.includes('best') || q.includes('product') || q.includes('பொருள்')) {
    if (insights.top_products.length === 0) {
      return isTa ? 'இன்னும் விற்பனை பதிவு செய்யப்படவில்லை.' : 'No product sales recorded yet.';
    }
    const list = insights.top_products.slice(0, 3).map((p, i) => `${i + 1}. ${p.product_name} (${formatINR(p.total_sales)})`).join(' | ');
    return isTa ? `அதிகம் விற்பனையாகும் பொருட்கள்: ${list}.` : `Your top-selling products are: ${list}.`;
  }

  const m = insights.metrics;
  return isTa
    ? `வணக்கம்! 30 நாள் சுருக்கம்: விற்பனை ${formatINR(m.revenue_30d)}, நிகர லாபம் ${formatINR(m.net_profit_30d)}, குறைந்த இருப்பு ${m.low_stock_count} பொருட்கள்.`
    : `Here is your 30-day Vyabaram snapshot: Revenue ${formatINR(m.revenue_30d)}, Net Profit ${formatINR(m.net_profit_30d)}, and ${m.low_stock_count} low-stock alert(s).`;
}

module.exports = { generateInsights, answerBusinessQuestion };
