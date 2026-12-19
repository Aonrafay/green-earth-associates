/**
 * Demo data seed for Green Earth Associates.
 * Safe to re-run: clears and rebuilds all content tables (keeps admin accounts
 * unless you pass FORCE_ADMIN_RESET=1).
 *
 * Also generates offline-safe SVG artwork for properties, posts and team photos.
 */
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

const UPLOADS = path.join(__dirname, '..', '..', 'public', 'uploads');
try {
  fs.mkdirSync(UPLOADS, { recursive: true });
} catch (e) {
  /* Read-only filesystem (Vercel) - artwork ships with the repository. */
}

/* ------------------------------------------------------------------ */
/* SVG artwork generators                                              */
/* ------------------------------------------------------------------ */

const PALETTES = {
  plot: ['#0A2E1F', '#146A4C'],
  house: ['#0F4433', '#1A8A61'],
  apartment: ['#146A4C', '#3FBF87'],
  commercial: ['#1F3D33', '#C9A227']
};

function esc(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function iconArt(kind) {
  if (kind === 'plot') {
    return `
      <g stroke="#E6C767" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity="0.9">
        <rect x="480" y="300" width="240" height="180" rx="8" stroke-dasharray="18 12"/>
        <path d="M520 470 v-70 l50 -40 l50 40 v70" />
        <path d="M640 470 v-90 h60 v90" />
        <circle cx="670" cy="410" r="12"/>
      </g>`;
  }
  if (kind === 'house') {
    return `
      <g stroke="#E6C767" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity="0.9">
        <path d="M470 470 L600 340 L730 470"/>
        <path d="M500 450 V470 H700 V450"/>
        <rect x="575" y="410" width="50" height="60"/>
        <rect x="520" y="410" width="36" height="36"/>
        <rect x="644" y="410" width="36" height="36"/>
        <path d="M660 340 v-40 h24 v60"/>
      </g>`;
  }
  if (kind === 'apartment') {
    return `
      <g stroke="#E6C767" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity="0.9">
        <rect x="510" y="270" width="180" height="200" rx="6"/>
        <path d="M540 310 h40 v34 h-40 z M620 310 h40 v34 h-40 z M540 370 h40 v34 h-40 z M620 370 h40 v34 h-40 z"/>
        <path d="M580 470 v-46 h40 v46"/>
        <path d="M560 270 v-34 h80 v34"/>
      </g>`;
  }
  return `
    <g stroke="#E6C767" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity="0.9">
      <path d="M490 470 V360 h220 v110"/>
      <path d="M480 360 l20 -50 h200 l20 50"/>
      <path d="M520 470 v-60 h40 v60 M620 470 v-60 h40 v60"/>
      <path d="M490 310 h220"/>
    </g>`;
}

function propertySvg(kind, city, area, index) {
  const [c1, c2] = PALETTES[kind] || PALETTES.plot;
  const deco = `
    <circle cx="120" cy="120" r="180" fill="#ffffff" opacity="0.05"/>
    <circle cx="1100" cy="700" r="240" fill="#ffffff" opacity="0.05"/>
    <circle cx="1050" cy="140" r="90" fill="#C9A227" opacity="0.12"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800">
  <defs>
    <linearGradient id="g${index}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${c1}"/>
      <stop offset="1" stop-color="${c2}"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="800" fill="url(#g${index})"/>
  ${deco}
  ${iconArt(kind)}
  <text x="600" y="580" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="46" fill="#F6F7F4" font-weight="bold">${esc(area)}</text>
  <text x="600" y="636" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="30" fill="#E6C767" letter-spacing="6">${esc(city.toUpperCase())}</text>
  <rect x="470" y="676" width="260" height="3" fill="#C9A227" opacity="0.8"/>
  <text x="600" y="736" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="20" fill="#F6F7F4" opacity="0.65" letter-spacing="4">GREEN EARTH ASSOCIATES</text>
</svg>`;
}

function postSvg(category, index) {
  const hues = [
    ['#0A2E1F', '#1A8A61'],
    ['#0F4433', '#3FBF87'],
    ['#1F3D33', '#C9A227'],
    ['#146A4C', '#E6C767'],
    ['#0A2E1F', '#146A4C'],
    ['#0F4433', '#C9A227']
  ];
  const [c1, c2] = hues[index % hues.length];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="675" viewBox="0 0 1200 675">
  <defs>
    <linearGradient id="p${index}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${c1}"/>
      <stop offset="1" stop-color="${c2}"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="675" fill="url(#p${index})"/>
  <circle cx="1030" cy="120" r="200" fill="#ffffff" opacity="0.06"/>
  <circle cx="160" cy="580" r="240" fill="#ffffff" opacity="0.06"/>
  <g stroke="#F6F7F4" stroke-width="5" fill="none" opacity="0.35" stroke-linecap="round">
    <path d="M90 120 h300 M90 160 h220"/>
    <path d="M900 540 h210 M960 580 h150"/>
  </g>
  <rect x="90" y="300" width="70" height="7" fill="#C9A227"/>
  <text x="90" y="370" font-family="Arial, Helvetica, sans-serif" font-size="30" fill="#E6C767" letter-spacing="8">${esc(category.toUpperCase())}</text>
  <text x="90" y="450" font-family="Georgia, 'Times New Roman', serif" font-size="56" fill="#F6F7F4" font-weight="bold">Green Earth</text>
  <text x="90" y="515" font-family="Georgia, 'Times New Roman', serif" font-size="56" fill="#F6F7F4" font-weight="bold">Associates</text>
  <text x="90" y="600" font-family="Arial, Helvetica, sans-serif" font-size="22" fill="#F6F7F4" opacity="0.7" letter-spacing="4">MARKET INSIGHT</text>
</svg>`;
}

function entrySvg(title, index) {
  const hues = [
    ['#0A2E1F', '#146A4C'],
    ['#0F4433', '#1A8A61'],
    ['#1F3D33', '#C9A227']
  ];
  const [c1, c2] = hues[index % hues.length];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="450" viewBox="0 0 800 450">
  <defs>
    <linearGradient id="e${index}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${c1}"/>
      <stop offset="1" stop-color="${c2}"/>
    </linearGradient>
  </defs>
  <rect width="800" height="450" fill="url(#e${index})"/>
  <circle cx="700" cy="80" r="130" fill="#ffffff" opacity="0.06"/>
  <circle cx="110" cy="390" r="150" fill="#C9A227" opacity="0.12"/>
  <rect x="60" y="330" width="160" height="3" fill="#E6C767"/>
  <text x="60" y="300" font-family="Georgia, 'Times New Roman', serif" font-size="34" font-weight="bold" fill="#F6F7F4">${esc(title)}</text>
  <text x="60" y="372" font-family="Arial, Helvetica, sans-serif" font-size="17" fill="#E6C767" letter-spacing="4">GREEN EARTH ASSOCIATES</text>
</svg>`;
}

function avatarSvg(initials, index) {
  const bgs = ['#146A4C', '#0F4433', '#1A8A61', '#1F3D33'];
  const bg = bgs[index % bgs.length];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400">
  <rect width="400" height="400" fill="${bg}"/>
  <circle cx="320" cy="80" r="110" fill="#C9A227" opacity="0.15"/>
  <circle cx="60" cy="340" r="90" fill="#ffffff" opacity="0.07"/>
  <circle cx="200" cy="152" r="66" fill="#F6F7F4" opacity="0.92"/>
  <path d="M80 400 c0 -76 54 -124 120 -124 s120 48 120 124 z" fill="#F6F7F4" opacity="0.92"/>
  <text x="200" y="172" text-anchor="middle" font-family="Georgia, serif" font-size="52" fill="${bg}" font-weight="bold">${esc(initials)}</text>
</svg>`;
}

function writeSvg(name, content) {
  const file = path.join(UPLOADS, name);
  try {
    fs.writeFileSync(file, content, 'utf8');
  } catch (e) {
    /* Read-only filesystem (Vercel): the seeded artwork ships with the
     * repository, so the committed file is used as-is. */
    if (!fs.existsSync(file)) {
      console.warn(`  • Could not write artwork ${name}: ${e.message}`);
    }
  }
  return name;
}

/* ------------------------------------------------------------------ */
/* Seed                                                                */
/* ------------------------------------------------------------------ */

exports.seed = async function seed(knex) {
  console.log('  • Generating artwork...');
  // Wipe content (fresh demo state)
  await knex('property_images').del();
  await knex('inquiries').del();
  await knex('properties').del();
  await knex('posts').del();
  await knex('team_members').del();
  await knex('settings').del();
  await knex('pages').del();
  await knex('page_entries').del();
  await knex('prices').del();

  /* ---------------- Admin ---------------- */
  const existingAdmin = await knex('admins').first();
  if (!existingAdmin || process.env.FORCE_ADMIN_RESET === '1') {
    await knex('admins').del();
    await knex('admins').insert({
      username: 'admin',
      password_hash: await bcrypt.hash('GreenEarth@2026', 10),
      name: 'Administrator',
      created_at: now()
    });
    console.log('  • Admin account: admin / GreenEarth@2026');
  }

  /* ---------------- Settings ---------------- */
  const settings = [
    ['company_name', 'Green Earth Associates', 'گرین ارتھ ایسوسی ایٹس'],
    ['tagline', 'Where Property Dreams Take Root', 'جہاں پراپرٹی کے خواب جڑتے ہیں'],
    ['phone', '+92 42 111 456 789', ''],
    ['whatsapp', '+92 300 1234567', ''],
    ['email', 'info@greenearthassociates.com', ''],
    ['address', '12-C, Main Boulevard, Gulberg III, Lahore', '12-سی، مین بلیوارڈ، گل برگ تھری، لاہور'],
    ['hours', '10 am – 07 pm (Monday – Saturday)', 'صبح 10 سے شام 7 (پیر تا ہفتہ)'],
    ['hero_title', 'Find Your Plot Where Dreams Take Root', 'اپنا پلاٹ تلاش کریں جہاں خواب جڑتے ہیں'],
    [
      'hero_subtitle',
      "Explore verified plots, houses and commercial properties in Pakistan's most trusted housing projects — with daily market guidance from experts who know every block.",
      'پاکستان کے قابل اعتماد ہاؤسنگ منصوبوں میں تصدیق شدہ پلاٹ، گھر اور تجارتی پراپرٹیز دیکھیں — ماہرین سے روزانہ مارکیٹ رہنمائی کے ساتھ جنہیں ہر بلاک معلوم ہے۔'
    ],
    [
      'about',
      'Green Earth Associates is a full-service real estate agency helping families and investors make the right property decisions across Pakistan. Since our founding we have guided hundreds of buyers with verified listings, honest market rates and documentation support from first site visit to final transfer.',
      'گرین ارتھ ایسوسی ایٹس پاکستان بھر میں خاندانوں اور سرمایہ کاروں کو درست پراپرٹی فیصلوں میں مدد دینے والی مکمل ریئل ایسٹی ایجنسی ہے۔ اپنے آغاز سے ہم نے سینکڑوں خریداروں کو تصدیق شدہ لسٹنگز، ایماندار مارکیٹ ریٹس اور پہلی سرائے سے آخری ترانسفر تک دستاویزی مدد فراہم کی ہے۔'
    ],
    ['facebook', 'https://facebook.com/', ''],
    ['twitter', 'https://x.com/', ''],
    ['instagram', 'https://instagram.com/', ''],
    ['youtube', 'https://youtube.com/', '']
  ];
  await knex('settings').insert(
    settings.map(([skey, value_en, value_ur]) => ({ skey, value_en, value_ur }))
  );

  /* ---------------- Content pages (affidated / allocation / transfer) ---------------- */
  const pages = [
    {
      pkey: 'affidated',
      title_en: 'Find Your Property by Size',
      title_ur: 'سائز کے حساب سے پراپرٹی تلاش کریں',
      body_en:
        'Search our complete portfolio by plot size — 3, 5, 7, 8, 10, 12 and 16 marla, 1 and 2 kanal — and switch between residential and commercial with one click.\nEvery listing is verified for clear title and approved documentation before it goes live.\nUse the city, budget and sort controls to narrow the results, then open any property to see photos, features and current rates.',
      body_ur:
        'اپنے مکمل مجموعے میں پلاٹ کے سائز — 3، 5، 7، 8، 10، 12 اور 16 مرلہ، 1 اور 2 کنال — کے حساب سے تلاش کریں اور ایک کلک میں رہائشی اور تجارتی کے درمیان تبدیلی کریں۔\nہر لسٹنگ لائی ہونے سے پہلے صاف تیار اور منظور شدہ دستاویزات کی تصدیق کی جاتی ہے۔\nشہر، بجٹ اور ترتیب کے کنٹرول سے نتائج محدود کریں، پھر کسی بھی پراپرٹی کو کھول کر تصاویر، خصوصیات اور موجودہ ریٹس دیکھیں۔'
    },
    {
      pkey: 'allocation',
      title_en: 'Plot Allocation & Allotment',
      title_ur: 'پلاٹ الاؤٹمنٹ اور قبضہ',
      body_en:
        'Allocation is the process of assigning a concrete plot number to your file after balloting. Until allocation you hold a file; after it you own a specific plot on the society master plan.\nHow it works: the developer conducts balloting and publishes the result. Our team verifies your file, checks the balloting result and confirms the plot number, block and sector with the society in writing.\nAllocation certificate: once the plot is assigned you receive an allocation certificate (allotment letter) carrying the file number, plot number, size, block and owner name. We go through every line with you before you accept it.\nDues before allocation: most societies require development and membership dues to be clear before allocation. We obtain a No Due Certificate (NDC) on your behalf so there are no surprises.\nWhat we do for you: verify the file, attend balloting, collect the allocation certificate, arrange the NDC and hand over a complete documented plot — ready for transfer or construction.',
      body_ur:
        'الاؤٹمنٹ وہ عمل ہے جس میں بالوٹنگ کے بعد آپ کی فائل کو مخصوص پلاٹ نمبر دیا جاتا ہے۔ الاؤٹمنٹ سے پہلے آپ کے پاس فائل ہوتی ہے؛ اس کے بعد آپ ماسٹر پلان میں مخصوص پلاٹ کے مالک ہوتے ہیں۔\nعمل کیسے ہوتا ہے: ڈیویلپر بالوٹنگ کرتا ہے اور نتائج شائع کرتا ہے۔ ہماری ٹم آپ کی فائل، بالوٹنگ کے نتائج اور پلاٹ نمبر، بلاک اور سیکٹر کی تصدیق سوسائٹی سے تحریری طور پر کرتی ہے۔\nالاؤٹمنٹ سرٹیفکیٹ: پلاٹ ملنے کے بعد آپ کو الاؤٹمنٹ سرٹیفکیٹ (الاؤٹمنٹ لیٹر) ملتا ہے جس میں فائل نمبر، پلاٹ نمبر، سائز، بلاک اور مالک کا نام ہوتا ہے۔ قبول کرنے سے پہلے ہر لائن آپ کے ساتھ چیک کرتے ہیں۔\nالاؤٹمنٹ سے پہلے واجبات: زیادہ تر سوسائٹیوں میں الاؤٹمنٹ سے پہلے ڈویلپمنٹ اور ممبرشپ واجبات صاف ہونے چاہئیں۔ ہم آپ کی طرف سے نو ڈیو سارٹیفکیٹ (این ڈی سی) حاصل کرتے ہیں تاکہ کوئی حیرانی نہ ہو۔\nہم آپ کے لیے کیا کرتے ہیں: فائل کی تصدیق، بالوٹنگ میں شرکت، الاؤٹمنٹ سرٹیفکیٹ حاصل کرنا، این ڈی سی کا انتظام اور مکمل دستاویز شدہ پلاٹ تفویض کرنا — ترانسفر یا تعمیر کے لیے تیار۔'
    },
    {
      pkey: 'transfer',
      title_en: 'Transfer Files & Property Transfer',
      title_ur: 'ٹرانسفر فائلیں اور پراپرٹی ترانسفر',
      body_en:
        'Transfer means moving ownership of a plot, house or file from the seller to the buyer. A clean transfer is what protects your investment — here is the step-by-step process we manage for you.\n1. Verification: we check the original CNIC of both parties, the allotment or transfer paper and the society records before anything begins.\n2. No Due Certificate (NDC): the society issues an NDC confirming all dues are clear. No NDC, no transfer.\n3. Transfer charges: transfer fee, mutation charges and applicable taxes are calculated and paid at the society office — we give you a written estimate first.\n4. Biometric verification: seller and buyer complete biometric verification or thumb impressions as required by the society and, where applicable, the land authority.\n5. New transfer certificate: the society updates its records and issues a new transfer certificate in the buyer name — the final proof of ownership.\nKeep the new certificate, NDC, paid challans and both CNIC copies together. Your Green Earth consultant stays available after the transfer for any record updates.',
      body_ur:
        'ٹرانسفر کا مطلب ہے پلاٹ، گھر یا فائل کی مالکیت فروخت کنندہ سے خریدار منتقل کرنا۔ صاف ترانسفر ہی آپ کی سرمایہ کاری کی حفاظت کرتا ہے — یہ وہ مرحلہ وار عمل ہے جو ہم آپ کے لیے سنبھالتے ہیں۔\n1. تصدیق: شروع ہونے سے پہلے ہم دونوں فریقوں کے اصل سی این آئی سی، الاؤٹمنٹ یا ترانسفر پیپر اور سوسائٹی کے ریکارڈ چیک کرتے ہیں۔\n2. نو ڈیو سارٹیفکیٹ (این ڈی سی): سوسائٹی این ڈی سی جاری کرتی ہے جو تمام واجبات صاف ہونے کی تصدیق دیتا ہے۔ این ڈی سی کے بغیر ترانسفر نہیں۔\n3. ٹرانسفر چارجز: ٹرانسفر فیس، میوٹیشن چارجز اور لاگو ٹیکس سوسائٹی دفتر میں حساب اور ادائیگی ہوتے ہیں — ہم پہلے تحریری اندازہ دیتے ہیں۔\n4. بایومیٹرک تصدیق: فروخت کنندہ اور خریدار سوسائٹی اور لازمی مقامات کی ضرورت کے مطابق بایومیٹرک تصدیق یا انگوٹھے کے نشان مکمل کرتے ہیں۔\n5. نیا ٹرانسفر سرٹیفکیٹ: سوسائٹی اپنا ریکارڈ اپ ڈیٹ کر کے خریدار کے نام پر نیا ٹرانسفر سرٹیفکیٹ جاری کرتی ہے — مالکیت کا حتمی ثبوت۔\nنیا سرٹیفکیٹ، این ڈی سی، ادا شدہ چالان اور دونوں سی این آئی سی کاپی اکٹھی رکھیں۔ ٹرانسفر کے بعد بھی کسی بھی ریکارڈ اپ ڈیٹ کے لیے آپ کا گرین ارتھ کنزلٹن دستیاب ہے۔'
    }
  ];
  await knex('pages').insert(
    pages.map((p) => Object.assign({}, p, { updated_at: now() }))
  );

  /* ---------------- Section entries (Latest Updates cards) ---------------- */
  const pageEntries = [
    {
      pkey: 'affidated',
      label_en: 'Updated', label_ur: 'اپ ڈیٹ',
      title_en: 'Weekly rate list refreshed',
      title_ur: 'ہفتہ وار قیمتیں تازہ کی گئیں',
      body_en: 'Our admin team updated the rate list on all four pages this week — residential and commercial, 3 marla to 2 kanal.',
      body_ur: 'اس ہفتے قیمت کی فہرست ہماری ایڈمن ٹم نے چاروں صفحات پر تازہ کی — رہائشی اور تجارتی، 3 مرلہ سے 2 کنال تک۔',
      image: 'entry-affidated.svg', sort_order: 1
    },
    {
      pkey: 'affidated',
      label_en: 'Service', label_ur: 'سروس',
      title_en: 'Free document verification',
      title_ur: 'مفت دستاویزی تصدیق',
      body_en: 'Every listing is checked for clear title, approved plan and dues status before it appears here.',
      body_ur: 'ہر لسٹنگ یہاں آنے سے پہلے صاف ملکیت، منظور شدہ پلان اور واجبات کی حیثیت سے چیک کی جاتی ہے۔',
      image: null, sort_order: 2
    },
    {
      pkey: 'allocation',
      label_en: 'Step 1', label_ur: 'مرحلہ 1',
      title_en: 'Balloting & file verification',
      title_ur: 'بالوٹنگ اور فائل کی تصدیق',
      body_en: 'We attend the balloting, verify your file and confirm the plot number, block and sector with the society in writing.',
      body_ur: 'ہم بالوٹنگ میں شرکت کرتے ہیں، آپ کی فائل کی تصدیق کرتے ہیں اور پلاٹ نمبر، بلاک اور سیکٹر سوسائٹی سے تحریری طور پر پکے کرتے ہیں۔',
      image: 'entry-allocation.svg', sort_order: 1
    },
    {
      pkey: 'allocation',
      label_en: 'Service', label_ur: 'سروس',
      title_en: 'NDC arranged on your behalf',
      title_ur: 'آپ کی طرف سے NDC کا انتظام',
      body_en: 'The No Due Certificate is obtained for you so allocation proceeds with no surprises.',
      body_ur: 'آپ کے لیے نو ڈیو سارٹیفکیٹ حاصل کیا جاتا ہے تاکہ الاؤٹمنٹ میں کوئی حیرانی نہ ہو۔',
      image: null, sort_order: 2
    },
    {
      pkey: 'transfer',
      label_en: 'Step 1', label_ur: 'مرحلہ 1',
      title_en: 'Verification & NDC',
      title_ur: 'تصدیق اور NDC',
      body_en: 'Original CNICs, transfer paper and society records are checked, and the No Due Certificate is obtained before anything begins.',
      body_ur: 'شروع ہونے سے پہلے اصل سی این آئی سی، ترانسفر پیپر اور سوسائٹی ریکارڈ چیک کیے جاتے ہیں اور نو ڈیو سارٹیفکیٹ حاصل کیا جاتا ہے۔',
      image: 'entry-transfer.svg', sort_order: 1
    },
    {
      pkey: 'transfer',
      label_en: 'Reminder', label_ur: 'یاد دہانی',
      title_en: 'Keep your transfer certificate safe',
      title_ur: 'ٹرانسفر سرٹیفکیٹ محفوظ رکھیں',
      body_en: 'After the transfer, keep the new certificate, NDC, paid challans and both CNIC copies together.',
      body_ur: 'ٹرانسفر کے بعد نیا سرٹیفکیٹ، NDC، ادا شدہ چالان اور دونوں سی این آئی سی کاپی اکٹھی رکھیں۔',
      image: null, sort_order: 2
    }
  ];
  const entryArt = { affidated: 'Find Your Property', allocation: 'Plot Allocation', transfer: 'Property Transfer' };
  for (const e of pageEntries) {
    if (e.image) e.image = writeSvg(e.image, entrySvg(entryArt[e.pkey], Object.keys(entryArt).indexOf(e.pkey)));
  }
  await knex('page_entries').insert(
    pageEntries.map((e) => Object.assign({}, e, { is_published: 1, updated_at: now() }))
  );

  /* ---------------- Daily price list ---------------- */
  const priceRows = [
    ['DHA Phase 9 Prism', 'residential', '5 Marla', 16500000],
    ['DHA Phase 9 Prism', 'residential', '10 Marla', 34000000],
    ['DHA Phase 9 Prism', 'residential', '1 Kanal', 68000000],
    ['DHA Phase 9 Prism', 'commercial', '4 Marla', 22000000],
    ['DHA Phase 9 Prism', 'commercial', '8 Marla', 44000000],
    ['Bahria Town Lahore', 'residential', '5 Marla', 14500000],
    ['Bahria Town Lahore', 'residential', '10 Marla', 29500000],
    ['Bahria Town Lahore', 'residential', '1 Kanal', 58000000],
    ['Bahria Town Lahore', 'commercial', '4 Marla', 26500000],
    ['Bahria Town Lahore', 'commercial', '8 Marla', 52000000],
    ['Lahore Smart City', 'residential', '5 Marla', 7800000],
    ['Lahore Smart City', 'residential', '10 Marla', 15500000],
    ['Lahore Smart City', 'commercial', '4 Marla', 12500000],
    ['Park View City', 'residential', '5 Marla', 11500000],
    ['Park View City', 'residential', '10 Marla', 23000000],
    ['Faisal Hills', 'residential', '5 Marla', 9500000],
    ['Faisal Hills', 'residential', '10 Marla', 18500000],
    ['DHA Multan', 'residential', '5 Marla', 7500000],
    ['DHA Multan', 'residential', '1 Kanal', 27000000],
    ['Gulberg Main Boulevard', 'commercial', '600 sqft', 85000000]
  ];
  await knex('prices').insert(
    priceRows.map(([area, category, size_label, price], i) => ({
      area,
      category,
      size_label,
      price,
      sort_order: i,
      updated_at: now()
    }))
  );

  /* ---------------- Properties ---------------- */
  const properties = [
    {
      slug: '5-marla-residential-plot-dha-phase-9-prism-lahore',
      purpose: 'sale', type: 'plot',
      title_en: '5 Marla Residential Plot in DHA Phase 9 Prism, Lahore',
      title_ur: 'لاہور ڈی ایچ اے فیز 9 پرزم میں 5 مرلہ رہائشی پلاٹ',
      description_en:
        'A pristine 5 marla residential plot located in the heart of DHA Phase 9 Prism. The plot sits on a 40-foot road near the park and offers immediate possession with a clear, verified title.',
      description_ur:
        'ڈی ایچ اے فیز 9 پرزم کے مرکز میں واقع صاف ستھرا 5 مرلہ رہائشی پلاٹ۔ 40 فٹ روڈ پر پارک کے قریب واقع یہ پلاٹ فوری قبضے کے ساتھ دستیاب ہے اور اس کی تصدیق شدہ تیار ہے۔',
      city: 'Lahore', area: 'DHA Phase 9 Prism · Sector C',
      price: 16500000, size_value: 5, size_unit: 'marla', beds: 0, baths: 0,
      features: ['Corner Plot', 'Park Facing', 'Immediate Possession', 'Clear Title'],
      is_featured: true, status: 'published', created_at: daysAgo(2)
    },
    {
      slug: '10-marla-modern-house-bahria-town-lahore',
      purpose: 'sale', type: 'house',
      title_en: '10 Marla Modern House in Bahria Town Lahore',
      title_ur: 'بحریہ ٹاؤن لاہور میں 10 مرلہ جدید گھر',
      description_en:
        'Brand new 10 marla house in Bahria Town Sector E with A-plus construction, imported fittings and a solar system. Walking distance to the sector park, jamia mosque and commercial market.',
      description_ur:
        'بحریہ ٹاؤن سیکٹر ای میں اے پلس تعمیر، درآمد شدہ فٹنگز اور سولر سسٹم کے ساتھ بالکل نیا 10 مرلہ گھر۔ سیکٹر پارک، جامع مسجد اور تجارتی بازار سے پیدل فاصلے پر۔',
      city: 'Lahore', area: 'Bahria Town · Sector E',
      price: 42500000, size_value: 10, size_unit: 'marla', beds: 4, baths: 5,
      features: ['Brand New Construction', 'Solar System', 'Fitted Kitchen', 'Corner Location'],
      is_featured: true, status: 'published', created_at: daysAgo(3)
    },
    {
      slug: '1-kanal-corner-plot-dha-phase-6-lahore',
      purpose: 'sale', type: 'plot',
      title_en: '1 Kanal Corner Plot in DHA Phase 6, Lahore',
      title_ur: 'لاہور ڈی ایچ اے فیز 6 میں 1 کنال کون پلاٹ',
      description_en:
        'Prime 1 kanal corner plot on a main road in DHA Phase 6 Block B. Ideal for a grand residence or a commercial-plus-residential build, with all dues clear.',
      description_ur:
        'ڈی ایچ اے فیز 6 بلاک بی میں مین روڈ پر اعلیٰ درجے کا 1 کنال کون پلاٹ۔ عظیم رہائش یا تجارتی پلاس رہائشی تعمیر کے لیے موزوں، تمام واجبات صاف۔',
      city: 'Lahore', area: 'DHA Phase 6 · Block B',
      price: 85000000, size_value: 1, size_unit: 'kanal', beds: 0, baths: 0,
      features: ['Main Road', 'Corner Plot', 'All Dues Clear', 'Ready to Build'],
      is_featured: true, status: 'published', created_at: daysAgo(5)
    },
    {
      slug: '2-bedroom-apartment-gulberg-lahore',
      purpose: 'rent', type: 'apartment',
      title_en: '2 Bedroom Apartment in Gulberg III, Lahore',
      title_ur: 'گل برگ تھری، لاہور میں 2 بیڈروم اپارٹمنٹ',
      description_en:
        'Fully furnished 2 bedroom apartment in the heart of Gulberg. Lift, reserved parking, 24/7 security and backup generator. Ideal for singles or a small family.',
      description_ur:
        'گل برگ کے مرکز میں مکمل فرنشڈ 2 بیڈروم اپارٹمنٹ۔ لفٹ، مخصوص پارکنگ، 24/7 سیکیورٹی اور بیک اپ جنریٹر۔ اکیلے افراد یا چھوٹے خاندان کے لیے موزوں۔',
      city: 'Lahore', area: 'Gulberg III · MM Alam Road',
      price: 85000, size_value: 1200, size_unit: 'sqft', beds: 2, baths: 2,
      features: ['Fully Furnished', 'Lift', 'Reserved Parking', '24/7 Security'],
      is_featured: false, status: 'published', created_at: daysAgo(6)
    },
    {
      slug: '4-marla-commercial-plot-lahore-smart-city',
      purpose: 'sale', type: 'commercial',
      title_en: '4 Marla Commercial Plot in Lahore Smart City',
      title_ur: 'لاہور سمارٹ سٹی میں 4 مرلہ تجارتی پلاٹ',
      description_en:
        'On-ground 4 marla commercial plot on a wide main road in Lahore Smart City Executive Block. High-traffic location surrounded by planned retail and office developments.',
      description_ur:
        'لاہور سمارٹ سٹی ایگزیکٹو بلاک میں چوڑی مین روڈ پر زمین پر 4 مرلہ تجارتی پلاٹ۔ زیادہ ٹریفک والا مقام جو منصوبہ شدہ ریٹیل اور دفاتر سے گھرا ہوا ہے۔',
      city: 'Lahore', area: 'Lahore Smart City · Executive Block',
      price: 13500000, size_value: 4, size_unit: 'marla', beds: 0, baths: 0,
      features: ['Main Road', 'High Traffic Area', 'On-Ground', 'Approved Plan'],
      is_featured: false, status: 'published', created_at: daysAgo(7)
    },
    {
      slug: '10-marla-house-rent-g-11-islamabad',
      purpose: 'rent', type: 'house',
      title_en: '10 Marla House for Rent in G-11, Islamabad',
      title_ur: 'اسلام آباد G-11 میں 10 مرلہ گھر کرائے پر',
      description_en:
        'Well-maintained 10 marla house available for rent in G-11 Markaz. Three bedrooms with attached baths, drawing and dining rooms, servant quarter and a small lawn.',
      description_ur:
        'G-11 مارکاز میں کرائے پر موجود اچھی حالت میں 10 مرلہ گھر۔ تین بیڈ روم ایٹیچڈ باتھ روم، ڈرائنگ اور ڈائننگ روم، نوکر کا کمرہ اور چھوٹا لان۔',
      city: 'Islamabad', area: 'G-11 · Markaz',
      price: 280000, size_value: 10, size_unit: 'marla', beds: 3, baths: 4,
      features: ['Near Metro Bus', 'Family Area', 'Gas Available', 'Servant Quarter'],
      is_featured: false, status: 'published', created_at: daysAgo(8)
    },
    {
      slug: '5-marla-house-dha-multan',
      purpose: 'sale', type: 'house',
      title_en: '5 Marla Brand New House in DHA Multan',
      title_ur: 'ڈی ایچ اے ملتان میں 5 مرلہ بالکل نیا گھر',
      description_en:
        'Elegant 5 marla house in DHA Multan Block C with modern elevation, tile work and a practical layout. Possession ready with clear documentation.',
      description_ur:
        'ڈی ایچ اے ملتان بلاک سی میں جدید ایلیویشن، ٹائل ورک اور عملی ترتیب کے ساتھ پرکشش 5 مرلہ گھر۔ صاف دستاویزات کے ساتھ قبضے کے لیے تیار۔',
      city: 'Multan', area: 'DHA Multan · Block C',
      price: 23500000, size_value: 5, size_unit: 'marla', beds: 3, baths: 4,
      features: ['Modern Elevation', 'Possession Ready', 'Clear Documentation', 'Park Nearby'],
      is_featured: true, status: 'published', created_at: daysAgo(9)
    },
    {
      slug: '8-marla-residential-plot-park-view-city-lahore',
      purpose: 'sale', type: 'plot',
      title_en: '8 Marla Residential Plot in Park View City, Lahore',
      title_ur: 'پارک ویو سٹی، لاہور میں 8 مرلہ رہائشی پلاٹ',
      description_en:
        '8 marla residential plot in Park View City Block D on a 50-foot road. Beautiful park-facing location with development work progressing rapidly.',
      description_ur:
        'پارک ویو سٹی بلاک ڈی میں 50 فٹ روڈ پر 8 مرلہ رہائشی پلاٹ۔ خوبصورت پارک کے سامنے والا مقام جہاں ترقیاتی کام تیزی سے جاری ہیں۔',
      city: 'Lahore', area: 'Park View City · Block D',
      price: 14500000, size_value: 8, size_unit: 'marla', beds: 0, baths: 0,
      features: ['50 ft Road', 'Park Facing', 'Rapid Development', 'Approved Society'],
      is_featured: false, status: 'published', created_at: daysAgo(10)
    },
    {
      slug: 'furnished-3-bed-apartment-dha-phase-8-karachi',
      purpose: 'rent', type: 'apartment',
      title_en: 'Furnished 3 Bedroom Apartment in DHA Phase 8, Karachi',
      title_ur: 'کراچی ڈی ایچ اے فیز 8 میں فرنشڈ 3 بیڈروم اپارٹمنٹ',
      description_en:
        'Sea-view furnished 3 bedroom apartment in DHA Phase 8 Karachi. Modern kitchen, two balconies, dedicated parking and building security.',
      description_ur:
        'کراچی ڈی ایچ اے فیز 8 میں سمندر کے نظارے والا فرنشڈ 3 بیڈروم اپارٹمنٹ۔ جدید باورچی خانہ، دو بالکنیں، مخصوص پارکنگ اور بلڈنگ سیکیورٹی۔',
      city: 'Karachi', area: 'DHA Phase 8 · Zone 4',
      price: 195000, size_value: 1650, size_unit: 'sqft', beds: 3, baths: 3,
      features: ['Sea View', 'Fully Furnished', 'Two Balconies', 'Dedicated Parking'],
      is_featured: false, status: 'published', created_at: daysAgo(11)
    },
    {
      slug: '1-kanal-farmhouse-bedian-road-lahore',
      purpose: 'sale', type: 'house',
      title_en: '1 Kanal Farmhouse on Bedian Road, Lahore',
      title_ur: 'بڈین روڈ، لاہور میں 1 کنال فارمہاؤس',
      description_en:
        'Peaceful 1 kanal farmhouse on Bedian Road with fruit trees, a lawn, servant quarters and reliable water supply. Perfect weekend retreat within city limits.',
      description_ur:
        'بڈین روڈ پر پرسکون 1 کنال فارمہاؤس — پھل کے درخت، لان، نوکر کے کمرے اور قابل اعتماد پانی کی فراہمی۔ شہر کے اندر ہی بہترین ویک اینڈ ریٹریٹ۔',
      city: 'Lahore', area: 'Bedian Road · near Ring Road',
      price: 69000000, size_value: 1, size_unit: 'kanal', beds: 5, baths: 6,
      features: ['Fruit Trees', 'Lawn', 'Servant Quarters', 'Ring Road Access'],
      is_featured: false, status: 'published', created_at: daysAgo(12)
    },
    {
      slug: 'shop-for-rent-main-boulevard-gulberg',
      purpose: 'rent', type: 'commercial',
      title_en: 'Shop for Rent on Main Boulevard, Gulberg',
      title_ur: 'گل برگ مین بلیوارڈ پر دکان کرائے پر',
      description_en:
        'High-visibility 600 sqft shop on Main Boulevard Gulberg. Ideal for a retail brand, showroom or café with heavy footfall and display frontage.',
      description_ur:
        'گل برگ مین بلیوارڈ پر زیادہ نظر آنے والی 600 فٹ مربع دکان۔ زیادہ پیدل چہل پہل اور شو کیس فرنٹیج کے ساتھ ریٹیل برانڈ، شو روم یا کیفے کے لیے موزوں۔',
      city: 'Lahore', area: 'Gulberg · Main Boulevard',
      price: 350000, size_value: 600, size_unit: 'sqft', beds: 0, baths: 1,
      features: ['Main Boulevard', 'Heavy Footfall', 'Display Frontage', 'Corner Shop'],
      is_featured: false, status: 'published', created_at: daysAgo(13)
    },
    {
      slug: '5-marla-plot-faisal-hills-islamabad',
      purpose: 'sale', type: 'plot',
      title_en: '5 Marla Residential Plot in Faisal Hills, Islamabad',
      title_ur: 'فیصل ہلز، اسلام آباد میں 5 مرلہ رہائشی پلاٹ',
      description_en:
        '5 marla plot in Faisal Hills Sector A with majestic Margalla Hills views. Balloted, all dues clear and ready for construction.',
      description_ur:
        'فیصل ہلز سیکٹر اے میں 5 مرلہ پلاٹ جس سے شاندار مارگلہ پہاڑوں کا نظارہ ہے۔ بالوٹڈ، تمام واجبات صاف اور تعمیر کے لیے تیار۔',
      city: 'Islamabad', area: 'Faisal Hills · Sector A',
      price: 10500000, size_value: 5, size_unit: 'marla', beds: 0, baths: 0,
      features: ['Margalla Views', 'Balloted', 'All Dues Clear', 'Construction Ready'],
      is_featured: false, status: 'published', created_at: daysAgo(14)
    }
  ];

  for (let i = 0; i < properties.length; i++) {
    const p = properties[i];
    const { is_featured, created_at, features, ...row } = p;
    row.features = JSON.stringify(features);
    row.is_featured = is_featured;
    row.created_at = created_at;
    row.updated_at = created_at;
    row.views = 40 + ((i * 37) % 320);
    const [id] = await knex('properties').insert(row);

    // Two generated images per property (cover + alternate)
    const imgs = [
      writeSvg(`property-${id}-1.svg`, propertySvg(p.type, p.city, p.area.split('·')[0].trim(), i * 2)),
      writeSvg(`property-${id}-2.svg`, propertySvg(p.type, p.area.split('·')[0].trim(), p.city, i * 2 + 1))
    ];
    await knex('property_images').insert([
      { property_id: id, filename: imgs[0], sort_order: 0, is_primary: true },
      { property_id: id, filename: imgs[1], sort_order: 1, is_primary: false }
    ]);
  }

  /* ---------------- Blog posts ---------------- */
  const posts = [
    {
      slug: 'bahria-town-sector-g-prices-investment-2026',
      category: 'Market Update',
      title_en: 'Bahria Town Sector G: Prices and Investment Factors 2026',
      title_ur: 'بحریہ ٹاؤن سیکٹر جی: قیمتیں اور سرمایہ کاری کے عوامل 2026',
      excerpt_en:
        'Sector G has become a focus for buyers weighing residential and commercial plots near Jati Umra Road. We break down current rates, access and what to watch before booking.',
      excerpt_ur:
        'جاتی امرہ روڈ کے قریب رہائشی اور تجارتی پلاٹ کا جائزہ لینے والے خریداروں کا مرکز بن چکا سیکٹر جی۔ موجودہ ریٹس، رسائی اور بکنگ سے پہلے کیا دیکھنا ہے — تفصیلی جائزہ۔',
      body_en:
        'Bahria Town Sector G has attracted steady attention from both end-users and investors over the past year. Its position near Jati Umra Road, combined with completed development in adjoining sectors, keeps demand healthy.\n\nCurrent market rates vary by plot size and location within the sector. Corner and park-facing plots command a premium, while standard cuts trade closer to the average. As always, verify the file or transfer status with the original allotment letter before paying any token.\n\nInvestors should weigh three factors: the pace of development in neighbouring sectors, the rental yield of built properties nearby, and the liquidity of the specific block. Sectors with active construction and consistent transfers tend to resell faster.\n\nGreen Earth Associates recommends visiting the sector at different times of day and checking possession status directly with Bahria Town management before committing.',
      body_ur:
        'پچھلے ایک سال سے بحریہ ٹاؤن سیکٹر جی خریداروں اور سرمایہ کاروں دونوں کی مستقل توجہ کا مرکز بنا ہوا ہے۔ جاتی امرہ روڈ کے قریب اس کا مقام، ساتھ لگے سیکٹروں میں مکمل ترقیات کے ساتھ، مانگ کو صحت مند رکھتا ہے۔\n\nموجودہ مارکیٹ ریٹس سیکٹر کے اندر پلاٹ کے سائز اور مقام کے مطابق مختلف ہیں۔ کون اور پارک فیسنگ پلاٹ زیادہ قیمت پر جاتے ہیں، جبکہ عام کٹس اوسط قیمت کے قریب ہوتے ہیں۔ ہمیشہ کی طرح، کوئی ٹوکن دینے سے پہلے اصل الاؤٹمنٹ لیٹر کے ساتھ فائل یا ترانسفر کی حیثیت تصدیق کریں۔\n\nسرمایہ کاروں کو تین عوامل پر غور کرنا چاہیے: پڑوسی سیکٹروں میں ترقی کا رفتار، قریب کی تعمیر شدہ پراپرٹیوں کی کرائے کی آمدنی، اور مخصوص بلاک کی لیکوئیڈٹی۔ جہاں تعمیرات فعال ہوں اور ترانسفرز باقاعدہ ہوں، وہاں دوبارہ فروخت تیزی سے ہوتا ہے۔\n\nگرین ارتھ ایسوسی ایٹس تجاویز دیتا ہے کہ دن کے مختلف اوقات پر سیکٹر کا معائنہ کریں اور فیصلے سے پہلے بحریہ ٹاؤن مینجمنٹ سے قبضے کی حیثیت براہِ راست چیک کریں۔',
      published_at: daysAgo(1)
    },
    {
      slug: 'verify-plot-documents-before-buying',
      category: 'Guide',
      title_en: 'How to Verify Plot Documents Before Buying in Pakistan',
      title_ur: 'پلاٹ خریدنے سے پہلے کاغذات کی تصدیق کیسے کریں',
      excerpt_en:
        'A step-by-step checklist for checking ownership, NDC, society NOCs and transfer history — so your investment stays safe from day one.',
      excerpt_ur:
        'ملکیت، این ڈی سی، سوسائٹی این او سی اور ترانسفر کی تاریخ چیک کرنے کا مرحلہ وار چیک لسٹ — تاکہ آپ کی سرمایہ کاری پہلے ہی سے محفوظ رہے۔',
      body_en:
        'Buying a plot without verifying documents is the most common — and most expensive — mistake in Pakistani real estate. The good news is that a systematic check takes only a few hours.\n\nStart with the allotment letter or transfer paper. Confirm the seller is the same person named on the document, and that the CNIC matches. Next, obtain a No Due Certificate (NDC) from the society to confirm there are no outstanding dues.\n\nFor approved societies, verify the NOC and approved plan with the relevant development authority (LDA, CDA, RUDA or the district government). Cross-check the plot number and block on the official master plan.\n\nFinally, review the transfer history at the society office. Multiple rapid transfers in a short period can indicate artificial price inflation. Take photographs of every document and have them reviewed by a property lawyer before any payment.\n\nAt Green Earth Associates, every listing passes this checklist before it appears on our site.',
      body_ur:
        'پاکستانی ریئل ایسٹی میں کاغذات کی تصدیق کیے بغیر پلاٹ خریدنا سب سے عام — اور سب سے مہنگی — غلطی ہے۔ اچھی بات یہ ہے کہ باقاعدہ چیک میں صرف چند گھنٹے لگتے ہیں۔\n\nالاؤٹمنٹ لیٹر یا ترانسفر پیپر سے شروع کریں۔ تصدیق کریں کہ فروخت کنندہ وہی شخص ہے جس کا نام دستاویز میں ہے، اور سی این آئی سی مماثل ہے۔ اس کے بعد سوسائٹی سے نو ڈیو سارٹیفکیٹ (این ڈی سی) حاصل کریں تاکہ یہ پکا ہو کہ کوئی واجبات باقی نہیں ہیں۔\n\nمنظور شدہ سوسائٹیوں کے لیے متعلقہ ترقیاتی اتھارٹی (ایل ڈی اے، سی ڈی اے، رڈا یا ضلعی حکومت) سے این او سی اور منظور شدہ پلان کی تصدیق کریں۔ آفیشل ماسٹر پلان پر پلاٹ نمبر اور بلاک کا کراس چیک کریں۔\n\nآخر میں سوسائٹی دفتر سے ترانسفر کی تاریخ دیکھیں۔ کم عرصے میں کئی ترانسفرز مصنوعی قیمت بڑھنے کی نشانی ہو سکتی ہیں۔ ہر دستاویز کی تصویریں لیں اور کسی بھی ادائیگی سے پہلے پراپرٹی وکیل سے جائزہ کروائیں۔\n\nگرین ارتھ ایسوسی ایٹس میں ہر لسٹنگ ہماری سائٹ پر آنے سے پہلے اس چیک لسٹ سے گزر کرتی ہے۔',
      published_at: daysAgo(3)
    },
    {
      slug: 'dha-lahore-phase-9-prism-location-price-guide',
      category: 'Project Guide',
      title_en: 'DHA Lahore Phase 9 Prism: Complete Location & Price Guide',
      title_ur: 'ڈی ایچ اے لاہور فیز 9 پرزم: مکمل لوکیشن اور قیمت گائیڈ',
      excerpt_en:
        'Everything you need to know about Phase 9 Prism — sectors, blocks, access roads, current price ranges and where growth is likely next.',
      excerpt_ur:
        'فیز 9 پرزم کے بارے میں سب کچھ — سیکٹرز، بلاکز، رسائی کی رویں، موجودہ قیمت کی حدیں اور اگلا ترقی کہاں ممکن ہے۔',
      body_en:
        'DHA Lahore Phase 9 Prism is one of the largest and most actively traded phases in the city. Spread across numerous sectors, it offers residential plots from 5 marla to 2 kanal plus commercial options.\n\nLocation-wise, Phase 9 Prism enjoys multiple access points from Bedian Road and the Ring Road interchange, which supports both commute and commercial activity. Sector-level development varies: some blocks have completed roads, electricity and gas, while others are still in early stages.\n\nPrice ranges differ significantly by sector and block proximity to main roads. Park-facing and corner plots consistently trade at a premium, while inner blocks offer more affordable entry points.\n\nBefore buying, check the current DHA transfer charges and confirm the plot status — on-ground, possession-ready or file — as each carries a different risk profile. Our team publishes weekly price updates so you can track movement before you commit.',
      body_ur:
        'ڈی ایچ اے لاہور فیز 9 پرزم شہر کی سب سے بڑی اور فعال طور پر تجارت والی فیزوں میں سے ایک ہے۔ متعدد سیکٹروں میں پھیلی ہوئی یہ 5 مرلہ سے لے کر 2 کنال تک رہائشی پلاٹ اور تجارتی اختیارات پیش کرتی ہے۔\n\nلوکیشن کے لحاظ سے، فیز 9 پرزم بڈین روڈ اور رنگ روڈ انٹرچینج سے متعدد رسائی کے نقطوں سے فائدہ اٹھاتی ہے، جو آمد و رفت اور تجارتی سرگرمی دونوں کو مدد دیتا ہے۔ سیکٹر کی ترقی مختلف ہے: کچھ بلاکوں میں رویں، بجلی اور گیس مکمل ہے، جبکہ دیگر ابھی ابتدائی مرحلے پر ہیں۔\n\nقیمتیں سیکٹر اور مین روڈ کے قریبی بلاک کے حساب سے کافی مختلف ہیں۔ پارک فیسنگ اور کون پلاٹ مسلسل زیادہ قیمت پر جاتے ہیں، جبکہ اندر کے بلاک زیادہ سستے داخلہ نقطے پیش کرتے ہیں۔\n\nخریدنے سے پہلے موجودہ ڈی ایچ اے ٹرانسفر چارجز چیک کریں اور پلاٹ کی حیثیت تصدیق کریں — زمین پر، قبضے کے لیے تیار یا فائل — کیونکہ ہر ایک کا الگ خطرہ ہوتا ہے۔ ہماری ٹیم ہفتہ وار قیمتوں کی اپ ڈیٹ شائع کرتی ہے تاکہ آپ فیصلے سے پہلے رجحان دیکھ سکیں۔',
      published_at: daysAgo(5)
    },
    {
      slug: '5-marla-vs-10-marla-which-plot-to-invest',
      category: 'Investment',
      title_en: '5 Marla vs 10 Marla: Which Plot Should You Invest In?',
      title_ur: '5 مرلہ یا 10 مرلہ: کون سا پلاٹ خریدیں؟',
      excerpt_en:
        'A practical comparison of liquidity, growth, build cost and rental returns to help you choose between Pakistan\'s two most popular plot sizes.',
      excerpt_ur:
        'لیکویڈٹی، ترقی، تعمیر کی لاگت اور کرائے کی آمدنی کا عملی موازنہ — پاکستان کے دو سب سے مقبول پلاٹ سائز میں سے منتخب کرنے کے لیے۔',
      body_en:
        'The 5 marla vs 10 marla debate comes down to budget, holding power and goal. Both sizes have loyal demand, but they behave differently in the market.\n\n5 marla plots have a wider buyer pool. They require less capital, sell faster in most societies and are easier to fund through installments. For first-time investors, this liquidity is valuable.\n\n10 marla plots suit families planning to build and live on the plot, and investors with a longer horizon. Land in this size category tends to appreciate steadily and offers better construction economics per square foot.\n\nA balanced approach many investors take: buy a 10 marla plot in a mature sector for long-term growth, and a 5 marla plot in an emerging sector for quicker exits. Whichever you choose, prioritize location over size — a small plot on a main road beats a large plot on a narrow street.',
      body_ur:
        '5 مرلہ اور 10 مرلہ کا بحث بجٹ، حفاظت کی طاقت اور ہدف پر منحصر ہے۔ دونوں سائز کو پکی مانگ ہے، لیکن مارکیٹ میں ان کا رویہ مختلف ہوتا ہے۔\n\n5 مرلہ پلاٹ میں خریداروں کا زیادہ وسیع گروہ ہوتا ہے۔ اس میں کم سرمایہ لگتا ہے، زیادہ سوسائٹیوں میں جلد فروخت ہوتا ہے اور قسطوں کے ذریعے آسانی سے فنانس ہوتا ہے۔ پہلی بار سرمایہ کاروں کے لیے یہ لیکویڈٹی قیمتی ہے۔\n\n10 مرلہ پلاٹ ان خاندانوں کے لیے مناسب ہے جو پلاٹ پر گھر بنانے اور رہنے کا ارادہ رکھتے ہیں، اور ان سرمایہ کاروں کے لیے جن کا افق طویل ہے۔ اس سائز کی زمین مسلسل بڑھتی ہے اور فی مربع فٹ تعمیر کے لیے بہتر معاشیات پیش کرتی ہے۔\n\nکئی سرمایہ کار بیانیہ اپناتے ہیں: طویل مدتی ترقی کے لیے پختہ سیکٹر میں 10 مرلہ پلاٹ اور تیز باہر نکلنے کے لیے نمایاں سیکٹر میں 5 مرلہ پلاٹ خریدیں۔ جو بھی منتخب کریں، سائز سے پہلے مقام کو ترجیح دیں — چوڑی روڈ پر چھوٹا پلاٹ تنگ گلی میں بڑے پلاٹ سے بہتر ہے۔',
      published_at: daysAgo(7)
    },
    {
      slug: 'ruda-sapphire-bay-government-backed-investment',
      category: 'Market Update',
      title_en: 'RUDA Sapphire Bay: A Government-Backed Investment Opportunity',
      title_ur: 'رڈا سیفایر بے: سرکاری سرمایہ کاری کا موقع',
      excerpt_en:
        'What Ravi Riverfront Urban Development Authority projects offer buyers — and the risks to weigh before booking files.',
      excerpt_ur:
        'رودا کے منصوبے خریداروں کو کیا پیش کرتے ہیں — اور فائلیں بکنگ سے پہلے غور کرنے والے خطرات۔',
      body_en:
        'Government-backed projects such as RUDA\'s Sapphire Bay attract buyers because land acquisition and development are handled by a statutory authority rather than a private developer.\n\nThe core appeal is accountability: notified acquisition, published master plans and a formal dispute process. That does not remove market risk — file prices still move with sentiment, demand and overall liquidity.\n\nBefore booking, confirm the specific block, file type and payment plan in writing. Understand the difference between a file, a balloted plot and on-ground possession, as each carries different delivery timelines.\n\nAs with any long-dated project, invest only surplus funds and keep a healthy portion of your portfolio in assets you can exit quickly.',
      body_ur:
        'رڈا جیسے سرکاری پشتیبانی والے منصوبوں میں خریدار اس لیے آتے ہیں کہ زمین کی حصول اور ترقی کسی نجی ڈویلپر کے بجائے ایک ضابطہ اتھارٹی سے ہوتی ہے۔\n\nبنیادی پسند احتساب ہے: اعلان شدہ حصول، شائع شدہ ماسٹر پلان اور باقاعدہ تنازعے کا عمل۔ اس کا مطلب مارکیٹ کا خطرہ ختم نہیں ہوتا — فائل کی قیمتیں احساس، مانگ اور مجموعی لیکویڈٹی کے ساتھ ہی چلتی ہیں۔\n\nبکنگ سے پہلے مخصوص بلاک، فائل کی قسم اور ادائیگی کا منصوبہ تحریری طور پر تصدیق کریں۔ فائل، بالوٹڈ پلاٹ اور زمین پر قبضے میں فرق سمجھیں، کیونکہ ہر ایک کی ترسیل کے امیقات مختلف ہیں۔\n\nکسی بھی طویل مدتی منصوبے کی طرح، صرف اضافی فنڈز ہی لگائیں اور اپنے پورٹ فولیو کا اچھا حصہ ایسی اثاثوں میں رکھیں جن سے آپ جلد باہر نکل سکیں۔',
      published_at: daysAgo(9)
    },
    {
      slug: 'soil-testing-foundation-planning-before-you-build',
      category: 'Construction',
      title_en: 'Soil Testing and Foundation Planning Before You Build',
      title_ur: 'تعمیر سے پہلے مٹی کی جانچ اور بنیاد کی منصوبہ بندی',
      excerpt_en:
        'Why a soil report saves money: how ground conditions shape foundation design, and what to check on your plot before construction starts.',
      excerpt_ur: 'مٹی کی رپورٹ پیسے کیسے بچاتی ہے: زمین کی حالت بنیاد کے ڈیزائن کو کیسے متاثر کرتی ہے، اور تعمیر شروع ہونے سے پہلے اپنے پلاٹ پر کیا چیک کریں۔',
      body_en:
        'Before construction begins, the plot needs more than an architectural plan. Soil conditions determine foundation type, depth and cost — and ignoring them is one of the most common causes of structural cracking.\n\nA basic soil report covers bearing capacity, moisture content and soil composition. Clay-heavy ground, for example, expands and contracts with the seasons and needs a different foundation than sandy soil.\n\nOn your plot, also check the fill history. Poorly compacted fill can settle unevenly years later, damaging walls and floors. Ask neighbours about their construction experience — it is often the fastest indicator of ground conditions.\n\nFactor the foundation cost into your total build budget before buying materials. A design that saves money on superstructure but ignores ground conditions almost always costs more in repairs.',
      body_ur:
        'تعمیر شروع ہونے سے پہلے، پلاٹ کو صرف معماری پلان سے زیادہ کی ضرورت ہوتی ہے۔ مٹی کی حالت بنیاد کی قسم، گہرائی اور لاگت طے کرتی ہے — اور ان کو نظر انداز کرنا ساختی دراڑوں کی سب سے عام وجوہات میں سے ایک ہے۔\n\nبنیادی مٹی رپورٹ میں بریئرنگ کپیسٹی، نمی کی مقدار اور مٹی کی ترکیب شامل ہے۔ مثال کے طور پر زیادہ چکنی مٹی موسموں کے ساتھ پھیلتی اور سکڑتی ہے اور ریتیلی مٹی سے الگ بنیاد کی ضرورت ہوتی ہے۔\n\nاپنے پلاٹ پر بھرائی کی تاریخ بھی دیکھیں۔ اچھی طرح دھسا نہیں گیا بھرا ہوا حصہ سالوں بعد بے ساختہ بیٹھ سکتا ہے جس سے دیواریں اور فرش نقصان پہنچتے ہیں۔ پڑوسیوں سے ان کے تعمیری تجربے پوچھیں — یہ اکثر زمین کی حالت کی سب سے تیز نشانی ہوتی ہے۔\n\nمواد خریدنے سے پہلے بنیاد کی لاگت اپنے کل تعمیری بجٹ میں شامل کریں۔ ایسا ڈیزائن جو سپر اسٹرکچر پر پیسے بچائے لیکن زمین کی حالت کو نظر انداز کرے، وہ ترمیم میں ہمیشہ زیادہ مہنگا پڑتا ہے۔',
      published_at: daysAgo(11)
    }
  ];

  for (let i = 0; i < posts.length; i++) {
    const p = posts[i];
    const cover = writeSvg(`post-${i + 1}.svg`, postSvg(p.category, i));
    const { published_at, ...row } = p;
    row.cover_image = cover;
    row.status = 'published';
    row.published_at = published_at;
    row.created_at = published_at;
    row.updated_at = published_at;
    await knex('posts').insert(row);
  }

  /* ---------------- Team ---------------- */
  const team = [
    {
      name_en: 'Ahmed Raza', name_ur: 'احمد رضا',
      role_en: 'Chief Executive Officer', role_ur: 'چیف ایگزیکٹو آفیسر',
      phone: '+92 300 111 2233', email: 'ahmed@greenearthassociates.com', sort_order: 1
    },
    {
      name_en: 'Sana Malik', name_ur: 'ثانیہ ملک',
      role_en: 'Senior Property Consultant', role_ur: 'سینئر پراپرٹی کنزلٹن',
      phone: '+92 300 222 3344', email: 'sana@greenearthassociates.com', sort_order: 2
    },
    {
      name_en: 'Bilal Hussain', name_ur: 'بلال حسین',
      role_en: 'Legal & Documentation Advisor', role_ur: 'قانونی اور دستاویزی مشیر',
      phone: '+92 300 333 4455', email: 'bilal@greenearthassociates.com', sort_order: 3
    },
    {
      name_en: 'Ayesha Khan', name_ur: 'عائشہ خان',
      role_en: 'Marketing Director', role_ur: 'مارکیٹنگ ڈائریکٹر',
      phone: '+92 300 444 5566', email: 'ayesha@greenearthassociates.com', sort_order: 4
    }
  ];
  for (let i = 0; i < team.length; i++) {
    const m = team[i];
    const initials = m.name_en.split(' ').map((w) => w[0]).join('');
    m.photo = writeSvg(`team-${i + 1}.svg`, avatarSvg(initials, i));
    await knex('team_members').insert(m);
  }

  /* ---------------- Sample inquiries ---------------- */
  const samples = [
    {
      name: 'Usman Tariq', email: 'usman.tariq@example.com', phone: '+92 321 4455667',
      subject: '5 Marla Plot in DHA Phase 9 Prism',
      message: 'Salam, I am interested in the 5 marla corner plot in Phase 9 Prism. Is the price negotiable and can we visit this weekend?',
      is_read: false, is_resolved: false, created_at: daysAgo(1)
    },
    {
      name: 'Hina Shah', email: 'hina.shah@example.com', phone: '+92 333 9988776',
      subject: 'Gulberg Apartment Rent',
      message: 'Is the Gulberg III 2 bed apartment still available? I would like to schedule a visit on Saturday morning.',
      is_read: false, is_resolved: false, created_at: daysAgo(2)
    },
    {
      name: 'Kashif Mehmood', email: 'kashif@example.com', phone: '+92 300 7766554',
      subject: 'Investment consultation',
      message: 'I have a budget of 2 crore and want to invest in a growing society. Please advise on the best options.',
      is_read: true, is_resolved: true, created_at: daysAgo(6)
    }
  ];
  await knex('inquiries').insert(samples);

  console.log(`  • ${properties.length} properties, ${posts.length} posts, ${team.length} team members, ${pageEntries.length} page entries seeded.`);
};

function now() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

function daysAgo(n) {
  const d = new Date(Date.now() - n * 86400000);
  const p = (x) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}
