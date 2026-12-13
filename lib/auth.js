const bcrypt = require('bcryptjs');

const ROUNDS = 10;

function hashPassword(plain) {
  return bcrypt.hash(plain, ROUNDS);
}

function verifyPassword(plain, hash) {
  return bcrypt.compare(plain, hash);
}

/** Express middleware: require an authenticated admin. */
function requireAdmin(req, res, next) {
  if (req.session && req.session.adminId) return next();
  return res.redirect('/admin/login');
}

/** Middleware for pages that should redirect away when already logged in. */
function redirectIfAuthed(req, res, next) {
  if (req.session && req.session.adminId) return res.redirect('/admin');
  return next();
}

module.exports = { hashPassword, verifyPassword, requireAdmin, redirectIfAuthed };
