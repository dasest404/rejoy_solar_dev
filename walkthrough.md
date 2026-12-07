# Security Summary

**Reviewed Areas**: Node.js API & server (`server/`), PHP API gateway (`public/api/`), Apache/LiteSpeed routing (`public/.htaccess`), frontend bundle & views (`src/`, `dist/assets/`), deployment scripts & build (`package.json`, `dist/server.cjs`)
**Issues Resolved / Safeguards Hardened**: 9 code & configuration findings (`Fixed` locally) + 1 external deployment action (`Needs Follow-Up`)

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Hardcoded Password Hash Fallback | `server/mysqlDatabase.ts` | 3565 | CSV project import assigned a static hardcoded bcrypt hash when auto-creating customer credentials. | High | Fixed | Replaced the static hash with an empty credential (`password: ''`) so accounts must go through explicit credential provisioning/reset. |
| Static Email Encryption Fallback Secret | `public/api/index.php` | 14415 | Email KMS encryption fell back to a hardcoded string (`rejoy-solar-epc-erp-email-kms-2026`) when env keys were omitted. | High | Fixed | Removed the static secret fallback; `deriveEmailEncryptionKeyPhp()` now fails closed with an exception if both `EMAIL_ENCRYPTION_KEY` and `SESSION_SECRET` are missing. |
| Disabled Account & Revoked Session Bypass | `server/services/authService.ts`, `server/serverApp.ts`, `server/routes/apiRouter.ts`, `server/mysqlDatabase.ts` | `authService.ts:599`, `serverApp.ts:251`, `apiRouter.ts:133`, `mysqlDatabase.ts:14156` | If MySQL session validation failed or an account was marked `DISABLED`/`INACTIVE`/`TERMINATED`/`SUSPENDED` only in one auth/user table, stateless JWT fallback could still authenticate requests. | High | Fixed | `validateSession()` now returns structured failure reasons (`DISABLED`, `EXPIRED`, `NOT_FOUND`); callers fail closed without JWT fallback on `DISABLED`/`EXPIRED`, and `findUserByIdOrEmail()` checks combined disabled statuses across `solar_employee`, `solar_users`, `solar_auth_credentials`, and `solar_customers`. |
| Employee Document Cross-Staff Access | `server/serverApp.ts`, `server/routes/apiRouter.ts`, `public/api/index.php` | `serverApp.ts:324`, `apiRouter.ts:2147`, `index.php:10089` | Any authenticated non-customer staff account could fetch another employee's private HR documents under `/uploads/employees/:id/documents/*`. | High | Fixed | Restricted `documents` category downloads across both Node.js and PHP upload handlers to `Admin`, `Super Admin`, `HR Manager`, or the matching employee owner (`id`/`userId`/`employeeId`). |
| Customer Cross-Tenant Data & Unauthenticated Routes | `public/api/index.php`, `server/routes/apiRouter.ts` | `index.php:1886`, `index.php:11996`, `apiRouter.ts:389` | Several PHP endpoints (`/quotations`, `/products`, `/vendors`, `/attendance`, `/payslips`, `/holidays`, `/expenses`, `/projects`, `/payments`, `/boms`, `/purchase-orders`, `/sales-invoices`, `/presence/offline`) and PHP `/bootstrap` lacked authentication, role checks, or Customer tenant scoping; `/bootstrap` also exposed attendance/payslips to Customer accounts. | High | Fixed | Added mandatory auth and role checks plus `getCustomerScopeContextPhp()` / `recordMatchesCustomerScopePhp()` tenant filtering in PHP, aligned Node/PHP `/bootstrap` to return empty operational HR/vendor arrays for Customers, and enforced self-only payslip filtering for non-Admin/HR/Accountant staff. |
| Apache `/uploads/*` Auth Bypass & Sensitive File Exposure | `public/.htaccess` | 17, 85 | Physical `-f`/`-d` rules ran before upload rewrites, allowing direct unauthenticated downloads of stored files; `.sql`, `.log`, `.bak`, `.env`, and similar files lacked explicit deny rules. | High | Fixed | Moved the `RewriteRule ^uploads/(.*)$ api/index.php [QSA,L]` rule ahead of `-f`/`-d` static file serving, and added `<FilesMatch>` deny rules for dotfiles and `.sql`, `.log`, `.bak`, `.old`, `.ini`, `.sh`, `.md`, `.ts`, `.cjs`, and `.json.bak` files. |
| Production Node Static Exposure of `dist/api/*` & `server.cjs` | `server/serverApp.ts`, `package.json` | `serverApp.ts:1380`, `serverApp.ts:1399`, `package.json:9` | `express.static(distPath)` could expose copied `dist/api/*.sql`, `dist/api/*.php`, `server.cjs`, or `.map` files in Node production mode, and `npm start` targeted uncompiled `server.ts`. | Medium | Fixed | Added a pre-static guard returning HTTP `404` for `/api*`, `/server.*`, dotfiles, and sensitive extensions (`.sql`, `.php`, `.cjs`, `.map`, `.ts`, `.md`, `.bak`, `.log`, `.env`, `.ini`, `.sh`), prioritized compiled `dist/` resolution, and updated `"start"` to `"node dist/server.cjs"`. |
| PHP Upload Root Placement | `public/api/index.php` | 1676 | Uploaded files were saved directly under webroot `public/uploads` before checking non-webroot directories. | Medium | Fixed | Prioritized non-webroot storage (`dirname(__DIR__, 2) . '/rejoy_uploads'`) ahead of `public/uploads` while keeping backward-compatible reads and hardened `.htaccess` fallback rules. |
| Production Credential Rotation & Hostinger Deploy | Hostinger Production Environment | N/A | Updated code must be deployed to Hostinger and any historically exposed MySQL/SMTP/session secrets must be rotated outside this workspace. | High | Needs Follow-Up | Deploy the rebuilt `dist/`, `public/api/index.php`, and `public/.htaccess`, rotate production `DB_PASS` / `SESSION_SECRET` / `EMAIL_ENCRYPTION_KEY` in Hostinger env config, and run `php -l public/api/index.php` on Hostinger (PHP binary is not installed in this container). |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Dependency Security | `package.json`, `bun.lock` | `bun audit` checked 475 packages and reported 0 vulnerabilities. |
| Database Config Fail-Closed | `server/mysqlDatabase.ts` | Fails securely (`HTTP 503`) when `DB_HOST`, `DB_USER`, `DB_NAME`, or `DB_PASS` environment variables are missing, with no hardcoded or mock DB fallback. |
| Frontend Bundle Secret Hygiene | `dist/assets/` | Built production JS/CSS chunks contain zero hardcoded DB passwords, bcrypt hashes, or KMS fallback strings. |
| Production HTTP Auth & Static Guards | `server/serverApp.ts`, `server/routes/apiRouter.ts` | Verified live Express HTTP PoC checks across health, unauthenticated `401`, customer RBAC `403`, cross-tenant isolation, staff document/payslip scoping, disabled/expired token rejection, path traversal `400`, and production `404` blocking for `dist/api/*.sql`, `dist/api/*.php`, and `server.cjs*`. |

---

## PoC Verification

### 1. Disabled Account & Revoked Session Enforcement

#### Summary
| Field | Value |
|---|---|
| Issue Type | Broken Authentication / Session Revocation Bypass |
| Impact | High |
| Affected File | `server/services/authService.ts:599`, `server/serverApp.ts:251`, `server/routes/apiRouter.ts:133` |
| Test Scenario | Send `Authorization: Bearer <valid-signed-jwt>` belonging to a disabled user (`status: 'DISABLED'`), inactive admin (`status: 'INACTIVE'`), or expired DB session (`reason: 'EXPIRED'`) to `/api/auth/me`, `/api/projects`, `/api/admin/create-user`, and `/uploads/projects/proj-1/stage/a.jpg`. |

#### How It Was Fixed
`validateSession()` reports explicit `DISABLED`, `EXPIRED`, or `NOT_FOUND` reasons, and all middleware (`resolveSessionUser`, `authenticateStaffSession`, `verifyAdminOrHrSession`, `authenticateSessionMiddleware`, `/api/auth/me`) immediately reject `DISABLED` and `EXPIRED` sessions without falling back to stateless JWT verification, while also checking `isAccountDisabled()` after any user lookup.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Requests arrive with signed JWTs whose `validateSession()` results return `reason: 'DISABLED'` or `'EXPIRED'`. | Token enters session middleware |
| 2 | `apiRouter.ts:143` / `serverApp.ts:261` inspect `val.reason` and `isAccountDisabled(user.status)` and abort before JWT fallback. | Fallback blocked |
| 3 | Observed HTTP responses: `/api/auth/me` returns `403` (disabled) / `401` (expired); `/api/projects`, `/uploads/...`, and `/api/admin/create-user` return `401`/`403`. | **Handled Safely** |

---

### 2. Customer Cross-Tenant IDOR & Staff HR Document Isolation

#### Summary
| Field | Value |
|---|---|
| Issue Type | Broken Access Control (Customer IDOR & Cross-Staff Document Exposure) |
| Impact | High |
| Affected File | `server/serverApp.ts:324`, `server/routes/apiRouter.ts:2147`, `public/api/index.php:10089`, `public/api/index.php:1886` |
| Test Scenario | Customer `cust-1` requests `/api/projects/proj-2` (owned by `cust-2`), `/api/vendors`, `/api/expenses`, `/api/payslips`, and `/api/bootstrap`; Staff `EMP-A` requests `/uploads/employees/EMP-B/documents/secret.pdf` and `/api/payslips`. |

#### How It Was Fixed
Customer requests are restricted from internal staff/vendor/HR endpoints with `403`, `/api/bootstrap` strips internal lists (`leads`, `employees`, `payslips`, `attendance`), project/quotation endpoints filter by linked `customerId` (`403` on cross-tenant access), and employee `/documents/*` downloads validate `Admin`/`Super Admin`/`HR Manager` or exact employee self-ownership.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `tok-cust-1` requests `/api/vendors`, `/api/expenses`, `/api/payslips`, `/api/projects/proj-2`, and `/api/bootstrap`. | Tenant/role guards evaluate actor |
| 2 | `tok-staff-a` (`EMP-A`) requests `EMP-B`'s private document at both `/api/uploads/...` and `/uploads/...` plus `/api/payslips`. | Document/payslip ownership check runs |
| 3 | Observed HTTP responses: Customer receives `403` on all restricted endpoints and `proj-2`, empty HR/lead arrays on `/api/bootstrap`, and only `proj-1`/`q-1`; `EMP-A` receives `403` on `EMP-B` documents and only `EMP-A` payslips (`200`). | **Handled Safely** |

---

### 3. Production Static File Exposure & Apache Upload Routing

#### Summary
| Field | Value |
|---|---|
| Issue Type | Sensitive File Exposure via Production Static Serving / Apache Rewrites |
| Impact | High |
| Affected File | `server/serverApp.ts:1399`, `public/.htaccess:17`, `public/.htaccess:85` |
| Test Scenario | In `NODE_ENV=production` serving compiled `/app/applet/dist`, request `GET /api/schema.sql`, `GET /api/solar_mysql_dump.sql`, `GET /api/index.php`, `GET /server.cjs`, `GET /server.cjs.map`, `GET /.env`, `GET /walkthrough.md`, and traversal `/uploads/employees/..%2f..%2fpackage.json`. |

#### How It Was Fixed
Added a pre-static Express middleware in `server/serverApp.ts` blocking sensitive paths and extensions with `404` before `express.static(distPath)` runs, reordered `public/.htaccess` so `/uploads/*` always routes through `api/index.php` before `-f` checks, and added Apache `<FilesMatch>` deny rules for `.sql`, `.log`, `.bak`, dotfiles, and build artifacts.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Unauthenticated `GET` requests hit the production Express app serving `/app/applet/dist`. | Enters production static guard middleware |
| 2 | Middleware at `serverApp.ts:1399` matches `/api/*`, `/server.*`, dotfiles, and `.sql`/`.php`/`.cjs`/`.map`/`.md` extensions. | Blocked before `express.static()` |
| 3 | Observed HTTP responses: all 7 sensitive static paths returned `404`, traversal returned `400`, and `GET /` returned `200` HTML. | **Handled Safely** |

#### Conclusion
**Verification Summary** — `npx tsc --noEmit`, `npm run build`, `bun audit` (0 vulnerabilities / 475 packages), `dist/assets/` secret grep (clean), `npx tsx scripts/verifyBomTaxInvoiceMapping.ts` (passed), and all 10 runtime Express HTTP + PHP/`.htaccess` static security PoC check groups passed. `scripts/verifyUnitConversions.ts` passed Steps 1–4 and failed closed at Step 5 (`DbConnectionError` HTTP 503 contract) because workspace DB environment variables are intentionally unset. Live Hostinger PHP syntax check (`php -l`) and credential rotation/deployment remain marked `Needs Follow-Up`.
