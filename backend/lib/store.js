'use strict';

const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const crypto = require('crypto');
const config = require('../config');

const locks = new Map();

function fileFor(name) {
  if (!/^[a-z0-9-]+$/i.test(name)) throw new Error('Invalid collection name');
  return path.join(config.dataDir, `${name}.json`);
}

/** Serialise writes to the same file so concurrent requests cannot clobber each other. */
function withLock(key, fn) {
  const previous = locks.get(key) || Promise.resolve();
  const run = previous.then(fn, fn);
  const guard = run.catch(() => {});
  locks.set(key, guard);
  guard.finally(() => {
    if (locks.get(key) === guard) locks.delete(key);
  });
  return run;
}

async function ensureDataDir() {
  await fsp.mkdir(config.dataDir, { recursive: true });
}

async function readJSON(name, fallback = []) {
  try {
    const raw = await fsp.readFile(fileFor(name), 'utf8');
    return JSON.parse(raw);
  } catch (error) {
    if (error.code === 'ENOENT') return fallback;
    throw error;
  }
}

async function writeJSON(name, data) {
  await ensureDataDir();
  const file = fileFor(name);
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  await fsp.writeFile(tmp, JSON.stringify(data, null, 2), 'utf8');
  await fsp.rename(tmp, file);
}

function newId(prefix) {
  return `${prefix}_${crypto.randomUUID()}`;
}

function collection(name) {
  return {
    async all() {
      const rows = await readJSON(name, []);
      return Array.isArray(rows) ? rows : [];
    },

    async find(predicate) {
      const rows = await this.all();
      return rows.find(predicate) || null;
    },

    async get(id) {
      return this.find((row) => row.id === id);
    },

    async insert(record) {
      return withLock(name, async () => {
        const rows = await readJSON(name, []);
        const now = new Date().toISOString();
        const row = {
          id: record.id || newId(name.slice(0, 3)),
          ...record,
          createdAt: record.createdAt || now,
          updatedAt: now
        };
        rows.push(row);
        await writeJSON(name, rows);
        return row;
      });
    },

    async update(id, patch) {
      return withLock(name, async () => {
        const rows = await readJSON(name, []);
        const index = rows.findIndex((row) => row.id === id);
        if (index === -1) return null;
        rows[index] = {
          ...rows[index],
          ...patch,
          id,
          updatedAt: new Date().toISOString()
        };
        await writeJSON(name, rows);
        return rows[index];
      });
    },

    async remove(id) {
      return withLock(name, async () => {
        const rows = await readJSON(name, []);
        const index = rows.findIndex((row) => row.id === id);
        if (index === -1) return false;
        rows.splice(index, 1);
        await writeJSON(name, rows);
        return true;
      });
    },

    async replaceAll(rows) {
      return withLock(name, () => writeJSON(name, rows));
    }
  };
}

module.exports = {
  ensureDataDir,
  readJSON,
  writeJSON,
  newId,
  withLock,
  collection
};
