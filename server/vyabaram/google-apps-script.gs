// Vyabaram → Google Sheets. Paste into https://script.google.com (signed in to the Google
// account that should own the sheets), then:
//   1. Project Settings → Script properties → add SECRET = a long random text.
//   2. Deploy → New deployment → Web app → Execute as: Me, Who has access: Anyone.
//   3. In Hostinger set VYABARAM_SHEETS_URL = the web app URL and VYABARAM_SHEETS_SECRET = the same SECRET.
// One spreadsheet per shop is created in your Drive. They are private to you.
// The sheets are a copy: edits made here are overwritten and never reach the app.

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    var data = JSON.parse(e.postData.contents);
    var props = PropertiesService.getScriptProperties();
    var secret = props.getProperty('SECRET');
    if (!secret || data.secret !== secret) return reply({ ok: false, error: 'wrong secret' });

    lock.waitLock(30000);
    var key = 'shop_' + data.shop.id;
    var id = props.getProperty(key);
    var book;
    if (id) {
      book = SpreadsheetApp.openById(id);
    } else {
      book = SpreadsheetApp.create('Vyabaram - ' + data.shop.business_name + ' (' + data.shop.phone + ')');
      props.setProperty(key, book.getId());
    }

    Object.keys(data.tabs).forEach(function (name) {
      var rows = data.tabs[name].map(function (row) {
        // text that looks like a formula is stored as plain text
        return row.map(function (v) {
          return typeof v === 'string' && /^[=+\-@]/.test(v) ? "'" + v : v;
        });
      });
      var sheet = book.getSheetByName(name) || book.insertSheet(name);
      sheet.clearContents();
      sheet.getRange(1, 1, rows.length, rows[0].length).setValues(rows);
    });
    return reply({ ok: true });
  } catch (err) {
    return reply({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function reply(body) {
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(ContentService.MimeType.JSON);
}
