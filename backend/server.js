'use strict';

const http = require('http');
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const crypto = require('crypto');

const config = require('./config');
const { collection, ensureDataDir, newId } = require('./lib/store');
const auth = require('./lib/auth');
const {
  validateContact,
  validateApplication,
  validateNews,
  APPLICATION_STATUSES
} = require('./lib/validate');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.pdf': 'application/pdf'
};

const news = collection('news');
const gallery = collection('gallery');
const events = collection('events');
const messages = collection('messages');
const applications = collection('applications');

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

function sendJSON(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function sendError(res, status, message, errors) {
  sendJSON(res, status, { ok: false, message, ...(errors ? { errors } : {}) });
}

async function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > config.maxBodyBytes) {
        const error = new Error('Request body is too large.');
        error.status = 413;
        req.destroy();
        reject(error);
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        const error = new Error('Request body must be valid JSON.');
        error.status = 400;
        reject(error);
      }
    });
    req.on('error', reject);
  });
}

function clientIp(req) {
  return req.socket.remoteAddress || 'unknown';
}

// Simple in-memory limiter for public write endpoints.
const hits = new Map();

function isRateLimited(ip, bucket = 'form') {
  const key = `${bucket}:${ip}`;
  const now = Date.now();
  const entry = hits.get(key);

  if (!entry || now > entry.resetAt) {
    hits.set(key, { count: 1, resetAt: now + config.rateLimit.windowMs });
    return false;
  }
  entry.count += 1;
  return entry.count > config.rateLimit.max;
}

setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of hits) {
    if (now > entry.resetAt) hits.delete(key);
  }
}, 5 * 60 * 1000).unref();

function sortByDateDesc(rows, field = 'publishedAt') {
  return [...rows].sort((a, b) => {
    const left = new Date(a[field] || a.createdAt || 0).getTime();
    const right = new Date(b[field] || b.createdAt || 0).getTime();
    return right - left;
  });
}

function makeReference() {
  const year = new Date().getFullYear();
  return `MTJS-${year}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

// ---------------------------------------------------------------------------
// Routing table
// ---------------------------------------------------------------------------

const routes = [];

function add(method, pattern, handler, options = {}) {
  const keys = [];
  const source = pattern.replace(/:([A-Za-z]+)/g, (_, key) => {
    keys.push(key);
    return '([^/]+)';
  });
  routes.push({
    method,
    regex: new RegExp(`^${source}$`),
    keys,
    handler,
    auth: options.auth === true
  });
}

async function requireAuth(req, res) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  const payload = await auth.verifyToken(token);
  if (!payload) {
    sendError(res, 401, 'Your session has expired. Please sign in again.');
    return null;
  }
  return payload;
}

// --- Public ----------------------------------------------------------------

add('GET', '/api/health', async (req, res) => {
  sendJSON(res, 200, {
    ok: true,
    service: 'Multitalent Junior School Iganga',
    time: new Date().toISOString()
  });
});

add('GET', '/api/news', async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const limit = Math.min(Math.max(Number(url.searchParams.get('limit')) || 100, 1), 100);
  const rows = sortByDateDesc(await news.all()).slice(0, limit);
  sendJSON(res, 200, { ok: true, news: rows });
});

add('GET', '/api/news/:id', async (req, res, { params }) => {
  const article = await news.get(params.id);
  if (!article) return sendError(res, 404, 'That article could not be found.');
  sendJSON(res, 200, { ok: true, article });
});

add('GET', '/api/gallery', async (req, res) => {
  sendJSON(res, 200, { ok: true, gallery: await gallery.all() });
});

add('GET', '/api/events', async (req, res) => {
  const rows = [...(await events.all())].sort(
    (a, b) => new Date(a.date) - new Date(b.date)
  );
  sendJSON(res, 200, { ok: true, events: rows });
});

add('POST', '/api/contact', async (req, res, { body }) => {
  if (isRateLimited(clientIp(req), 'contact')) {
    return sendError(res, 429, 'Too many messages were sent from this device. Please try again later.');
  }

  const { ok, data, errors } = validateContact(body);
  if (!ok) return sendError(res, 422, 'Please check the highlighted fields.', errors);

  const message = await messages.insert({
    ...data,
    read: false
  });

  sendJSON(res, 201, {
    ok: true,
    id: message.id,
    message: 'Thank you! Your message has reached the school office. We will get back to you shortly.'
  });
});

add('POST', '/api/admissions', async (req, res, { body }) => {
  if (isRateLimited(clientIp(req), 'admissions')) {
    return sendError(res, 429, 'Too many applications were sent from this device. Please try again later.');
  }

  const { ok, data, errors } = validateApplication(body);
  if (!ok) return sendError(res, 422, 'Please check the highlighted fields.', errors);

  const reference = makeReference();
  const application = await applications.insert({
    ...data,
    reference,
    status: 'new',
    consent: true
  });

  sendJSON(res, 201, {
    ok: true,
    id: application.id,
    reference,
    message: `Application received. Your reference is ${reference}. The admissions team will contact you within two school days.`
  });
});

add('POST', '/api/auth/login', async (req, res, { body }) => {
  if (isRateLimited(clientIp(req), 'login')) {
    return sendError(res, 429, 'Too many sign-in attempts. Please wait a few minutes and try again.');
  }

  const username = typeof body.username === 'string' ? body.username.trim() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  if (!username || !password) {
    return sendError(res, 422, 'Enter both your username and password.');
  }

  const user = await auth.authenticate(username, password);
  if (!user) return sendError(res, 401, 'Invalid username or password.');

  const { token, expiresAt } = await auth.createToken(user);
  sendJSON(res, 200, { ok: true, token, expiresAt, user });
});

add('GET', '/api/auth/me', async (req, res) => {
  const user = await requireAuth(req, res);
  if (!user) return;
  sendJSON(res, 200, {
    ok: true,
    user: {
      id: user.sub,
      username: user.username,
      role: user.role,
      name: config.defaultAdmin.name
    }
  });
});

// --- Admin -----------------------------------------------------------------

add('GET', '/api/admin/overview', async (req, res) => {
  const user = await requireAuth(req, res);
  if (!user) return;

  const [appRows, messageRows, newsRows] = await Promise.all([
    applications.all(),
    messages.all(),
    news.all()
  ]);

  sendJSON(res, 200, {
    ok: true,
    stats: {
      applications: appRows.length,
      newApplications: appRows.filter((row) => row.status === 'new').length,
      admitted: appRows.filter((row) => row.status === 'admitted').length,
      messages: messageRows.length,
      unreadMessages: messageRows.filter((row) => !row.read).length,
      news: newsRows.length
    },
    recentApplications: sortByDateDesc(appRows, 'createdAt').slice(0, 5),
    recentMessages: sortByDateDesc(messageRows, 'createdAt').slice(0, 5)
  });
});

add('GET', '/api/admin/applications', async (req, res) => {
  const user = await requireAuth(req, res);
  if (!user) return;
  sendJSON(res, 200, {
    ok: true,
    applications: sortByDateDesc(await applications.all(), 'createdAt')
  });
});

add('PATCH', '/api/admin/applications/:id', async (req, res, { params, body }) => {
  const user = await requireAuth(req, res);
  if (!user) return;

  const status = typeof body.status === 'string' ? body.status : '';
  if (!APPLICATION_STATUSES.includes(status)) {
    return sendError(res, 422, 'Unknown application status.');
  }

  const updated = await applications.update(params.id, { status });
  if (!updated) return sendError(res, 404, 'Application not found.');
  sendJSON(res, 200, { ok: true, application: updated });
});

add('DELETE', '/api/admin/applications/:id', async (req, res, { params }) => {
  const user = await requireAuth(req, res);
  if (!user) return;

  const removed = await applications.remove(params.id);
  if (!removed) return sendError(res, 404, 'Application not found.');
  sendJSON(res, 200, { ok: true });
});

add('GET', '/api/admin/messages', async (req, res) => {
  const user = await requireAuth(req, res);
  if (!user) return;
  sendJSON(res, 200, {
    ok: true,
    messages: sortByDateDesc(await messages.all(), 'createdAt')
  });
});

add('PATCH', '/api/admin/messages/:id', async (req, res, { params, body }) => {
  const user = await requireAuth(req, res);
  if (!user) return;

  const updated = await messages.update(params.id, { read: body.read === true || body.read === 'true' });
  if (!updated) return sendError(res, 404, 'Message not found.');
  sendJSON(res, 200, { ok: true, message: updated });
});

add('DELETE', '/api/admin/messages/:id', async (req, res, { params }) => {
  const user = await requireAuth(req, res);
  if (!user) return;

  const removed = await messages.remove(params.id);
  if (!removed) return sendError(res, 404, 'Message not found.');
  sendJSON(res, 200, { ok: true });
});

add('GET', '/api/admin/news', async (req, res) => {
  const user = await requireAuth(req, res);
  if (!user) return;
  sendJSON(res, 200, {
    ok: true,
    news: sortByDateDesc(await news.all())
  });
});

add('POST', '/api/admin/news', async (req, res, { body }) => {
  const user = await requireAuth(req, res);
  if (!user) return;

  const { ok, data, errors } = validateNews(body);
  if (!ok) return sendError(res, 422, 'Please check the highlighted fields.', errors);

  const article = await news.insert({
    ...data,
    author: data.author || user.username,
    publishedAt: data.publishedAt,
    readMinutes: Math.max(1, Math.round(data.body.join(' ').split(/\s+/).length / 200))
  });

  sendJSON(res, 201, { ok: true, article });
});

add('PUT', '/api/admin/news/:id', async (req, res, { params, body }) => {
  const user = await requireAuth(req, res);
  if (!user) return;

  const existing = await news.get(params.id);
  if (!existing) return sendError(res, 404, 'Article not found.');

  const { ok, data, errors } = validateNews(body);
  if (!ok) return sendError(res, 422, 'Please check the highlighted fields.', errors);

  const updated = await news.update(params.id, {
    ...data,
    author: data.author || existing.author || user.username,
    readMinutes: Math.max(1, Math.round(data.body.join(' ').split(/\s+/).length / 200))
  });

  sendJSON(res, 200, { ok: true, article: updated });
});

add('DELETE', '/api/admin/news/:id', async (req, res, { params }) => {
  const user = await requireAuth(req, res);
  if (!user) return;

  const removed = await news.remove(params.id);
  if (!removed) return sendError(res, 404, 'Article not found.');
  sendJSON(res, 200, { ok: true });
});

// ---------------------------------------------------------------------------
// Static file serving
// ---------------------------------------------------------------------------

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'geolocation=(), microphone=(), camera=()',
  'Content-Security-Policy': [
    "default-src 'self'",
    "img-src 'self' data:",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "script-src 'self'",
    "connect-src 'self'",
    "frame-src 'self' https://www.google.com https://maps.google.com",
    "base-uri 'self'",
    "form-action 'self'"
  ].join('; ')
};

async function tryFile(filePath) {
  try {
    const info = await fsp.stat(filePath);
    if (info.isFile()) return { filePath, info };
  } catch {
    /* not found */
  }
  return null;
}

async function serveStatic(req, res, pathname) {
  let rel;
  try {
    rel = decodeURIComponent(pathname);
  } catch {
    return sendError(res, 400, 'Invalid path.');
  }

  if (rel === '/') rel = '/index.html';
  if (rel.endsWith('/')) rel += 'index.html';

  const normalized = path.posix.normalize(rel);
  if (normalized.includes('..') || normalized.includes('\0')) {
    return sendError(res, 400, 'Invalid path.');
  }

  let resolved = path.join(config.frontendDir, normalized);
  if (!resolved.startsWith(config.frontendDir)) {
    return sendError(res, 403, 'Forbidden.');
  }

  let found = await tryFile(resolved);

  // Allow clean URLs such as /about and /admissions.
  if (!found && !path.extname(resolved)) {
    found = await tryFile(`${resolved}.html`);
  }
  if (!found) {
    const notFound = await tryFile(path.join(config.frontendDir, '404.html'));
    if (notFound) {
      res.writeHead(404, {
        'Content-Type': MIME['.html'],
        'Cache-Control': 'no-store',
        ...SECURITY_HEADERS
      });
      return fs.createReadStream(notFound.filePath).pipe(res);
    }
    return sendError(res, 404, 'Page not found.');
  }

  const ext = path.extname(found.filePath).toLowerCase();
  const type = MIME[ext] || 'application/octet-stream';
  const isHtml = ext === '.html';

  res.writeHead(200, {
    'Content-Type': type,
    'Content-Length': found.info.size,
    'Cache-Control': isHtml ? 'no-store' : 'public, max-age=3600',
    ...SECURITY_HEADERS
  });

  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(found.filePath)
    .on('error', () => res.destroy())
    .pipe(res);
}

// ---------------------------------------------------------------------------
// Server
// ---------------------------------------------------------------------------

const server = http.createServer(async (req, res) => {
  const started = Date.now();
  res.on('finish', () => {
    const ms = Date.now() - started;
    if (process.env.NODE_ENV !== 'test') {
      console.log(`${req.method} ${req.url} ${res.statusCode} ${ms}ms`);
    }
  });

  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const { pathname } = url;

    if (!pathname.startsWith('/api/')) {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        return sendError(res, 405, 'Method not allowed.');
      }
      return serveStatic(req, res, pathname);
    }

    let matched = null;
    let params = {};

    for (const route of routes) {
      if (route.method !== req.method) continue;
      const match = route.regex.exec(pathname);
      if (!match) continue;
      matched = route;
      params = Object.fromEntries(
        route.keys.map((key, index) => [key, decodeURIComponent(match[index + 1])])
      );
      break;
    }

    if (!matched) {
      return sendError(res, 404, 'API endpoint not found.');
    }

    let body = {};
    if (['POST', 'PUT', 'PATCH'].includes(req.method)) {
      body = await readBody(req);
    }

    await matched.handler(req, res, { params, body, url });
  } catch (error) {
    console.error('Request failed:', error);
    if (res.headersSent) return res.destroy();
    if (error.status) return sendError(res, error.status, error.message);
    sendError(res, 500, 'Something went wrong on our side. Please try again.');
  }
});

async function start() {
  await ensureDataDir();
  await auth.ensureAdminUser();

  server.listen(config.port, config.host, () => {
    console.log('');
    console.log('  Multitalent Junior School Iganga');
    console.log(`  Website:  http://localhost:${config.port}`);
    console.log(`  Admin:    http://localhost:${config.port}/admin`);
    console.log(`  Data:     ${config.dataDir}`);
    console.log('');
  });
}

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`Port ${config.port} is already in use. Set a different PORT and try again.`);
    process.exit(1);
  }
  throw error;
});

function shutdown() {
  console.log('\nShutting down...');
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 3000).unref();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

start().catch((error) => {
  console.error('Could not start the server:', error);
  process.exit(1);
});
