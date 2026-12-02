const { PassThrough, Writable } = require('node:stream');
const tar = require('tar8');

// SQLite needs extraction to finish before removing its VERSION file.
// node-gyp needs a Node writable whose finish waits for header extraction.
// Keep archive parsing and containment checks entirely inside patched tar 8.
function extract({ sync, ...options } = {}) {
  if (sync) return tar.extractSync(options);
  if (options.file || options.input) return tar.extract(options);

  const input = new PassThrough();
  const extraction = Promise.resolve().then(() => tar.extract({
    ...options,
    input: input.iterator({ destroyOnReturn: false }),
  }));
  const writable = new Writable({
    write(chunk, encoding, callback) {
      input.write(chunk, encoding, callback);
    },
    final(callback) {
      input.end();
      extraction.then(() => callback(), callback);
    },
    destroy(error, callback) {
      input.destroy(error || undefined);
      callback(error);
    },
  });
  input.on('error', error => writable.destroy(error));
  // tar 8 may stop reading at archive EOF before the download finishes.
  // Drain its remaining padding without destroying the pipeline's writable.
  extraction.then(() => input.resume(), error => writable.destroy(error));
  return writable;
}

module.exports = { extract, x: extract };
