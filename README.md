# Multitalent Junior School Iganga — Website

A complete, dependency-free school website for **MULTITALENT JUNIOR SCHOOL IGANGA**.

The frontend is hand-written **HTML, CSS and JavaScript**. The backend is a small
**Node.js** server built on the built-in `http` module, so there are **no npm
packages to install**. Content is stored as JSON files on disk.

---

## Quick start

Requirements: **Node.js 18 or newer** (tested on Node 26).

```bash
# from the project root
npm start
```

Then open:

- Website: <http://localhost:3000>
- Staff portal: <http://localhost:3000/admin>

For automatic restarts while editing the backend:

```bash
npm run dev
```

### Default staff login

| Field    | Value                |
| -------- | -------------------- |
| Username | `admin`              |
| Password | `Multitalent@2026`   |

> Change the password (or override it with environment variables) before putting
> the site online. See [Configuration](#configuration).

---

## Project structure

```
WEBSITE/
├─ package.json
├─ README.md
├─ backend/
│  ├─ server.js            # HTTP server, routing, static file serving, security headers
│  ├─ config.js            # Port, paths, admin credentials, session lifetime
│  ├─ lib/
│  │  ├─ store.js          # JSON file collection store with write locking
│  │  ├─ auth.js           # Password hashing (scrypt) and signed session tokens (HMAC)
│  │  └─ validate.js       # Server-side form validation
│  └─ data/
│     ├─ news.json         # Seeded news articles
│     ├─ events.json       # Seeded school events
│     ├─ gallery.json      # Seeded gallery items
│     ├─ messages.json     # Contact messages (starts empty)
│     ├─ applications.json # Admission applications (starts empty)
│     └─ users.json        # Created automatically on first run
└─ frontend/
   ├─ index.html           # Home
   ├─ about.html           # About
   ├─ academics.html       # Academics
   ├─ admissions.html      # Admissions + online application form
   ├─ gallery.html         # Gallery with filters and lightbox
   ├─ news.html            # News & events with article dialogs
   ├─ contact.html         # Contact details, map, FAQ and message form
   ├─ admin.html           # Staff portal
   ├─ 404.html             # Not-found page
   ├─ css/
   │  ├─ style.css         # Main site design system and components
   │  └─ admin.css         # Staff portal styles
   ├─ js/
   │  ├─ boot.js           # Early page setup
   │  ├─ api.js            # Fetch wrapper for the JSON API
   │  ├─ main.js           # Shared UI: nav, reveal effects, toasts, news cards, dialogs
   │  ├─ fallback.js       # Offline content used if the API is unreachable
   │  ├─ home.js
   │  ├─ news.js
   │  ├─ gallery.js
   │  ├─ admissions.js
   │  ├─ contact.js
   │  └─ admin.js          # Staff portal logic
   └─ assets/
      ├─ logo.svg
      └─ gallery/*.svg     # Local illustrations used across the site
```

---

## Pages

| URL           | Page                                                    |
| ------------- | ------------------------------------------------------- |
| `/`           | Home: hero, highlights, featured news, events, CTA      |
| `/about`      | Story, values, team and facilities                      |
| `/academics`  | Early Years, Lower Primary, Upper Primary and clubs      |
| `/admissions` | Process, fees, FAQs and the online application form     |
| `/gallery`    | Filterable gallery with an accessible lightbox          |
| `/news`       | News articles and upcoming events                       |
| `/contact`    | Contact cards, stylised map, FAQ and message form       |
| `/admin`      | Staff portal (login required)                           |
| any other     | Friendly 404 page                                       |

Clean URLs are supported: `/about` serves `frontend/about.html`, and so on.

---

## Staff portal

Sign in at `/admin` to manage:

- **Overview** — counts for applications, admissions, messages and news, plus recent activity.
- **Applications** — filter by status, view full details, change status
  (`new` → `reviewing` → `admitted` / `declined`) and delete applications.
- **Messages** — filter by read state, mark messages read/unread and delete them.
- **News** — create, edit and delete articles. Published articles appear on the
  public News page immediately.

Sessions last **8 hours**. The token is signed with HMAC-SHA256 and stored in the
browser's `localStorage`; passwords are hashed with `scrypt` and never stored in plain text.

---

## API overview

All responses are JSON and include an `ok` boolean. Validation failures return
HTTP `422` with an `errors` object keyed by field name.

### Public

| Method | Endpoint             | Description                              |
| ------ | -------------------- | ---------------------------------------- |
| GET    | `/api/health`        | Service health check                     |
| GET    | `/api/news`          | News articles (`?limit=1..100`)          |
| GET    | `/api/news/:id`      | Single news article                      |
| GET    | `/api/gallery`       | Gallery items                            |
| GET    | `/api/events`        | Upcoming events (sorted by date)         |
| POST   | `/api/contact`       | Submit a contact message                 |
| POST   | `/api/admissions`    | Submit an admission application          |
| POST   | `/api/auth/login`    | Sign in and receive a bearer token       |
| GET    | `/api/auth/me`       | Current signed-in user (bearer token)    |

### Admin (require `Authorization: Bearer <token>`)

| Method | Endpoint                        | Description                            |
| ------ | ------------------------------- | -------------------------------------- |
| GET    | `/api/admin/overview`           | Stats and recent applications/messages |
| GET    | `/api/admin/applications`       | List applications                      |
| PATCH  | `/api/admin/applications/:id`   | Change status: `{ "status": "..." }`   |
| DELETE | `/api/admin/applications/:id`   | Delete an application                  |
| GET    | `/api/admin/messages`           | List messages                          |
| PATCH  | `/api/admin/messages/:id`       | Mark read/unread: `{ "read": true }`   |
| DELETE | `/api/admin/messages/:id`       | Delete a message                       |
| GET    | `/api/admin/news`               | List news articles                     |
| POST   | `/api/admin/news`               | Create an article                      |
| PUT    | `/api/admin/news/:id`           | Update an article                      |
| DELETE | `/api/admin/news/:id`           | Delete an article                      |

### Example: submit an application

```bash
curl -X POST http://localhost:3000/api/admissions \
  -H "Content-Type: application/json" \
  -d '{
    "childName": "Amina Nakato",
    "dob": "2018-04-12",
    "classApplied": "Primary One",
    "gender": "Female",
    "parentName": "Grace Nakato",
    "relationship": "Mother",
    "email": "grace@example.com",
    "phone": "+256772345678",
    "address": "Lubas Road, Iganga",
    "consent": true
  }'
```

A successful response includes a reference such as `MTJS-2026-3F9A1C`.

### Example: sign in

```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{ "username": "admin", "password": "Multitalent@2026" }'
```

Use the returned `token` as `Authorization: Bearer <token>` on admin endpoints.

---

## Configuration

Set these environment variables before starting the server:

| Variable          | Default              | Purpose                              |
| ----------------- | -------------------- | ------------------------------------ |
| `PORT`            | `3000`               | Port to listen on                    |
| `HOST`            | `0.0.0.0`            | Bind address                         |
| `ADMIN_USERNAME`  | `admin`              | First-run administrator username     |
| `ADMIN_PASSWORD`  | `Multitalent@2026`   | First-run administrator password     |
| `TOKEN_SECRET`    | auto-generated       | Secret used to sign session tokens   |

On first start the server creates `backend/data/users.json` from the admin
variables above and stores a random `.session-secret` alongside it. The admin
account is only created when the users file is empty, so **changing
`ADMIN_PASSWORD` later does not change an existing account** — delete
`backend/data/users.json` (and `.session-secret`) to re-seed, or edit the account
through your own tooling.

Windows PowerShell example:

```powershell
$env:PORT = 8080
$env:ADMIN_PASSWORD = "A-strong-new-password"
npm start
```

---

## Content and data

- All content lives in `backend/data/*.json`.
- The store serialises writes per file to prevent concurrent requests from
  overwriting each other.
- To reset the site, stop the server and replace the JSON files with the seed
  content (or empty arrays for messages/applications).
- Seed news, events and gallery items are included so the site looks complete on
  first run.

---

## Security notes

Built-in protections:

- Server-side validation on every public write endpoint.
- Rate limiting on contact, admissions and login endpoints.
- Passwords hashed with `scrypt`; sessions signed with HMAC-SHA256.
- Strict Content Security Policy (`script-src 'self'`), `X-Content-Type-Options`,
  `X-Frame-Options`, `Referrer-Policy` and `Permissions-Policy` headers.
- Path traversal protection for static files.
- Request body size limit (100 KB).

Before going live:

1. Set a strong `ADMIN_PASSWORD` (or re-seed the admin account) and a unique `TOKEN_SECRET`.
2. Serve the site over HTTPS behind a reverse proxy (for example Nginx or Caddy).
3. Set appropriate file permissions on `backend/data/` and back it up regularly.
4. Consider replacing the JSON store with a database if traffic or content grows.
5. Update the placeholder contact details, social links and map location with the
   school's real information.

---

© 2026 Multitalent Junior School Iganga. Built with HTML, CSS and JavaScript.
