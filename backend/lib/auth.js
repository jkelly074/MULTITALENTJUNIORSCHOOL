'use strict';

const crypto = require('crypto');
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const { promisify } = require('util');
const config = require('../config');

const scrypt = promisify(crypto.scrypt);
const users = require('./store').collection('users');

let secretPromise = null;

async function getSecret() {
  if (process.env.TOKEN_SECRET) return process.env.TOKEN_SECRET;

  if (!secretPromise) {
    secretPromise = (async () => {
      const file = path.join(config.dataDir, '.session-secret');
      try {
        return (await fsp.readFile(file, 'utf8')).trim();
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
      const secret = crypto.randomBytes(48).toString('hex');
      await fsp.mkdir(config.dataDir, { recursive: true });
      await fsp.writeFile(file, secret, { mode: 0o600 });
      return secret;
    })().catch((error) => {
      secretPromise = null;
      throw error;
    });
  }
  return secretPromise;
}

async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const key = await scrypt(password, salt, 64);
  return `scrypt$${salt}$${key.toString('hex')}`;
}

async function verifyPassword(password, stored) {
  try {
    const [scheme, salt, hash] = String(stored).split('$');
    if (scheme !== 'scrypt' || !salt || !hash) return false;
    const expected = Buffer.from(hash, 'hex');
    const actual = await scrypt(password, salt, expected.length);
    return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

async function ensureAdminUser() {
  const rows = await users.all();
  if (rows.length > 0) return rows[0];

  const user = {
    id: crypto.randomUUID(),
    username: config.defaultAdmin.username,
    name: config.defaultAdmin.name,
    role: 'admin',
    passwordHash: await hashPassword(config.defaultAdmin.password),
    createdAt: new Date().toISOString()
  };
  await users.replaceAll([user]);
  return user;
}

async function authenticate(username, password) {
  const user = await users.find(
    (row) => row.username.toLowerCase() === String(username || '').trim().toLowerCase()
  );
  if (!user) {
    // Equalise timing a little when the account does not exist.
    await verifyPassword(password || '', await hashPassword('placeholder'));
    return null;
  }
  const valid = await verifyPassword(password || '', user.passwordHash);
  if (!valid) return null;
  return { id: user.id, username: user.username, name: user.name, role: user.role };
}

function base64url(input) {
  return Buffer.from(input).toString('base64url');
}

async function sign(payload) {
  const secret = await getSecret();
  const body = base64url(JSON.stringify(payload));
  const signature = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  return `${body}.${signature}`;
}

async function createToken(user) {
  const expiresAt = Date.now() + config.sessionTtlMs;
  const token = await sign({
    sub: user.id,
    username: user.username,
    role: user.role,
    exp: expiresAt
  });
  return { token, expiresAt };
}

async function verifyToken(token) {
  if (typeof token !== 'string') return null;
  const [body, signature] = token.split('.');
  if (!body || !signature) return null;

  const secret = await getSecret();
  const expected = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!payload.exp || payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

module.exports = {
  ensureAdminUser,
  authenticate,
  createToken,
  verifyToken,
  hashPassword
};
