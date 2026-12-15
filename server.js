/**
 * Green Earth Associates - main server.
 *
 * Database backend (see knexfile.js / docs/AWS_RDS_SETUP.md):
 *   - DB_HOST empty  -> local SQLite (development)
 *   - DB_HOST set    -> MySQL (Amazon RDS / TiDB Serverless / any MySQL)
 *
 * Vercel deployment (process.env.VERCEL set by the platform):
 *   - the app is exported as a serverless function (see vercel.json / api entry)
 *   - sessions use signed cookies (stateless, survives cold starts)
 *   - image uploads go to Vercel Blob storage (see routes/admin.js)
 */
require('dotenv').config();

const path = require('path');
const express = require('express');

const knex = require('./lib/db');
const i18n = require('./lib/i18n');

const app = express();
const PORT = Number(process.env.PORT || 3000);
const ON_VERCEL = Boolean(process.env.VERCEL);
const SESSION_SECRET = process.env.SESSION_SECRET || 'green-earth-change-me';

/* View engine */
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.set('trust proxy', 1);

/* Body parsing & static assets */
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public'), { maxAge: '1d', index: 'index.html' }));

/* Security headers (helmet).
 * CSP: scripts/styles only from our domain; the Google Fonts stylesheet is
 * the single external style source. No inline scripts exist in the views. */
const helmet = require('helmet');
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", 'https://fonts.googleapis.com', "'unsafe-inline'"],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        imgSrc: ["'self'", 'data:', 'https:'],
        connectSrc: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        upgradeInsecureRequests: []
      }
    },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' }
  })
);

/* Rate limiting — brute-force protection for the admin login and the
 * contact form. On Vercel each function instance keeps its own counter,
 * so this is a best-effort brake, not a global wall (documented in README). */
const { rateLimit } = require('express-rate-limit');
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: 'Too many login attempts. Please wait 15 minutes and try again.'
});
const contactLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  /* Bilingual: resolved at response time by the middleware below (mounted
   * after i18n, so res.locals.t exists when the limit is hit). */
  message: (req, res) =>
    res.locals && res.locals.t ? res.locals.t('errors.rateLimited') : 'Too many messages sent. Please try again later.'
});
app.use('/admin/login', loginLimiter);

/* Sessions (admin login + language preference)
 * - Local:        express-session with a server-side memory store
 * - On Vercel:    cookie-session (stateless signed cookie) because serverless
 *                 functions have no shared memory between cold starts.
 */
if (ON_VERCEL) {
  const cookieSession = require('cookie-session');
  app.use(
    cookieSession({
      name: 'gea_session',
      keys: [SESSION_SECRET],
      maxAge: 7 * 24 * 60 * 60 * 1000,
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production'
    })
  );
} else {
  const session = require('express-session');
  app.use(
    session({
      secret: SESSION_SECRET,
      resave: false,
      saveUninitialized: false,
      cookie: {
        httpOnly: true,
        sameSite: 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000
      }
    })
  );
}

/* i18n + common locals */
app.use(i18n);
app.use((req, res, next) => {
  res.locals.currentPath = req.path;
  res.locals.query = req.query;

  /* Safe defaults so error/404 pages render even when the database is
   * unavailable (public routes overwrite these with real settings). */
  res.locals.site = res.locals.site || {};
  res.locals.popularProperties = res.locals.popularProperties || [];

  /* Resolve an image reference to a usable URL.
   * DB values are either a bare filename (served from /uploads) or a full
   * URL (Vercel Blob storage). */
  res.locals.imgSrc = (file) => {
    if (!file) return '/images/placeholder.svg';
    const s = String(file);
    return /^(https?:)?\/\//i.test(s) || s.startsWith('data:') ? s : '/uploads/' + s;
  };

  next();
});

/* Contact rate limiter - mounted after i18n so its 429 message can be
 * returned in the visitor's language. */
app.use('/contact', contactLimiter);

/* ------------------------------------------------------------------ */
/* Boot: migrate + seed automatically on first run                     */
/* ------------------------------------------------------------------ */

async function bootstrap() {
  await knex.migrate.latest();
  const adminCount = await knex('admins').count({ c: '*' }).first();
  if (Number(adminCount.c || 0) === 0) {
    console.log('[setup] Empty database detected - running seed...');
    await knex.seed.run();
  }

  if (ON_VERCEL) {
    console.log(`[setup] Ready (DB: ${process.env.DB_HOST || 'sqlite'}).`);
    return;
  }

  app.listen(PORT, () => {
    const backend = process.env.DB_HOST
      ? `MySQL (${process.env.DB_NAME || 'green_earth'} @ ${process.env.DB_HOST})`
      : 'local SQLite (data/green_earth.sqlite)';
    console.log('');
    console.log('  ┌──────────────────────────────────────────────────────┐');
    console.log('  │  GREEN EARTH ASSOCIATES                             │');
    console.log('  └──────────────────────────────────────────────────────┘');
    console.log(`  Site  : http://localhost:${PORT}`);
    console.log(`  Admin : http://localhost:${PORT}/admin`);
    console.log(`  Login : admin / GreenEarth@2026`);
    console.log(`  DB    : ${backend}`);
    console.log('');
  });
}

let bootError = null;
const ready = bootstrap().catch((err) => {
  bootError = err;
  console.error('[setup] Database setup failed:', err.message);
  console.error(
    process.env.DB_HOST
      ? '[setup] Check your database credentials in .env (see docs/AWS_RDS_SETUP.md).'
      : '[setup] Check that the data/ folder is writable.'
  );
  /* On Vercel never exit during init - the error is forwarded to the
   * first request instead, so the function can recover on a retry. */
  if (!ON_VERCEL) process.exit(1);
});

/* Gate: hold every request until migrations/seeds have finished. */
app.use((req, res, next) => {
  if (bootError) return next(bootError);
  ready.then(() => next(), next);
});

/* Routes */
app.use('/', require('./routes/public'));
app.use('/admin', require('./routes/admin'));

/* 404 */
app.use((req, res) => {
  res.status(404).render('404', { title: 'notFound.title' });
});

/* Error handler */
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error('[error]', err.message || err);
  if (res.headersSent) return;
  res.status(500).render('error', {
    title: 'common.error',
    message:
      process.env.NODE_ENV === 'production'
        ? (res.locals.t ? res.locals.t('common.error') : 'Something went wrong. Please try again.')
        : err.message
  });
});

process.on('SIGINT', async () => {
  await knex.destroy();
  process.exit(0);
});

/* Vercel serverless entry: export the app (vercel.json routes all traffic
 * here). Locally the listener is started inside bootstrap(). */
module.exports = app;
