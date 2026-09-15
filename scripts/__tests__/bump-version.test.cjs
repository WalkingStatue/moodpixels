const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('release preparation updates all four version fields without changing native config or dependencies', () => {
  const files = new Map();
  const original = {};
  for (const file of ['app.json', 'package.json', 'package-lock.json']) {
    const filename = path.resolve(__dirname, '../..', file);
    original[file] = JSON.parse(fs.readFileSync(filename, 'utf8'));
    files.set(filename, JSON.stringify(original[file]));
  }
  const version = '0.2.0-preview.99';
  vm.runInNewContext(fs.readFileSync(path.resolve(__dirname, '../bump-version.js'), 'utf8'), {
    __dirname: path.resolve(__dirname, '..'),
    process: { argv: ['node', 'bump-version.js', version] },
    console: { log() {} },
    require(name) {
      if (name === 'path') return path;
      assert.equal(name, 'fs');
      return {
        readFileSync(filename) { assert.ok(files.has(filename)); return files.get(filename); },
        writeFileSync(filename, value) { assert.ok(files.has(filename)); files.set(filename, value); },
      };
    },
  });
  for (const [file, before] of Object.entries(original)) {
    const after = JSON.parse(files.get(path.resolve(__dirname, '../..', file)));
    if (file === 'app.json') before.expo.version = version;
    else before.version = version;
    if (file === 'package-lock.json') before.packages[''].version = version;
    assert.deepEqual(after, before);
  }
});
