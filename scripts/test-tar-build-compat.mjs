import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs/promises';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { test } from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { gzipSync } from 'node:zlib';

const require = createRequire(new URL('../app/server/package.json', import.meta.url));
const tar = require('tar');

// Independent ustar fixtures: do not use the parser under test to encode them.
function archive(entries) {
  const blocks = [];
  for (const { name, body = '', type = '0', link = '' } of entries) {
    const data = Buffer.from(body);
    const header = Buffer.alloc(512);
    header.write(name, 0, 100);
    for (const [offset, length, value] of [[100, 8, 0o755], [108, 8, 0], [116, 8, 0], [124, 12, data.length], [136, 12, 0]]) {
      header.write(value.toString(8).padStart(length - 1, '0') + '\0', offset, length);
    }
    header.fill(32, 148, 156);
    header.write(type, 156, 1);
    header.write(link, 157, 100);
    header.write('ustar\0', 257, 6);
    header.write('00', 263, 2);
    const checksum = header.reduce((sum, byte) => sum + byte, 0);
    header.write(checksum.toString(8).padStart(6, '0') + '\0 ', 148, 8);
    blocks.push(header, data, Buffer.alloc((512 - data.length % 512) % 512));
  }
  return Buffer.concat([...blocks, Buffer.alloc(1024)]);
}

function pax(key, value) {
  const body = ` ${key}=${value}\n`;
  let length = Buffer.byteLength(body) + 1;
  while (Buffer.byteLength(`${length}${body}`) !== length) length = Buffer.byteLength(`${length}${body}`);
  return `${length}${body}`;
}

async function fixture(t) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'orbitpage-tar-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const cwd = path.join(root, 'extract');
  await fs.mkdir(cwd);
  return { root, cwd };
}

async function extract(mode, bytes, cwd, options = {}) {
  if (mode === 'stream') {
    // Cross header, body and gzip boundaries as a real network response does.
    const chunks = function* () {
      for (let offset = 0; offset < bytes.length; offset += 37) yield bytes.subarray(offset, offset + 37);
    };
    await pipeline(Readable.from(chunks()), tar.extract({ cwd, ...options }));
  } else {
    const file = path.join(cwd, '..', 'fixture.tar.gz');
    await fs.writeFile(file, bytes);
    await tar.extract({ cwd, file, sync: mode === 'sync', ...options });
  }
}

test('SQLite extractor finishes synchronously before VERSION cleanup', async t => {
  const { root, cwd } = await fixture(t);
  const file = path.join(root, 'sqlite-autoconf-fixture.tar.gz');
  await fs.writeFile(file, gzipSync(archive([
    { name: 'sqlite-autoconf-fixture/sqlite3.c', body: '/* SQLite source */' },
    { name: 'sqlite-autoconf-fixture/VERSION', body: 'fixture' },
  ])));
  const extractor = path.join(path.dirname(require.resolve('sqlite3/package.json')), 'deps', 'extract.js');
  const result = spawnSync(process.execPath, [extractor, file, cwd], { encoding: 'utf8', timeout: 10_000 });
  assert.equal(result.status, 0, result.stderr || String(result.error));
  assert.equal(await fs.readFile(path.join(cwd, 'sqlite-autoconf-fixture/sqlite3.c'), 'utf8'), '/* SQLite source */');
  await assert.rejects(fs.stat(path.join(cwd, 'sqlite-autoconf-fixture/VERSION')), { code: 'ENOENT' });
});

for (const mode of ['sync', 'file', 'stream']) {
  test(`${mode}: valid headers preserve strip, filter and completion`, { timeout: 10_000 }, async t => {
    const { cwd } = await fixture(t);
    const warnings = [];
    await extract(mode, gzipSync(archive([
      { name: 'node/include/node.h', body: '#define ORBITPAGE_HEADER 1' },
      { name: 'node/ignored.txt', body: 'not a header' },
    ])), cwd, { strip: 1, filter: name => name.endsWith('.h'), onwarn: (...args) => warnings.push(args) });
    assert.equal(await fs.readFile(path.join(cwd, 'include/node.h'), 'utf8'), '#define ORBITPAGE_HEADER 1');
    await assert.rejects(fs.stat(path.join(cwd, 'ignored.txt')), { code: 'ENOENT' });
    assert.deepEqual(warnings, []);
  });

  test(`${mode}: rejects parent traversal without writing outside cwd`, { timeout: 10_000 }, async t => {
    const { root, cwd } = await fixture(t);
    const canary = path.join(root, 'outside.txt');
    await fs.writeFile(canary, 'unchanged');
    await assert.rejects(extract(mode, archive([{ name: '../outside.txt', body: 'overwritten' }]), cwd, { strict: true }));
    assert.equal(await fs.readFile(canary, 'utf8'), 'unchanged');
  });

  test(`${mode}: rejects non-finite PAX sizes`, { timeout: 10_000 }, async t => {
    const { cwd } = await fixture(t);
    await assert.rejects(extract(mode, archive([
      { name: 'PaxHeader', type: 'x', body: pax('size', 'Infinity') },
      { name: 'payload', body: 'invalid size' },
    ]), cwd, { strict: true }));
  });

  test(`${mode}: rejects chained symlink escape (GHSA-3wwj-8j6r-q339)`, {
    skip: process.platform === 'win32' && 'requires POSIX symlink semantics', timeout: 10_000,
  }, async t => {
    const { cwd } = await fixture(t);
    await assert.rejects(extract(mode, archive([
      { name: 'sub/', type: '5' },
      { name: 'sub/up', type: '2', link: '..' },
      { name: 'esc', type: '2', link: 'sub/up/..' },
    ]), cwd, { strict: true }));
    await assert.rejects(fs.lstat(path.join(cwd, 'esc')), { code: 'ENOENT' });
  });
}

test('stream extraction propagates source failure without hanging', { timeout: 10_000 }, async t => {
  const { cwd } = await fixture(t);
  const chunks = async function* () {
    yield archive([{ name: 'header.h', body: 'x'.repeat(4096) }]).subarray(0, 600);
    throw new Error('interrupted download');
  };
  await assert.rejects(pipeline(Readable.from(chunks()), tar.extract({ cwd })), /interrupted download/);
});

test('stream extraction propagates parser failure without hanging', { timeout: 10_000 }, async t => {
  const { cwd } = await fixture(t);
  await assert.rejects(pipeline(Readable.from([Buffer.from('not an archive')]), tar.extract({ cwd, strict: true })));
});

test('stream extraction drains large trailing padding after archive EOF', { timeout: 10_000 }, async t => {
  const { cwd } = await fixture(t);
  const bytes = Buffer.concat([archive([{ name: 'header.h', body: 'header' }]), Buffer.alloc(1024 * 1024)]);
  const chunks = async function* () {
    for (let offset = 0; offset < bytes.length; offset += 4096) {
      yield bytes.subarray(offset, offset + 4096);
      await setImmediate();
    }
  };
  await pipeline(Readable.from(chunks()), tar.extract({ cwd }), { signal: AbortSignal.timeout(3000) });
  assert.equal(await fs.readFile(path.join(cwd, 'header.h'), 'utf8'), 'header');
});

test('stream extraction preserves large gzip contents with backpressure', { timeout: 10_000 }, async t => {
  const { cwd } = await fixture(t);
  const body = randomBytes(256 * 1024);
  await extract('stream', gzipSync(archive([{ name: 'large.h', body }])), cwd);
  assert.deepEqual(await fs.readFile(path.join(cwd, 'large.h')), body);
});

test('stream extraction still propagates source errors after archive EOF', { timeout: 10_000 }, async t => {
  const { cwd } = await fixture(t);
  const chunks = async function* () {
    yield archive([{ name: 'header.h', body: 'header' }]);
    await setImmediate();
    await setImmediate();
    throw new Error('download failed after archive EOF');
  };
  await assert.rejects(pipeline(Readable.from(chunks()), tar.extract({ cwd })), /download failed after archive EOF/);
});
