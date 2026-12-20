# Sakthimurugan Medical Agency — Medicine Wholesale Supply & Delivery Website

A full-stack B2B wholesale portal for **Sakthimurugan Medical Agency, Erode** (Tamil Nadu), built from the requirements in `MedicalWholesalePBLRecord.pdf`.

Registered pharmacies and licensed medical shops can register a business account, get approved by the agency, order medicines at wholesale rates (before 12% GST), receive a printable GST tax invoice, track every dispatch milestone, and reorder from their order history. The agency side is a **Control hub** for client approvals, order lifecycle and dispatch, medicine inventory and service areas / PIN codes.

---

## 1. Feature overview

### Public / storefront
| Area | Route | What it does |
| --- | --- | --- |
| Home | `/` | Wholesale positioning, live stats from the API (formulations in stock, active districts, delivery PIN codes, GST rate), **Dispatch ledger** built from live service-area data, how ordering works, in-stock formulations, service regions & PIN codes, business credentials and contact details. |
| Catalogue | `/catalog` | Live search, filters (in stock, therapeutic category, dosage form, manufacturer), sorting (most stocked, name, rate low→high / high→low), result count and active-filter chips. All state is kept in the URL so views can be bookmarked/shared. |
| Medicine detail | `/catalog/:id` | Composition, manufacturer, category, pack size, batch, description, wholesale rate vs. MRP, margin, landed price incl. GST, quantity stepper with a live line total, add-to-cart and delivery PIN code check. |
| PIN code check | modal (header + medicine detail) | Checks any 6-digit PIN code against active service areas and lists active PIN codes by district. |
| Track an order | `/track`, `/track/:reference` | Public order tracking with a **real** dispatch timeline (only statuses actually recorded by the desk; future steps are marked “not recorded”) and delivery / summary panels. Reference input is case-insensitive. |

### Client (approved business accounts)
| Area | Route | What it does |
| --- | --- | --- |
| B2B registration | `/register` | Business details (name, contact, phone, email, GSTIN, drug licence, district, delivery PIN code, address) with inline validation. New accounts are `pending` until an admin approves them. |
| Login | `/login` | JWT sign-in; pending, rejected and wrong credentials get clear messages. |
| Cart & checkout | `/cart` | Persistent cart (per device), stock/rate re-validation when the cart opens, quantity steppers bounded by live stock, delivery details prefilled from the client profile, PIN code verification, order placement with server-side validation and error mapping. |
| Order confirmation / GST invoice | `/orders/confirmation/:reference` | Printable tax invoice (agency details, drug licence, invoice number, billed-to with GSTIN and drug licence, line items with rate, GST%, amount, subtotal, GST, net value) plus delivery summary and a mini dispatch timeline. `Print GST invoice` uses the browser print dialog with dedicated print CSS. |
| Order history | `/orders` | Every order placed by the signed-in client with status filter tabs, counts, totals, links to the invoice and tracking page. |
| Order tracking | `/track/:reference` | Same public timeline, with a link back to the invoice. |

### Operations — Control hub (`/admin`)
| Tab | Who sees it | What it does |
| --- | --- | --- |
| Overview | Admin, Staff | Live metrics (pending approvals, total orders, catalogue size, low-stock count, booked value excl. GST), orders by status, recent orders (click-through to the order), low-stock watch with stock update. |
| Client approvals | Admin | Review pending B2B applications (full business file), **approve** or **reject** with inline confirmation; filter pending / approved / rejected / all. |
| Wholesale orders | Admin, Staff | Search and filter orders, open an order to see the full item table, delivery details, recorded dispatch info and status timeline. Lifecycle actions: **Confirm** (deducts stock) → **Processing** → **Dispatch** (requires delivery person + phone, optional vehicle) → **Delivered**; **Cancel** (from Pending / Confirmed / Processing, restores stock if it was deducted). `?order=<id>` deep-links to and expands an order. |
| Medicine inventory | Admin, Staff | Catalogue table with stock state, margin, stock value, filters (all / low stock / out of stock), search, **Add / Edit** modal (validated fields), delete with confirmation. `?stock=low` lands pre-filtered. |
| Service areas & PIN codes | Admin | Add / edit / pause / activate districts, add PIN codes, enable / disable or remove individual PIN codes. Changes immediately affect the public coverage sections, PIN code checker and checkout validation. |
| Clients directory | Admin | Every registered business with GSTIN, drug licence, district, PIN code, phone and status; search and status tabs. |

Cross-cutting UI: responsive layout, keyboard-accessible modal dialogs (focus trap / Esc / scroll lock), status toasts, light/dark theme toggle persisted in `localStorage`, accessible labels and live regions, semantic colours only for stock / status / errors.

---

## 2. Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 18, Vite 6, React Router 6, Tailwind CSS 3, axios, lucide-react |
| Backend | Node.js (ES modules), Express 4, Mongoose 8, JWT (`jsonwebtoken`), `bcryptjs`, `helmet`, `cors`, `morgan`, `dotenv` |
| Database | MongoDB (set `MONGODB_URI`) — **or** an opt-in in-memory MongoDB (`mongodb-memory-server`, `ALLOW_DEMO=true`) for local demo use |

---

## 3. Project structure

```
.
├── MedicalWholesalePBLRecord.pdf    # Original project requirements
├── README.md
├── server/                          # Express REST API
│   ├── .env.example
│   ├── package.json
│   └── src/
│       ├── index.js                 # App bootstrap, middleware, error handler
│       ├── config/db.js             # MongoDB or in-memory MongoDB connection
│       ├── middleware/auth.js       # JWT protect + role authorize
│       ├── middleware/rateLimit.js  # MongoDB-backed limiter (shared by all API processes)
│       ├── models/                  # User, Medicine, ServiceArea, Order, RateLimit
│       ├── routes/                  # auth, medicines, service-areas, orders, admin
│       ├── seed.js                  # Demo seed (in-memory demo only) + admin/staff bootstrap
│       ├── createAdmin.js           # `npm run create-admin` for a real MongoDB
│       ├── createStaff.js           # `npm run create-staff` for a real MongoDB
│       ├── seedData.js              # `npm run seed-data` — catalogue only, safe on live data
│       └── utils.js
│   └── test/                        # `npm test` — orders.test.js (totals, stock, races) + auth.test.js (login, limits) + seed.test.js (catalogue seed)
└── client/                          # React + Vite SPA
    ├── index.html
    ├── tailwind.config.js
    ├── vite.config.js               # Dev server on :5173, proxies /api → :5000
    └── src/
        ├── api/client.js            # axios instance, token header, 401 handling
        ├── context/                 # Theme, Auth, Cart providers
        ├── lib/format.js            # INR, dates, status/stock metadata, helpers
        ├── components/              # Header, Footer, TopBar, Modal, Timeline, MedicineCard, …
        └── pages/
            ├── Home, Catalog, MedicineDetail, Cart, OrderConfirmation,
            │   TrackOrder, OrderHistory, Login, Register, NotFound
            └── admin/               # AdminDashboard + Overview, Approvals,
                                      AdminOrders, Inventory, Areas, Clients tabs
```

---

## 4. Getting started

### Prerequisites
- **Node.js 18+** (Node 20+ recommended) and npm.
- A MongoDB connection string (MongoDB Atlas or a local `mongod`) for persistent, real data.
- If `MONGODB_URI` is left empty, the server **refuses to start** unless you explicitly opt into the temporary in-memory demo database with `ALLOW_DEMO=true` (blocked when `NODE_ENV=production`).

### 1) Backend (API on `http://localhost:5000`)
```bash
cd server
npm install
cp .env.example .env      # then edit .env with your MongoDB URI and admin credentials
npm start                 # or: npm run dev  (node --watch)
```

**With `MONGODB_URI` set (real database):**
- The API connects to your MongoDB database and inserts **no demo data** — no sample users, orders, medicines or service areas.
- On first start, if the database has no admin account, one administrator is created from `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` and optional `ADMIN_PHONE` in `server/.env`. If those are missing, the server still starts and logs how to create the admin.
- On first start, if the database has no staff account, one staff (wholesale desk) account is created from `STAFF_EMAIL`, `STAFF_PASSWORD`, `STAFF_NAME` and optional `STAFF_PHONE`. If those are missing, the server still starts and logs how to create it. **Without this a real database has no staff login** — the demo staff account exists only in the in-memory demo seed.
- Sign in as that administrator, then build the real data from the Control hub: **Service areas & PIN codes**, **Medicine inventory**, and approvals as real businesses register.
- You can also run `npm run create-admin` to create the initial admin, and `npm run create-staff` to create the initial staff account, from the same environment variables.
- To populate the empty catalogue (medicines + service areas — **no users, no orders**), run `npm run seed-data`. It only inserts records that do not already exist, so it is safe to run against a live database and will not duplicate anything you created by hand.
- Run `npm test` to execute the automated checks for GST totals, stock deduction/restore, simultaneous status updates, password rules and login/registration rate limits.

**Without `MONGODB_URI` (opt-in local demo only):**
- Set `ALLOW_DEMO=true` in `server/.env` to start a local demo MongoDB seeded with demo data on first start. It is ignored when `NODE_ENV=production`.
- Add `DEMO_DB_PATH=.demo-data` to keep that database on disk (`server/.demo-data/`, git-ignored) so registered clients, orders and stock changes **survive backend restarts**. Leave it out to fall back to a throw-away database that is wiped on every stop (this is what `npm test` expects).
- Set `SEED_DEMO=false` together with `ADMIN_EMAIL` / `ADMIN_PASSWORD` to start the demo database empty with just one admin.

Environment variables (`server/.env`):

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `5000` | API port. |
| `MONGODB_URI` | *(empty)* | MongoDB connection string, e.g. `mongodb+srv://<user>:<password>@<cluster>.mongodb.net/sakthimurugan_wholesale`. **Set ⇒ real database, no demo data.** **Empty ⇒ server refuses to start** unless `ALLOW_DEMO=true`. |
| `ALLOW_DEMO` | *(empty)* | Set to `true` to allow the local demo database when `MONGODB_URI` is empty. Ignored when `NODE_ENV=production`. |
| `DEMO_DB_PATH` | *(empty)* | Folder the demo database is stored in (e.g. `.demo-data`), relative to `server/`. **Set ⇒ data persists across restarts. Empty ⇒ temporary database wiped on every stop.** |
| `ADMIN_NAME` | `Administrator` | Name of the initial admin account created when no admin exists. |
| `ADMIN_EMAIL` | *(empty)* | Email for the initial admin account (required to auto-create it). |
| `ADMIN_PASSWORD` | *(empty)* | Password for the initial admin account (minimum 8 characters). |
| `ADMIN_PHONE` | *(empty)* | Optional phone number for the initial admin account. |
| `STAFF_NAME` | `Dispatch Desk` | Name of the initial staff account created when no staff exists. |
| `STAFF_EMAIL` | *(empty)* | Email for the initial staff account (required to auto-create it). |
| `STAFF_PASSWORD` | *(empty)* | Password for the initial staff account (minimum 8 characters). |
| `STAFF_PHONE` | *(empty)* | Optional phone number for the initial staff account. |
| `SEED_DEMO` | `true` (in-memory demo only) | Set to `false` to skip demo data in the in-memory demo. Ignored when `MONGODB_URI` is set. |
| `JWT_SECRET` | random per process (in-memory demo only) | Secret used to sign JWTs (HS256, 7-day expiry). **Required when `MONGODB_URI` is set** — the server refuses to start if it is empty or the old placeholder value. In-memory demo mode generates a random secret each boot. Generate one with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. |
| `CLIENT_ORIGIN` | *(empty)* | Optional comma-separated list of frontend origins allowed by CORS. Leave empty when the frontend and API share one origin (or use the Vite proxy). |
| `TRUST_PROXY` | *(empty)* | Optional Express `trust proxy` value (e.g. `1`) when the API runs behind a reverse proxy, so rate limiting sees the real client IP. |

### 2) Frontend (Vite dev server on `http://localhost:5173`)
```bash
cd client
npm install
npm run dev
```
Open **http://localhost:5173** — Vite proxies `/api/*` to `http://localhost:5000`.

Production bundle: `npm run build` outputs `client/dist/` (serve it with any static host and route `/api` to the backend).

### Demo accounts (in-memory demo only — requires `ALLOW_DEMO=true`)

These accounts exist **only** when the temporary in-memory development database is used (`ALLOW_DEMO=true`, `MONGODB_URI` empty, not production). They are not created in a real MongoDB database, and the site UI does not list or prefill them.

| Role | Name | Email | Password | Notes |
| --- | --- | --- | --- | --- |
| Administrator | Sakthimurugan Admin | `admin@sakthimurugan.in` | `Admin@123` | Full access to every Control hub tab. |
| Staff (Wholesale desk) | Dispatch Desk | `staff@sakthimurugan.in` | `Staff@123` | Control hub: Overview, Wholesale orders, Medicine inventory. |
| Business client | Murugan Super Speciality Pharmacy (K. Murugan) | `client@muruganpharmacy.in` | `Client@123` | Approved; has 3 seeded orders (Delivered, Dispatched, Pending). |
| Business client (pending) | Erode Care Pharmacy (S. Priya) | `newclient@erodecare.in` | `Client@123` | Starts as **pending** so the approval flow can be demonstrated. |

These accounts appear only in the in-memory demo mode (`ALLOW_DEMO=true`); a real MongoDB database starts clean with only the administrator created from `ADMIN_EMAIL` / `ADMIN_PASSWORD` and the staff account created from `STAFF_EMAIL` / `STAFF_PASSWORD` (set them before first start, or run `npm run create-staff` later).

---

## 5. Roles & permissions

| Capability | Public | Client (approved) | Staff | Admin |
| --- | :---: | :---: | :---: | :---: |
| Browse catalogue, check PIN code, track order | ✓ | ✓ | ✓ | ✓ |
| Register a business | ✓ | — | — | — |
| Place / cancel own orders, view own history | — | ✓ | — | — |
| View Control hub overview, all orders | — | — | ✓ | ✓ |
| Update order status / dispatch details | — | — | ✓ | ✓ |
| Add / edit / delete medicines | — | — | ✓ | ✓ |
| Approve / reject client applications | — | — | — | ✓ |
| Manage service areas & PIN codes | — | — | — | ✓ |
| Clients directory | — | — | — | ✓ |

The API enforces these rules with `protect` (valid JWT, active account) and `authorize(...roles)` middleware — UI hiding is only a convenience.

---

## 6. Order lifecycle & stock rules

```
Pending ──► Confirmed ──► Processing ──► Dispatched ──► Delivered
   │            │             │
   └────────────┴─────────────┴──► Cancelled   (only from Pending, Confirmed or Processing)
```

- **Confirm** checks every line against live stock and deducts it once; if any line is short, confirmation is refused with the exact shortage. Cancelling a deducted order restores the stock.
- **Dispatch** requires a delivery person name and a 10–15 digit contact phone (vehicle is optional); they are stored on the order and shown to the client.
- **Cancel** is allowed from Pending, Confirmed or Processing; if stock had been deducted it is restored. Cancelled and Delivered orders are final. Clients may cancel their own Pending orders.
- Every transition appends to `statusHistory` (`status`, timestamp, optional note, role of the actor). The tracking timeline is rendered **only** from this recorded history — nothing is simulated or estimated.
- Each line stores a price snapshot (`name`, `salt`, `manufacturer`, `dosageForm`, `packSize`, `batchNumber`, `wholesaleRate`, `mrp`, `gstRate`, `quantity`, `lineTotal`) so invoices never change when catalogue prices change later.
- GST is computed per line at **12%**; `total = subtotal + GST`.
- Order references look like `SMA-YYYYMMDD-XXXXXXXXXX` (10 random letters/digits from a CSPRNG, ~50 bits of entropy, e.g. `SMA-20261220-7F3K9M2Q4X`) so public tracking references cannot be predicted or feasibly enumerated; invoice numbers like `INV-SMA-26-NNNNN`. Public tracking is also rate-limited per IP.
- Status changes are claimed atomically (only one request can move an order out of its current status) and stock is decremented with a stock-availability condition, so two staff sessions cannot double-deduct stock.

---

## 7. REST API summary

Base URL: `/api`. All responses are JSON; errors use `{ "message": "...", "errors"?: { "field": "..." } }`.

### Auth
| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/auth/register` | Public | Register a business client (`businessName`, `name`, `email`, `phone`, `gstin`, `drugLicense`, `address`, `region`, `pincode`, `password` — minimum 8 characters). Account is created as `pending`. Limited to 10 requests per IP per hour. |
| `POST` | `/auth/login` | Public | Returns `{ token, user }`. Pending / rejected clients receive `403`. Limited to 10 attempts per IP + email per 15 minutes (`429` with `Retry-After`). |
| `GET` | `/auth/me` | Signed in | Current user. |

### Medicines
| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/medicines` | Public | Query: `search`, `category`, `manufacturer`, `dosageForm`, `inStock=1`, `sort=popular\|name\|priceAsc\|priceDesc`. Returns `{ items, total, totalAll, facets }`. |
| `GET` | `/medicines/:id` | Public | Returns `{ medicine }`. |
| `POST` | `/medicines` | Admin, Staff | Create a medicine. |
| `PUT` | `/medicines/:id` | Admin, Staff | Update a medicine. |
| `DELETE` | `/medicines/:id` | Admin, Staff | Remove from the catalogue (existing orders keep their own line snapshots). |

### Service areas
| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/service-areas` | Public | Returns `{ areas }` with nested `pincodes`. |
| `GET` | `/service-areas/check?pincode=` | Public | Returns `{ serviceable, pincode, area?, message }`. |
| `POST` | `/service-areas` | Admin | Add a district. |
| `PUT` | `/service-areas/:id` | Admin | Edit / pause / activate a district. |
| `POST` | `/service-areas/:id/pincodes` | Admin | Add a PIN code. |
| `PATCH` | `/service-areas/:id/pincodes/:code` | Admin | Enable / disable a PIN code. |
| `DELETE` | `/service-areas/:id/pincodes/:code` | Admin | Remove a PIN code. |

### Orders
| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/orders` | Client | Body: `{ items: [{ medicineId, quantity }], delivery: { pincode, contactName, phone, address, notes? } }`. Validates active PIN code, stock and fields. |
| `GET` | `/orders/my` | Client | Own orders, newest first. |
| `GET` | `/orders/track/:reference` | Public | Tracking payload: status, recorded `statusHistory`, delivery, delivery details, client, line snapshots and totals. Limited to 100 requests per IP per 10 minutes. |
| `PATCH` | `/orders/:id/cancel` | Client | Cancel an own order while it is `Pending`. |

### Admin / operations
| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/admin/summary` | Admin, Staff | Dashboard metrics: pending approvals, total orders, catalogue size, low-stock list, booked value, orders by status, recent orders. |
| `GET` | `/admin/orders` | Admin, Staff | All orders with client info. |
| `GET` | `/admin/orders/:id` | Admin, Staff | Single order. |
| `PATCH` | `/admin/orders/:id/status` | Admin, Staff | Body: `{ status, note?, deliveryDetails? }` — enforces the lifecycle, stock deduction/restore and dispatch requirements. |
| `PATCH` | `/admin/orders/:id/delivery` | Admin, Staff | Update dispatch details (`assignedTo`, `phone`, `vehicle`). |
| `GET` | `/admin/clients` | Admin | All client accounts. |
| `PATCH` | `/admin/clients/:id/approve` | Admin | Approve a pending client. |
| `PATCH` | `/admin/clients/:id/reject` | Admin | Reject a pending client. |

Health check: `GET /api/health`.

---

## 8. Demo seed data (in-memory demo only, `ALLOW_DEMO=true`)

This data is inserted **only** when `ALLOW_DEMO=true`, `NODE_ENV` is not `production`, `MONGODB_URI` is empty and `SEED_DEMO` is not `false`. It is never inserted into a database configured through `MONGODB_URI`.

- **Service areas (4 districts, 22 PIN codes)** — Erode (638001–638004, 638009, 638011), Karur (639001–639004, 639006), Namakkal (637001–637004, 637211), Salem (636001–636005, 636016). PIN codes outside these (e.g. `600001`) are rejected at checkout.
- **Medicines (20)** — across 8 therapeutic categories (analgesics, antibiotics, antidiabetics, cardiovascular, gastrointestinal, respiratory, vitamins, topical antiseptics) with wholesale rate, MRP, pack size, batch number, stock and description.
- **Demo orders (3)** for Murugan Super Speciality Pharmacy — Delivered, Dispatched and Pending — to demonstrate order history and tracking straight away.
- **Low-stock threshold** — 30 packs; Pantocid 40 Tablet is seeded out of stock, Otrivin Nasal Drops and Zedex Syrup are low.

The demo database stores its files on disk whenever `DEMO_DB_PATH` is set (the shipped `server/.env` points it at `server/.demo-data`), so **restarts keep every client, order and stock change you created** — the seed only runs once, while the database is empty. Remove `DEMO_DB_PATH` to go back to a throw-away database that is wiped on every stop. Once `MONGODB_URI` is set, no demo records are created.

---

## 9. Design notes

- **Direction:** “Dispensary ledger” — white and cool-neutral surfaces, ink `#0D1117`, a single Yves Klein Blue accent (`#002FA7`, lightened in dark mode), hairline borders, small radii, Archivo with tabular numerals for prices, quantities and references.
- **Dark mode:** ink surfaces with a lightened accent, toggled from the header and persisted (`localStorage` key `sma_theme`, `.dark` on `<html>`). The ink utility bar, footer, buttons, badges, modals and print styles are all theme-aware.
- **Colour is semantic:** green / amber / red appear only for stock state, order status and errors. No gradients, glows, emoji icons, looping animations or fabricated telemetry; one icon size and stroke throughout.
- **Accessibility:** skip link, semantic landmarks and headings, labelled inputs with error associations, focus-trapped modals with `Esc` to close, `aria-live` status regions, visible focus rings, keyboard-operable steppers.
- **Print:** the confirmation page ships dedicated print CSS so “Print GST invoice” produces a clean invoice without navigation chrome.
- **Tailwind tokens:** colours are CSS-variable driven (`tailwind.config.js` + `src/index.css`), so adding a token in both places keeps utilities and dark mode in sync.

---

## 10. Security notes

- **Passwords:** hashed with bcrypt (cost 10), minimum 8 characters; `passwordHash` is excluded from queries by default and never returned by the API.
- **Sessions:** JWT (HS256, 7-day expiry) sent as `Authorization: Bearer …` and stored in the browser's `localStorage`. Logging out clears the token client-side; there is no server-side revocation or password-change endpoint yet.
- **Rate limits (stored in MongoDB):** login 10 attempts / 15 min per IP + email, registration 10 / hour per IP, order tracking 100 / 10 min per IP. Counters live in the `ratelimits` collection (expired windows are removed automatically by a TTL index), so the limits are shared across every API process and survive restarts. Set `TRUST_PROXY` when behind a reverse proxy so the real client IP is used.
- **Security headers:** `helmet` sets nosniff, frame-deny, referrer policy, CSP (API responses) and HSTS on every API response.
- **CORS:** open by default for local development; set `CLIENT_ORIGIN` to your frontend origin(s) in production.
- **Secrets:** `server/.env` is listed in `.gitignore`; keep `JWT_SECRET` and `MONGODB_URI` out of version control.
- **Public catalogue:** `GET /api/medicines` exposes wholesale rates and stock without login by design; tell the developer if prices should require sign-in.

---

## 11. Known scope limits

- Payments are not integrated (wholesale orders are confirmed by the agency’s desk, as described in the brief).
- The GST invoice is a computer-generated tax invoice generated by this application for the project; it is not filed with the GST portal.
- The demo database (`ALLOW_DEMO=true`) persists only while `DEMO_DB_PATH` points at a folder such as `server/.demo-data`: with it, new accounts, orders and stock changes survive backend restarts; without it they are wiped on every stop. Configure `MONGODB_URI` for a real, shared database.
- The Vite dev server proxies `/api`; the production build in `client/dist` expects the API to be reachable at `/api` on the same origin.
