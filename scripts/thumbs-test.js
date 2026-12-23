'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { findPhotos } = require('./thumbs');

// 1×1 PNG
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const run = (...args) => spawnSync(process.execPath, [path.join(__dirname, 'thumbs.js'), ...args], { encoding: 'utf8' });

function withDir(files, fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'photo dir-'));
  try { files.forEach((f) => fs.writeFileSync(path.join(dir, f), PNG)); fn(dir); } finally { fs.rmSync(dir, { recursive: true }); }
}

test('finds every image type in any case, in number order', () => {
  withDir(['Bike-10.JPG', 'Bike-2.HEIC', 'bike-1.jpeg', 'Other-1.png', 'README.txt', '._Bike-3.jpg'], (dir) => {
    assert.deepStrictEqual(findPhotos(dir, 'Bike-'), ['bike-1.jpeg', 'Bike-2.HEIC', 'Bike-10.JPG']);
  });
});

test('CLI prints a readable path for each photo and applies the limit', () => {
  withDir(['A-1.png', 'A-2.png', 'A-3.png'], (dir) => {
    const lines = run(dir, 'A-', '--limit', '2').stdout.trim().split('\n');
    assert.strictEqual(lines.length, 3);
    const [name, view] = lines[0].split('\t');
    assert.strictEqual(name, 'A-1.png');
    assert.ok(fs.existsSync(view));
    assert.strictEqual(lines[2], 'Showing 2 of 3 photos');
  });
});

test('CLI reports a missing folder and an unmatched prefix', () => {
  assert.match(run('/no/such/dir').stdout, /does not exist/);
  withDir(['A-1.png'], (dir) => assert.match(run(dir, 'B-').stdout, /1 other photo/));
});
