<!-- GitHub Copilot / AI agent guidance for this repository -->
# Copilot instructions — GreenLifePharmacy

Purpose: give an AI coding agent the essential, actionable knowledge to be productive in this Express + EJS + MySQL codebase.

1) How to run
- Dev: `npm run dev` (uses `nodemon server.js`).
- Prod/test run: `npm start` (runs `node server.js`).
- Server listens on port `8000` bound to `localhost` as configured in `server.js`.

2) Big-picture architecture
- Entry: `server.js` (ESM modules — `package.json` includes `"type": "module"`).
- Web framework: Express 5 + `ejs` for server-side views in `views/`.
- Routes: split into `routes/*.js` (e.g., `routes/admins.js`, `routes/auth.js`, `routes/shops.js`). Import new routes in `server.js` and mount with `app.use('/prefix', route)`.
- Views: `views/` (templates) and `views/includes/` for shared partials; controllers pass `pageTitle`, `isAuthenticated`, `userRole`, `activePage`, `errorMessage` into templates.
- Static assets: served from `public/` and uploaded images from `/images` (static served in `server.js`).
- Database: MySQL via `mysql2` with a promise pool in `utils/database.js`.
- Sessions: `express-session` + `express-mysql-session` stored in MySQL (session store created in `server.js`).

3) Key conventions and patterns (follow these exactly)
- Auth state: use `req.session.isLoggedIn` (boolean) and `req.session.userRole` (string: `admin`, `pharmacist`, `customer`). See middleware in `utils/auth-middleware.js` (`isAuth`, `isAdmin`, `isPharmacist`, `isAdminOrPharmacist`).
- DB access: import `db` from `utils/database.js` and call `db.execute(sql, params)` which returns a Promise. Many handlers use `Promise.all([...])` and then index into results (e.g., `result[0]` is rows).
- Query parameterization: use `?` placeholders and pass values as array to `db.execute(...)`. Example: `db.execute('SELECT * FROM products WHERE product_id = ?', [id])`.
- Result shapes: `db.execute` returns `[rows, fields]` — route code often uses `const rows = result[0]` or destructuring in `.then(([rows]) => ...)`. Guard for empty arrays.
- File uploads: multer configured in `server.js`. Uploaded image path is available as `req.file.path`; code normalizes backslashes to forward slashes: `req.file.path.replace(/\\/g, '/')`. Stored DB column: `image_url`.
- File deletion: helper `deleteFile(filePath)` in `utils/file.js` uses `fs.unlink` — callers pass the stored path (watch path.join vs raw path).
- Error handling: most routes catch DB errors and either redirect with a query error flag (e.g., `?error=edit_failed`) or render page with `errorMessage` populated.

4) Common variables passed to templates
- `pageTitle`, `isAuthenticated`, `userRole`, `activePage` — use these consistently for navigation highlighting and layout.
- Collections: pages render arrays from DB (e.g., `products`, `orders`, `prescriptions`). Use the same key names as the controller (see `routes/admins.js`).

5) Patterns for new work
- Adding a route: create `routes/myRoute.js` exporting an Express router, import it in `server.js`, and `app.use('/my', myRoute)`. Use middleware from `utils/auth-middleware.js` to protect routes.
- Database migrations/schema: not present. Interact with the DB directly using `db.execute`. Be careful to follow parameterized queries.
- Adding view data: follow existing render contract — include `isAuthenticated` and `userRole` for layout.

6) Integration points & sensitive info
- MySQL database: credentials are present in `server.js` and `utils/database.js` (host/port/user/password/database). Treat these as secrets — avoid committing real credentials; prefer environment variables when changing code.
- Session store: `express-mysql-session` configured in `server.js` with the same connection options.

7) Quick examples (copy/paste friendly)
- DB call and render:
  - `import db from '../utils/database.js';`
  - `db.execute('SELECT * FROM products WHERE name LIKE ?', ['%aspirin%']).then(([rows]) => res.render('shop', { products: rows, isAuthenticated: req.session.isLoggedIn }))`
- Protecting a route:
  - `import { isAdmin } from '../utils/auth-middleware.js';`
  - `router.get('/admin-area', isAdmin, (req, res) => { ... })`

8) Environment & developer notes
- Uses ESM imports — do not convert to CommonJS. Keep `"type": "module"` in `package.json`.
- Dev workflow: use `npm run dev` to auto-restart via `nodemon` when editing `server.js` or route files.
- No automated tests are included; exercise routes manually in local environment.

If anything is unclear or you want more granular rules (e.g., SQL result handling patterns, preferred error messages, or a checklist for adding new pages), tell me which area to expand and I will update this file.
