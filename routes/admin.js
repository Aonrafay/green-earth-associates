const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const router = express.Router();
const knex = require('../lib/db');
const { hashPassword, verifyPassword, requireAdmin, redirectIfAuthed } = require('../lib/auth');

const UPLOADS = path.join(__dirname, '..', 'public', 'uploads');
try {
  fs.mkdirSync(UPLOADS, { recursive: true });
} catch (e) {
  /* Read-only filesystem (Vercel) - local disk uploads are not used there. */
}

/* ------------------------------------------------------------------ */
/* Uploads                                                            */
/* ------------------------------------------------------------------ */

const ON_VERCEL = Boolean(process.env.VERCEL);
/* On Vercel, image bytes go to cloud storage instead of disk:
 *   1. Amazon S3  (AWS_S3_BUCKET + AWS_ACCESS_KEY_ID/SECRET set) - preferred
 *   2. Vercel Blob (BLOB_READ_WRITE_TOKEN set) - fallback
 * Locally images are written to public/uploads as before. */
const { s3Configured, uploadBuffer, removeByUrl } = require('../lib/s3');
const USE_S3 = ON_VERCEL && s3Configured();
const USE_BLOB = ON_VERCEL && !USE_S3 && Boolean(process.env.BLOB_READ_WRITE_TOKEN);
const USE_CLOUD = USE_S3 || USE_BLOB;

const storage = USE_CLOUD
  ? multer.memoryStorage()
  : multer.diskStorage({
      destination: (req, file, cb) => cb(null, UPLOADS),
      filename: (req, file, cb) => {
        const ext = (path.extname(file.originalname) || '.jpg').toLowerCase();
        const base =
          path
            .basename(file.originalname, path.extname(file.originalname))
            .replace(/[^a-zA-Z0-9-_]+/g, '-')
            .replace(/^-+|-+$/g, '')
            .slice(0, 40) || 'image';
        cb(null, `${Date.now()}-${Math.round(Math.random() * 1e6)}-${base}${ext}`);
      }
    });

const upload = multer({
  storage,
  /* Vercel caps request bodies at ~4.5 MB, so the live site accepts smaller
   * batches than local development. */
  limits: USE_CLOUD
    ? { fileSize: 1.5 * 1024 * 1024, files: 3 }
    : { fileSize: 5 * 1024 * 1024, files: 8 },
  fileFilter: (req, file, cb) => {
    const ok = /^image\/(jpeg|jpg|png|webp|gif|svg\+xml)$/.test(file.mimetype);
    cb(ok ? null : new Error('Only image files are allowed (jpg, png, webp, gif, svg).'), ok);
  }
});

function friendlyUploadError(err) {
  if (err && err.code === 'LIMIT_FILE_SIZE') {
    return USE_CLOUD
      ? 'Each image must be under 1.5 MB on the live site (max 3 per upload).'
      : 'Each image must be under 5 MB.';
  }
  if (err && err.code === 'LIMIT_FILE_COUNT') {
    return USE_CLOUD
      ? 'Upload at most 3 images at a time on the live site.'
      : 'Upload at most 8 images at a time.';
  }
  return (err && err.message) || 'Upload failed.';
}

/* Move buffered images (Vercel mode) into cloud storage (S3 or Blob).
 * The returned public URL is stored in the DB exactly where a local
 * filename would be. */
async function storeUploads(req) {
  for (const field of Object.keys(req.files || {})) {
    for (const f of req.files[field] || []) {
      const ext = (path.extname(f.originalname) || '.jpg').toLowerCase();
      const base =
        path
          .basename(f.originalname, path.extname(f.originalname))
          .replace(/[^a-zA-Z0-9-_]+/g, '-')
          .replace(/^-+|-+$/g, '')
          .slice(0, 40) || 'image';
      const name = `${Date.now()}-${Math.round(Math.random() * 1e6)}-${base}${ext}`;
      if (USE_S3) {
        f.filename = await uploadBuffer(`uploads/${name}`, f.buffer, f.mimetype);
      } else {
        const { put } = await import('@vercel/blob');
        const result = await put(`uploads/${name}`, f.buffer, {
          access: 'public',
          addRandomSuffix: true
        });
        f.filename = result.url;
      }
    }
  }
}

function handleUpload(req, res, next) {
  const fields = [
    { name: 'images', maxCount: USE_CLOUD ? 3 : 8 },
    { name: 'cover', maxCount: 1 },
    { name: 'photo', maxCount: 1 },
    { name: 'logo', maxCount: 1 }
  ];
  upload.fields(fields)(req, res, async (err) => {
    if (err) {
      req.flashMsg = { type: 'error', text: friendlyUploadError(err) };
      return next();
    }
    const hasFiles = Object.values(req.files || {}).some((list) => list && list.length);
    if (ON_VERCEL && !USE_CLOUD) {
      if (hasFiles) {
        req.flashMsg = {
          type: 'error',
          text: 'Image uploads are disabled on this deployment (S3 / Blob storage is not configured).'
        };
      }
      req.files = {};
      return next();
    }
    if (USE_CLOUD && hasFiles) {
      try {
        await storeUploads(req);
      } catch (e) {
        req.flashMsg = { type: 'error', text: `Image upload failed: ${e.message}` };
        req.files = {};
      }
    }
    next();
  });
}

function removeFile(filename) {
  if (!filename) return;
  if (/^https?:\/\//i.test(filename)) {
    /* Cloud object (S3 or Vercel Blob) - best-effort cleanup. */
    if (USE_S3) {
      removeByUrl(filename).catch(() => {});
      return;
    }
    if (USE_BLOB) {
      import('@vercel/blob')
        .then(({ del }) => del(filename))
        .catch(() => {});
    }
    return;
  }
  const p = path.join(UPLOADS, path.basename(filename));
  fs.promises.unlink(p).catch(() => {});
}

/* ------------------------------------------------------------------ */
/* Helpers                                                            */
/* ------------------------------------------------------------------ */

function slugify(s) {
  return String(s)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 190);
}

async function uniqueSlug(table, base, excludeId) {
  let slug = base || 'item';
  let i = 1;
  // eslint-disable-next-line no-constant-condition
  while (true) {
    let q = knex(table).where('slug', slug);
    if (excludeId) q = q.whereNot('id', excludeId);
    const row = await q.first();
    if (!row) return slug;
    i += 1;
    slug = `${base}-${i}`;
  }
}

function parseFeatures(str) {
  if (!str) return [];
  return String(str)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function flash(req) {
  const f = req.flashMsg || (req.session && req.session.flash);
  if (req.session) delete req.session.flash;
  return f || null;
}

function setFlash(req, type, text) {
  if (req.session) req.session.flash = { type, text };
}

function boolVal(v) {
  return v === 'on' || v === '1' || v === true || v === 'true' ? 1 : 0;
}

function sanitizeFileName(f) {
  if (!f) return null;
  const s = String(f);
  /* Vercel Blob values are full URLs - keep them intact. */
  if (/^https?:\/\//i.test(s)) {
    try {
      return new URL(s).href;
    } catch (e) {
      return s;
    }
  }
  return path.basename(s);
}

/* ------------------------------------------------------------------ */
/* Auth                                                               */
/* ------------------------------------------------------------------ */

router.get('/login', redirectIfAuthed, (req, res) => {
  res.render('admin/login', { layout: false, error: null });
});

router.post('/login', async (req, res) => {
  const { username, password } = req.body;
  const admin = await knex('admins').where('username', String(username || '').trim()).first();
  if (!admin || !(await verifyPassword(String(password || ''), admin.password_hash))) {
    return res.status(401).render('admin/login', {
      layout: false,
      error: 'admin.invalidCreds'
    });
  }
  const finishLogin = () => {
    req.session.adminId = admin.id;
    req.session.adminName = admin.name || admin.username;
    res.redirect('/admin');
  };

  /* express-session (local) supports regenerate() to prevent session
   * fixation. cookie-session (Vercel) keeps state inside the signed cookie
   * itself, so refreshing its values is the equivalent operation. */
  if (req.session && typeof req.session.regenerate === 'function') {
    req.session.regenerate((err) => {
      if (err) return res.status(500).send('Session error');
      finishLogin();
    });
  } else {
    finishLogin();
  }
});

router.post('/logout', requireAdmin, (req, res) => {
  /* express-session (local) has destroy(); cookie-session (Vercel) stores the
   * state in the signed cookie itself, so clearing it logs out. */
  if (req.session && typeof req.session.destroy === 'function') {
    req.session.destroy(() => res.redirect('/admin/login'));
  } else {
    req.session = null;
    res.redirect('/admin/login');
  }
});

router.use(requireAdmin);

/* Admin display name available to every admin view */
router.use((req, res, next) => {
  res.locals.adminName = (req.session && req.session.adminName) || 'Admin';
  next();
});

/* Unread inquiry badge for the sidebar */
router.use(async (req, res, next) => {
  try {
    const r = await knex('inquiries').where('is_read', 0).count({ c: '*' }).first();
    res.locals.unreadCount = Number(r.c || 0);
  } catch (e) {
    res.locals.unreadCount = 0;
  }
  next();
});

/* ------------------------------------------------------------------ */
/* Dashboard                                                          */
/* ------------------------------------------------------------------ */

router.get('/', async (req, res, next) => {
  try {
    const [propCount, pubCount, postCount, unread] = await Promise.all([
      knex('properties').count({ c: '*' }).first(),
      knex('properties').where('status', 'published').count({ c: '*' }).first(),
      knex('posts').count({ c: '*' }).first(),
      knex('inquiries').where('is_read', 0).count({ c: '*' }).first()
    ]);

    const recentInquiries = await knex('inquiries')
      .leftJoin('properties', 'inquiries.property_id', 'properties.id')
      .select('inquiries.*', 'properties.title_en as property_title')
      .orderBy('inquiries.created_at', 'desc')
      .limit(6);

    const recentProperties = await knex('properties')
      .orderBy('created_at', 'desc')
      .limit(5);

    res.render('admin/dashboard', {
      stats: {
        properties: Number(propCount.c || 0),
        published: Number(pubCount.c || 0),
        posts: Number(postCount.c || 0),
        unread: Number(unread.c || 0)
      },
      recentInquiries,
      recentProperties,
      flash: flash(req)
    });
  } catch (err) {
    next(err);
  }
});

/* ------------------------------------------------------------------ */
/* Properties                                                         */
/* ------------------------------------------------------------------ */

router.get('/properties', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    const base = knex('properties');
    if (q) {
      const like = `%${q}%`;
      base.where((b) => b.whereLike('title_en', like).orWhereLike('title_ur', like).orWhereLike('city', like));
    }
    const rows = await base.orderBy('created_at', 'desc').limit(200);
    const ids = rows.map((r) => r.id);
    const imgs = ids.length
      ? await knex('property_images').whereIn('property_id', ids).orderBy('sort_order', 'asc')
      : [];
    const primary = {};
    for (const im of imgs) if (im.is_primary && !primary[im.property_id]) primary[im.property_id] = im.filename;
    for (const r of rows) r.cover = primary[r.id] || (imgs.find((i) => i.property_id === r.id) || {}).filename || null;

    res.render('admin/properties', { rows, q, flash: flash(req) });
  } catch (err) {
    next(err);
  }
});

router.get('/properties/new', (req, res) => {
  res.render('admin/property-form', {
    prop: null,
    images: [],
    flash: flash(req)
  });
});

router.post('/properties/new', handleUpload, async (req, res, next) => {
  try {
    const b = req.body;
    if (!b.title_en || !b.title_en.trim()) {
      setFlash(req, 'error', 'English title is required.');
      return res.redirect('/admin/properties/new');
    }
    const slug = await uniqueSlug('properties', slugify(b.slug || b.title_en));
    const [id] = await knex('properties').insert({
      slug,
      purpose: b.purpose === 'rent' ? 'rent' : 'sale',
      type: ['plot', 'house', 'apartment', 'commercial'].includes(b.type) ? b.type : 'plot',
      title_en: b.title_en.trim().slice(0, 255),
      title_ur: (b.title_ur || '').trim().slice(0, 255) || null,
      description_en: b.description_en || '',
      description_ur: b.description_ur || '',
      city: (b.city || '').trim().slice(0, 100) || 'Lahore',
      area: (b.area || '').trim().slice(0, 180) || '',
      price: Math.max(0, Number(b.price) || 0),
      currency: 'PKR',
      size_value: Number(b.size_value) || 0,
      size_unit: ['marla', 'kanal', 'sqft', 'sqyd'].includes(b.size_unit) ? b.size_unit : 'marla',
      beds: Math.max(0, parseInt(b.beds, 10) || 0),
      baths: Math.max(0, parseInt(b.baths, 10) || 0),
      features: JSON.stringify(parseFeatures(b.features)),
      status: b.status === 'draft' ? 'draft' : 'published',
      is_featured: boolVal(b.is_featured),
      views: 0,
      created_at: nowStr(),
      updated_at: nowStr()
    });

    const files = (req.files && req.files.images) || [];
    for (let i = 0; i < files.length; i++) {
      await knex('property_images').insert({
        property_id: id,
        filename: sanitizeFileName(files[i].filename),
        sort_order: i,
        is_primary: i === 0 ? 1 : 0
      });
    }

    setFlash(req, 'success', 'Property created successfully.');
    res.redirect('/admin/properties');
  } catch (err) {
    next(err);
  }
});

router.get('/properties/:id/edit', async (req, res, next) => {
  try {
    const prop = await knex('properties').where('id', req.params.id).first();
    if (!prop) return res.redirect('/admin/properties');
    const images = await knex('property_images')
      .where('property_id', prop.id)
      .orderBy('sort_order', 'asc');
    res.render('admin/property-form', { prop, images, flash: flash(req) });
  } catch (err) {
    next(err);
  }
});

router.post('/properties/:id/edit', handleUpload, async (req, res, next) => {
  try {
    const id = req.params.id;
    const prop = await knex('properties').where('id', id).first();
    if (!prop) return res.redirect('/admin/properties');
    const b = req.body;

    if (!b.title_en || !b.title_en.trim()) {
      setFlash(req, 'error', 'English title is required.');
      return res.redirect(`/admin/properties/${id}/edit`);
    }

    const slug = await uniqueSlug('properties', slugify(b.slug || b.title_en), id);

    await knex('properties').where('id', id).update({
      slug,
      purpose: b.purpose === 'rent' ? 'rent' : 'sale',
      type: ['plot', 'house', 'apartment', 'commercial'].includes(b.type) ? b.type : prop.type,
      title_en: b.title_en.trim().slice(0, 255),
      title_ur: (b.title_ur || '').trim().slice(0, 255) || null,
      description_en: b.description_en || '',
      description_ur: b.description_ur || '',
      city: (b.city || '').trim().slice(0, 100) || prop.city,
      area: (b.area || '').trim().slice(0, 180),
      price: Math.max(0, Number(b.price) || 0),
      size_value: Number(b.size_value) || 0,
      size_unit: ['marla', 'kanal', 'sqft', 'sqyd'].includes(b.size_unit) ? b.size_unit : 'marla',
      beds: Math.max(0, parseInt(b.beds, 10) || 0),
      baths: Math.max(0, parseInt(b.baths, 10) || 0),
      features: JSON.stringify(parseFeatures(b.features)),
      status: b.status === 'draft' ? 'draft' : 'published',
      is_featured: boolVal(b.is_featured),
      updated_at: nowStr()
    });

    // Remove images
    const removeList = [].concat(b.removeImages || []);
    for (const fn of removeList) {
      const clean = sanitizeFileName(fn);
      if (!clean) continue;
      await knex('property_images').where({ property_id: id, filename: clean }).del();
      removeFile(clean);
    }

    // Add new images
    const files = (req.files && req.files.images) || [];
    const existingCount = await knex('property_images').where('property_id', id).count({ c: '*' }).first();
    let order = Number(existingCount.c || 0);
    for (const f of files) {
      await knex('property_images').insert({
        property_id: id,
        filename: sanitizeFileName(f.filename),
        sort_order: order++,
        is_primary: 0
      });
    }

    // Primary selection
    if (b.primary) {
      const clean = sanitizeFileName(b.primary);
      await knex('property_images').where('property_id', id).update({ is_primary: 0 });
      await knex('property_images').where({ property_id: id, filename: clean }).update({ is_primary: 1 });
    }

    setFlash(req, 'success', 'Property updated successfully.');
    res.redirect('/admin/properties');
  } catch (err) {
    next(err);
  }
});

router.post('/properties/:id/delete', async (req, res, next) => {
  try {
    const id = req.params.id;
    const images = await knex('property_images').where('property_id', id);
    await knex('properties').where('id', id).del(); // cascades images + inquiries FK
    for (const im of images) removeFile(im.filename);
    setFlash(req, 'success', 'Property deleted.');
    res.redirect('/admin/properties');
  } catch (err) {
    next(err);
  }
});

/* ------------------------------------------------------------------ */
/* Blog posts                                                         */
/* ------------------------------------------------------------------ */

router.get('/posts', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    const base = knex('posts');
    if (q) {
      const like = `%${q}%`;
      base.where((b) => b.whereLike('title_en', like).orWhereLike('title_ur', like).orWhereLike('category', like));
    }
    const rows = await base.orderBy('published_at', 'desc').limit(200);
    res.render('admin/posts', { rows, q, flash: flash(req) });
  } catch (err) {
    next(err);
  }
});

router.get('/posts/new', (req, res) => {
  res.render('admin/post-form', { post: null, flash: flash(req) });
});

router.post('/posts/new', handleUpload, async (req, res, next) => {
  try {
    const b = req.body;
    if (!b.title_en || !b.title_en.trim()) {
      setFlash(req, 'error', 'English title is required.');
      return res.redirect('/admin/posts/new');
    }
    const slug = await uniqueSlug('posts', slugify(b.slug || b.title_en));
    const cover = (req.files && req.files.cover && req.files.cover[0]) || null;

    await knex('posts').insert({
      slug,
      title_en: b.title_en.trim().slice(0, 255),
      title_ur: (b.title_ur || '').trim().slice(0, 255) || null,
      excerpt_en: b.excerpt_en || '',
      excerpt_ur: b.excerpt_ur || '',
      body_en: b.body_en || '',
      body_ur: b.body_ur || '',
      category: (b.category || 'News').trim().slice(0, 100),
      cover_image: cover ? sanitizeFileName(cover.filename) : null,
      status: b.status === 'draft' ? 'draft' : 'published',
      published_at: toDbDate(b.published_at) || nowStr(),
      created_at: nowStr(),
      updated_at: nowStr()
    });
    setFlash(req, 'success', 'Post created successfully.');
    res.redirect('/admin/posts');
  } catch (err) {
    next(err);
  }
});

router.get('/posts/:id/edit', async (req, res, next) => {
  try {
    const post = await knex('posts').where('id', req.params.id).first();
    if (!post) return res.redirect('/admin/posts');
    res.render('admin/post-form', { post, flash: flash(req) });
  } catch (err) {
    next(err);
  }
});

router.post('/posts/:id/edit', handleUpload, async (req, res, next) => {
  try {
    const id = req.params.id;
    const post = await knex('posts').where('id', id).first();
    if (!post) return res.redirect('/admin/posts');
    const b = req.body;
    if (!b.title_en || !b.title_en.trim()) {
      setFlash(req, 'error', 'English title is required.');
      return res.redirect(`/admin/posts/${id}/edit`);
    }
    const slug = await uniqueSlug('posts', slugify(b.slug || b.title_en), id);

    let cover = post.cover_image;
    if (boolVal(b.removeCover) && cover) {
      removeFile(cover);
      cover = null;
    }
    const file = req.files && req.files.cover && req.files.cover[0];
    if (file) {
      if (cover) removeFile(cover);
      cover = sanitizeFileName(file.filename);
    }

    await knex('posts').where('id', id).update({
      slug,
      title_en: b.title_en.trim().slice(0, 255),
      title_ur: (b.title_ur || '').trim().slice(0, 255) || null,
      excerpt_en: b.excerpt_en || '',
      excerpt_ur: b.excerpt_ur || '',
      body_en: b.body_en || '',
      body_ur: b.body_ur || '',
      category: (b.category || 'News').trim().slice(0, 100),
      cover_image: cover,
      status: b.status === 'draft' ? 'draft' : 'published',
      published_at: toDbDate(b.published_at) || post.published_at,
      updated_at: nowStr()
    });
    setFlash(req, 'success', 'Post updated successfully.');
    res.redirect('/admin/posts');
  } catch (err) {
    next(err);
  }
});

router.post('/posts/:id/delete', async (req, res, next) => {
  try {
    const post = await knex('posts').where('id', req.params.id).first();
    if (post && post.cover_image) removeFile(post.cover_image);
    await knex('posts').where('id', req.params.id).del();
    setFlash(req, 'success', 'Post deleted.');
    res.redirect('/admin/posts');
  } catch (err) {
    next(err);
  }
});

/* ------------------------------------------------------------------ */
/* Inquiries                                                          */
/* ------------------------------------------------------------------ */

router.get('/inquiries', async (req, res, next) => {
  try {
    const filter = req.query.filter || 'all';
    let base = knex('inquiries')
      .leftJoin('properties', 'inquiries.property_id', 'properties.id')
      .select('inquiries.*', 'properties.title_en as property_title');
    if (filter === 'unread') base = base.where('inquiries.is_read', 0);
    if (filter === 'open') base = base.where('inquiries.is_resolved', 0);
    const rows = await base.orderBy('inquiries.created_at', 'desc').limit(300);
    res.render('admin/inquiries', { rows, filter, flash: flash(req) });
  } catch (err) {
    next(err);
  }
});

router.get('/inquiries/:id', async (req, res, next) => {
  try {
    const item = await knex('inquiries')
      .leftJoin('properties', 'inquiries.property_id', 'properties.id')
      .select('inquiries.*', 'properties.title_en as property_title', 'properties.slug as property_slug')
      .where('inquiries.id', req.params.id)
      .first();
    if (!item) return res.redirect('/admin/inquiries');
    if (!item.is_read) await knex('inquiries').where('id', item.id).update({ is_read: 1 });
    res.render('admin/inquiry', { item, flash: flash(req) });
  } catch (err) {
    next(err);
  }
});

router.post('/inquiries/:id/action', async (req, res, next) => {
  try {
    const item = await knex('inquiries').where('id', req.params.id).first();
    if (!item) return res.redirect('/admin/inquiries');
    if (req.body.act === 'read') await knex('inquiries').where('id', item.id).update({ is_read: 1 });
    if (req.body.act === 'unread') await knex('inquiries').where('id', item.id).update({ is_read: 0 });
    if (req.body.act === 'resolve') await knex('inquiries').where('id', item.id).update({ is_resolved: 1, is_read: 1 });
    if (req.body.act === 'reopen') await knex('inquiries').where('id', item.id).update({ is_resolved: 0 });
    if (req.body.act === 'delete') {
      await knex('inquiries').where('id', item.id).del();
      setFlash(req, 'success', 'Inquiry deleted.');
      return res.redirect('/admin/inquiries');
    }
    res.redirect(req.body.returnTo && req.body.returnTo.startsWith('/admin') ? req.body.returnTo : '/admin/inquiries');
  } catch (err) {
    next(err);
  }
});

/* ------------------------------------------------------------------ */
/* Team                                                               */
/* ------------------------------------------------------------------ */

router.get('/team', async (req, res, next) => {
  try {
    const rows = await knex('team_members').orderBy('sort_order', 'asc');
    res.render('admin/team', { rows, flash: flash(req) });
  } catch (err) {
    next(err);
  }
});

router.get('/team/new', (req, res) => {
  res.render('admin/team-form', { member: null, flash: flash(req) });
});

router.post('/team/new', handleUpload, async (req, res, next) => {
  try {
    const b = req.body;
    if (!b.name_en || !b.name_en.trim()) {
      setFlash(req, 'error', 'Name (English) is required.');
      return res.redirect('/admin/team/new');
    }
    const file = req.files && req.files.photo && req.files.photo[0];
    await knex('team_members').insert({
      name_en: b.name_en.trim().slice(0, 150),
      name_ur: (b.name_ur || '').trim().slice(0, 150) || null,
      role_en: (b.role_en || '').trim().slice(0, 180) || '',
      role_ur: (b.role_ur || '').trim().slice(0, 180) || null,
      photo: file ? sanitizeFileName(file.filename) : null,
      phone: (b.phone || '').trim().slice(0, 50),
      email: (b.email || '').trim().slice(0, 200),
      sort_order: parseInt(b.sort_order, 10) || 0
    });
    setFlash(req, 'success', 'Team member added.');
    res.redirect('/admin/team');
  } catch (err) {
    next(err);
  }
});

router.get('/team/:id/edit', async (req, res, next) => {
  try {
    const member = await knex('team_members').where('id', req.params.id).first();
    if (!member) return res.redirect('/admin/team');
    res.render('admin/team-form', { member, flash: flash(req) });
  } catch (err) {
    next(err);
  }
});

router.post('/team/:id/edit', handleUpload, async (req, res, next) => {
  try {
    const id = req.params.id;
    const member = await knex('team_members').where('id', id).first();
    if (!member) return res.redirect('/admin/team');
    const b = req.body;

    let photo = member.photo;
    if (boolVal(b.removePhoto) && photo) {
      removeFile(photo);
      photo = null;
    }
    const file = req.files && req.files.photo && req.files.photo[0];
    if (file) {
      if (photo) removeFile(photo);
      photo = sanitizeFileName(file.filename);
    }

    await knex('team_members').where('id', id).update({
      name_en: (b.name_en || member.name_en).trim().slice(0, 150),
      name_ur: (b.name_ur || '').trim().slice(0, 150) || null,
      role_en: (b.role_en || '').trim().slice(0, 180) || '',
      role_ur: (b.role_ur || '').trim().slice(0, 180) || null,
      photo,
      phone: (b.phone || '').trim().slice(0, 50),
      email: (b.email || '').trim().slice(0, 200),
      sort_order: parseInt(b.sort_order, 10) || 0
    });
    setFlash(req, 'success', 'Team member updated.');
    res.redirect('/admin/team');
  } catch (err) {
    next(err);
  }
});

router.post('/team/:id/delete', async (req, res, next) => {
  try {
    const member = await knex('team_members').where('id', req.params.id).first();
    if (member && member.photo) removeFile(member.photo);
    await knex('team_members').where('id', req.params.id).del();
    setFlash(req, 'success', 'Team member deleted.');
    res.redirect('/admin/team');
  } catch (err) {
    next(err);
  }
});

/* ------------------------------------------------------------------ */
/* Settings                                                           */
/* ------------------------------------------------------------------ */

const SINGLE_VALUE_KEYS = ['phone', 'whatsapp', 'email', 'facebook', 'twitter', 'instagram', 'youtube'];

router.get('/settings', async (req, res, next) => {
  try {
    const rows = await knex('settings').orderBy('id', 'asc');
    res.render('admin/settings', { rows, singleKeys: SINGLE_VALUE_KEYS, flash: flash(req) });
  } catch (err) {
    next(err);
  }
});

router.post('/settings', handleUpload, async (req, res, next) => {
  try {
    const rows = await knex('settings').orderBy('id', 'asc');
    for (const r of rows) {
      const enKey = `en_${r.skey}`;
      const urKey = `ur_${r.skey}`;
      const patch = {};
      if (req.body[enKey] !== undefined) patch.value_en = String(req.body[enKey]).slice(0, 10000);
      if (req.body[urKey] !== undefined) patch.value_ur = String(req.body[urKey]).slice(0, 10000);
      if (Object.keys(patch).length) await knex('settings').where('id', r.id).update(patch);
    }

    const logo = req.files && req.files.logo && req.files.logo[0];
    if (logo) {
      const existing = await knex('settings').where('skey', 'logo').first();
      const filename = sanitizeFileName(logo.filename);
      if (existing) {
        if (existing.value_en) removeFile(existing.value_en);
        await knex('settings').where('id', existing.id).update({ value_en: filename, value_ur: filename });
      } else {
        await knex('settings').insert({ skey: 'logo', value_en: filename, value_ur: filename });
      }
    }

    setFlash(req, 'success', 'Settings saved successfully.');
    res.redirect('/admin/settings');
  } catch (err) {
    next(err);
  }
});

/* ------------------------------------------------------------------ */
/* Content sections (affidavit / allocation / transfer)               */
/* Each section screen holds the page intro editor + an entries table. */
/* ------------------------------------------------------------------ */

const PAGE_DEFS = [
  { key: 'affidated', label: 'Affidated — property search' },
  { key: 'allocation', label: 'Allocation' },
  { key: 'transfer', label: 'Transfer Files' }
];
function pageDef(pkey) {
  return PAGE_DEFS.find((d) => d.key === pkey) || null;
}

/* Whitelist check for /admin/pages/:pkey and nested entry routes. */
function requireSection(req, res) {
  const def = pageDef(req.params.pkey);
  if (!def) {
    res.redirect('/admin/pages');
    return null;
  }
  return def;
}

async function ensurePageRow(def) {
  const row = await knex('pages').where('pkey', def.key).first();
  if (row) return row;
  await knex('pages').insert({
    pkey: def.key,
    title_en: def.label,
    title_ur: '',
    body_en: '',
    body_ur: '',
    updated_at: nowStr()
  });
  return knex('pages').where('pkey', def.key).first();
}

router.get('/pages', (req, res) => {
  res.redirect('/admin/pages/affidated');
});

router.get('/pages/:pkey', async (req, res, next) => {
  try {
    const def = requireSection(req, res);
    if (!def) return;
    const page = await ensurePageRow(def);
    const entries = await knex('page_entries')
      .where('pkey', def.key)
      .orderBy('sort_order', 'asc')
      .orderBy('id', 'asc');
    res.render('admin/section', { def, page, entries, flash: flash(req) });
  } catch (err) {
    next(err);
  }
});

router.post('/pages/:pkey', async (req, res, next) => {
  try {
    const def = requireSection(req, res);
    if (!def) return;
    await ensurePageRow(def);
    const b = req.body;
    await knex('pages').where('pkey', def.key).update({
      title_en: String(b.title_en || '').trim().slice(0, 255),
      title_ur: String(b.title_ur || '').trim().slice(0, 255) || null,
      body_en: String(b.body_en || '').slice(0, 30000),
      body_ur: String(b.body_ur || '').slice(0, 30000) || null,
      updated_at: nowStr()
    });
    setFlash(req, 'success', 'Page intro saved. It is live immediately — no redeploy needed.');
    res.redirect(`/admin/pages/${def.key}`);
  } catch (err) {
    next(err);
  }
});

/* ---------------- Entries (content cards) ---------------- */

router.get('/pages/:pkey/entries/new', (req, res) => {
  const def = requireSection(req, res);
  if (!def) return;
  res.render('admin/entry-form', { def, entry: null, flash: flash(req) });
});

router.post('/pages/:pkey/entries/new', handleUpload, async (req, res, next) => {
  try {
    const def = requireSection(req, res);
    if (!def) return;
    const b = req.body;
    if (!b.title_en || !b.title_en.trim()) {
      setFlash(req, 'error', 'Title (English) is required.');
      return res.redirect(`/admin/pages/${def.key}/entries/new`);
    }
    const file = req.files && req.files.photo && req.files.photo[0];
    await knex('page_entries').insert({
      pkey: def.key,
      title_en: b.title_en.trim().slice(0, 255),
      title_ur: String(b.title_ur || '').trim().slice(0, 255) || null,
      body_en: String(b.body_en || '').slice(0, 30000),
      body_ur: String(b.body_ur || '').slice(0, 30000) || null,
      label_en: String(b.label_en || '').trim().slice(0, 100) || null,
      label_ur: String(b.label_ur || '').trim().slice(0, 100) || null,
      image: file ? sanitizeFileName(file.filename) : null,
      sort_order: parseInt(b.sort_order, 10) || 0,
      is_published: b.is_published ? 1 : 0,
      updated_at: nowStr()
    });
    setFlash(req, 'success', 'Entry added.');
    res.redirect(`/admin/pages/${def.key}`);
  } catch (err) {
    next(err);
  }
});

router.get('/pages/:pkey/entries/:id/edit', async (req, res, next) => {
  try {
    const def = requireSection(req, res);
    if (!def) return;
    const entry = await knex('page_entries').where('id', req.params.id).first();
    if (!entry || entry.pkey !== def.key) return res.redirect(`/admin/pages/${def.key}`);
    res.render('admin/entry-form', { def, entry, flash: flash(req) });
  } catch (err) {
    next(err);
  }
});

router.post('/pages/:pkey/entries/:id/edit', handleUpload, async (req, res, next) => {
  try {
    const def = requireSection(req, res);
    if (!def) return;
    const entry = await knex('page_entries').where('id', req.params.id).first();
    if (!entry || entry.pkey !== def.key) return res.redirect(`/admin/pages/${def.key}`);
    const b = req.body;
    if (!b.title_en || !b.title_en.trim()) {
      setFlash(req, 'error', 'Title (English) is required.');
      return res.redirect(`/admin/pages/${def.key}/entries/${entry.id}/edit`);
    }

    let image = entry.image;
    if (boolVal(b.remove_image) && image) {
      removeFile(image);
      image = null;
    }
    const file = req.files && req.files.photo && req.files.photo[0];
    if (file) {
      if (image) removeFile(image);
      image = sanitizeFileName(file.filename);
    }

    await knex('page_entries').where('id', entry.id).update({
      title_en: b.title_en.trim().slice(0, 255),
      title_ur: String(b.title_ur || '').trim().slice(0, 255) || null,
      body_en: String(b.body_en || '').slice(0, 30000),
      body_ur: String(b.body_ur || '').slice(0, 30000) || null,
      label_en: String(b.label_en || '').trim().slice(0, 100) || null,
      label_ur: String(b.label_ur || '').trim().slice(0, 100) || null,
      image,
      sort_order: parseInt(b.sort_order, 10) || 0,
      is_published: b.is_published ? 1 : 0,
      updated_at: nowStr()
    });
    setFlash(req, 'success', 'Entry updated.');
    res.redirect(`/admin/pages/${def.key}`);
  } catch (err) {
    next(err);
  }
});

router.post('/pages/:pkey/entries/:id/delete', async (req, res, next) => {
  try {
    const def = requireSection(req, res);
    if (!def) return;
    const entry = await knex('page_entries').where('id', req.params.id).first();
    if (!entry || entry.pkey !== def.key) return res.redirect(`/admin/pages/${def.key}`);
    if (entry.image) removeFile(entry.image);
    await knex('page_entries').where('id', entry.id).del();
    setFlash(req, 'success', 'Entry deleted.');
    res.redirect(`/admin/pages/${def.key}`);
  } catch (err) {
    next(err);
  }
});

/* ------------------------------------------------------------------ */
/* Price list (updated daily from the admin panel)                    */
/* ------------------------------------------------------------------ */

function priceCat(v) {
  return v === 'commercial' ? 'commercial' : 'residential';
}

router.get('/prices', async (req, res, next) => {
  try {
    const rows = await knex('prices')
      .orderBy('area', 'asc')
      .orderBy('sort_order', 'asc')
      .orderBy('id', 'asc');
    const updated = await knex('prices').max({ u: 'updated_at' }).first();
    res.render('admin/prices', {
      rows,
      lastUpdated: (updated && updated.u) || null,
      flash: flash(req)
    });
  } catch (err) {
    next(err);
  }
});

router.post('/prices/new', async (req, res, next) => {
  try {
    const b = req.body;
    if (!b.area || !b.area.trim()) {
      setFlash(req, 'error', 'Area / society is required.');
      return res.redirect('/admin/prices');
    }
    await knex('prices').insert({
      area: b.area.trim().slice(0, 180),
      category: priceCat(b.category),
      size_label: String(b.size_label || '').trim().slice(0, 50) || 'Any',
      price: Math.max(0, Number(b.price) || 0),
      sort_order: parseInt(b.sort_order, 10) || 0,
      updated_at: nowStr()
    });
    setFlash(req, 'success', 'Price added to the list.');
    res.redirect('/admin/prices');
  } catch (err) {
    next(err);
  }
});

router.get('/prices/:id/edit', async (req, res, next) => {
  try {
    const item = await knex('prices').where('id', req.params.id).first();
    if (!item) return res.redirect('/admin/prices');
    res.render('admin/price-form', { item, flash: flash(req) });
  } catch (err) {
    next(err);
  }
});

router.post('/prices/:id/edit', async (req, res, next) => {
  try {
    const b = req.body;
    const item = await knex('prices').where('id', req.params.id).first();
    if (!item) return res.redirect('/admin/prices');
    if (!b.area || !b.area.trim()) {
      setFlash(req, 'error', 'Area / society is required.');
      return res.redirect(`/admin/prices/${req.params.id}/edit`);
    }
    await knex('prices').where('id', req.params.id).update({
      area: b.area.trim().slice(0, 180),
      category: priceCat(b.category),
      size_label: String(b.size_label || '').trim().slice(0, 50) || 'Any',
      price: Math.max(0, Number(b.price) || 0),
      sort_order: parseInt(b.sort_order, 10) || 0,
      updated_at: nowStr()
    });
    setFlash(req, 'success', 'Price updated.');
    res.redirect('/admin/prices');
  } catch (err) {
    next(err);
  }
});

router.post('/prices/:id/delete', async (req, res, next) => {
  try {
    await knex('prices').where('id', req.params.id).del();
    setFlash(req, 'success', 'Price removed.');
    res.redirect('/admin/prices');
  } catch (err) {
    next(err);
  }
});

/* ------------------------------------------------------------------ */
/* Change password                                                    */
/* ------------------------------------------------------------------ */

router.get('/password', (req, res) => {
  res.render('admin/password', { flash: flash(req) });
});

router.post('/password', async (req, res) => {
  const { current, next: nextPw, confirm } = req.body;
  const admin = await knex('admins').where('id', req.session.adminId).first();
  if (!admin || !(await verifyPassword(String(current || ''), admin.password_hash))) {
    setFlash(req, 'error', 'Current password is incorrect.');
    return res.redirect('/admin/password');
  }
  if (!nextPw || nextPw.length < 8) {
    setFlash(req, 'error', 'New password must be at least 8 characters.');
    return res.redirect('/admin/password');
  }
  if (nextPw !== confirm) {
    setFlash(req, 'error', 'New passwords do not match.');
    return res.redirect('/admin/password');
  }
  await knex('admins').where('id', admin.id).update({ password_hash: await hashPassword(nextPw) });
  setFlash(req, 'success', 'Password changed successfully.');
  res.redirect('/admin/password');
});

/* ------------------------------------------------------------------ */

function nowStr() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

function toDbDate(value) {
  if (!value) return null;
  const s = String(value).replace('T', ' ').slice(0, 19);
  return /^\d{4}-\d{2}-\d{2}/.test(s) ? s : null;
}

module.exports = router;
