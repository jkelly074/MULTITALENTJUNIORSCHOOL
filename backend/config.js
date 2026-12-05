'use strict';

const path = require('path');

const rootDir = path.join(__dirname, '..');

module.exports = {
  port: Number(process.env.PORT) || 3000,
  host: process.env.HOST || '0.0.0.0',
  rootDir,
  frontendDir: path.join(rootDir, 'frontend'),
  dataDir: path.join(__dirname, 'data'),

  // Change these (or set env vars) before putting the site online.
  defaultAdmin: {
    username: process.env.ADMIN_USERNAME || 'admin',
    password: process.env.ADMIN_PASSWORD || 'Multitalent@2026',
    name: 'School Administrator'
  },

  sessionTtlMs: 8 * 60 * 60 * 1000, // 8 hours
  maxBodyBytes: 100 * 1024, // 100 KB
  rateLimit: {
    windowMs: 10 * 60 * 1000,
    max: 20
  }
};
