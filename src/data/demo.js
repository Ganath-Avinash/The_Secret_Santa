// The demo video shown on the landing page.
//
// TO CHANGE THE VIDEO: replace the link below with your own YouTube link (watch, youtu.be, shorts or embed form all work).
// While it is not a real video id (as now) the page shows a "coming soon" poster instead of a broken player.
export const DEMO_VIDEO_URL = 'https://youtu.be/REPLACE_ME';

// Returns the 11-character YouTube id, or null for the placeholder or anything that is not a YouTube link.
export function youtubeId(url) {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, '');
    let id = null;
    if (host === 'youtu.be') id = u.pathname.slice(1);
    else if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      id = u.searchParams.get('v') || (u.pathname.match(/^\/(?:embed|shorts|live)\/([^/?]+)/) || [])[1];
    }
    return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
  } catch { return null; }
}
