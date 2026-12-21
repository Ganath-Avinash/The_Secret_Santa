import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { DEMO_VIDEO_FILE, DEMO_POSTER_FILE, DEMO_YOUTUBE_URL } from './demo.js';

describe('demo video', () => {
  it('points at files that are committed under public/', () => {
    expect(existsSync(`public${DEMO_VIDEO_FILE}`)).toBe(true);
    expect(existsSync(`public${DEMO_POSTER_FILE}`)).toBe(true);
  });
  it('links to the real YouTube video', () => {
    expect(new URL(DEMO_YOUTUBE_URL).hostname).toBe('youtu.be');
    expect(new URL(DEMO_YOUTUBE_URL).pathname).toBe('/F1tP_QkXBdM');
  });
});
