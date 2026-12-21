import { expect, it } from 'vitest';
import { httpsListenerSettings } from './https-listener-settings.js';

it('keeps the self-signed listener disabled by default', () => {
  expect(httpsListenerSettings({})).toEqual({ enabled: false, port: 8443 });
});

it('uses the OSS HTTPS settings independently of the HTTP listener', () => {
  expect(httpsListenerSettings({ OSS_HTTPS_ENABLED: 'TRUE', OSS_HTTPS_PORT: '9443', PORT: '8080' }))
    .toEqual({ enabled: true, port: 9443 });
});

it('accepts existing names on upgrade and respects explicit overrides', () => {
  const old = { ENABLE_HTTPS: '1', SSL_PORT: '9443' };
  expect(httpsListenerSettings(old)).toEqual({ enabled: true, port: 9443 });
  expect(httpsListenerSettings({ ...old, OSS_HTTPS_ENABLED: 'false', OSS_HTTPS_PORT: '8444' }))
    .toEqual({ enabled: false, port: 8444 });
});
