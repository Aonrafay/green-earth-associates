# Amazon RDS (MySQL) Setup Guide

This guide takes you from zero to a working **Amazon RDS MySQL** instance that this website connects to over the internet — even while developing locally on your own machine.

> **Cost note:** Everything below uses the **AWS Free Tier** (`db.t3.micro`, 20 GB gp2 storage) which is free for 12 months for new AWS accounts. At the end of the free tier, a small instance like this costs roughly **$12–15/month** — always shut it down when you're not using it.

---

## What you'll do

1. Create an RDS MySQL instance
2. Allow your IP through its security group
3. Fill in `.env` and switch the app from SQLite to MySQL
4. Run migrations + seeds against RDS
5. (Optional) connect GUI tools like MySQL Workbench / DBeaver

---

## Step 1 — Create the RDS instance

1. Sign in to the **AWS Console** → search for **RDS** → **Databases** → **Create database**.
2. Choose these options:

   | Setting | Value |
   |---|---|
   | Engine type | **MySQL** |
   | Version | 8.0.x (latest default) |
   | Template | **Free tier** (if available on your account) |
   | DB instance identifier | `green-earth-db` (any unique name) |
   | Master username | `admin` (or your choice) |
   | Master password | Choose a strong password and **save it** — you'll need it in `.env` |
   | Instance class | `db.t3.micro` (free tier) / `db.t4g.micro` |
   | Storage | 20 GiB, gp2, **do not enable storage autoscaling** (avoids surprise costs) |
   | Connectivity | **Do not connect to an EC2 instance** → **Connect to a compute resource: None** |
   | VPC | Default VPC |
   | Public access | **Yes** ← required for connecting from your laptop |
   | VPC security group | Create new (default name `default` is fine) |
   | Initial database name | `green_earth` ← must match `DB_NAME` |
   | Backup | Optional: turn off automated backups for a dev instance (saves cost; you lose point-in-time restore) |

3. **Create database** and wait ~5–10 minutes until status is **Available**.

4. Copy the **endpoint** (it looks like):
   ```
   green-earth-db.abc123xyz.us-east-1.rds.amazonaws.com
   ```
   This is your `DB_HOST`.

---

## Step 2 — Whitelist your IP (security group)

RDS rejects connections by default. Since you're developing over the internet, your public IP must be allowed:

1. RDS → **Databases** → your instance → **Connectivity & security** tab.
2. Click the **VPC security group** link (e.g. `default` / `sg-xxxx`).
3. **Inbound rules** → **Edit inbound rules** → **Add rule**:

   | Type | Port | Source |
   |---|---|---|
   | **MYSQL/Aurora** | 3306 | **My IP** (click the "My IP" button — it fills in your current public IP) |

4. **Save rules**.

> ⚠️ Home IPs change! If the connection suddenly fails after a few days, your IP likely changed — re-check the rule. For a permanent setup, use "My IP" again or temporarily allow `0.0.0.0/0` (**not recommended** for production).

### Finding your IP manually (Windows)
```powershell
(Invoke-WebRequest -Uri "https://api.ipify.org").Content
```

---

## Step 3 — Point the app at RDS (`.env`)

Edit `.env` in the project root:

```env
PORT=3000
NODE_ENV=development
SESSION_SECRET=a-long-random-string-you-generate

DB_HOST=green-earth-db.abc123xyz.us-east-1.rds.amazonaws.com
DB_PORT=3306
DB_USER=admin
DB_PASSWORD=your-rds-master-password
DB_NAME=green_earth
```

**That's the only switch.** `knexfile.js` automatically:

- uses **MySQL (mysql2)** when `DB_HOST` is set, or
- uses **local SQLite** (`data/green_earth.sqlite`) when `DB_HOST` is empty.

Generate a strong session secret:
```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

---

## Step 4 — Migrate & seed against RDS

```powershell
# Apply the schema to RDS
npm run migrate

# Load demo content (properties, posts, team, admin user, SVG artwork)
npm run seed

# Start the app
npm start
```

On first boot the server also auto-runs migrations/seeds if the admin table is empty.

Log in at `http://localhost:3000/admin` with `admin` / `GreenEarth@2026` and **change the password immediately**.

---

## Step 5 (optional) — GUI database tools

| Tool | Connection settings |
|---|---|
| **MySQL Workbench** | MySQL Connection → Host: your endpoint, Port: 3306, Username: `admin`, Password: your master password |
| **DBeaver** (free) | New Connection → MySQL → same values |
| **TablePlus / Sequel Ace** | Same values |

---

## Troubleshooting

| Symptom | Cause / fix |
|---|---|
| `ER_ACCESS_DENIED_ERROR` | Wrong `DB_USER` / `DB_PASSWORD` in `.env` |
| `ETIMEDOUT` / connection timed out | Security group doesn't allow your current IP (Step 2), or `Public access` was set to **No** |
| `ER_BAD_DB_ERROR: Unknown database` | `DB_NAME` doesn't match the **Initial database name** you chose in Step 1 (or run a manual `CREATE DATABASE green_earth`) |
| `getaddrinfo ENOTFOUND` | Typo in `DB_HOST`, or instance is stopped/deleted |
| `mysql2`/`knex` errors about charset | Ensure the DB uses `utf8mb4` (RDS default for MySQL 8) |
| App still uses SQLite | `DB_HOST` empty or `.env` not loaded — check the startup banner: it prints which DB is in use |

**Startup banner tells you which backend is active:**
```
DB : Amazon RDS MySQL (green_earth @ green-earth-db...rds.amazonaws.com)
   - or -
DB    : local SQLite (data/green_earth.sqlite)
```

---

## Going to production (notes)

- **Don't** keep `0.0.0.0/0` open on port 3306 long-term. Prefer:
  - a bastion/SSH tunnel, or
  - running the app on an EC2 instance inside the same VPC (then connect via private DNS and set Public access = **No**).
- Set `NODE_ENV=production` in `.env` (enables view caching, stricter cookies).
- Put the app behind **HTTPS** (ALB or a reverse proxy such as Nginx + Let's Encrypt).
- Enable RDS automated backups and take a snapshot before big changes.
- Rotate `SESSION_SECRET` and the admin password; remove the seeded demo data you don't need.

## Cleanup (avoid charges)

When you're done developing:

1. RDS → Databases → select instance → **Actions → Delete** (or **Stop** for a temporary pause — stopped instances still charge for storage).
2. Delete the security group rule if your IP is no longer needed.

Storage (`gp2` 20 GB) and any running instance are billed — deleting the instance stops almost all charges.
