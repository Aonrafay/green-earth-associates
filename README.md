# Green Earth Associates — Real Estate Website

A complete bilingual (English + Urdu) real estate website for **Green Earth Associates**, inspired by [lahorerealestate.com](https://lahorerealestate.com/), with a full admin panel.

Built with **Node.js + Express + EJS**, using **Knex.js** as the query layer so the same migrations and seeds run on:

- **Local SQLite** — zero-config development database (default)
- **Amazon RDS MySQL** — production database (set `DB_HOST` in `.env`)

---

## Features

### Public website (fully bilingual EN / UR)
- **Home** — hero with Buy/Rent search, animated stats, featured properties, why-us, areas, testimonials, blog previews, CTA
- **Properties** — filter by purpose, type, city, price range, size; sorting; pagination; SEO-friendly slugs
- **Affidated (property search)** — search by plot size chips (3–16 marla, 1–2 kanal) + residential/commercial category, purpose, city, budget and sort; hero text is admin-editable
- **Allocation** — plot allocation & allotment process page (admin-editable bilingual content)
- **Transfer Files** — property transfer process page (admin-editable bilingual content)
- **Latest Updates cards** — the Affidated, Allocation and Transfer pages each show an admin-managed grid of bilingual content cards (title, optional label tag, optional image, publish flag) between the page prose and the rate list
- **Prices** — daily-updated price list (area × residential/commercial × size) with category/area/size filters and a "last updated" date; content managed from the admin panel. The **same admin-managed rate list is embedded on the Affidated, Allocation and Transfer pages** (one shared partial — edit once in Admin → Price List, all four pages update)
- **Property detail** — image gallery, specs, features, view counter, related properties, inquiry form
- **About / Team** — story, mission & values, values grid, team members
- **Blog** — category filter, search, article pages (bilingual content)
- **Contact** — contact form (stored as inquiries) + office info cards
- **Privacy policy** page, custom 404/error pages
- **Language toggle** (EN ⇄ اردو) that preserves the current URL and query string; Urdu uses `dir="rtl"` + Noto Nastaliq Urdu typography

### Admin panel (`/admin`)
- Secure login (bcrypt passwords, session regeneration on login)
- Dashboard with stats, recent inquiries and recent properties
- **Properties CRUD** — bilingual titles/descriptions, price, city, area, size, beds/baths, status, featured flag, multi-image upload with primary-image selection
- **Blog CRUD** — bilingual posts, cover image, category, publish date, status
- **Inquiries** — read/unread, resolve/reopen, delete, mailto/tel shortcuts, sidebar unread badge
- **Team CRUD** — bilingual names/roles, photo upload, sort order
- **Affidavit / Allocation / Transfer Files** — three separate section screens, each with the bilingual page intro editor (title + body) plus an **entries** table: add / edit / publish / delete content cards with optional images (live immediately, no redeploy)
- **Price List** — add/edit/delete daily rates (area, residential/commercial, size, price); the public page shows the last-updated date automatically
- **Settings** — company info, contact info, hero text, about text, social links, logo upload (all bilingual)
- **Change password** with current-password verification
- Responsive layout (collapsible sidebar on mobile)

---

## Quick start

```bash
# 1. Install dependencies
npm install

# 2. Create the local SQLite DB + demo content
npm run setup          # = npm run migrate && npm run seed

# 3. Start the server
npm start              # or: npm run dev (auto-restart on changes)
```

Then open:

| URL | Description |
|---|---|
| http://localhost:3000 | Public site (English) |
| http://localhost:3000/?lang=ur | Public site (Urdu) |
| http://localhost:3000/admin | Admin panel |

**Default admin credentials:** `admin` / `GreenEarth@2026`
*(change it at `/admin/password` after first login)*

> The server also **auto-runs migrations and seeds** on first boot if the database is empty, so `npm start` alone works too.

---

## Project structure

```
├── server.js              # App entry: middleware, bootstrap, error handling
├── knexfile.js            # Knex config — picks MySQL (RDS) or SQLite automatically
├── .env / .env.example    # Environment configuration
├── db/
│   ├── migrations/        # 001_init.js — all tables (portable across MySQL & SQLite)
│   └── seeds/             # 01_demo_data.js — demo content + generated SVG artwork
├── lib/
│   ├── db.js              # Knex instance + helpers
│   ├── auth.js            # bcrypt + requireAdmin / redirectIfAuthed
│   └── i18n.js            # t() / tr() / langUrl() / money() (Lakh–Crore) / fmtDate()
├── locales/
│   ├── en.json            # All UI strings (English)
│   └── ur.json            # All UI strings (Urdu)
├── routes/
│   ├── public.js          # Home, properties, about, blog, contact, privacy
│   └── admin.js           # Auth + all admin CRUD + image uploads
├── views/
│   ├── partials/          # head, header, footer, property-card, pagination
│   ├── *.ejs              # Public pages
│   └── admin/             # Admin pages + partials/shell-*.ejs layout
├── public/
│   ├── css/style.css      # Public design system (RTL-aware, responsive)
│   ├── css/admin.css      # Admin panel styles
│   ├── js/main.js         # Nav, tabs, counters, gallery, reveal, back-to-top
│   ├── js/admin.js        # Sidebar, confirm dialogs, flash auto-hide
│   ├── images/            # Logo, favicon, hero artwork, placeholders
│   └── uploads/           # User-uploaded images (git-ignored)
└── docs/
    └── AWS_RDS_SETUP.md   # Step-by-step Amazon RDS guide
```

---

## Design theme (eco-luxury)

| Token | Hex | Use |
|---|---|---|
| Deep Forest | `#0A2E1F` | Footer, dark sections, headings |
| Brand Green | `#146A4C` | Primary buttons, links |
| Living Green | `#1A8A61` / `#3FBF87` | Accents, gradients |
| Heritage Gold | `#C9A227` | Highlights, CTAs, badges |
| Ivory | `#F6F7F4` | Page background |
| Ink | `#14201A` | Body text |

Fonts: **Fraunces** (display) · **Inter** (body) · **Noto Nastaliq Urdu** (Urdu)

---

## Configuration (`.env`)

```env
PORT=3000
NODE_ENV=development
SESSION_SECRET=change-me-to-a-long-random-string

# Leave DB_HOST empty  → local SQLite (data/green_earth.sqlite)
DB_HOST=
DB_PORT=3306
DB_USER=
DB_PASSWORD=
DB_NAME=green_earth
```

Switching `DB_HOST` from empty to your RDS endpoint is the **only** change needed to move to MySQL — migrations and seeds are identical on both backends. See **[docs/AWS_RDS_SETUP.md](docs/AWS_RDS_SETUP.md)**.

---

## Deployment (Vercel)

**Live:** https://green-earth-associates.vercel.app
**Repo:** https://github.com/Aonrafay/green-earth-associates

### How it works on Vercel

- `api/index.js` re-exports the Express app; `vercel.json` routes all traffic to it.
- Sessions use `cookie-session` (signed cookie, stateless) instead of `express-session`.
- **Database (temporary):** SQLite in the function's writable `/tmp` — no external DB needed.
  Every cold start re-runs migrations + seed, so the site always shows demo content.
  Admin edits/inquiries do **not** survive cold starts — this is intentional and temporary.
- **Image uploads:** go to **Amazon S3** when `AWS_S3_BUCKET` + `AWS_ACCESS_KEY_ID`/`AWS_SECRET_ACCESS_KEY`
  are set (preferred — stays inside your AWS account/credits), otherwise to Vercel Blob when
  `BLOB_READ_WRITE_TOKEN` is set. Without either, uploads are disabled with a friendly message.
  Seed SVG artwork ships in the repo.
- Static files in `public/` are served by Vercel's CDN before the function runs.

### Deploying changes

```bash
git add -A
git commit -m "..."
git push            # then either:
vercel deploy --prod        # CLI deploy (used so far)
# or connect the GitHub repo in the Vercel dashboard for auto-deploys
```

### Moving to a real database (AWS RDS MySQL)

Set these env vars in the Vercel dashboard → *Settings → Environment Variables*, then redeploy:

```env
DB_HOST=<your-rds-endpoint>
DB_PORT=3306
DB_USER=...
DB_PASSWORD=...
DB_NAME=green_earth
DB_SSL=1            # required: RDS instance enforces TLS (require_secure_transport)
```

With `DB_HOST` set, the app switches to MySQL automatically and runs migrations + seed
on first boot (creates all tables and demo content). No code changes required.
See **[docs/AWS_RDS_SETUP.md](docs/AWS_RDS_SETUP.md)** for RDS setup steps.

---

## Database

Tables: `admins`, `settings`, `properties`, `property_images`, `posts`, `inquiries`, `team_members`, `pages`, `page_entries`, `prices` (+ Knex's `knex_migrations`).

```bash
npm run migrate   # apply migrations
npm run seed      # demo content (idempotent-ish: clears + reseeds)
npm run setup     # migrate + seed
```

The seed also **generates offline SVG artwork** for properties, posts and avatars into `public/uploads/`, so the site looks complete without any external image service.

---

## Testing notes

- Public pages, EN/UR toggle, filters, pagination and 404s verified
- Admin login/logout, all CRUD screens, image-free create/edit/delete, inquiry workflow, settings save and password-change guards verified
- Uploads: jpg/png/webp/gif/svg up to 5 MB, stored in `public/uploads/`

---

## Tech stack

- **express** + **ejs** — server & templates
- **knex** — migrations/query layer (mysql2 & better-sqlite3 drivers)
- **express-session** — admin sessions
- **bcryptjs** — password hashing
- **multer** — image uploads

## License

MIT
