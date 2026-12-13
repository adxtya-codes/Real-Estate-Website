# Real Estate Listings — full-stack demo

A small property-listing site: a public marketing front end, a Postgres-backed
listings and leads API, credentials auth for a staff admin panel, and a
server-validated inquiry form that writes leads to a real inbox.

It is built to be read as a full-stack sample: database modelling and
migrations, server-side authorization, input validation, file upload, and
end-to-end smoke tests. All content in it is fictional.

**Live demo:** https://realtordemo-main.vercel.app
**Stack:** Next.js 16 (App Router, React 19) · TypeScript · Prisma 6 · PostgreSQL · NextAuth v5 · Tailwind CSS v4 · Zod

---

## What it is

| Area | Route | Access |
|---|---|---|
| Home page with featured listings | `/` | public |
| All listings | `/properties` | public |
| Listing detail + inquiry form | `/properties/[id]` | public |
| Admin dashboard (counts) | `/admin` | admin only |
| Admin listing table | `/admin/properties` | admin only |
| Create / edit a listing | `/admin/properties/new`, `/admin/properties/[id]` | admin only |
| Lead inbox | `/admin/leads` | admin only |
| Sign in | `/admin/login` | public page, admin credential required |

Public JSON API:

```
GET  /api/properties          list listings
GET  /api/properties/:id      one listing
POST /api/properties          create listing      (admin)
PUT  /api/properties/:id      update listing      (admin)
DELETE /api/properties/:id    delete listing      (admin)
GET  /api/leads               lead inbox          (admin)
POST /api/leads               submit an inquiry   (public, validated)
POST /api/upload              upload images       (admin)
GET  /api/images/:id          serve an uploaded image
```

## Data model

Three domain tables plus an image store, defined in [`prisma/schema.prisma`](prisma/schema.prisma).

```
User        id, email (unique), password (bcrypt hash), role, timestamps
            Only accounts the seed creates exist. There is no sign-up route.

Property    id, title, description, price, location, city, type, bhk,
            area, bedrooms, bathrooms,
            images   (comma-separated image paths)
            features (comma-separated feature list)
            isFeatured, status (AVAILABLE | SOLD | RENTED), timestamps
            Indexed on createdAt, isFeatured, city.

Lead        id, name, email, phone, message,
            status (NEW | CONTACTED | CLOSED),
            propertyId -> Property (ON DELETE SET NULL), createdAt
            Indexed on createdAt, propertyId.

Image       id, mimeType, byteSize, data (bytea), createdAt
            Listing images uploaded from the admin panel.
```

`images` and `features` are comma-separated strings rather than join tables.
That is a deliberate simplification for a demo of this size; a production
listing model would normalise both (and add a `Seller`/`Agent` relation, a
`PropertyImage` ordering table, and a currency column instead of a formatted
price string).

Migrations live in `prisma/migrations/` and are plain PostgreSQL DDL, so
`prisma migrate deploy` is all a fresh environment needs.

## Auth model

- **Credentials only** (email + password), NextAuth v5, JWT session strategy.
  Passwords are bcrypt hashes (cost 12).
- The seed creates the single admin account from `ADMIN_EMAIL` and
  `ADMIN_PASSWORD`. **No password is hardcoded anywhere in the repository.**
  The seed exits with an error if either variable is missing, or if the
  password is shorter than 12 characters.
- Three layers of protection, because a UI check is not a security boundary:
  1. `src/proxy.ts` (Next.js middleware) blocks every `/admin/*` page for
     anyone who is not signed in **with the `ADMIN` role**, except
     `/admin/login`.
  2. Every admin page also calls `requireAdminPage()` (`src/lib/admin-session.ts`)
     on the server, so a direct render cannot skip the check.
  3. Every write route calls `requireAdmin()` (`src/lib/auth-guard.ts`) and
     returns **401** when there is no session, **403** when the session lacks
     the `ADMIN` role. The middleware matcher deliberately excludes `/api`, so
     these route handlers are the actual gate.
- The smoke tests assert that anonymous and forged-cookie requests to every
  write route are rejected.

## Storage decision (image upload)

Uploaded images are stored **in Postgres** (`Image.data`, `bytea`) and served
from `GET /api/images/:id` with an immutable cache header. The upload route
validates the MIME type (JPEG, PNG, WebP, AVIF), the size (4 MB per file,
6 files per request) and requires the admin role before writing anything.

Why not a filesystem: serverless functions have no durable disk, so a
filesystem "upload" would silently lose files. Why not an object store
(S3 / Vercel Blob / Supabase Storage) in this demo: it would add a second
vendor account and a secret to a project that is meant to run from a single
`DATABASE_URL`. Postgres keeps the demo self-contained and the code path
honest — the bytes really are stored, served and rendered.

The trade-off is real and worth stating: database-stored images bloat the
database, bypass CDN caching at the storage layer, and do not stream
efficiently at scale. In production the route would hand the validated buffer
to an object store (`@vercel/blob`'s `put()` is a drop-in) and store the
returned URL in `Property.images`. The route, the validation and the UI stay
the same; only the storage call changes.

## Running it locally

```bash
git clone https://github.com/adxtya-codes/Real-Estate-Website.git
cd Real-Estate-Website
npm install

cp .env.example .env      # then fill in the values below
```

You need a PostgreSQL database (any of Neon, Supabase, RDS, or a local
`postgres`). Fill `.env` with:

| Variable | What it is |
|---|---|
| `DATABASE_URL` | pooled connection string used by the app at runtime |
| `DIRECT_URL` | direct connection string used by migrations and the seed |
| `AUTH_SECRET` | `openssl rand -base64 32` |
| `AUTH_URL` | `http://localhost:3000` locally, your deployed URL in production |
| `ADMIN_EMAIL` | the admin account the seed creates |
| `ADMIN_PASSWORD` | its password, at least 12 characters |

Then:

```bash
npm run db:migrate     # prisma migrate deploy
npm run db:seed        # creates the admin account + fictional listings
npm run dev            # http://localhost:3000
```

Sign in at `/admin/login` with `ADMIN_EMAIL` / `ADMIN_PASSWORD`.

## Tests

```bash
# against a local dev server
npm run dev &
SMOKE_BASE_URL=http://localhost:3000 npm run test:smoke

# against the deployment
SMOKE_BASE_URL=https://realtordemo-main.vercel.app \
ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run test:smoke
```

`scripts/smoke.mjs` covers:

1. the public listings API returns a non-empty list, and a listing detail loads;
2. the home page and `/properties` render, and the home page contains a real
   seeded listing title (not placeholder markup);
3. `POST/PUT/DELETE /api/properties`, `POST /api/upload` and `GET /api/leads`
   all reject anonymous requests with 401 — including a request carrying a
   forged session cookie;
4. an inquiry with an invalid email is rejected with 400 and per-field errors;
5. a valid inquiry is accepted (201), is readable back from the database, and
   (when admin credentials are supplied) appears in the admin lead inbox;
6. an admin can create and then delete a listing through the API.

## Deployment

The app is a standard Next.js app; Vercel builds it with
`prisma generate && next build`. Set the same environment variables in the
project settings, then run the migration and seed once against the production
database:

```bash
DATABASE_URL=... DIRECT_URL=... ADMIN_EMAIL=... ADMIN_PASSWORD=... \
  npx prisma migrate deploy && npx prisma db seed
```

## What is demo-only

Honest list of the shortcuts in this repository:

- **Content is fictional.** Listings, prices, the "founder" persona, the
  testimonials and the contact details (`hello@example.com`,
  `+91 90000 00000`) are placeholders. Nothing here is a real client, a real
  property, or a real person.
- **The demo deployment is read-only by design.** The public site is
  browsable and the inquiry form writes to the demo database, but the admin
  panel needs a credential that is not published anywhere. There is no
  self-service admin sign-up, no password reset, and no email delivery.
- **Leads are not emailed anywhere.** An inquiry writes a row that shows up in
  `/admin/leads`. Wiring it to a transactional email provider is a few lines
  in `POST /api/leads`, but it needs a provider account.
- **Images live in Postgres** (see above). Fine for a demo, not for a
  production media pipeline.
- **`images` and `features` are comma-separated strings.** No ordering, no
  alt text, no per-image metadata.
- **Prices are display strings** ("INR 4.5 Cr"), not numeric amounts with a
  currency column, so nothing can be sorted or filtered by price server-side.
- **No pagination.** `GET /api/properties` returns every row.
- **Search and filters on `/properties` are visual only** — the inputs are
  rendered but not wired to a query yet.
- **The dashboard trend numbers ("+12%", "2.4h") are static strings**, not
  computed metrics.
- **Single role.** There is one `ADMIN` role; no agent/seller accounts, no
  per-owner scoping of listings.
- **Rate limiting and abuse protection are absent.** The public inquiry
  endpoint is validated but not throttled; a real deployment would add a
  rate limit and a CAPTCHA.
- **Uploaded image rows are never garbage-collected** when a listing is
  deleted or an image is removed in the editor.
