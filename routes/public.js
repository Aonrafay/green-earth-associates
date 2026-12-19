const express = require('express');
const router = express.Router();
const knex = require('../lib/db');

/* ------------------------------------------------------------------ */
/* Helpers                                                            */
/* ------------------------------------------------------------------ */

function parseFeatures(str) {
  if (!str) return [];
  try {
    const v = JSON.parse(str);
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

function decorate(row) {
  if (!row) return null;
  return { ...row, featuresList: parseFeatures(row.features) };
}

async function getSettings() {
  const rows = await knex('settings').select('skey', 'value_en', 'value_ur');
  const out = {};
  for (const r of rows) out[r.skey] = { en: r.value_en || '', ur: r.value_ur || '' };
  return out;
}

async function attachImages(rows) {
  if (!rows.length) return rows;
  const ids = rows.map((r) => r.id);
  const imgs = await knex('property_images')
    .whereIn('property_id', ids)
    .orderBy('sort_order', 'asc');
  const byProp = {};
  for (const im of imgs) {
    (byProp[im.property_id] = byProp[im.property_id] || []).push(im);
  }
  for (const r of rows) {
    const list = byProp[r.id] || [];
    r.images = list;
    r.cover = list.length ? list[0].filename : null;
  }
  return rows;
}

const PER_PAGE = 9;

/* Preserve the active language across POST redirects (?lang= when known). */
function currentLang(req) {
  const q = req.query && req.query.lang;
  if (q === 'ur' || q === 'en') return q;
  if (req.session && (req.session.lang === 'ur' || req.session.lang === 'en')) return req.session.lang;
  return '';
}

function withLang(url, req) {
  const l = currentLang(req);
  if (!l) return url;
  const hashIdx = url.indexOf('#');
  const hash = hashIdx >= 0 ? url.slice(hashIdx) : '';
  const base = hashIdx >= 0 ? url.slice(0, hashIdx) : url;
  return `${base}${base.includes('?') ? '&' : '?'}lang=${l}${hash}`;
}

/* Site-wide data for header / footer */
router.use(async (req, res, next) => {
  try {
    res.locals.site = await getSettings();
  } catch (e) {
    res.locals.site = {};
  }
  try {
    res.locals.popularProperties = await knex('properties')
      .where('status', 'published')
      .orderBy('views', 'desc')
      .limit(5);
  } catch (e) {
    res.locals.popularProperties = [];
  }
  try {
    res.locals.rates = await knex('prices')
      .orderBy('area', 'asc')
      .orderBy('sort_order', 'asc')
      .orderBy('id', 'asc');
    const u = await knex('prices').max({ u: 'updated_at' }).first();
    res.locals.ratesUpdated = (u && u.u) || null;
  } catch (e) {
    res.locals.rates = [];
    res.locals.ratesUpdated = null;
  }
  next();
});

/* ------------------------------------------------------------------ */
/* Home                                                               */
/* ------------------------------------------------------------------ */

router.get('/', async (req, res, next) => {
  try {
    const featured = await attachImages(
      await knex('properties')
        .where({ status: 'published', is_featured: 1 })
        .orderBy('created_at', 'desc')
        .limit(6)
    );

    const latestPosts = await knex('posts')
      .where('status', 'published')
      .orderBy('published_at', 'desc')
      .limit(3);

    const cityRows = await knex('properties')
      .where('status', 'published')
      .groupBy('city')
      .select('city')
      .count({ c: '*' })
      .orderBy('c', 'desc');

    const totalProperties = await knex('properties').where('status', 'published').count({ c: '*' }).first();

    const testimonials = [
      {
        name_en: 'Farhan Ali',
        name_ur: 'فرحان علی',
        role_en: 'Investor · Lahore',
        role_ur: 'سرمایہ کار · لاہور',
        text_en:
          'Green Earth helped me buy a 10 marla plot in Prism. Every document was verified before I paid a single rupee — that kind of honesty is rare.',
        text_ur:
          'گرین ارتھ نے میری پرزم میں 10 مرلہ پلاٹ خریدنے میں مدد کی۔ ایک روپیہ دینے سے پہلے ہر دستاویز کی تصدیق ہوئی — ایسی ایمانداری نایاب ہے۔'
      },
      {
        name_en: 'Maryam Sheikh',
        name_ur: 'مریم شیخ',
        role_en: 'Overseas Buyer · UK',
        role_ur: 'غیر ملکی خریدار · برطانیہ',
        text_en:
          'I purchased from abroad with zero stress. Weekly updates, video visits and a consultant who answered every call at any hour.',
        text_ur:
          'میں نے بغیر کسی پریشانی کے بیرونِ ملک سے خریداری کی۔ ہفتہ وار اپ ڈیٹس، ویڈیو وزٹ اور ایسا کنزلٹن جس نے ہر وقت ہر کال کا جواب دیا۔'
      },
      {
        name_en: 'Zeeshan Butt',
        name_ur: 'زیشان بٹ',
        role_en: 'Home Buyer · Multan',
        role_ur: 'گھر خریدار · ملتان',
        text_en:
          'They talked me out of a bad deal and into a better one. That is why my whole family now buys through Green Earth.',
        text_ur:
          'انہوں نے میں سے ایک برا سودا ٹھیک کروایا اور بہتر طرف موڑا۔ اسی لیے میرے پورے خاندان اب گرین ارتھ سے خریدتے ہیں۔'
      }
    ];

    const years = 18;
    const clients = 850;

    res.render('home', {
      title: null,
      featured,
      latestPosts,
      cityRows,
      totalProperties: Number(totalProperties.c || 0),
      testimonials,
      years,
      clients
    });
  } catch (err) {
    next(err);
  }
});

/* ------------------------------------------------------------------ */
/* Property listings                                                  */
/* ------------------------------------------------------------------ */

router.get('/properties', async (req, res, next) => {
  try {
    const { purpose, type, city, q, minPrice, maxPrice, sort } = req.query;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);

    const base = knex('properties').where('status', 'published');
    if (purpose === 'sale' || purpose === 'rent') base.andWhere('purpose', purpose);
    if (['plot', 'house', 'apartment', 'commercial'].includes(type)) base.andWhere('type', type);
    if (city) base.andWhere('city', city);
    if (q) {
      const like = `%${q}%`;
      base.andWhere((b) => b.whereLike('title_en', like).orWhereLike('title_ur', like).orWhereLike('area', like));
    }
    if (minPrice && Number(minPrice) > 0) base.andWhere('price', '>=', Number(minPrice));
    if (maxPrice && Number(maxPrice) > 0) base.andWhere('price', '<=', Number(maxPrice));

    const countRow = await base.clone().count({ c: '*' }).first();
    const total = Number(countRow.c || 0);
    const totalPages = Math.max(1, Math.ceil(total / PER_PAGE));

    let ordered = base.clone();
    if (sort === 'price_asc') ordered = ordered.orderBy('price', 'asc');
    else if (sort === 'price_desc') ordered = ordered.orderBy('price', 'desc');
    else ordered = ordered.orderBy('created_at', 'desc');

    const rows = await ordered.limit(PER_PAGE).offset((page - 1) * PER_PAGE);
    await attachImages(rows);

    const cities = await knex('properties')
      .where('status', 'published')
      .distinct('city')
      .orderBy('city', 'asc');

    res.render('properties', {
      title: 'listings.title',
      rows: rows.map(decorate),
      total,
      page,
      totalPages,
      cities: cities.map((c) => c.city),
      filters: { purpose: purpose || '', type: type || '', city: city || '', q: q || '', minPrice: minPrice || '', maxPrice: maxPrice || '', sort: sort || 'newest' }
    });
  } catch (err) {
    next(err);
  }
});

/* Inquiry from property page */
router.post('/properties/:slug/inquiry', async (req, res, next) => {
  try {
    const prop = await knex('properties').where({ slug: req.params.slug }).first();
    if (!prop) return res.redirect(withLang('/properties', req));
    const { name, email, phone, message } = req.body;
    if (!name || !message) return res.redirect(withLang(`/properties/${prop.slug}#inquiry`, req));
    await knex('inquiries').insert({
      name: String(name).slice(0, 150),
      email: String(email || '').slice(0, 200),
      phone: String(phone || '').slice(0, 50),
      property_id: prop.id,
      subject: prop.title_en.slice(0, 250),
      message: String(message).slice(0, 5000),
      is_read: false,
      is_resolved: false,
      created_at: new Date().toISOString().slice(0, 19).replace('T', ' ')
    });
    res.redirect(withLang(`/properties/${prop.slug}?sent=1#inquiry`, req));
  } catch (err) {
    next(err);
  }
});

/* ------------------------------------------------------------------ */
/* Property detail                                                    */
/* ------------------------------------------------------------------ */

router.get('/properties/:slug', async (req, res, next) => {
  try {
    const prop = await knex('properties')
      .where({ slug: req.params.slug, status: 'published' })
      .first();
    if (!prop) {
      return res.status(404).render('property-not-found', { title: 'property.notFound' });
    }

    const images = await knex('property_images')
      .where('property_id', prop.id)
      .orderBy('sort_order', 'asc');

    const similar = await attachImages(
      await knex('properties')
        .where({ status: 'published' })
        .andWhere('type', prop.type)
        .andWhereNot('id', prop.id)
        .orderBy('created_at', 'desc')
        .limit(3)
    );

    await knex('properties').where('id', prop.id).increment('views', 1);

    res.render('property', {
      title: null,
      prop: decorate(prop),
      images,
      similar: similar.map(decorate),
      sent: req.query.sent === '1'
    });
  } catch (err) {
    next(err);
  }
});

/* ------------------------------------------------------------------ */
/* About                                                              */
/* ------------------------------------------------------------------ */

router.get('/about', async (req, res, next) => {
  try {
    const team = await knex('team_members').orderBy('sort_order', 'asc');
    const counts = await knex('properties').where('status', 'published').count({ c: '*' }).first();
    res.render('about', {
      title: 'about.title',
      team,
      propertyCount: Number(counts.c || 0),
      years: 18
    });
  } catch (err) {
    next(err);
  }
});

/* ------------------------------------------------------------------ */
/* Blog                                                               */
/* ------------------------------------------------------------------ */

router.get('/blog', async (req, res, next) => {
  try {
    const { category, q } = req.query;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);

    const base = knex('posts').where('status', 'published');
    if (category) base.andWhere('category', category);
    if (q) {
      const like = `%${q}%`;
      base.andWhere((b) => b.whereLike('title_en', like).orWhereLike('title_ur', like).orWhereLike('excerpt_en', like));
    }

    const countRow = await base.clone().count({ c: '*' }).first();
    const total = Number(countRow.c || 0);
    const totalPages = Math.max(1, Math.ceil(total / PER_PAGE));

    const rows = await base
      .clone()
      .orderBy('published_at', 'desc')
      .limit(PER_PAGE)
      .offset((page - 1) * PER_PAGE);

    const categories = await knex('posts')
      .where('status', 'published')
      .distinct('category')
      .orderBy('category', 'asc');

    res.render('blog', {
      title: 'blog.title',
      rows,
      categories: categories.map((c) => c.category),
      total,
      page,
      totalPages,
      filters: { category: category || '', q: q || '' }
    });
  } catch (err) {
    next(err);
  }
});

router.get('/blog/:slug', async (req, res, next) => {
  try {
    const post = await knex('posts').where({ slug: req.params.slug, status: 'published' }).first();
    if (!post) return res.status(404).render('404', { title: 'notFound.title' });

    const related = await knex('posts')
      .where({ status: 'published' })
      .andWhere('category', post.category)
      .andWhereNot('id', post.id)
      .orderBy('published_at', 'desc')
      .limit(3);

    res.render('post', { title: null, post, related });
  } catch (err) {
    next(err);
  }
});

/* ------------------------------------------------------------------ */
/* Contact                                                            */
/* ------------------------------------------------------------------ */

router.get('/contact', (req, res) => {
  res.render('contact', {
    title: 'contact.title',
    sent: req.query.sent === '1'
  });
});

router.post('/contact', async (req, res, next) => {
  try {
    const { name, email, phone, subject, message } = req.body;
    if (!name || !message) return res.redirect(withLang('/contact', req));
    await knex('inquiries').insert({
      name: String(name).slice(0, 150),
      email: String(email || '').slice(0, 200),
      phone: String(phone || '').slice(0, 50),
      property_id: null,
      subject: String(subject || 'Contact form').slice(0, 250),
      message: String(message).slice(0, 5000),
      is_read: false,
      is_resolved: false,
      created_at: new Date().toISOString().slice(0, 19).replace('T', ' ')
    });
    res.redirect(withLang('/contact?sent=1', req));
  } catch (err) {
    next(err);
  }
});

/* ------------------------------------------------------------------ */
/* Editable content pages: affidated / allocation / transfer           */
/* ------------------------------------------------------------------ */

async function getPage(pkey) {
  try {
    return (await knex('pages').where('pkey', pkey).first()) || null;
  } catch (e) {
    return null;
  }
}

/* Published content-card entries for a section, in display order. */
async function getEntries(pkey) {
  try {
    return await knex('page_entries')
      .where('pkey', pkey)
      .where('is_published', true)
      .orderBy('sort_order', 'asc')
      .orderBy('id', 'asc');
  } catch (e) {
    return [];
  }
}

function renderContentPage(res, pkey, fallbackTitleKey, next) {
  Promise.all([getPage(pkey), getEntries(pkey)])
    .then(([page, entries]) => {
      if (!page) return res.status(404).render('404', { title: 'notFound.title' });
      const ur = res.locals.lang === 'ur';
      const raw = (ur ? page.title_ur || page.title_en : page.title_en || page.title_ur) || '';
      res.render('page', { pageKey: pkey, page, entries, title: raw || fallbackTitleKey });
    })
    .catch(next);
}

/* Property search by size + residential/commercial ("Affidated") */
router.get('/affidated', async (req, res, next) => {
  try {
    const { purpose, category, size, city, q, minPrice, maxPrice, sort } = req.query;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);

    const base = knex('properties').where('status', 'published');
    if (purpose === 'sale' || purpose === 'rent') base.andWhere('purpose', purpose);
    if (category === 'residential') base.whereIn('type', ['plot', 'house', 'apartment']);
    if (category === 'commercial') base.andWhere('type', 'commercial');

    /* Size filter: canonical marla values (20 marla = 1 kanal). */
    const sizeNum = Number(size);
    if (sizeNum > 0) {
      base.andWhere((b) => {
        b.where((b1) => b1.where('size_unit', 'marla').where('size_value', sizeNum)).orWhere((b2) =>
          b2.where('size_unit', 'kanal').where('size_value', sizeNum / 20)
        );
      });
    }

    if (city) base.andWhere('city', city);
    if (q) {
      const like = `%${q}%`;
      base.andWhere((b) => b.whereLike('title_en', like).orWhereLike('title_ur', like).orWhereLike('area', like));
    }
    if (minPrice && Number(minPrice) > 0) base.andWhere('price', '>=', Number(minPrice));
    if (maxPrice && Number(maxPrice) > 0) base.andWhere('price', '<=', Number(maxPrice));

    const countRow = await base.clone().count({ c: '*' }).first();
    const total = Number(countRow.c || 0);
    const totalPages = Math.max(1, Math.ceil(total / PER_PAGE));

    let ordered = base.clone();
    if (sort === 'price_asc') ordered = ordered.orderBy('price', 'asc');
    else if (sort === 'price_desc') ordered = ordered.orderBy('price', 'desc');
    else ordered = ordered.orderBy('created_at', 'desc');

    const rows = await ordered.limit(PER_PAGE).offset((page - 1) * PER_PAGE);
    await attachImages(rows);

    const cities = await knex('properties')
      .where('status', 'published')
      .distinct('city')
      .orderBy('city', 'asc');

    const pageRow = await getPage('affidated');
    const entries = await getEntries('affidated');

    res.render('affidated', {
      title: null,
      pageRow,
      entries,
      rows: rows.map(decorate),
      total,
      page,
      totalPages,
      cities: cities.map((c) => c.city),
      filters: {
        purpose: purpose || '',
        category: category || '',
        size: size || '',
        city: city || '',
        q: q || '',
        minPrice: minPrice || '',
        maxPrice: maxPrice || '',
        sort: sort || 'newest'
      }
    });
  } catch (err) {
    next(err);
  }
});

/* Allocation & transfer info pages (admin-editable content) */
router.get('/allocation', (req, res, next) => {
  renderContentPage(res, 'allocation', 'nav.allocation', next);
});

router.get('/transfer', (req, res, next) => {
  renderContentPage(res, 'transfer', 'nav.transfer', next);
});

/* ------------------------------------------------------------------ */
/* Daily price list                                                    */
/* ------------------------------------------------------------------ */

router.get('/prices', async (req, res, next) => {
  try {
    const { category, area, size } = req.query;

    const base = knex('prices');
    if (category === 'residential' || category === 'commercial') base.andWhere('category', category);
    if (area) base.andWhere('area', area);
    if (size) base.andWhere('size_label', size);

    const rows = await base
      .orderBy('area', 'asc')
      .orderBy('sort_order', 'asc')
      .orderBy('id', 'asc');

    const areas = await knex('prices').distinct('area').orderBy('area', 'asc');
    const sizes = await knex('prices').distinct('size_label').orderBy('size_label', 'asc');
    const updated = await knex('prices').max({ u: 'updated_at' }).first();

    res.render('prices', {
      title: 'prices.title',
      rows,
      areas: areas.map((a) => a.area),
      sizes: sizes.map((s) => s.size_label),
      lastUpdated: (updated && updated.u) || null,
      filters: {
        category: category || '',
        area: area || '',
        size: size || ''
      }
    });
  } catch (err) {
    next(err);
  }
});

/* Privacy policy (simple static page) */
router.get('/privacy', (req, res) => {
  res.render('static-page', { title: 'footer.privacy', page: 'privacy' });
});

module.exports = router;
