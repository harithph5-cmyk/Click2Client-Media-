(function () {
  const { getToken, setToken, request, formatINR, formatShortINR, formatPaymentSummary, escapeHtml, buildWhatsAppUrl, buildInvoiceWhatsAppText, buildReminderWhatsAppText, downloadCsv } = window.API;
  const { t, getLang, setLang } = window.I18N;

  const state = {
    view: 'dashboard',
    billingTab: 'create',
    reportPeriod: 'monthly',
    inventoryFilter: 'all',
    inventorySearch: '',
    settings: {},
    products: [],
    customers: [],
    suppliers: [],
    billItems: []
  };

  const contentEl = document.getElementById('appContent');
  const pageTitleEl = document.getElementById('pageTitle');
  const shopSubtitleEl = document.getElementById('shopSubtitle');
  const lowStockBadgeEl = document.getElementById('lowStockBadge');
  const modalBackdrop = document.getElementById('modalBackdrop');
  const modalTitleEl = document.getElementById('modalTitle');
  const modalBodyEl = document.getElementById('modalBody');
  const sidebarEl = document.getElementById('sidebar');

  function toast(msg, type = 'success') {
    const container = document.getElementById('toastContainer');
    const div = document.createElement('div');
    div.className = `toast ${type}`;
    div.textContent = msg;
    container.appendChild(div);
    setTimeout(() => div.remove(), 3200);
  }

  function openModal(title, html) {
    modalTitleEl.textContent = title;
    modalBodyEl.innerHTML = html;
    modalBackdrop.hidden = false;
  }

  function closeModal() {
    modalBackdrop.hidden = true;
    modalBodyEl.innerHTML = '';
  }

  function shopDisplayName() {
    return getLang() === 'ta' && state.settings.business_name_ta
      ? state.settings.business_name_ta
      : (state.settings.business_name || 'Vyabaram Store');
  }

  async function refreshSettings() {
    const data = await request('/vyabaram/api/settings');
    state.settings = data.settings || {};
    shopSubtitleEl.textContent = shopDisplayName();
  }

  async function navigate(view) {
    state.view = view;
    sidebarEl.classList.remove('open');
    const drawerBg = document.getElementById('drawerBackdrop');
    if (drawerBg) drawerBg.hidden = true;
    document.querySelectorAll('.nav-item').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.view === view);
    });
    document.querySelectorAll('.bnav-item[data-view]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.view === view);
    });
    pageTitleEl.textContent = t(`nav_${view}`);
    contentEl.innerHTML = `<div class="loading-state">Loading ${escapeHtml(t(`nav_${view}`))}...</div>`;

    try {
      if (view === 'dashboard') await renderDashboard();
      else if (view === 'billing') await renderBilling();
      else if (view === 'inventory') await renderInventory();
      else if (view === 'suppliers') await renderSuppliers();
      else if (view === 'expenses') await renderExpenses();
      else if (view === 'insights') await renderInsights();
      else if (view === 'reports') await renderReports();
      else if (view === 'subscriptions') await renderSubscriptions();
      else if (view === 'settings') await renderSettings();
    } catch (err) {
      contentEl.innerHTML = `<div class="card"><p style="color:var(--danger)">Error: ${escapeHtml(err.message)}</p></div>`;
    }
  }

  // ==================== DASHBOARD ====================
  async function renderDashboard() {
    const data = await request('/vyabaram/api/dashboard');
    state.settings = data.settings || state.settings;
    shopSubtitleEl.textContent = shopDisplayName();

    const k = data.kpis;
    if (k.low_stock_count > 0) {
      lowStockBadgeEl.textContent = k.low_stock_count;
      lowStockBadgeEl.hidden = false;
    } else {
      lowStockBadgeEl.hidden = true;
    }

    const maxBar = Math.max(1, ...data.last_7_days.map(d => Math.max(d.sales, d.expenses)));

    contentEl.innerHTML = `
      <div class="quick-actions-grid">
        <button type="button" class="quick-action-btn" data-qa="billing">
          <div class="qa-icon">🧾</div>
          <div><div class="qa-title">New Bill</div><div class="qa-sub">Fast GST / Cash bill</div></div>
        </button>
        <button type="button" class="quick-action-btn" data-qa="inventory">
          <div class="qa-icon" style="background:#dbeafe">📦</div>
          <div><div class="qa-title">Stock & Items</div><div class="qa-sub">Add or check stock</div></div>
        </button>
        <button type="button" class="quick-action-btn" data-qa="expenses">
          <div class="qa-icon" style="background:#fef3c7">💸</div>
          <div><div class="qa-title">Daily Expense</div><div class="qa-sub">Log shop spend</div></div>
        </button>
        <button type="button" class="quick-action-btn" data-qa="settings">
          <div class="qa-icon" style="background:#dcfce7">👤</div>
          <div><div class="qa-title">My Shop Profile</div><div class="qa-sub">Name, GST & UPI</div></div>
        </button>
        <button type="button" class="quick-action-btn" data-qa="subscriptions">
          <div class="qa-icon" style="background:#fce7f3">💎</div>
          <div><div class="qa-title">₹149 Plan</div><div class="qa-sub">Recharge & limits</div></div>
        </button>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card teal">
          <div class="kpi-label">${escapeHtml(t('today_sales'))}</div>
          <div class="kpi-value">${formatShortINR(k.today_sales)}</div>
          <div class="kpi-sub">${k.today_invoices} invoice(s) today</div>
        </div>
        <div class="kpi-card blue">
          <div class="kpi-label">${escapeHtml(t('month_sales'))}</div>
          <div class="kpi-value">${formatShortINR(k.month_sales)}</div>
          <div class="kpi-sub">${k.month_invoices} bills · GST ${formatShortINR(k.month_gst)}</div>
        </div>
        <div class="kpi-card green">
          <div class="kpi-label">${escapeHtml(t('month_profit'))}</div>
          <div class="kpi-value">${formatShortINR(k.month_profit)}</div>
          <div class="kpi-sub">Expenses: ${formatShortINR(k.month_expenses)}</div>
        </div>
        <div class="kpi-card red">
          <div class="kpi-label">${escapeHtml(t('low_stock_alerts'))}</div>
          <div class="kpi-value">${k.low_stock_count} / ${k.total_products}</div>
          <div class="kpi-sub">${escapeHtml(t('stock_value'))}: ${formatShortINR(k.stock_value)}</div>
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-header">
            <h3>${escapeHtml(t('sales_vs_expenses'))}</h3>
            <div class="muted"><span style="color:var(--primary)">●</span> Sales &nbsp; <span style="color:var(--accent)">●</span> Expenses</div>
          </div>
          <div class="bar-chart">
            ${data.last_7_days.map(d => {
              const sH = Math.max(4, Math.round((d.sales / maxBar) * 130));
              const eH = Math.max(4, Math.round((d.expenses / maxBar) * 130));
              const lbl = d.date.slice(5);
              return `
                <div class="bar-col" title="${d.date}: Sales ${formatINR(d.sales)} | Expenses ${formatINR(d.expenses)}">
                  <div class="bar-pair">
                    <div class="bar sales" style="height:${sH}px"></div>
                    <div class="bar expense" style="height:${eH}px"></div>
                  </div>
                  <div class="bar-label">${lbl}</div>
                </div>
              `;
            }).join('')}
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <h3>⚠️ ${escapeHtml(t('low_stock_alerts'))}</h3>
            <button class="btn btn-secondary btn-xs" id="goInventoryBtn">View All →</button>
          </div>
          ${data.low_stock_items.length === 0
            ? '<p class="muted">All products are well stocked!</p>'
            : `<div class="table-wrap"><table>
                <thead><tr><th>Product</th><th>Stock</th><th>Action</th></tr></thead>
                <tbody>
                  ${data.low_stock_items.map(p => `
                    <tr>
                      <td>
                        <div class="fw-bold">${escapeHtml(getLang() === 'ta' && p.name_ta ? p.name_ta : p.name)}</div>
                        <div class="muted">${escapeHtml(p.sku)} · Min ${p.low_stock_threshold} ${escapeHtml(p.unit)}</div>
                      </td>
                      <td><span class="badge badge-unpaid">${p.stock_qty} ${escapeHtml(p.unit)}</span></td>
                      <td><button class="btn btn-primary btn-xs dash-restock" data-id="${p.id}" data-name="${escapeHtml(p.name)}">+ Restock</button></td>
                    </tr>
                  `).join('')}
                </tbody>
              </table></div>`
          }
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h3>🧾 ${escapeHtml(t('recent_invoices'))}</h3>
          <button class="btn btn-primary btn-sm" id="dashNewBillBtn">+ ${escapeHtml(t('new_invoice'))}</button>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Invoice #</th>
                <th>Customer</th>
                <th>Date</th>
                <th>Type</th>
                <th class="text-right">Total</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${data.recent_invoices.map(inv => `
                <tr>
                  <td class="fw-bold">${escapeHtml(inv.invoice_no)}</td>
                  <td>${escapeHtml(inv.customer_name)}</td>
                  <td>${escapeHtml(inv.invoice_date)}</td>
                  <td><span class="badge ${inv.invoice_type === 'GST' ? 'badge-gst' : 'badge-nongst'}">${inv.invoice_type === 'GST' ? 'GST' : 'Non-GST'}</span></td>
                  <td class="text-right fw-bold">${formatINR(inv.grand_total)}</td>
                  <td><span class="badge badge-${inv.payment_status.toLowerCase()}">${escapeHtml(inv.payment_status)}</span></td>
                  <td>
                    <div class="action-group">
                      <button class="btn btn-secondary btn-xs view-inv-btn" data-id="${inv.id}">👁 View</button>
                      <a class="btn btn-whatsapp btn-xs" target="_blank" rel="noopener" href="${buildWhatsAppUrl(inv.customer_phone, buildInvoiceWhatsAppText(inv, shopDisplayName(), state.settings.upi_id, getLang()))}">💬 ${escapeHtml(t('share_whatsapp'))}</a>
                    </div>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    contentEl.querySelectorAll('.quick-action-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (btn.dataset.qa === 'billing') state.billingTab = 'create';
        navigate(btn.dataset.qa);
      });
    });
    document.getElementById('goInventoryBtn')?.addEventListener('click', () => {
      state.inventoryFilter = 'low';
      navigate('inventory');
    });
    document.getElementById('dashNewBillBtn')?.addEventListener('click', () => {
      state.billingTab = 'create';
      navigate('billing');
    });
    contentEl.querySelectorAll('.view-inv-btn').forEach(btn => {
      btn.addEventListener('click', () => showInvoicePreview(btn.dataset.id));
    });
    contentEl.querySelectorAll('.dash-restock').forEach(btn => {
      btn.addEventListener('click', () => openStockAdjustModal(btn.dataset.id, btn.dataset.name, () => renderDashboard()));
    });
  }

  // ==================== SMART BILLING (விற்பனை) ====================
  async function renderBilling() {
    const [prodData, invData] = await Promise.all([
      request('/vyabaram/api/products'),
      request('/vyabaram/api/invoices')
    ]);
    state.products = prodData.products || [];
    const invoices = invData.invoices || [];
    const adjustedCount = invoices.filter(i => i.bill_status && i.bill_status !== 'Active').length;

    contentEl.innerHTML = `
      <div class="toolbar">
        <div class="tabs">
          <button class="tab-btn ${state.billingTab === 'create' ? 'active' : ''}" data-btab="create">🧾 ${escapeHtml(t('create_bill'))}</button>
          <button class="tab-btn ${state.billingTab === 'history' ? 'active' : ''}" data-btab="history">📋 ${escapeHtml(t('invoice_history'))} (${invoices.length})</button>
          <button class="tab-btn ${state.billingTab === 'returns' ? 'active' : ''}" data-btab="returns">↩ Returns / Exchanges / Cancelled (${adjustedCount})</button>
        </div>
        ${state.billingTab !== 'create' ? `<button class="btn btn-secondary btn-sm" id="exportInvoicesBtn">⬇ ${escapeHtml(t('export_csv'))}</button>` : ''}
      </div>
      <div id="billingContainer"></div>
    `;

    contentEl.querySelectorAll('[data-btab]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.billingTab = btn.dataset.btab;
        renderBilling();
      });
    });

    if (state.billingTab === 'create') {
      renderCreateInvoiceForm();
    } else {
      const list = state.billingTab === 'returns'
        ? invoices.filter(i => i.bill_status && i.bill_status !== 'Active')
        : invoices;
      renderInvoiceHistory(list, state.billingTab === 'returns');
      document.getElementById('exportInvoicesBtn')?.addEventListener('click', () => {
        downloadCsv(
          'vyabaram-invoices.csv',
          ['Invoice No', 'Date', 'Type', 'Subtotal', 'Discount', 'Offer', 'Tax', 'Grand Total', 'Payment Mode', 'Bill Status', 'Refund'],
          list.map(i => [i.invoice_no, i.invoice_date, i.invoice_type, i.subtotal, i.discount, i.offer_label || '', i.tax_total, i.grand_total, formatPaymentSummary(i), i.bill_status || 'Active', i.refund_amount || 0])
        );
      });
    }
  }

  function playScanBeep() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 1046;
      gain.gain.value = 0.08;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      setTimeout(() => { osc.stop(); ctx.close(); }, 90);
    } catch { /* audio optional */ }
  }

  function computeBillTotals(items, invoiceType) {
    let subtotal = 0;
    let taxTotal = 0;
    items.forEach(it => {
      const rate = invoiceType === 'GST' ? Number(it.gst_rate || 0) : 0;
      const taxable = Number(it.qty || 0) * Number(it.unit_price || 0);
      subtotal += taxable;
      taxTotal += (taxable * rate) / 100;
    });
    const grand = Number((subtotal + taxTotal).toFixed(2));
    return { subtotal, taxTotal, grand };
  }

  function addProductToCart(product) {
    const existing = state.billItems.find(it => String(it.product_id) === String(product.id));
    if (existing) {
      existing.qty += 1;
    } else {
      state.billItems.push({
        product_id: product.id,
        product_name: product.name,
        hsn_code: product.hsn_code || '',
        unit: product.unit || 'pcs',
        qty: 1,
        unit_price: Number(product.selling_price),
        gst_rate: Number(product.gst_rate || 0)
      });
    }
  }

  function renderCreateInvoiceForm() {
    const today = new Date().toISOString().slice(0, 10);
    let invoiceType = state.settings.default_invoice_type || 'GST';
    let paymentMode = 'Cash';
    let productQuery = '';

    const container = document.getElementById('billingContainer');
    container.innerHTML = `
      <div class="grid-billing">
        <!-- Left: Fast Search & Barcode Scan + Product Tiles -->
        <div class="card">
          <div class="card-header" style="margin-bottom:10px">
            <h3>🔍 Fast Search & Barcode Scan</h3>
            <span class="muted">Scan barcode or press Enter</span>
          </div>
          <div class="scan-bar">
            <input type="search" id="posSearch" placeholder="Scan barcode (e.g. 890100001), SKU, or search product..." autofocus />
            <button type="button" class="btn btn-secondary btn-sm" id="cameraScanBtn" title="Scan with camera">📷 Scan</button>
          </div>
          <div class="pos-grid" id="posProductGrid"></div>
        </div>

        <!-- Right: Cart, Payment Mode & Instant Bill Generation -->
        <div class="card">
          <div class="card-header">
            <h3>Current Bill</h3>
            <div class="tabs">
              <button type="button" class="tab-btn ${invoiceType === 'GST' ? 'active' : ''}" data-invtype="GST">${escapeHtml(t('gst_invoice'))}</button>
              <button type="button" class="tab-btn ${invoiceType === 'NON_GST' ? 'active' : ''}" data-invtype="NON_GST">${escapeHtml(t('non_gst_invoice'))}</button>
            </div>
          </div>

          <div id="billCartList" style="margin-bottom:12px"></div>

          <!-- Payment Mode: Cash, UPI, Card -->
          <div style="margin-bottom:12px">
            <label style="display:block;margin-bottom:6px">Payment Mode</label>
            <div class="pay-pills" id="payPills" style="grid-template-columns:repeat(3,1fr)">
              ${['Cash', 'UPI', 'Card'].map(m => `<button type="button" class="pay-pill ${m === paymentMode ? 'active' : ''}" data-mode="${m}">${m}</button>`).join('')}
            </div>
          </div>

          <div class="summary-box" id="billSummaryBox"></div>

          <details class="bill-more-options">
            <summary>More: Invoice Date, Inter-State IGST & Notes</summary>
            <div class="form-grid" style="margin-top:10px">
              <div class="form-group"><label>Invoice Date</label><input type="date" id="billDate" value="${today}" /></div>
              <div class="form-group"><label>GST Mode</label>
                <select id="billTaxMode">
                  <option value="INTRA">Tamil Nadu (CGST + SGST)</option>
                  <option value="INTER">Inter-State (IGST)</option>
                </select>
              </div>
              <div class="form-group full"><label>Notes</label><input type="text" id="billNotes" placeholder="Optional bill note" /></div>
            </div>
          </details>

          <button type="button" class="btn btn-primary" id="saveInvoiceBtn" style="width:100%;margin-top:14px;padding:13px;font-size:15px">
            ✓ ${escapeHtml(t('save_invoice'))}
          </button>
        </div>
      </div>
    `;

    const searchInp = document.getElementById('posSearch');
    const taxModeSel = document.getElementById('billTaxMode');
    const saveBtn = document.getElementById('saveInvoiceBtn');

    function handleBarcodeLookup(codeRaw) {
      const code = String(codeRaw || '').trim().toLowerCase();
      if (!code) return false;
      const exact = state.products.find(p =>
        (p.barcode && p.barcode.toLowerCase() === code) ||
        (p.sku && p.sku.toLowerCase() === code)
      );
      if (exact) {
        addProductToCart(exact);
        playScanBeep();
        toast(`Scanned: ${exact.name}`);
        searchInp.value = '';
        productQuery = '';
        renderProductTiles();
        renderCart();
        return true;
      }
      return false;
    }

    function renderProductTiles() {
      const q = productQuery.trim().toLowerCase();
      const filtered = state.products.filter(p =>
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.name_ta || '').toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.barcode || '').toLowerCase().includes(q)
      );
      const grid = document.getElementById('posProductGrid');
      grid.innerHTML = filtered.map(p => `
        <button type="button" class="pos-tile" data-pid="${p.id}">
          <div class="pos-tile-name">${escapeHtml(getLang() === 'ta' && p.name_ta ? p.name_ta : p.name)}</div>
          <div class="pos-tile-meta">${escapeHtml(p.barcode || p.sku)} · ${p.stock_qty} ${escapeHtml(p.unit)}</div>
          <div class="pos-tile-price">${formatShortINR(p.selling_price)} <span class="muted" style="font-weight:500">${p.gst_rate}%</span></div>
        </button>
      `).join('') || '<p class="muted">No matching products.</p>';

      grid.querySelectorAll('.pos-tile').forEach(tile => {
        tile.addEventListener('click', () => {
          const prod = state.products.find(x => String(x.id) === tile.dataset.pid);
          if (prod) {
            addProductToCart(prod);
            renderCart();
          }
        });
      });
    }

    function renderCart() {
      const cartEl = document.getElementById('billCartList');
      if (state.billItems.length === 0) {
        cartEl.innerHTML = `<div class="muted" style="padding:14px;text-align:center;border:1px dashed var(--border);border-radius:8px">Scan a barcode or tap any product on the left to start billing.</div>`;
      } else {
        cartEl.innerHTML = `
          <table>
            <tbody>
              ${state.billItems.map((it, idx) => {
                const rate = invoiceType === 'GST' ? Number(it.gst_rate || 0) : 0;
                const lineTotal = it.qty * it.unit_price * (1 + rate / 100);
                return `
                  <tr>
                    <td>
                      <div class="fw-bold">${escapeHtml(it.product_name)}</div>
                      <div class="muted">${formatINR(it.unit_price)} ${invoiceType === 'GST' ? `+ ${rate}% GST` : ''}</div>
                    </td>
                    <td>
                      <div class="qty-stepper">
                        <button type="button" class="qty-dec" data-idx="${idx}">−</button>
                        <span>${it.qty}</span>
                        <button type="button" class="qty-inc" data-idx="${idx}">+</button>
                      </div>
                    </td>
                    <td class="text-right fw-bold">${formatINR(lineTotal)}</td>
                    <td style="width:28px"><button type="button" class="btn btn-danger btn-xs row-del" data-idx="${idx}">✕</button></td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        `;

        cartEl.querySelectorAll('.qty-dec').forEach(btn => {
          btn.addEventListener('click', () => {
            const i = Number(btn.dataset.idx);
            if (state.billItems[i].qty > 1) state.billItems[i].qty -= 1;
            else state.billItems.splice(i, 1);
            renderCart();
          });
        });
        cartEl.querySelectorAll('.qty-inc').forEach(btn => {
          btn.addEventListener('click', () => {
            state.billItems[Number(btn.dataset.idx)].qty += 1;
            renderCart();
          });
        });
        cartEl.querySelectorAll('.row-del').forEach(btn => {
          btn.addEventListener('click', () => {
            state.billItems.splice(Number(btn.dataset.idx), 1);
            renderCart();
          });
        });
      }
      renderSummary();
    }

    function renderSummary() {
      const { subtotal, taxTotal, grand } = computeBillTotals(state.billItems, invoiceType);
      const isIntra = taxModeSel.value === 'INTRA';

      document.getElementById('billSummaryBox').innerHTML = `
        <div class="summary-row"><span>Subtotal</span><span>${formatINR(subtotal)}</span></div>
        ${invoiceType === 'GST'
          ? (isIntra
              ? `<div class="summary-row"><span>CGST + SGST</span><span>${formatINR(taxTotal)}</span></div>`
              : `<div class="summary-row"><span>IGST</span><span>${formatINR(taxTotal)}</span></div>`)
          : ''
        }
        <div class="summary-row total"><span>Total</span><span>${formatINR(grand)}</span></div>
      `;
      saveBtn.textContent = `✓ ${t('save_invoice')} · ${formatINR(grand)}`;
    }

    searchInp.addEventListener('input', e => {
      productQuery = e.target.value;
      renderProductTiles();
    });
    searchInp.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (!handleBarcodeLookup(searchInp.value)) {
          const firstTile = document.querySelector('#posProductGrid .pos-tile');
          if (firstTile) firstTile.click();
        }
      }
    });

    document.getElementById('cameraScanBtn').addEventListener('click', () => {
      const code = prompt('Scan or enter Barcode / SKU (e.g. 890100001 or VYB-101):');
      if (code && !handleBarcodeLookup(code)) {
        toast(`No product found for barcode "${code}"`, 'error');
      }
    });

    container.querySelectorAll('[data-invtype]').forEach(btn => {
      btn.addEventListener('click', () => {
        invoiceType = btn.dataset.invtype;
        container.querySelectorAll('[data-invtype]').forEach(b => b.classList.toggle('active', b === btn));
        renderCart();
      });
    });

    container.querySelectorAll('.pay-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        paymentMode = btn.dataset.mode;
        container.querySelectorAll('.pay-pill').forEach(b => b.classList.toggle('active', b === btn));
      });
    });

    taxModeSel.addEventListener('change', renderSummary);

    async function finalizeAndSaveBill(grand) {
      try {
        const res = await request('/vyabaram/api/invoices', {
          method: 'POST',
          body: JSON.stringify({
            customer_id: null,
            customer_name: 'Walk-in Customer',
            customer_phone: '',
            invoice_type: invoiceType,
            tax_mode: taxModeSel.value,
            payment_mode: paymentMode,
            discount: 0,
            offer_label: '',
            amount_paid: grand,
            invoice_date: document.getElementById('billDate').value,
            notes: document.getElementById('billNotes').value.trim(),
            items: state.billItems
          })
        });
        state.billItems = [];
        closeModal();
        toast(`Bill ${res.invoice.invoice_no} saved!`);
        renderBilling();
      } catch (err) {
        toast(err.message, 'error');
      }
    }

    saveBtn.addEventListener('click', async () => {
      if (state.billItems.length === 0) {
        toast('Scan or tap at least one product to create a bill', 'error');
        return;
      }
      const { grand } = computeBillTotals(state.billItems, invoiceType);

      if (paymentMode === 'UPI') {
        const shopQr = state.settings.shop_upi_qr || '';
        const shopUpi = (state.settings.upi_id || '').trim();
        const shopName = shopDisplayName();
        const dynamicQrUrl = !shopQr && shopUpi
          ? `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(`upi://pay?pa=${shopUpi}&pn=${shopName}&am=${grand.toFixed(2)}&cu=INR`)}`
          : '';

        openModal(`📱 Collect UPI Payment – ${formatINR(grand)}`, `
          <div style="text-align:center;background:#0f172a;color:#fff;border-radius:14px;padding:18px;margin-bottom:14px">
            <div style="font-size:13px;color:#5eead4;font-weight:700">${escapeHtml(shopName)}</div>
            <div style="font-size:30px;font-weight:800;margin:4px 0 12px;color:#fef08a">${formatINR(grand)}</div>
            ${shopQr
              ? `<img src="${shopQr}" alt="Shop GPay QR Code" style="max-width:230px;width:100%;border-radius:12px;background:#fff;padding:6px;display:block;margin:0 auto 10px" />`
              : (dynamicQrUrl
                  ? `<img src="${dynamicQrUrl}" alt="UPI QR Code" style="max-width:220px;width:100%;border-radius:12px;background:#fff;padding:8px;display:block;margin:0 auto 10px" />`
                  : `<div style="padding:18px;border:1px dashed #475569;border-radius:10px;margin-bottom:10px;font-size:13px;color:#cbd5e1">No GPay QR code or UPI ID set yet.<br/>Upload your QR code in <strong>My Shop Profile</strong>.</div>`)
            }
            ${shopUpi ? `<div style="font-size:13px;color:#cbd5e1">UPI ID: <strong style="color:#fff">${escapeHtml(shopUpi)}</strong></div>` : ''}
            <div style="font-size:11px;color:#94a3b8;margin-top:4px">Show this QR to your customer to scan & pay ${formatINR(grand)}</div>
          </div>
          <div class="modal-actions">
            <button type="button" class="btn btn-secondary" id="upiBillCancelBtn">Back</button>
            <button type="button" class="btn btn-primary" id="upiBillConfirmBtn" style="flex:1;padding:12px;font-size:14px">
              ✓ Payment Received (${formatINR(grand)}) — Complete Bill
            </button>
          </div>
        `);
        document.getElementById('upiBillCancelBtn').addEventListener('click', closeModal);
        document.getElementById('upiBillConfirmBtn').addEventListener('click', () => finalizeAndSaveBill(grand));
        return;
      }

      await finalizeAndSaveBill(grand);
    });

    renderProductTiles();
    renderCart();
  }

  function renderInvoiceHistory(invoices, returnsOnly = false) {
    const container = document.getElementById('billingContainer');
    container.innerHTML = `
      <div class="card">
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Invoice #</th>
                <th>Date</th>
                <th>Type</th>
                <th>Payment</th>
                <th class="text-right">Total</th>
                <th>Bill Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${invoices.map(inv => {
                const bStatus = inv.bill_status || 'Active';
                const statusClass = bStatus === 'Active' ? 'badge-paid' : `badge-${bStatus.toLowerCase()}`;
                return `
                  <tr>
                    <td class="fw-bold">${escapeHtml(inv.invoice_no)}${inv.offer_label ? `<div class="muted">🏷 ${escapeHtml(inv.offer_label)}</div>` : ''}</td>
                    <td>${escapeHtml(inv.invoice_date)}</td>
                    <td><span class="badge ${inv.invoice_type === 'GST' ? 'badge-gst' : 'badge-nongst'}">${inv.invoice_type === 'GST' ? 'GST' : 'Non-GST'}</span></td>
                    <td>${escapeHtml(formatPaymentSummary(inv))}</td>
                    <td class="text-right fw-bold">
                      ${formatINR(inv.grand_total)}
                      ${inv.refund_amount > 0 ? `<div class="muted" style="color:var(--danger)">Refund: ${formatINR(inv.refund_amount)}</div>` : ''}
                    </td>
                    <td>
                      <span class="badge ${statusClass}">${escapeHtml(bStatus)}</span>
                      ${inv.status_reason ? `<div class="muted">${escapeHtml(inv.status_reason)}</div>` : ''}
                    </td>
                    <td>
                      <div class="action-group">
                        <button class="btn btn-secondary btn-xs view-inv" data-id="${inv.id}">🖨 Receipt</button>
                        <a class="btn btn-whatsapp btn-xs" target="_blank" rel="noopener" href="${buildWhatsAppUrl(inv.customer_phone, buildInvoiceWhatsAppText(inv, shopDisplayName(), state.settings.upi_id, getLang()))}">💬 WA</a>
                        ${bStatus === 'Active' ? `
                          <button class="btn btn-amber btn-xs bill-act" data-id="${inv.id}" data-no="${escapeHtml(inv.invoice_no)}" data-total="${inv.grand_total}" data-action="RETURN">↩ Return</button>
                          <button class="btn btn-secondary btn-xs bill-act" data-id="${inv.id}" data-no="${escapeHtml(inv.invoice_no)}" data-total="${inv.grand_total}" data-action="EXCHANGE">⇄ Exchange</button>
                          <button class="btn btn-danger btn-xs bill-act" data-id="${inv.id}" data-no="${escapeHtml(inv.invoice_no)}" data-total="${inv.grand_total}" data-action="CANCEL">✕ Cancel</button>
                        ` : ''}
                      </div>
                    </td>
                  </tr>
                `;
              }).join('') || `<tr><td colspan="7" class="muted" style="text-align:center;padding:24px">${returnsOnly ? 'No returned, exchanged, or cancelled bills yet.' : 'No invoices yet.'}</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `;

    container.querySelectorAll('.view-inv').forEach(btn => {
      btn.addEventListener('click', () => showInvoicePreview(btn.dataset.id));
    });
    container.querySelectorAll('.bill-act').forEach(btn => {
      btn.addEventListener('click', () => openBillActionModal(btn.dataset.id, btn.dataset.no, btn.dataset.total, btn.dataset.action));
    });
  }

  function openBillActionModal(id, invoiceNo, grandTotal, action) {
    const labelMap = { RETURN: 'Return Bill', EXCHANGE: 'Exchange Items', CANCEL: 'Cancel Bill' };
    openModal(`${labelMap[action]} – ${invoiceNo}`, `
      <form id="billActionForm" class="form-grid">
        <div class="form-group full">
          <p class="muted">Stock for all items on <strong>${escapeHtml(invoiceNo)}</strong> will be automatically restored to inventory.</p>
        </div>
        <div class="form-group full">
          <label>Reason *</label>
          <input name="reason" required placeholder="e.g., Damaged packaging / Wrong size / Customer changed mind" />
        </div>
        ${action !== 'EXCHANGE'
          ? `<div class="form-group"><label>Refund Amount (₹)</label><input type="number" name="refund_amount" value="${grandTotal}" min="0" step="0.01" /></div>`
          : `<div class="form-group full"><label>Exchange / Replacement Note</label><input name="replacement_note" placeholder="e.g., Exchanged for 1L pack" /></div>`
        }
        <div class="form-group full modal-actions">
          <button type="button" class="btn btn-secondary" id="cancelActBtn">Close</button>
          <button type="submit" class="btn btn-primary">Confirm ${escapeHtml(labelMap[action])}</button>
        </div>
      </form>
    `);
    document.getElementById('cancelActBtn').addEventListener('click', closeModal);
    document.getElementById('billActionForm').addEventListener('submit', async e => {
      e.preventDefault();
      const body = Object.fromEntries(new FormData(e.target).entries());
      body.action = action;
      try {
        await request(`/vyabaram/api/invoices/${id}/action`, { method: 'POST', body: JSON.stringify(body) });
        closeModal();
        toast(`${invoiceNo} marked as ${action.toLowerCase()}ed & stock restored!`);
        renderBilling();
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  }

  async function showInvoicePreview(invoiceId, preloaded = null) {
    const data = preloaded && preloaded.invoice ? preloaded : await request(`/vyabaram/api/invoices/${invoiceId}`);
    const inv = data.invoice;
    const items = data.items || [];
    const s = data.settings || state.settings;
    const payLabel = formatPaymentSummary(inv);

    openModal(`Bill – ${inv.invoice_no}`, `
      <div class="invoice-sheet">
        <div class="invoice-top">
          <div>
            <h2 style="font-size:18px;color:var(--primary)">${escapeHtml(s.business_name || 'Vyabaram Store')}</h2>
            <div class="muted">${escapeHtml(s.address || 'Madurai, Tamil Nadu')}</div>
            <div class="muted">Phone: ${escapeHtml(s.phone || '')} ${s.gstin ? `· GSTIN: ${escapeHtml(s.gstin)}` : ''}</div>
          </div>
          <div style="text-align:right">
            <div class="badge ${inv.invoice_type === 'GST' ? 'badge-gst' : 'badge-nongst'}">${inv.invoice_type === 'GST' ? 'GST TAX INVOICE' : 'NON-GST BILL'}</div>
            <div class="fw-bold" style="margin-top:6px">${escapeHtml(inv.invoice_no)}</div>
            <div class="muted">Date: ${escapeHtml(inv.invoice_date)}</div>
          </div>
        </div>
        <div style="display:flex;justify-content:space-between;margin-bottom:14px;font-size:13px">
          <div><strong>Payment:</strong> ${escapeHtml(payLabel)}</div>
          <div><strong>Status:</strong> ${escapeHtml(inv.bill_status || 'Active')}</div>
        </div>
        <table style="margin-bottom:14px">
          <thead>
            <tr><th>Item</th><th>HSN</th><th class="text-right">Qty</th><th class="text-right">Rate</th><th class="text-right">GST</th><th class="text-right">Total</th></tr>
          </thead>
          <tbody>
            ${items.map(it => `
              <tr>
                <td>${escapeHtml(it.product_name)}</td>
                <td>${escapeHtml(it.hsn_code || '-')}</td>
                <td class="text-right">${it.qty} ${escapeHtml(it.unit)}</td>
                <td class="text-right">${formatINR(it.unit_price)}</td>
                <td class="text-right">${it.gst_rate}%</td>
                <td class="text-right fw-bold">${formatINR(it.line_total)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
        <div class="summary-box">
          <div class="summary-row"><span>Subtotal</span><span>${formatINR(inv.subtotal)}</span></div>
          ${inv.cgst_total > 0 ? `<div class="summary-row"><span>CGST</span><span>${formatINR(inv.cgst_total)}</span></div>` : ''}
          ${inv.sgst_total > 0 ? `<div class="summary-row"><span>SGST</span><span>${formatINR(inv.sgst_total)}</span></div>` : ''}
          ${inv.igst_total > 0 ? `<div class="summary-row"><span>IGST</span><span>${formatINR(inv.igst_total)}</span></div>` : ''}
          <div class="summary-row total"><span>Grand Total</span><span>${formatINR(inv.grand_total)}</span></div>
        </div>
      </div>
      <div class="modal-actions no-print">
        <button class="btn btn-primary" onclick="window.print()">🖨 ${escapeHtml(t('print_bill'))}</button>
      </div>
    `);
  }

  // ==================== INVENTORY ====================
  async function renderInventory() {
    const [prodData, supData] = await Promise.all([
      request(`/vyabaram/api/products?filter=${state.inventoryFilter}&q=${encodeURIComponent(state.inventorySearch)}`),
      request('/vyabaram/api/suppliers')
    ]);
    const products = prodData.products || [];
    state.suppliers = supData.suppliers || [];

    contentEl.innerHTML = `
      <div class="toolbar">
        <div class="toolbar-left">
          <input type="search" class="search-input" id="invSearch" placeholder="Search SKU, product, Tamil name..." value="${escapeHtml(state.inventorySearch)}" />
          <div class="tabs">
            <button class="tab-btn ${state.inventoryFilter === 'all' ? 'active' : ''}" data-ifilter="all">All</button>
            <button class="tab-btn ${state.inventoryFilter === 'low' ? 'active' : ''}" data-ifilter="low">Low Stock</button>
            <button class="tab-btn ${state.inventoryFilter === 'out' ? 'active' : ''}" data-ifilter="out">Out of Stock</button>
          </div>
        </div>
        <div class="action-group">
          <button class="btn btn-secondary btn-sm" id="exportInvBtn">⬇ ${escapeHtml(t('export_csv'))}</button>
          <button class="btn btn-primary btn-sm" id="addProdBtn">+ ${escapeHtml(t('add_product'))}</button>
        </div>
      </div>

      <div class="card">
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>SKU / Product</th>
                <th>Category</th>
                <th>HSN</th>
                <th class="text-right">Buy / Sell</th>
                <th class="text-right">GST</th>
                <th>Stock</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${products.map(p => {
                const isLow = Number(p.stock_qty) <= Number(p.low_stock_threshold);
                return `
                  <tr>
                    <td>
                      <div class="fw-bold">${escapeHtml(p.name)}</div>
                      <div class="muted">${escapeHtml(p.sku)} ${p.name_ta ? `· ${escapeHtml(p.name_ta)}` : ''}</div>
                    </td>
                    <td>${escapeHtml(p.category)}</td>
                    <td>${escapeHtml(p.hsn_code || '-')}</td>
                    <td class="text-right">
                      <div class="fw-bold">${formatINR(p.selling_price)}</div>
                      <div class="muted">Cost: ${formatINR(p.purchase_price)}</div>
                    </td>
                    <td class="text-right">${p.gst_rate}%</td>
                    <td>
                      <span class="badge ${isLow ? 'badge-unpaid' : 'badge-paid'}">${p.stock_qty} ${escapeHtml(p.unit)}</span>
                      <div class="muted">Alert ≤ ${p.low_stock_threshold}</div>
                    </td>
                    <td>
                      <div class="action-group">
                        <button class="btn btn-primary btn-xs adj-stock" data-id="${p.id}" data-name="${escapeHtml(p.name)}">± Stock</button>
                        <button class="btn btn-danger btn-xs del-prod" data-id="${p.id}">✕</button>
                      </div>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('invSearch').addEventListener('change', e => {
      state.inventorySearch = e.target.value;
      renderInventory();
    });
    contentEl.querySelectorAll('[data-ifilter]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.inventoryFilter = btn.dataset.ifilter;
        renderInventory();
      });
    });
    document.getElementById('exportInvBtn').addEventListener('click', () => {
      downloadCsv(
        'vyabaram-inventory.csv',
        ['SKU', 'Name', 'Tamil Name', 'Category', 'HSN', 'Unit', 'Purchase Price', 'Selling Price', 'GST %', 'Stock Qty', 'Low Stock Threshold'],
        products.map(p => [p.sku, p.name, p.name_ta, p.category, p.hsn_code, p.unit, p.purchase_price, p.selling_price, p.gst_rate, p.stock_qty, p.low_stock_threshold])
      );
    });
    document.getElementById('addProdBtn').addEventListener('click', openAddProductModal);
    contentEl.querySelectorAll('.adj-stock').forEach(btn => {
      btn.addEventListener('click', () => openStockAdjustModal(btn.dataset.id, btn.dataset.name, () => renderInventory()));
    });
    contentEl.querySelectorAll('.del-prod').forEach(btn => {
      btn.addEventListener('click', async () => {
        if (!confirm('Delete this product?')) return;
        await request(`/vyabaram/api/products/${btn.dataset.id}`, { method: 'DELETE' });
        toast('Product deleted');
        renderInventory();
      });
    });
  }

  function openAddProductModal() {
    openModal(t('add_product'), `
      <form id="prodForm" class="form-grid">
        <div class="form-group"><label>Product Name *</label><input name="name" required placeholder="e.g., Ponni Rice 10kg" /></div>
        <div class="form-group"><label>Tamil Name (Optional)</label><input name="name_ta" placeholder="பொன்னி அரிசி 10 கிலோ" /></div>
        <div class="form-group"><label>SKU</label><input name="sku" placeholder="Auto-generated if blank" /></div>
        <div class="form-group"><label>Category</label><input name="category" value="Groceries" /></div>
        <div class="form-group"><label>HSN Code</label><input name="hsn_code" placeholder="1006" /></div>
        <div class="form-group"><label>Unit</label>
          <select name="unit"><option>pcs</option><option>kg</option><option>ltr</option><option>pkt</option><option>bag</option><option>box</option><option>mtr</option></select>
        </div>
        <div class="form-group"><label>Purchase Price (₹)</label><input type="number" name="purchase_price" step="0.01" value="0" /></div>
        <div class="form-group"><label>Selling Price (₹) *</label><input type="number" name="selling_price" step="0.01" required /></div>
        <div class="form-group"><label>GST Rate (%)</label>
          <select name="gst_rate"><option value="0">0%</option><option value="5" selected>5%</option><option value="12">12%</option><option value="18">18%</option><option value="28">28%</option></select>
        </div>
        <div class="form-group"><label>Opening Stock</label><input type="number" name="stock_qty" value="20" /></div>
        <div class="form-group"><label>Low Stock Alert Threshold</label><input type="number" name="low_stock_threshold" value="10" /></div>
        <div class="form-group"><label>Supplier</label>
          <select name="supplier_id">
            <option value="">None</option>
            ${state.suppliers.map(s => `<option value="${s.id}">${escapeHtml(s.name)}</option>`).join('')}
          </select>
        </div>
        <div class="form-group full modal-actions">
          <button type="button" class="btn btn-secondary" id="cancelModalBtn">Cancel</button>
          <button type="submit" class="btn btn-primary">Save Product</button>
        </div>
      </form>
    `);
    document.getElementById('cancelModalBtn').addEventListener('click', closeModal);
    document.getElementById('prodForm').addEventListener('submit', async e => {
      e.preventDefault();
      const body = Object.fromEntries(new FormData(e.target).entries());
      try {
        await request('/vyabaram/api/products', { method: 'POST', body: JSON.stringify(body) });
        closeModal();
        toast('Product added to inventory!');
        renderInventory();
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  }

  function openStockAdjustModal(id, name, onDone) {
    openModal(`${t('adjust_stock')} – ${name}`, `
      <form id="stockAdjForm" class="form-grid">
        <div class="form-group">
          <label>Movement Type</label>
          <select name="type">
            <option value="IN">Stock IN (Restock / Purchase)</option>
            <option value="OUT">Stock OUT (Damage / Manual)</option>
          </select>
        </div>
        <div class="form-group">
          <label>Quantity *</label>
          <input type="number" name="qty" min="1" value="10" required />
        </div>
        <div class="form-group full">
          <label>Reason / Note</label>
          <input type="text" name="reason" placeholder="e.g., Received from Mattuthavani supplier" />
        </div>
        <div class="form-group full modal-actions">
          <button type="button" class="btn btn-secondary" id="cancelAdj">Cancel</button>
          <button type="submit" class="btn btn-primary">Update Stock</button>
        </div>
      </form>
    `);
    document.getElementById('cancelAdj').addEventListener('click', closeModal);
    document.getElementById('stockAdjForm').addEventListener('submit', async e => {
      e.preventDefault();
      const body = Object.fromEntries(new FormData(e.target).entries());
      try {
        await request(`/vyabaram/api/products/${id}/adjust`, { method: 'POST', body: JSON.stringify(body) });
        closeModal();
        toast('Stock updated!');
        onDone();
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  }

  // ==================== CUSTOMERS ====================
  async function renderCustomers() {
    const data = await request('/vyabaram/api/customers');
    const customers = data.customers || [];

    contentEl.innerHTML = `
      <div class="toolbar">
        <div class="muted">${customers.length} registered customer(s)</div>
        <button class="btn btn-primary btn-sm" id="addCustBtn">+ ${escapeHtml(t('add_customer'))}</button>
      </div>
      <div class="card">
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Customer</th>
                <th>City / Address</th>
                <th class="text-right">Total Spent</th>
                <th class="text-right">Pending Dues</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${customers.map(c => `
                <tr>
                  <td>
                    <div class="fw-bold">${escapeHtml(c.name)}</div>
                    <div class="muted">📞 ${escapeHtml(c.phone)} ${c.gstin ? `· ${escapeHtml(c.gstin)}` : ''}</div>
                  </td>
                  <td>
                    <div>${escapeHtml(c.city || 'Madurai')}</div>
                    <div class="muted">${escapeHtml(c.address || '')}</div>
                  </td>
                  <td class="text-right">
                    <div class="fw-bold">${formatINR(c.total_spent)}</div>
                    <div class="muted">${c.invoice_count} invoice(s)</div>
                  </td>
                  <td class="text-right">
                    <span class="badge ${c.pending_dues > 0 ? 'badge-unpaid' : 'badge-paid'}">${formatINR(c.pending_dues)}</span>
                  </td>
                  <td>
                    <div class="action-group">
                      <button class="btn btn-secondary btn-xs cust-history" data-id="${c.id}">📜 History</button>
                      ${c.pending_dues > 0 ? `
                        <button class="btn btn-primary btn-xs cust-pay" data-id="${c.id}" data-due="${c.pending_dues}">₹ ${escapeHtml(t('receive_payment'))}</button>
                        <a class="btn btn-whatsapp btn-xs" target="_blank" rel="noopener" href="${buildWhatsAppUrl(c.phone, buildReminderWhatsAppText(c, shopDisplayName(), state.settings.upi_id, getLang()))}">💬 Remind</a>
                      ` : ''}
                    </div>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('addCustBtn').addEventListener('click', () => {
      openModal(t('add_customer'), `
        <form id="custForm" class="form-grid">
          <div class="form-group"><label>Customer Name *</label><input name="name" required /></div>
          <div class="form-group"><label>Phone (WhatsApp) *</label><input name="phone" required placeholder="98421XXXXX" /></div>
          <div class="form-group"><label>GSTIN (Optional)</label><input name="gstin" placeholder="33XXXXX..." /></div>
          <div class="form-group"><label>City</label><input name="city" value="Madurai" /></div>
          <div class="form-group full"><label>Address</label><input name="address" placeholder="Street / Area" /></div>
          <div class="form-group"><label>Credit Limit (₹)</label><input type="number" name="credit_limit" value="25000" /></div>
          <div class="form-group"><label>Opening Due (₹)</label><input type="number" name="pending_dues" value="0" /></div>
          <div class="form-group full modal-actions">
            <button type="button" class="btn btn-secondary" id="cCancel">Cancel</button>
            <button type="submit" class="btn btn-primary">Save Customer</button>
          </div>
        </form>
      `);
      document.getElementById('cCancel').addEventListener('click', closeModal);
      document.getElementById('custForm').addEventListener('submit', async e => {
        e.preventDefault();
        try {
          await request('/vyabaram/api/customers', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(e.target).entries())) });
          closeModal();
          toast('Customer added!');
          renderCustomers();
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    });

    contentEl.querySelectorAll('.cust-pay').forEach(btn => {
      btn.addEventListener('click', async () => {
        const amt = prompt('Enter amount received from customer (₹):', btn.dataset.due);
        if (!amt || Number(amt) <= 0) return;
        try {
          await request(`/vyabaram/api/customers/${btn.dataset.id}/payment`, { method: 'POST', body: JSON.stringify({ amount: Number(amt) }) });
          toast('Customer payment recorded!');
          renderCustomers();
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    });

    contentEl.querySelectorAll('.cust-history').forEach(btn => {
      btn.addEventListener('click', async () => {
        const res = await request(`/vyabaram/api/customers/${btn.dataset.id}`);
        const c = res.customer;
        const invs = res.invoices || [];
        openModal(`Purchase History – ${c.name}`, `
          <div style="margin-bottom:12px" class="muted">📞 ${escapeHtml(c.phone)} · ${escapeHtml(c.address)} · Pending Dues: <strong>${formatINR(c.pending_dues)}</strong></div>
          ${invs.length === 0 ? '<p class="muted">No invoices yet.</p>' : `
            <table>
              <thead><tr><th>Invoice</th><th>Date</th><th class="text-right">Total</th><th class="text-right">Due</th><th>Status</th></tr></thead>
              <tbody>
                ${invs.map(i => `
                  <tr>
                    <td class="fw-bold">${escapeHtml(i.invoice_no)}</td>
                    <td>${escapeHtml(i.invoice_date)}</td>
                    <td class="text-right">${formatINR(i.grand_total)}</td>
                    <td class="text-right">${formatINR(i.balance_due)}</td>
                    <td><span class="badge badge-${i.payment_status.toLowerCase()}">${escapeHtml(i.payment_status)}</span></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          `}
        `);
      });
    });
  }

  // ==================== SUPPLIERS ====================
  async function renderSuppliers() {
    const data = await request('/vyabaram/api/suppliers');
    const suppliers = data.suppliers || [];

    contentEl.innerHTML = `
      <div class="toolbar">
        <div class="muted">${suppliers.length} supplier(s)</div>
        <button class="btn btn-primary btn-sm" id="addSupBtn">+ ${escapeHtml(t('add_supplier'))}</button>
      </div>
      <div class="card">
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Supplier</th>
                <th>Category</th>
                <th>Address</th>
                <th class="text-right">Payable Balance</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${suppliers.map(s => `
                <tr>
                  <td>
                    <div class="fw-bold">${escapeHtml(s.name)}</div>
                    <div class="muted">${escapeHtml(s.contact_person)} · 📞 ${escapeHtml(s.phone)} ${s.gstin ? `· ${escapeHtml(s.gstin)}` : ''}</div>
                  </td>
                  <td>${escapeHtml(s.category)}<div class="muted">${s.product_count} item(s)</div></td>
                  <td>${escapeHtml(s.address || '-')}</td>
                  <td class="text-right"><span class="badge ${s.balance_payable > 0 ? 'badge-warning' : 'badge-paid'}">${formatINR(s.balance_payable)}</span></td>
                  <td>
                    <div class="action-group">
                      ${s.balance_payable > 0 ? `<button class="btn btn-primary btn-xs sup-pay" data-id="${s.id}" data-bal="${s.balance_payable}">₹ ${escapeHtml(t('pay_supplier'))}</button>` : ''}
                      <button class="btn btn-danger btn-xs sup-del" data-id="${s.id}">✕</button>
                    </div>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('addSupBtn').addEventListener('click', () => {
      openModal(t('add_supplier'), `
        <form id="supForm" class="form-grid">
          <div class="form-group"><label>Supplier Name *</label><input name="name" required /></div>
          <div class="form-group"><label>Contact Person</label><input name="contact_person" /></div>
          <div class="form-group"><label>Phone *</label><input name="phone" required /></div>
          <div class="form-group"><label>GSTIN</label><input name="gstin" /></div>
          <div class="form-group"><label>Category</label><input name="category" value="Wholesale" /></div>
          <div class="form-group"><label>Balance Payable (₹)</label><input type="number" name="balance_payable" value="0" /></div>
          <div class="form-group full"><label>Address</label><input name="address" placeholder="Madurai" /></div>
          <div class="form-group full modal-actions">
            <button type="button" class="btn btn-secondary" id="sCancel">Cancel</button>
            <button type="submit" class="btn btn-primary">Save Supplier</button>
          </div>
        </form>
      `);
      document.getElementById('sCancel').addEventListener('click', closeModal);
      document.getElementById('supForm').addEventListener('submit', async e => {
        e.preventDefault();
        try {
          await request('/vyabaram/api/suppliers', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(e.target).entries())) });
          closeModal();
          toast('Supplier saved!');
          renderSuppliers();
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    });

    contentEl.querySelectorAll('.sup-pay').forEach(btn => {
      btn.addEventListener('click', async () => {
        const amt = prompt('Enter payment amount to supplier (₹):', btn.dataset.bal);
        if (!amt || Number(amt) <= 0) return;
        await request(`/vyabaram/api/suppliers/${btn.dataset.id}/payment`, {
          method: 'POST',
          body: JSON.stringify({ amount: Number(amt), log_expense: true })
        });
        toast('Supplier payment recorded & logged in Expenses!');
        renderSuppliers();
      });
    });

    contentEl.querySelectorAll('.sup-del').forEach(btn => {
      btn.addEventListener('click', async () => {
        if (!confirm('Remove this supplier?')) return;
        await request(`/vyabaram/api/suppliers/${btn.dataset.id}`, { method: 'DELETE' });
        toast('Supplier removed');
        renderSuppliers();
      });
    });
  }

  // ==================== EXPENSES ====================
  async function renderExpenses() {
    const data = await request('/vyabaram/api/expenses');
    const expenses = data.expenses || [];
    const totalExp = expenses.reduce((s, e) => s + Number(e.amount || 0), 0);

    const catTotals = {};
    expenses.forEach(e => {
      catTotals[e.category] = (catTotals[e.category] || 0) + Number(e.amount || 0);
    });
    const sortedCats = Object.entries(catTotals).sort((a, b) => b[1] - a[1]);

    contentEl.innerHTML = `
      <div class="toolbar">
        <div class="fw-bold">Total Recorded Expenses: <span style="color:var(--danger)">${formatINR(totalExp)}</span></div>
        <div class="action-group">
          <button class="btn btn-secondary btn-sm" id="exportExpBtn">⬇ ${escapeHtml(t('export_csv'))}</button>
          <button class="btn btn-primary btn-sm" id="addExpBtn">+ ${escapeHtml(t('add_expense'))}</button>
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <h3 style="margin-bottom:14px">Expenses by Category</h3>
          ${sortedCats.map(([cat, val]) => {
            const pct = totalExp > 0 ? Math.round((val / totalExp) * 100) : 0;
            return `
              <div class="progress-row">
                <div class="progress-top"><span>${escapeHtml(cat)}</span><strong>${formatINR(val)} (${pct}%)</strong></div>
                <div class="progress-track"><div class="progress-fill" style="width:${pct}%;background:var(--accent)"></div></div>
              </div>
            `;
          }).join('') || '<p class="muted">No expenses yet.</p>'}
        </div>

        <div class="card">
          <h3 style="margin-bottom:14px">Quick Add Expense</h3>
          <form id="quickExpForm" class="form-grid">
            <div class="form-group full"><label>Description *</label><input name="title" required placeholder="e.g., Auto transport charges" /></div>
            <div class="form-group"><label>Category</label>
              <select name="category">
                <option>Rent</option><option>Electricity</option><option>Salary</option>
                <option>Transport</option><option>Packaging</option><option>Stock Purchase</option>
                <option>Maintenance</option><option>Misc</option>
              </select>
            </div>
            <div class="form-group"><label>Amount (₹) *</label><input type="number" name="amount" min="1" step="0.01" required /></div>
            <div class="form-group"><label>Payment Mode</label>
              <select name="payment_mode"><option>Cash</option><option>UPI</option><option>Bank Transfer</option></select>
            </div>
            <div class="form-group"><label>Date</label><input type="date" name="expense_date" value="${new Date().toISOString().slice(0, 10)}" /></div>
            <div class="form-group full"><button type="submit" class="btn btn-primary" style="width:100%">+ Save Expense</button></div>
          </form>
        </div>
      </div>

      <div class="card">
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Date</th><th>Description</th><th>Category</th><th>Mode</th><th class="text-right">Amount</th><th></th></tr>
            </thead>
            <tbody>
              ${expenses.map(e => `
                <tr>
                  <td>${escapeHtml(e.expense_date)}</td>
                  <td class="fw-bold">${escapeHtml(e.title)}<div class="muted">${escapeHtml(e.notes || '')}</div></td>
                  <td><span class="badge badge-nongst">${escapeHtml(e.category)}</span></td>
                  <td>${escapeHtml(e.payment_mode)}</td>
                  <td class="text-right fw-bold">${formatINR(e.amount)}</td>
                  <td><button class="btn btn-danger btn-xs del-exp" data-id="${e.id}">✕</button></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('addExpBtn').addEventListener('click', () => {
      document.querySelector('#quickExpForm input[name="title"]').focus();
    });
    document.getElementById('exportExpBtn').addEventListener('click', () => {
      downloadCsv(
        'vyabaram-expenses.csv',
        ['Date', 'Title', 'Category', 'Payment Mode', 'Amount', 'Reference', 'Notes'],
        expenses.map(e => [e.expense_date, e.title, e.category, e.payment_mode, e.amount, e.reference, e.notes])
      );
    });
    document.getElementById('quickExpForm').addEventListener('submit', async e => {
      e.preventDefault();
      try {
        await request('/vyabaram/api/expenses', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(e.target).entries())) });
        toast('Expense logged!');
        renderExpenses();
      } catch (err) {
        toast(err.message, 'error');
      }
    });
    contentEl.querySelectorAll('.del-exp').forEach(btn => {
      btn.addEventListener('click', async () => {
        if (!confirm('Delete this expense?')) return;
        await request(`/vyabaram/api/expenses/${btn.dataset.id}`, { method: 'DELETE' });
        toast('Expense deleted');
        renderExpenses();
      });
    });
  }

  // ==================== AI INSIGHTS ====================
  async function renderInsights() {
    const data = await request('/vyabaram/api/insights');
    const isTa = getLang() === 'ta';
    const chips = isTa
      ? ['இன்றைய விற்பனை என்ன?', 'குறைந்த இருப்பு பொருட்கள்', 'வாடிக்கையாளர் பாக்கி', 'GST சுருக்கம்', 'அதிகம் விற்பனையாகும் பொருள்']
      : ["What are today's sales?", 'Show low stock items', 'Who has pending dues?', '30-day GST summary', 'Top selling products'];

    contentEl.innerHTML = `
      <div class="card">
        <h3 style="margin-bottom:10px">✨ Ask Vyabaram AI</h3>
        <div class="ai-ask-box">
          <input type="text" id="aiQuestionInput" placeholder="${escapeHtml(t('ask_ai_placeholder'))}" />
          <button class="btn btn-primary" id="aiAskBtn">${escapeHtml(t('ask_btn'))}</button>
        </div>
        <div class="chip-row">
          ${chips.map(c => `<button type="button" class="chip ai-chip">${escapeHtml(c)}</button>`).join('')}
        </div>
        <div id="aiAnswerBox"></div>
      </div>

      <div class="grid-2">
        <div>
          <h3 style="margin-bottom:12px">Smart Recommendations</h3>
          ${data.cards.map(c => `
            <div class="insight-card ${c.severity}">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
                <strong>${escapeHtml(isTa ? c.title_ta : c.title_en)}</strong>
                <span class="badge badge-${c.severity}">${escapeHtml(c.severity.toUpperCase())}</span>
              </div>
              <p style="font-size:13px;margin-bottom:6px">${escapeHtml(isTa ? c.summary_ta : c.summary_en)}</p>
              <div class="muted">💡 ${escapeHtml(isTa ? c.action_ta : c.action_en)}</div>
            </div>
          `).join('')}
        </div>

        <div class="card">
          <h3 style="margin-bottom:12px">🏆 Top Performing Products</h3>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Product</th><th class="text-right">Qty</th><th class="text-right">Sales</th><th class="text-right">Est. Profit</th></tr></thead>
              <tbody>
                ${data.top_products.map(p => `
                  <tr>
                    <td class="fw-bold">${escapeHtml(p.product_name)}</td>
                    <td class="text-right">${p.total_qty}</td>
                    <td class="text-right">${formatINR(p.total_sales)}</td>
                    <td class="text-right" style="color:var(--success);font-weight:700">${formatINR(p.est_profit)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    async function ask(q) {
      const inp = document.getElementById('aiQuestionInput');
      const query = q || inp.value.trim();
      if (!query) return;
      inp.value = query;
      const res = await request('/vyabaram/api/insights/ask', {
        method: 'POST',
        body: JSON.stringify({ question: query, lang: getLang() })
      });
      document.getElementById('aiAnswerBox').innerHTML = `<div class="ai-answer">🤖 ${escapeHtml(res.answer)}</div>`;
    }

    document.getElementById('aiAskBtn').addEventListener('click', () => ask());
    document.getElementById('aiQuestionInput').addEventListener('keydown', e => {
      if (e.key === 'Enter') ask();
    });
    contentEl.querySelectorAll('.ai-chip').forEach(btn => {
      btn.addEventListener('click', () => ask(btn.textContent));
    });
  }

  // ==================== REPORTS ====================
  async function renderReports() {
    const data = await request(`/vyabaram/api/reports?period=${state.reportPeriod}`);
    const s = data.summary;

    contentEl.innerHTML = `
      <div class="toolbar">
        <div class="tabs">
          <button class="tab-btn ${state.reportPeriod === 'daily' ? 'active' : ''}" data-period="daily">${escapeHtml(t('daily'))}</button>
          <button class="tab-btn ${state.reportPeriod === 'weekly' ? 'active' : ''}" data-period="weekly">${escapeHtml(t('weekly'))}</button>
          <button class="tab-btn ${state.reportPeriod === 'monthly' ? 'active' : ''}" data-period="monthly">${escapeHtml(t('monthly'))}</button>
        </div>
        <button class="btn btn-secondary btn-sm" id="exportGstBtn">⬇ Export GST Summary CSV</button>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card teal">
          <div class="kpi-label">Revenue</div>
          <div class="kpi-value">${formatINR(s.revenue)}</div>
          <div class="kpi-sub">${s.invoice_count} invoice(s) · Avg ${formatShortINR(s.avg_bill_value)}</div>
        </div>
        <div class="kpi-card amber">
          <div class="kpi-label">Expenses</div>
          <div class="kpi-value">${formatINR(s.total_expenses)}</div>
          <div class="kpi-sub">${s.expense_count} expense entry(s)</div>
        </div>
        <div class="kpi-card green">
          <div class="kpi-label">Net Profit</div>
          <div class="kpi-value">${formatINR(s.net_profit)}</div>
          <div class="kpi-sub">Collected: ${formatShortINR(s.collected)}</div>
        </div>
        <div class="kpi-card blue">
          <div class="kpi-label">GST Collected</div>
          <div class="kpi-value">${formatINR(s.tax_total)}</div>
          <div class="kpi-sub">CGST ${formatShortINR(s.cgst_total)} · SGST ${formatShortINR(s.sgst_total)}</div>
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <h3 style="margin-bottom:12px">GST Tax Summary (Slab-wise)</h3>
          <div class="table-wrap">
            <table>
              <thead><tr><th>GST Slab</th><th class="text-right">Taxable Value</th><th class="text-right">Tax Amount</th><th class="text-right">Total Value</th></tr></thead>
              <tbody>
                ${data.gst_by_rate.map(g => `
                  <tr>
                    <td class="fw-bold">${g.gst_rate}% GST</td>
                    <td class="text-right">${formatINR(g.taxable_value)}</td>
                    <td class="text-right">${formatINR(g.tax_amount)}</td>
                    <td class="text-right fw-bold">${formatINR(g.total_value)}</td>
                  </tr>
                `).join('') || '<tr><td colspan="4" class="muted">No invoices in this period.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>

        <div class="card">
          <h3 style="margin-bottom:12px">Top Sold Items (${state.reportPeriod})</h3>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Product</th><th class="text-right">Qty Sold</th><th class="text-right">Revenue</th></tr></thead>
              <tbody>
                ${data.top_items.map(it => `
                  <tr>
                    <td class="fw-bold">${escapeHtml(it.product_name)}</td>
                    <td class="text-right">${it.qty_sold}</td>
                    <td class="text-right fw-bold">${formatINR(it.revenue)}</td>
                  </tr>
                `).join('') || '<tr><td colspan="3" class="muted">No sales in this period.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    contentEl.querySelectorAll('[data-period]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.reportPeriod = btn.dataset.period;
        renderReports();
      });
    });

    document.getElementById('exportGstBtn').addEventListener('click', () => {
      downloadCsv(
        `vyabaram-gst-${state.reportPeriod}.csv`,
        ['GST Slab %', 'Taxable Value', 'Tax Amount', 'Total Value'],
        data.gst_by_rate.map(g => [g.gst_rate, g.taxable_value, g.tax_amount, g.total_value])
      );
    });
  }

  // ==================== SUBSCRIPTIONS (SINGLE ₹149/MONTH PLAN) ====================
  const VYABARAM_149_FEATURES = [
    'Up to 500 GST & Non-GST bills every month',
    'Up to 500 inventory products with low-stock alerts',
    'Fast Barcode & SKU scanning + 1-tap POS billing',
    'Return, Exchange & Cancellation stock tracking',
    'Expense, Supplier & Daily/Weekly/Monthly Reports',
    'AI Business Insights in Tamil & English',
    'Installable Mobile App (Android & iPhone)'
  ];

  function showRenewalReminderPopup(subData) {
    const days = Number(subData.days_remaining ?? 0);
    const isExpired = days <= 0;
    openModal('⏰ Subscription Recharge Reminder', `
      <div class="renewal-alert-box">
        <div style="font-size:34px;margin-bottom:6px">${isExpired ? '⚠️' : '🔔'}</div>
        <h3 style="font-size:19px;color:#92400e;margin-bottom:6px">
          ${isExpired ? 'Your ₹149 Vyabaram Plan Has Expired!' : `Your ₹149 Plan Renews in ${days} Day(s)!`}
        </h3>
        <p style="font-size:13px;color:#78350f">
          Next recharge date: <strong>${escapeHtml(subData.valid_until || 'Today')}</strong>.<br/>
          Pay <strong>₹149</strong> now to continue smooth billing for the next 30 days.
        </p>
      </div>
      <div class="modal-actions" style="justify-content:center">
        <button type="button" class="btn btn-secondary" id="remindLaterBtn">Remind Me Later</button>
        <button type="button" class="btn btn-primary" id="rechargeNowPopupBtn">💳 Pay ₹149 Now</button>
      </div>
    `);
    document.getElementById('remindLaterBtn').addEventListener('click', closeModal);
    document.getElementById('rechargeNowPopupBtn').addEventListener('click', () => {
      closeModal();
      openSubscriptionPayModal();
    });
  }

  async function checkSubscriptionReminderOnStartup() {
    if (sessionStorage.getItem('vyabaram_renewal_prompted')) return;
    try {
      const data = await request('/vyabaram/api/subscriptions');
      if (data.nearing_recharge) {
        sessionStorage.setItem('vyabaram_renewal_prompted', '1');
        setTimeout(() => showRenewalReminderPopup(data), 900);
      }
    } catch { /* ignore */ }
  }

  async function renderSubscriptions() {
    const data = await request('/vyabaram/api/subscriptions');
    const payments = data.payments || [];
    const billsUsed = data.usage?.bills_this_month || 0;
    const billLimit = data.plan?.bill_limit || 500;
    const prodUsed = data.usage?.products_count || 0;
    const prodLimit = data.plan?.product_limit || 500;
    const billPct = Math.min(100, Math.round((billsUsed / billLimit) * 100));
    const prodPct = Math.min(100, Math.round((prodUsed / prodLimit) * 100));
    const days = Number(data.days_remaining ?? 0);

    contentEl.innerHTML = `
      <div class="sub-banner">
        <div>
          <div style="font-size:12px;text-transform:uppercase;letter-spacing:0.06em;color:#5eead4;font-weight:700">Your Vyabaram Subscription</div>
          <h3 style="font-size:22px;margin:4px 0">Vyabaram Monthly Plan — ₹149/month
            <span class="badge ${days <= 5 ? 'badge-warning' : 'badge-paid'}" style="vertical-align:middle;margin-left:6px">
              ${days <= 0 ? 'RECHARGE DUE' : days <= 5 ? `RENEWS IN ${days} DAY(S)` : 'ACTIVE'}
            </span>
          </h3>
          <div style="font-size:13px;color:#cbd5e1">
            Next Recharge Date: <strong>${escapeHtml(data.valid_until || 'Not set')}</strong>
          </div>
        </div>
        <div class="action-group">
          <button type="button" class="btn btn-secondary btn-sm" id="previewRenewalBtn">🔔 Preview Renewal Alert</button>
          <button type="button" class="btn btn-install btn-sm" id="topPay149Btn">💳 Pay ₹149 Now</button>
        </div>
      </div>

      <div class="single-plan-layout">
        <div class="plan-card popular active-plan">
          <div class="plan-ribbon">★ ALL-IN-ONE MADURAI SHOP PLAN</div>
          <h3 style="font-size:20px">Vyabaram Monthly Plan</h3>
          <p class="muted" style="margin-top:2px">One simple plan with everything your shop needs — no hidden charges.</p>
          <div class="plan-price">₹149 <span>/ month (30 days validity)</span></div>
          <ul class="plan-features">
            ${VYABARAM_149_FEATURES.map(f => `<li>${escapeHtml(f)}</li>`).join('')}
          </ul>
          <button type="button" class="btn btn-primary" id="mainPay149Btn" style="width:100%;padding:13px;font-size:15px">
            💳 Recharge Now — ₹149 / Month
          </button>
        </div>

        <div class="card" style="margin-bottom:0">
          <h3 style="margin-bottom:14px">📊 Plan Limits & Next Recharge</h3>
          <div class="progress-row">
            <div class="progress-top"><span>Monthly Bills Used</span><strong>${billsUsed} / ${billLimit}</strong></div>
            <div class="progress-track"><div class="progress-fill" style="width:${billPct}%"></div></div>
          </div>
          <div class="progress-row">
            <div class="progress-top"><span>Inventory Products</span><strong>${prodUsed} / ${prodLimit}</strong></div>
            <div class="progress-track"><div class="progress-fill" style="width:${prodPct}%;background:var(--info)"></div></div>
          </div>
          <div class="summary-box" style="margin-top:16px">
            <div class="summary-row"><span>Monthly Fee</span><strong>₹149.00</strong></div>
            <div class="summary-row"><span>Next Recharge Date</span><strong>${escapeHtml(data.valid_until || '-')}</strong></div>
            <div class="summary-row"><span>Days Remaining</span><strong style="color:${days <= 5 ? 'var(--danger)' : 'var(--success)'}">${days > 0 ? `${days} day(s)` : 'Due now'}</strong></div>
          </div>
          <p class="muted" style="margin-top:12px">You will automatically receive a pop-up reminder when your recharge date is within 5 days.</p>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h3>💳 Recharge Payment History</h3>
          <span class="muted">${payments.length} payment(s)</span>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Txn ID</th>
                <th>Plan</th>
                <th>Payment Method</th>
                <th class="text-right">Amount</th>
                <th>Next Recharge Date</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${payments.map(p => {
                const stCls = p.status === 'Paid' ? 'badge-paid' : p.status === 'Rejected' ? 'badge-unpaid' : 'badge-warning';
                return `
                <tr>
                  <td class="fw-bold">${escapeHtml(p.txn_id)}</td>
                  <td>${escapeHtml(p.plan_name)}</td>
                  <td>${escapeHtml(p.payment_method)}${p.payment_ref ? `<div class="muted">UTR: ${escapeHtml(p.payment_ref)}</div>` : ''}</td>
                  <td class="text-right fw-bold">${formatINR(p.amount)}</td>
                  <td>${escapeHtml(p.valid_until)}</td>
                  <td><span class="badge ${stCls}">${escapeHtml(p.status)}</span></td>
                </tr>
              `;
              }).join('') || '<tr><td colspan="6" class="muted" style="text-align:center;padding:20px">No recharges recorded yet. Click "Pay ₹149 Now" above to recharge.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('topPay149Btn').addEventListener('click', openSubscriptionPayModal);
    document.getElementById('mainPay149Btn').addEventListener('click', openSubscriptionPayModal);
    document.getElementById('previewRenewalBtn').addEventListener('click', () => showRenewalReminderPopup(data));
  }

  function openSubscriptionPayModal() {
    const upiId = 'harithph5@oksbi';
    const upiLink = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent('Vyabaram Subscription')}&am=149&cu=INR&tn=${encodeURIComponent('Vyabaram Monthly Plan 149')}`;

    openModal('Pay ₹149 – Vyabaram Monthly Plan', `
      <div style="text-align:center;background:#111827;border-radius:12px;padding:16px;margin-bottom:14px;color:#fff">
        <div style="font-size:12px;color:#5eead4;font-weight:700;margin-bottom:8px">STEP 1: SCAN & PAY ₹149 VIA ANY UPI APP</div>
        <img src="/vyabaram/assets/vyabaram-upi-qr.jpg" alt="Scan to pay ₹149 via UPI" style="max-width:225px;width:100%;border-radius:10px;display:block;margin:0 auto 10px" />
        <div style="font-size:13px;font-weight:700;margin-bottom:8px">UPI ID: <span style="color:#5eead4">${upiId}</span></div>
        <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">
          <button type="button" class="btn btn-secondary btn-xs" id="copySubUpiBtn">📋 Copy UPI ID</button>
          <a class="btn btn-primary btn-xs" href="${upiLink}">📱 Open UPI App (₹149)</a>
        </div>
      </div>

      <div class="form-group" style="margin-bottom:12px">
        <label>Step 2: Enter UPI Transaction / UTR Number *</label>
        <input type="text" id="subPayRef" placeholder="Required: e.g., 433412345678" required />
        <span class="muted">Access activates only after Vyabaram Admin verifies your ₹149 payment.</span>
      </div>

      <div style="background:#f0fdf4;border:1px solid #86efac;border-radius:10px;padding:12px;margin-bottom:14px;text-align:center">
        <div style="font-size:12px;font-weight:700;color:#166534;margin-bottom:8px">STEP 3: SEND PAYMENT SCREENSHOT ON WHATSAPP</div>
        <button type="button" class="btn btn-whatsapp" id="sendSubWaBtn" style="width:100%">
          💬 Send ₹149 Payment Screenshot on WhatsApp
        </button>
      </div>

      <div class="modal-actions">
        <button type="button" class="btn btn-secondary" id="subCancelBtn">Close</button>
        <button type="button" class="btn btn-primary" id="subConfirmBtn">⏳ Submit Payment for Verification</button>
      </div>
    `);

    document.getElementById('copySubUpiBtn')?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(upiId);
        toast('UPI ID copied: harithph5@oksbi');
      } catch {
        toast('UPI ID: harithph5@oksbi');
      }
    });

    document.getElementById('sendSubWaBtn')?.addEventListener('click', () => {
      const utr = (document.getElementById('subPayRef')?.value || '').trim();
      const shop = state.settings.business_name || 'My Shop';
      const owner = state.settings.owner_name || '';
      const phone = state.settings.phone || '';
      const msg = `Hello Vyabaram Team,\n\nI have paid ₹149 for the Vyabaram Monthly Subscription.\nShop: ${shop}${owner ? `\nOwner: ${owner}` : ''}${phone ? `\nPhone: ${phone}` : ''}\nPaid to UPI: ${upiId}${utr ? `\nUTR / Ref: ${utr}` : ''}\n\nAttaching payment screenshot here. Please verify & activate! 🙏`;
      const waUrl = buildWhatsAppUrl('', msg);
      window.open(waUrl, '_blank', 'noopener');
    });

    document.getElementById('subCancelBtn').addEventListener('click', closeModal);
    document.getElementById('subConfirmBtn').addEventListener('click', async () => {
      const utr = (document.getElementById('subPayRef')?.value || '').trim();
      if (utr.length < 6) {
        toast('Please enter your UPI UTR / Transaction ID after paying ₹149', 'error');
        document.getElementById('subPayRef')?.focus();
        return;
      }
      try {
        await request('/vyabaram/api/subscriptions/pay', {
          method: 'POST',
          body: JSON.stringify({
            payment_method: 'UPI',
            payment_ref: utr
          })
        });
        closeModal();
        toast('Payment submitted for Admin verification! Send your screenshot on WhatsApp for quick approval.');
        renderSubscriptions();
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  }

  // ==================== MY SHOP PROFILE (SETTINGS) ====================
  async function renderSettings() {
    await refreshSettings();
    const s = state.settings;
    const shopTypes = ['Grocery / Super Mart', 'Textile / Saree Shop', 'Bakery & Sweets', 'Hardware & Electricals', 'Medical / Pharmacy', 'Mobile & Electronics', 'Wholesale / Traders', 'General Store'];
    contentEl.innerHTML = `
      <div style="max-width:800px">
        <div class="shop-preview-card">
          <div>
            <span class="badge" style="background:rgba(255,255,255,0.16);color:#5eead4;margin-bottom:6px">${escapeHtml(s.shop_type || 'Madurai Store')}</span>
            <h3 style="font-size:21px;line-height:1.2">${escapeHtml(s.business_name || 'Your Shop Name')}</h3>
            ${s.business_name_ta ? `<div style="font-size:13px;color:#fde68a;margin-top:2px">${escapeHtml(s.business_name_ta)}</div>` : ''}
            <div style="font-size:12px;color:#cbd5e1;margin-top:6px">
              👤 ${escapeHtml(s.owner_name || 'Owner')} · 📞 ${escapeHtml(s.phone || '-')} ${s.gstin ? `· GSTIN: ${escapeHtml(s.gstin)}` : '· Non-GST Shop'}
            </div>
          </div>
          <div style="text-align:right;font-size:12px;color:#cbd5e1">
            <div>📍 ${escapeHtml(s.address || 'Madurai, Tamil Nadu')}</div>
            ${s.upi_id ? `<div style="margin-top:4px;color:#5eead4">UPI: <strong>${escapeHtml(s.upi_id)}</strong></div>` : ''}
          </div>
        </div>

        <div class="card">
          <h3 style="margin-bottom:4px">👤 Set Up Your Shop Profile</h3>
          <p class="muted" style="margin-bottom:16px">These details appear automatically on your bills and receipts.</p>
          <form id="settingsForm" class="form-grid">
            <div class="form-group"><label>Shop Name (English) *</label><input name="business_name" value="${escapeHtml(s.business_name || '')}" required placeholder="e.g., Meenakshi Super Mart" /></div>
            <div class="form-group"><label>Shop Name (Tamil - Optional)</label><input name="business_name_ta" value="${escapeHtml(s.business_name_ta || '')}" placeholder="மீனாட்சி சூப்பர் மார்ட்" /></div>
            <div class="form-group"><label>Owner Name *</label><input name="owner_name" value="${escapeHtml(s.owner_name || '')}" required placeholder="Your Name" /></div>
            <div class="form-group"><label>Shop Type</label>
              <select name="shop_type">
                ${shopTypes.map(st => `<option value="${escapeHtml(st)}" ${(s.shop_type || 'Grocery / Super Mart') === st ? 'selected' : ''}>${escapeHtml(st)}</option>`).join('')}
              </select>
            </div>
            <div class="form-group"><label>Mobile / WhatsApp Number *</label><input name="phone" value="${escapeHtml(s.phone || '')}" required placeholder="98421XXXXX" /></div>
            <div class="form-group"><label>GST Number (GSTIN)</label><input name="gstin" value="${escapeHtml(s.gstin || '')}" placeholder="33XXXXX... (Leave blank if Non-GST)" /></div>
            <div class="form-group"><label>Shop UPI ID</label><input name="upi_id" value="${escapeHtml(s.upi_id || '')}" placeholder="yourshop@okaxis" /></div>
            <div class="form-group"><label>Default Billing Type</label>
              <select name="default_invoice_type">
                <option value="GST" ${s.default_invoice_type === 'GST' ? 'selected' : ''}>GST Bill</option>
                <option value="NON_GST" ${s.default_invoice_type === 'NON_GST' ? 'selected' : ''}>Non-GST Bill</option>
              </select>
            </div>
            <div class="form-group"><label>Bill Number Prefix</label><input name="invoice_prefix" value="${escapeHtml(s.invoice_prefix || 'VYB')}" placeholder="VYB" /></div>
            <div class="form-group full">
              <label>Shop GPay / UPI QR Code (Shown automatically during UPI Billing)</label>
              <div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap;background:var(--surface-alt);border:1px solid var(--border);border-radius:10px;padding:12px">
                <div id="qrPreviewWrap" style="width:96px;height:96px;border-radius:8px;background:#fff;border:1px dashed var(--border);display:flex;align-items:center;justify-content:center;overflow:hidden;flex-shrink:0">
                  ${s.shop_upi_qr
                    ? `<img src="${escapeHtml(s.shop_upi_qr)}" alt="Shop UPI QR" style="width:100%;height:100%;object-fit:contain" />`
                    : `<span class="muted" style="font-size:11px;text-align:center;padding:6px">No QR<br/>Uploaded</span>`
                  }
                </div>
                <div style="flex:1;min-width:200px">
                  <input type="file" id="shopQrFileInput" accept="image/*" style="margin-bottom:6px" />
                  <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
                    <span class="muted">Upload your GPay / PhonePe / Paytm QR photo.</span>
                    ${s.shop_upi_qr ? `<button type="button" class="btn btn-danger btn-xs" id="removeShopQrBtn">Remove QR</button>` : ''}
                  </div>
                </div>
              </div>
              <input type="hidden" name="shop_upi_qr" id="shopQrHiddenInput" value="${escapeHtml(s.shop_upi_qr || '')}" />
            </div>
            <div class="form-group full"><label>Shop Address (Madurai / Area)</label><textarea name="address" rows="2" placeholder="Street, Area, Madurai - 625001">${escapeHtml(s.address || '')}</textarea></div>
            <div class="form-group full">
              <button type="submit" class="btn btn-primary" style="padding:12px;font-size:14px">✓ ${escapeHtml(t('save_settings'))}</button>
            </div>
          </form>
        </div>
      </div>
    `;

    const qrFileInp = document.getElementById('shopQrFileInput');
    const qrHiddenInp = document.getElementById('shopQrHiddenInput');
    const qrPreviewWrap = document.getElementById('qrPreviewWrap');

    qrFileInp?.addEventListener('change', () => {
      const file = qrFileInp.files && qrFileInp.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = ev => {
        const img = new Image();
        img.onload = () => {
          const maxDim = 480;
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
          qrHiddenInp.value = dataUrl;
          qrPreviewWrap.innerHTML = `<img src="${dataUrl}" alt="Shop UPI QR" style="width:100%;height:100%;object-fit:contain" />`;
          toast('QR code ready! Click "Save Business Profile" to save.');
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });

    document.getElementById('removeShopQrBtn')?.addEventListener('click', () => {
      qrHiddenInp.value = '';
      qrPreviewWrap.innerHTML = `<span class="muted" style="font-size:11px;text-align:center;padding:6px">No QR<br/>Uploaded</span>`;
      toast('QR removed. Click Save to confirm.');
    });

    document.getElementById('settingsForm').addEventListener('submit', async e => {
      e.preventDefault();
      try {
        const res = await request('/vyabaram/api/settings', {
          method: 'PUT',
          body: JSON.stringify(Object.fromEntries(new FormData(e.target).entries()))
        });
        state.settings = res.settings;
        shopSubtitleEl.textContent = shopDisplayName();
        toast('Shop profile saved!');
        renderSettings();
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  }

  // ==================== BOOTSTRAP ====================
  document.querySelectorAll('.nav-item').forEach(btn => {
    btn.addEventListener('click', () => navigate(btn.dataset.view));
  });

  document.getElementById('quickNewBillBtn').addEventListener('click', () => {
    state.billingTab = 'create';
    navigate('billing');
  });

  const drawerBackdropEl = document.getElementById('drawerBackdrop');
  function toggleMobileDrawer(forceOpen) {
    const open = forceOpen !== undefined ? forceOpen : !sidebarEl.classList.contains('open');
    sidebarEl.classList.toggle('open', open);
    if (drawerBackdropEl) drawerBackdropEl.hidden = !open;
  }

  document.getElementById('menuToggle').addEventListener('click', () => toggleMobileDrawer());
  document.getElementById('mobileMoreBtn')?.addEventListener('click', () => toggleMobileDrawer(true));
  drawerBackdropEl?.addEventListener('click', () => toggleMobileDrawer(false));

  document.querySelectorAll('.bnav-item[data-view]').forEach(btn => {
    btn.addEventListener('click', () => navigate(btn.dataset.view));
  });

  // Creative Visual Install App Modal + PWA Service Worker
  let deferredInstallPrompt = null;
  const installBtn = document.getElementById('installAppBtn');
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferredInstallPrompt = e;
  });

  function openInstallAppModal() {
    const appUrl = window.location.origin + '/vyabaram/';
    openModal('📲 Install Vyabaram Mobile App', `
      <div class="install-hero">
        <div class="phone-mockup">
          <div class="phone-notch"></div>
          <div class="phone-app-tile">
            <img src="/vyabaram/assets/logo.jpg" alt="Vyabaram App" />
          </div>
          <div class="phone-mini-bars">
            <div class="phone-mini-bar accent"></div>
            <div class="phone-mini-bar"></div>
            <div class="phone-mini-bar" style="width:60%"></div>
          </div>
        </div>
        <div>
          <span class="badge" style="background:rgba(254,240,138,0.2);color:#fef08a;margin-bottom:6px">✨ WORKS LIKE A NATIVE APP</span>
          <h3 style="font-size:20px;line-height:1.25;margin-bottom:6px">Ungal Vyabaram, Ungal Kaiyil!</h3>
          <p style="font-size:12px;color:#cbd5e1">Install Vyabaram directly on your phone home screen for instant 1-tap billing, barcode scanning, and full-screen speed — no Play Store needed.</p>
          <div class="install-perks">
            <span class="install-perk">⚡ 1-Tap Billing</span>
            <span class="install-perk">📱 Full-Screen Mode</span>
            <span class="install-perk">🌐 தமிழ் & English</span>
            <span class="install-perk">📶 Offline Ready</span>
          </div>
        </div>
      </div>

      ${deferredInstallPrompt ? `
        <button type="button" class="btn btn-install" id="triggerNativeInstallBtn" style="width:100%;padding:13px;font-size:15px;margin-bottom:14px">
          📲 Install Vyabaram on This Device Now
        </button>
      ` : ''}

      <div class="install-steps-grid">
        <div class="install-step-card">
          <div class="fw-bold" style="margin-bottom:4px">🤖 Android (Chrome)</div>
          <div class="muted">1. Open <strong>${escapeHtml(appUrl)}</strong> in Chrome.<br/>2. Tap the <strong>⋮ Menu</strong> (top right).<br/>3. Tap <strong>Add to Home screen / Install app</strong>.</div>
        </div>
        <div class="install-step-card">
          <div class="fw-bold" style="margin-bottom:4px">🍎 iPhone (Safari)</div>
          <div class="muted">1. Open <strong>${escapeHtml(appUrl)}</strong> in Safari.<br/>2. Tap the <strong>Share (↑)</strong> button.<br/>3. Select <strong>Add to Home Screen</strong>.</div>
        </div>
      </div>

      <div style="display:flex;gap:8px;align-items:center">
        <input type="text" readonly value="${escapeHtml(appUrl)}" id="copyAppUrlInput" />
        <button type="button" class="btn btn-primary btn-sm" id="copyAppUrlBtn" style="white-space:nowrap">📋 Copy Link</button>
      </div>
    `);

    document.getElementById('triggerNativeInstallBtn')?.addEventListener('click', async () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      const choice = await deferredInstallPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        toast('Vyabaram app installed!');
        closeModal();
      }
      deferredInstallPrompt = null;
    });

    document.getElementById('copyAppUrlBtn')?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(appUrl);
        toast('App link copied! Open it on your mobile browser.');
      } catch {
        document.getElementById('copyAppUrlInput')?.select();
        toast('Select and copy the link above.');
      }
    });
  }

  installBtn?.addEventListener('click', openInstallAppModal);
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/vyabaram/sw.js').catch(() => {});
  }

  document.getElementById('modalClose').addEventListener('click', closeModal);
  modalBackdrop.addEventListener('click', e => {
    if (e.target === modalBackdrop) closeModal();
  });

  document.querySelectorAll('.lang-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      setLang(btn.dataset.lang);
      shopSubtitleEl.textContent = shopDisplayName();
      navigate(state.view);
    });
  });

  // ==================== SHOP AUTH LIFECYCLE ====================
  const authOverlay = document.getElementById('authOverlay');
  const loginForm = document.getElementById('shopLoginForm');
  const regForm = document.getElementById('shopRegisterForm');
  const authTabLogin = document.getElementById('authTabLogin');
  const authTabRegister = document.getElementById('authTabRegister');
  const authErrorMsg = document.getElementById('authErrorMsg');

  function showAuthScreen(mode = 'login') {
    authOverlay.hidden = false;
    authErrorMsg.textContent = '';
    const isLogin = mode === 'login';
    loginForm.hidden = !isLogin;
    regForm.hidden = isLogin;
    authTabLogin.classList.toggle('active', isLogin);
    authTabRegister.classList.toggle('active', !isLogin);
  }

  function hideAuthScreen() {
    authOverlay.hidden = true;
    authErrorMsg.textContent = '';
  }

  authTabLogin?.addEventListener('click', () => showAuthScreen('login'));
  authTabRegister?.addEventListener('click', () => showAuthScreen('register'));

  loginForm?.addEventListener('submit', async e => {
    e.preventDefault();
    authErrorMsg.textContent = '';
    try {
      const res = await request('/vyabaram/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          phone: document.getElementById('loginPhone').value.trim(),
          password: document.getElementById('loginPassword').value
        })
      });
      setToken(res.token);
      state.settings = res.shop || {};
      shopSubtitleEl.textContent = shopDisplayName();
      hideAuthScreen();
      loginForm.reset();
      navigate('dashboard');
      checkSubscriptionReminderOnStartup();
    } catch (err) {
      authErrorMsg.textContent = err.message;
    }
  });

  regForm?.addEventListener('submit', async e => {
    e.preventDefault();
    authErrorMsg.textContent = '';
    try {
      const res = await request('/vyabaram/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          business_name: document.getElementById('regBusinessName').value.trim(),
          owner_name: document.getElementById('regOwnerName').value.trim(),
          phone: document.getElementById('regPhone').value.trim(),
          password: document.getElementById('regPassword').value,
          gstin: document.getElementById('regGstin').value.trim()
        })
      });
      setToken(res.token);
      state.settings = res.shop || {};
      shopSubtitleEl.textContent = shopDisplayName();
      hideAuthScreen();
      regForm.reset();
      toast('Welcome to Vyabaram! Your private shop workspace is ready.');
      navigate('dashboard');
    } catch (err) {
      authErrorMsg.textContent = err.message;
    }
  });

  document.getElementById('shopLogoutBtn')?.addEventListener('click', () => {
    setToken('');
    sessionStorage.removeItem('vyabaram_renewal_prompted');
    state.billItems = [];
    state.settings = {};
    showAuthScreen('login');
    toast('Signed out safely.');
  });

  window.addEventListener('vyabaram:unauthorized', () => {
    showAuthScreen('login');
  });

  async function bootApp() {
    setLang(getLang());
    if (!getToken()) {
      showAuthScreen('login');
      return;
    }
    try {
      await refreshSettings();
      hideAuthScreen();
      navigate('dashboard');
      checkSubscriptionReminderOnStartup();
    } catch {
      showAuthScreen('login');
    }
  }

  bootApp();
})();
