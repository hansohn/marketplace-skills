'use strict';

/**
 * settings.js — secrets and machine settings for the scripts (docs/adr/0013).
 *
 * They come from one private file, so a key never sits in a listing folder or the repo.
 * An environment variable wins over the file.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { parseEnv } = require('util');

const settingsFile = (env = process.env) =>
  path.join(env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'marketplace-skills', '.env');

function loadSettings(env = process.env, warn = console.error) {
  const file = settingsFile(env);
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT' || err.code === 'ENOTDIR') return { ...env };
    throw new Error(`cannot read ${file} (${err.code})`);
  }
  if (process.platform !== 'win32' && fs.statSync(file).mode & 0o077) {
    warn(`WARNING: other users can read ${file}. Run: chmod 600 "${file}"`);
  }
  const set = Object.fromEntries(Object.entries(env).filter(([, v]) => v)); // an empty variable does not hide the file
  return { ...parseEnv(text.replace(/^\uFEFF/, '')), ...set };
}

module.exports = { loadSettings, settingsFile };
