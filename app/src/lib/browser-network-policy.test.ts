import { describe, expect, it } from 'vitest';
import {
  isPrivateBrowserHostname,
  resolveSafeBrowserHttpUrl,
  resolveSafePublicHref,
  resolveSafePublicMediaUrl,
} from './browser-network-policy';

describe('browser network policy', () => {
  it('normalizes bare public domains in drafts and public links', () => {
    expect(resolveSafePublicHref(' example.com/path?q=one#two ')).toBe('https://example.com/path?q=one#two');
    expect(resolveSafePublicHref('www.example.com')).toBe('https://www.example.com/');
    expect(resolveSafePublicHref('javascript:alert(1)')).toBeNull();
    expect(resolveSafePublicHref('//example.com')).toBeNull();
  });
  it.each([
    'localhost', 'preview.localhost', '127.0.0.1', '10.0.0.8', '172.16.0.1', '192.168.1.20',
    'router', 'nas', 'router.local', '198.18.0.1', '224.0.0.1', '::ffff:127.0.0.1', '::ffff:7f00:1',
    'fc00::1', 'fe80::1', 'ff02::1', '2001:db8::1',
  ])(
    'recognizes %s as a private destination',
    (hostname) => expect(isPrivateBrowserHostname(hostname)).toBe(true),
  );

  it('blocks loopback and LAN endpoints from a public page', () => {
    expect(resolveSafeBrowserHttpUrl('http://localhost:3000/api', 'https://orbitpage.com/dashboard')).toBeNull();
    expect(resolveSafeBrowserHttpUrl('https://192.168.1.20/media', 'https://orbitpage.com/dashboard')).toBeNull();
    expect(resolveSafeBrowserHttpUrl('http://[::ffff:7f00:1]/admin', 'https://orbitpage.com/dashboard')).toBeNull();
    expect(resolveSafeBrowserHttpUrl('http://router/admin', 'https://orbitpage.com/dashboard')).toBeNull();
  });

  it('allows public HTTPS endpoints and relative same-origin paths', () => {
    expect(resolveSafeBrowserHttpUrl('https://orbitpage.net/api', 'https://orbitpage.com/dashboard')?.origin)
      .toBe('https://orbitpage.net');
    expect(resolveSafeBrowserHttpUrl('/api/orbitpage', 'https://orbitpage.com/dashboard')?.toString())
      .toBe('https://orbitpage.com/api/orbitpage');
  });

  it('keeps cross-port localhost development working', () => {
    expect(resolveSafeBrowserHttpUrl('http://127.0.0.1:3000/api', 'http://localhost:5173/admin')?.port)
      .toBe('3000');
  });

  it('rejects executable, credentialed and private public-page links', () => {
    const publicPage = 'https://orbitpage.net/example';
    expect(resolveSafePublicHref('javascript:alert(1)', publicPage)).toBeNull();
    expect(resolveSafePublicHref('https://user:pass@example.com/', publicPage)).toBeNull();
    expect(resolveSafePublicHref('http://127.0.0.1/admin', publicPage)).toBeNull();
    expect(resolveSafePublicHref('https://example.com/path', publicPage)).toBe('https://example.com/path');
    expect(resolveSafePublicHref('/menu', publicPage)).toBe('/menu');
    expect(resolveSafePublicHref('mailto:hello@example.com', publicPage)).toBe('mailto:hello@example.com');
  });

  it('allows raster media while rejecting active inline content', () => {
    const publicPage = 'https://orbitpage.net/example';
    expect(resolveSafePublicMediaUrl('/uploads/photo.webp', publicPage)).toBe('/uploads/photo.webp');
    expect(resolveSafePublicMediaUrl('data:image/png;base64,aGVsbG8=', publicPage)).toContain('data:image/png');
    expect(resolveSafePublicMediaUrl('data:image/avif;base64,aGVsbG8=', publicPage)).toContain('data:image/avif');
    expect(resolveSafePublicMediaUrl('data:image/svg+xml,<svg onload=alert(1)>', publicPage)).toBeNull();
    expect(resolveSafePublicMediaUrl('javascript:alert(1)', publicPage)).toBeNull();
  });

  it('encodes markup in newsletter image URLs and rejects private or credentialed HTTPS destinations', () => {
    const dashboard = 'https://orbitpage.com/dashboard/newsletter';
    expect(resolveSafePublicMediaUrl('https://images.example.com/photo.png?q=<img src=x onerror="alert(1)">', dashboard))
      .toBe('https://images.example.com/photo.png?q=%3Cimg%20src=x%20onerror=%22alert(1)%22%3E');
    expect(resolveSafePublicMediaUrl('https://images.example.com/photo.png?size=large&v=1', dashboard))
      .toBe('https://images.example.com/photo.png?size=large&v=1');
    expect(resolveSafePublicMediaUrl('https://user:pass@images.example.com/photo.png', dashboard)).toBeNull();
    expect(resolveSafePublicMediaUrl('https://127.0.0.1/private', dashboard)).toBeNull();
  });

  it('preserves encoded paths and signed query parameters in public media URLs', () => {
    const url = 'https://images.example.com/photo%20one.png?key=a%2Fb%3D&signature=abc%2B123';
    expect(resolveSafePublicMediaUrl(url, 'https://orbitpage.com/dashboard/newsletter')).toBe(url);
  });
});
