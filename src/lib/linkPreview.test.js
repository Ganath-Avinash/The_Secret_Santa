import http from 'node:http';
import { describe, expect, it } from 'vitest';
import { buildPreview, isPublicAddress, parseMeta, sniffImage } from './linkPreview.js';

describe('address checks (SSRF)', () => {
  it.each(['127.0.0.1', '10.1.2.3', '172.16.0.1', '172.31.255.255', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '224.0.0.1', '255.255.255.255',
    '::1', '::', 'fe80::1', 'fd00::1', 'fc00::1', '::ffff:127.0.0.1', '::ffff:7f00:1', '::ffff:10.0.0.1', '64:ff9b::7f00:1', 'not-an-ip'])('blocks %s', (ip) => {
    expect(isPublicAddress(ip)).toBe(false);
  });
  it.each(['8.8.8.8', '93.184.216.34', '172.32.0.1', '2606:4700:4700::1111', '::ffff:8.8.8.8'])('allows %s', (ip) => {
    expect(isPublicAddress(ip)).toBe(true);
  });
});

describe('parseMeta', () => {
  const html = `<html><head><title> Fallback  title </title>
    <meta property="og:title" content="Noise &amp; Silence Earphones">
    <meta content='ShopCo' property='og:site_name'>
    <meta property="og:image" content="/img/e.jpg">
    <script>var x = '<meta property="og:title" content="evil">';</script></head></html>`;
  it('reads Open Graph tags, decodes entities and resolves relative images', () => {
    expect(parseMeta(html, 'https://shop.example/p/1')).toEqual({ title: 'Noise & Silence Earphones', site: 'ShopCo', image: 'https://shop.example/img/e.jpg' });
  });
  it('falls back to <title> and ignores non-http images', () => {
    expect(parseMeta('<title>Hello</title><meta property="og:image" content="javascript:alert(1)">', 'https://a.example/')).toEqual({ title: 'Hello', site: null, image: null });
  });
});

describe('sniffImage', () => {
  it('accepts real rasters by their bytes and refuses SVG/HTML', () => {
    const pad = Buffer.alloc(16);
    expect(sniffImage(Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), pad]))).toBe('image/jpeg');
    expect(sniffImage(Buffer.concat([Buffer.from([0x89]), Buffer.from('PNG'), pad]))).toBe('image/png');
    expect(sniffImage(Buffer.concat([Buffer.from('RIFF....WEBP'), pad]))).toBe('image/webp');
    expect(sniffImage(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toBeNull();
  });
});

describe('buildPreview never reaches private addresses', () => {
  it('returns null for a local server and never connects to it', async () => {
    let hits = 0;
    const srv = http.createServer((_q, r) => { hits++; r.setHeader('content-type', 'text/html'); r.end('<title>secret</title>'); });
    await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
    const { port } = srv.address();
    try {
      expect(await buildPreview(`http://127.0.0.1:${port}/`)).toBeNull();
      expect(await buildPreview('http://localhost/')).toBeNull();
      expect(await buildPreview('http://[::1]/')).toBeNull();
      expect(await buildPreview('http://169.254.169.254/latest/meta-data/')).toBeNull();
      expect(await buildPreview('ftp://example.com/x')).toBeNull();
      expect(await buildPreview('http://example.com:8080/')).toBeNull();
      expect(hits).toBe(0);
    } finally { srv.close(); }
  });
});
