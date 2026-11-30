(function () {
  const TOKEN_KEY = 'vyabaram_shop_token';

  function getToken() {
    return localStorage.getItem(TOKEN_KEY) || '';
  }

  function setToken(token) {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  }

  async function request(url, options = {}) {
    const token = getToken();
    const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
    if (token && !headers.Authorization) {
      headers.Authorization = `Bearer ${token}`;
    }
    const res = await fetch(url, { ...options, headers });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && !url.startsWith('/vyabaram/api/auth/')) {
      setToken('');
      window.dispatchEvent(new CustomEvent('vyabaram:unauthorized'));
    }
    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data;
  }

  function formatINR(num) {
    return '₹' + Number(num || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  function formatShortINR(num) {
    return '₹' + Number(num || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 });
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function buildWhatsAppUrl(phone, message) {
    const digits = String(phone || '').replace(/\D/g, '');
    const normalized = digits.length === 10 ? `91${digits}` : digits;
    const base = normalized ? `https://wa.me/${normalized}` : 'https://wa.me/';
    return `${base}?text=${encodeURIComponent(message)}`;
  }

  function formatPaymentSummary(inv) {
    if (inv.payment_mode === 'Split' && inv.payment_breakdown) {
      try {
        const pb = typeof inv.payment_breakdown === 'string' ? JSON.parse(inv.payment_breakdown) : inv.payment_breakdown;
        const parts = Object.entries(pb).filter(([, v]) => Number(v) > 0).map(([k, v]) => `${k}: ${formatINR(v)}`);
        if (parts.length > 0) return `Split (${parts.join(', ')})`;
      } catch { /* ignore */ }
    }
    return inv.payment_mode || 'UPI';
  }

  function buildInvoiceWhatsAppText(inv, shopName, upiId, lang) {
    const paySummary = formatPaymentSummary(inv);
    const offerLine = inv.discount > 0
      ? (lang === 'ta'
          ? `தள்ளுபடி${inv.offer_label ? ` (${inv.offer_label})` : ''}: -${formatINR(inv.discount)}\n`
          : `Discount${inv.offer_label ? ` (${inv.offer_label})` : ''}: -${formatINR(inv.discount)}\n`)
      : '';
    if (lang === 'ta') {
      return `வணக்கம்,\n\n${shopName} - பில் விவரம்:\nபில் எண்: ${inv.invoice_no}\nதேதி: ${inv.invoice_date}\n${offerLine}மொத்த தொகை: ${formatINR(inv.grand_total)}\nகட்டண முறை: ${paySummary}\n${upiId ? `UPI ID: ${upiId}\n` : ''}\nஉங்கள் வியாபாரத்திற்கு நன்றி! 🙏\n– Vyabaram`;
    }
    return `Hello,\n\nBill from ${shopName}:\nInvoice No: ${inv.invoice_no}\nDate: ${inv.invoice_date}\n${offerLine}Total: ${formatINR(inv.grand_total)}\nPayment: ${paySummary}\n${upiId ? `Pay via UPI: ${upiId}\n` : ''}\nThank you for shopping with us! 🙏\n– Powered by Vyabaram`;
  }

  function buildReminderWhatsAppText(customer, shopName, upiId, lang) {
    if (lang === 'ta') {
      return `வணக்கம் ${customer.name},\n\n${shopName} சார்பாக அன்பான நினைவூட்டல்: உங்கள் கணக்கில் ${formatINR(customer.pending_dues)} பாக்கி உள்ளது. வசதிப்படும்போது செலுத்தவும்.\n${upiId ? `UPI ID: ${upiId}\n` : ''}\nநன்றி! 🙏`;
    }
    return `Hello ${customer.name},\n\nFriendly payment reminder from ${shopName}: You have a pending balance of ${formatINR(customer.pending_dues)}. Kindly settle at your convenience.\n${upiId ? `UPI ID: ${upiId}\n` : ''}\nThank you! 🙏`;
  }

  function downloadCsv(filename, headers, rows) {
    const escapeCell = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = [headers.map(escapeCell).join(',')];
    for (const r of rows) {
      lines.push(r.map(escapeCell).join(','));
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  window.API = {
    getToken,
    setToken,
    request,
    formatINR,
    formatShortINR,
    formatPaymentSummary,
    escapeHtml,
    buildWhatsAppUrl,
    buildInvoiceWhatsAppText,
    buildReminderWhatsAppText,
    downloadCsv
  };
})();
