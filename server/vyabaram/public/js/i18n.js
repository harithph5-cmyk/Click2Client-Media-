(function () {
  const DICT = {
    en: {
      tagline: 'Ungal Vyabaram, Ungal Kaiyil!',
      footer_slogan: 'Grow Smarter. Manage Better. Earn Better.',
      nav_dashboard: 'Dashboard',
      nav_billing: 'Smart Billing (விற்பனை)',
      nav_inventory: 'Inventory',
      nav_customers: 'Customers',
      nav_suppliers: 'Suppliers',
      nav_expenses: 'Expenses',
      nav_insights: 'AI Insights',
      nav_reports: 'Reports',
      nav_subscriptions: 'Subscriptions',
      nav_settings: 'My Shop Profile',
      new_invoice: 'New Invoice',
      today_sales: "Today's Sales",
      month_sales: '30-Day Revenue',
      month_profit: '30-Day Net Profit',
      pending_dues: 'Pending Customer Dues',
      low_stock_alerts: 'Low Stock Alerts',
      stock_value: 'Inventory Value',
      recent_invoices: 'Recent Invoices',
      sales_vs_expenses: 'Last 7 Days: Sales vs Expenses',
      create_bill: 'Create Invoice',
      invoice_history: 'Invoice History',
      gst_invoice: 'GST Invoice',
      non_gst_invoice: 'Non-GST Bill',
      add_product: 'Add Product',
      add_customer: 'Add Customer',
      add_supplier: 'Add Supplier',
      add_expense: 'Add Expense',
      share_whatsapp: 'WhatsApp',
      print_bill: 'Print',
      save_invoice: 'Save & Generate Invoice',
      receive_payment: 'Receive Payment',
      pay_supplier: 'Record Payment',
      adjust_stock: 'Adjust Stock',
      export_csv: 'Export CSV',
      ask_ai_placeholder: 'Ask Vyabaram AI (e.g., today sales, low stock, GST summary, pending dues)...',
      ask_btn: 'Ask AI',
      daily: 'Daily',
      weekly: 'Weekly',
      monthly: 'Monthly',
      save_settings: 'Save Business Profile'
    },
    ta: {
      tagline: 'உங்கள் வியாபாரம், உங்கள் கையில்!',
      footer_slogan: 'புத்திசாலித்தனமாக வளருங்கள். சிறப்பாக நிர்வகியுங்கள்.',
      nav_dashboard: 'முகப்பு',
      nav_billing: 'ஸ்மார்ட் பில்லிங் (விற்பனை)',
      nav_inventory: 'சரக்கு இருப்பு',
      nav_customers: 'வாடிக்கையாளர்கள்',
      nav_suppliers: 'சப்ளையர்கள்',
      nav_expenses: 'செலவுகள்',
      nav_insights: 'AI ஆலோசனைகள்',
      nav_reports: 'அறிக்கைகள்',
      nav_subscriptions: 'சந்தா திட்டங்கள்',
      nav_settings: 'என் கடை விவரம்',
      new_invoice: 'புதிய பில்',
      today_sales: 'இன்றைய விற்பனை',
      month_sales: '30 நாள் விற்பனை',
      month_profit: '30 நாள் நிகர லாபம்',
      pending_dues: 'வாடிக்கையாளர் பாக்கி',
      low_stock_alerts: 'குறைந்த இருப்பு எச்சரிக்கை',
      stock_value: 'சரக்கு மதிப்பு',
      recent_invoices: 'சமீபத்திய பில்கள்',
      sales_vs_expenses: 'கடந்த 7 நாட்கள்: விற்பனை vs செலவு',
      create_bill: 'புதிய பில் உருவாக்கு',
      invoice_history: 'பில் வரலாறு',
      gst_invoice: 'GST பில்',
      non_gst_invoice: 'Non-GST பில்',
      add_product: 'பொருள் சேர்',
      add_customer: 'வாடிக்கையாளர் சேர்',
      add_supplier: 'சப்ளையர் சேர்',
      add_expense: 'செலவு பதிவு',
      share_whatsapp: 'WhatsApp',
      print_bill: 'பிரிண்ட்',
      save_invoice: 'பில் சேமிக்கவும்',
      receive_payment: 'பணம் பெறுக',
      pay_supplier: 'பணம் செலுத்துக',
      adjust_stock: 'இருப்பு மாற்று',
      export_csv: 'CSV பதிவிறக்கம்',
      ask_ai_placeholder: 'வியாபாரம் AI-இடம் கேளுங்கள் (எ.கா: இன்று விற்பனை, இருப்பு, பாக்கி, GST)...',
      ask_btn: 'கேளுங்கள்',
      daily: 'தினசரி',
      weekly: 'வாராந்திரம்',
      monthly: 'மாதாந்திரம்',
      save_settings: 'விவரங்களை சேமிக்கவும்'
    }
  };

  let currentLang = localStorage.getItem('vyabaram_lang') || 'en';

  window.I18N = {
    getLang() {
      return currentLang;
    },
    setLang(lang) {
      currentLang = lang === 'ta' ? 'ta' : 'en';
      localStorage.setItem('vyabaram_lang', currentLang);
      document.documentElement.lang = currentLang;
      document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (DICT[currentLang][key]) {
          el.textContent = DICT[currentLang][key];
        }
      });
      document.querySelectorAll('.lang-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.lang === currentLang);
      });
    },
    t(key) {
      return (DICT[currentLang] && DICT[currentLang][key]) || DICT.en[key] || key;
    }
  };
})();
