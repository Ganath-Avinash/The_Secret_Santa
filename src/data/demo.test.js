import { describe, expect, it } from 'vitest';
import { DEMO_VIDEO_URL, youtubeId } from './demo.js';

describe('youtubeId', () => {
  it('reads the id from every common YouTube link shape', () => {
    for (const u of ['https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'https://youtu.be/dQw4w9WgXcQ?t=5', 'https://www.youtube.com/embed/dQw4w9WgXcQ', 'https://www.youtube.com/shorts/dQw4w9WgXcQ']) expect(youtubeId(u)).toBe('dQw4w9WgXcQ');
  });
  it('treats the placeholder and non-YouTube links as no video', () => {
    expect(youtubeId(DEMO_VIDEO_URL)).toBeNull();
    expect(youtubeId('https://vimeo.com/123')).toBeNull();
    expect(youtubeId('not a url')).toBeNull();
  });
});
