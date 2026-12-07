# Hostinger Deployment Guide for Rejoy Solar ERP

This guide provides step-by-step instructions to deploy the Rejoy Solar ERP application on **Hostinger** (Shared Hosting or Cloud/VPS Node.js) with authoritative MySQL database persistence and secure Administrator Registration.

---

## 1. Architecture Overview

When deploying to Hostinger Apache / LiteSpeed:
- A universal `.htaccess` configuration supports **Node.js reverse-proxy** (`mod_proxy` to `http://127.0.0.1:3000/api/`) OR the native **PHP API Gateway** (`api/index.php`) for shared hosting environments.
- Both gateways connect exclusively via server-side environment variables to your production MySQL database, execute bcrypt password hashing, enforce session authentication and RBAC, and return strict JSON responses (400, 401, 403, 404, 409, 500, 503).

---

## 2. Quick Deployment Steps (Hostinger hPanel)

### Step 1: Run the Production Build
In the project directory, run:
```bash
npm run build
```
This generates the optimized `dist/` directory containing:
```
dist/
├── index.html           <-- Single Page Application HTML entry point
├── .htaccess            <-- Pre-configured Apache reverse-proxy and API gateway rules
├── assets/              <-- Optimized JS, CSS, and vendor bundles
├── api/
│   ├── index.php        <-- Server-side PHP API Gateway (MySQL, bcrypt, auth, CRUD)
│   ├── accounting.php   <-- Server-side Accounting API module
│   ├── schema.sql       <-- Complete MySQL database schema
│   └── solar_mysql_dump.sql
└── server.cjs           <-- Compiled Node.js backend server (for Node.js hosting)
```

### Step 2: Upload Files to Hostinger `public_html`
1. Log in to **Hostinger hPanel** → **Websites** → **File Manager**.
2. Open the **`public_html`** directory (or your target subdomain directory).
3. Upload all files and folders **from inside the `dist/` directory** directly into `public_html/`:
   * `index.html`
   * `.htaccess` (ensure hidden files are shown)
   * `assets/` folder
   * `api/` folder (including `api/index.php` and `api/accounting.php`)
   * `server.cjs` (if running Node.js)

### Step 3: Configure Server-Side `.env` Credentials in `public_html`
In Hostinger File Manager, create or edit `.env` in `public_html/.env` (or configure Environment Variables in Node.js hosting settings):
```ini
DB_HOST=127.0.0.1
DB_PORT=3306
DB_NAME=<YOUR_MYSQL_DATABASE_NAME>
DB_USER=<YOUR_MYSQL_USERNAME>
DB_PASS=<YOUR_STRONG_MYSQL_PASSWORD>
SESSION_SECRET=<GENERATE_64_CHAR_HEX_SECRET>
EMAIL_ENCRYPTION_KEY=<GENERATE_64_CHAR_HEX_KEY>
ALLOWED_ORIGINS=https://your-production-domain.com
```
*(Protected automatically: `.htaccess` blocks public HTTP access to `.env`. Never commit real credentials or secrets to source control.)*

---

## 3. Deployment Modes

### Mode A: Hostinger Shared Hosting (Standard Apache + PHP + MySQL)
* Zero Node.js process dependency.
* Apache uses `.htaccess` to route `/api/*` requests directly to `public_html/api/index.php`.
* Native PHP connects to your configured MySQL database via PDO using `.env` variables.

### Mode B: Hostinger Node.js Application / VPS
* In Hostinger hPanel → **Node.js**:
  - Application Root: `/home/<user>/domains/<domain>/public_html`
  - Application Startup Command: `npm start` (runs `node dist/server.cjs`) or Startup File: `dist/server.cjs`
  - Node.js Version: 20.x or 22.x
* `.htaccess` automatically reverse-proxies `/api/(.*)` requests to `http://127.0.0.1:3000/api/$1`.

---

## 4. Verification & Testing

1. **Health Check**:
   ```bash
   curl -i https://your-domain.com/api/health
   # Returns HTTP 200 {"status":"ONLINE", ...}
   ```

2. **Database Connectivity (Authenticated Admin Only)**:
   ```bash
   # Sign in first to capture session cookie, then query /api/db/status
   curl -i -b cookies.txt https://your-domain.com/api/db/status
   ```

3. **Initial Admin Setup & Login**:
   - On a fresh database, navigate to `/login` or submit `POST /api/auth/register` with a strong password to create the initial Super Admin account.
   - Public registration automatically closes once an administrator exists.
