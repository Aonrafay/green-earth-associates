/**
 * i18n middleware - English / Urdu.
 *
 * - Language comes from ?lang= (persisted in the session).
 * - res.locals.t(key)      -> UI string lookup ("nav.home")
 * - res.locals.tr(obj)     -> picks {en, ur} content from the database
 * - res.locals.langUrl(p)  -> keeps the current language on a link
 * - res.locals.money(n)    -> PKR formatting (Lakh / Crore aware)
 * - res.locals.fmtDate(d)  -> localized date
 */
const fs = require('fs');
const path = require('path');

const locales = {};
for (const code of ['en', 'ur']) {
  const file = path.join(__dirname, '..', 'locales', `${code}.json`);
  locales[code] = JSON.parse(fs.readFileSync(file, 'utf8'));
}

function lookup(dict, key) {
  return key.split('.').reduce((o, k) => (o && o[k] != null ? o[k] : undefined), dict);
}

function i18n(req, res, next) {
  const q = req.query && req.query.lang;
  let lang = q === 'ur' || q === 'en' ? q : null;
  if (!lang && req.session) lang = req.session.lang;
  if (!lang) lang = 'en';

  /* The admin panel is always English / LTR (admin.css has no RTL support),
   * but do NOT overwrite the visitor's session preference - returning to the
   * public site must keep the language they chose. */
  const isAdmin = typeof req.path === 'string' && req.path.startsWith('/admin');
  if (isAdmin) lang = 'en';
  else if (req.session) req.session.lang = lang;

  res.locals.lang = lang;
  res.locals.dir = lang === 'ur' ? 'rtl' : 'ltr';

  res.locals.t = (key) => {
    let v = lookup(locales[lang], key);
    if (v == null) v = lookup(locales.en, key);
    return v == null ? key : v;
  };

  res.locals.tr = (val) => {
    if (val == null) return '';
    if (typeof val === 'string') return val;
    return val[lang] || val.en || '';
  };

  res.locals.langUrl = (p) => {
    const sep = String(p).includes('?') ? '&' : '?';
    return lang === 'ur' ? `${p}${sep}lang=ur` : p;
  };

  res.locals.money = (value) => {
    const n = Number(value);
    if (!Number.isFinite(n) || n <= 0) return '—';
    if (n >= 1e7) {
      const v = n / 1e7;
      return `PKR ${v >= 10 ? v.toFixed(1) : v.toFixed(2)} Crore`;
    }
    if (n >= 1e5) {
      const v = n / 1e5;
      return `PKR ${v >= 10 ? v.toFixed(1) : v.toFixed(2)} Lakh`;
    }
    return `PKR ${n.toLocaleString('en-US')}`;
  };

  res.locals.rawMoney = (value) => {
    const n = Number(value);
    return Number.isFinite(n) ? n.toLocaleString('en-US') : '0';
  };

  res.locals.fmtDate = (value) => {
    if (!value) return '';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return String(value);
    if (lang === 'ur') {
      return d.toLocaleDateString('ur-PK', {
        calendar: 'gregory',
        numberingSystem: 'latn',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
    }
    return d.toLocaleDateString('en-GB', { year: 'numeric', month: 'short', day: 'numeric' });
  };

  next();
}

module.exports = i18n;
