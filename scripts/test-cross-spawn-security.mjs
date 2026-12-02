import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

const require = createRequire(new URL('../app/package.json', import.meta.url));
const { sync: spawn } = require('cross-spawn');

test('Windows batch arguments remain literal (GHSA-ghv9-86vm-4v8m)', {
  skip: process.platform !== 'win32' && 'Windows-specific command parsing', timeout: 10_000,
}, async t => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'orbitpage-spawn-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const child = path.join(root, 'arguments.cjs');
  const command = path.join(root, 'forward.cmd');
  await fs.writeFile(child, 'console.log(JSON.stringify(process.argv.slice(2)));\n');
  await fs.writeFile(command, `@echo off\r\n"${process.execPath}" "${child}" %*\r\n`);

  for (const argument of ['ordinary value', '" & echo injected>escaped.txt & rem "']) {
    const result = spawn(command, [argument], { cwd: root, encoding: 'utf8', timeout: 3000 });
    assert.equal(result.status, 0, result.stderr || String(result.error));
    assert.deepEqual(JSON.parse(result.stdout.trim()), [argument]);
    await assert.rejects(fs.stat(path.join(root, 'escaped.txt')), { code: 'ENOENT' });
  }
  assert.throws(() => spawn(command, ['first\r\nsecond'], { cwd: root }), TypeError);
});
