/**
 * Vercel serverless entry point.
 *
 * The whole Express app runs as a single Vercel Function; every request is
 * routed here by the catch-all rewrite in vercel.json. Static assets in
 * public/ are served by Vercel's CDN before the rewrite is evaluated.
 *
 * server.js exports the app and only calls app.listen() when not running
 * on Vercel (process.env.VERCEL is set by the platform).
 */
const app = require('../server');

module.exports = app;
