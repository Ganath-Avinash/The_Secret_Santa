import { describe, it, expect, vi } from 'vitest';
import health from './health.js';

function run(method) {
  const res = { headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(b) { this.body = b; this.writableEnded = true; } };
  return health({ method }, res).then(() => res);
}

describe('/api/health', () => {
  it('returns 503 with db:false when DATABASE_URL is missing', async () => {
    delete process.env.DATABASE_URL;
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await run('GET');
    expect(res.statusCode).toBe(503);
    expect(JSON.parse(res.body).checks).toEqual({ api: true, db: false });
  });
  it('rejects non-GET', async () => {
    const res = await run('POST');
    expect(res.statusCode).toBe(405);
  });
});
