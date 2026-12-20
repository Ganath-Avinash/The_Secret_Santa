import { useState } from 'react';
import Reveal from '../Reveal.jsx';
import { DEMO_VIDEO_URL, youtubeId } from '../../data/demo.js';

const steps = ['Sign in with a code', 'Create a group', 'Add wishlists', 'Draw names', 'Buy and deliver', 'The reveal'];

// A poster first, and the player only loads when someone presses play (privacy-friendly and fast).
// The link to change lives in src/data/demo.js.
export default function Demo() {
  const id = youtubeId(DEMO_VIDEO_URL);
  const [playing, setPlaying] = useState(false);
  return (
    <section id="demo" className="section" aria-labelledby="demo-title">
      <div className="container">
        <Reveal className="section-head">
          <span className="eyebrow">See it in action</span>
          <h2 id="demo-title">Watch how it works</h2>
          <p>A short walkthrough, from creating a group to the final reveal.</p>
        </Reveal>
        <Reveal className="demo-frame">
          {playing && id ? (
            <iframe src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`} title="The Secret Santa demo video" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
          ) : (
            <button type="button" className="demo-poster" disabled={!id} onClick={() => setPlaying(true)} aria-label={id ? 'Play the demo video' : 'Demo video coming soon'}>
              <span className="demo-play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg></span>
              <strong>{id ? 'Play the demo' : 'Demo video coming soon'}</strong>
              <span>{id ? 'A few minutes, no sound needed' : 'We are recording the walkthrough'}</span>
            </button>
          )}
        </Reveal>
        <ol className="demo-steps" aria-label="What the video covers">{steps.map((s) => <li key={s}>{s}</li>)}</ol>
      </div>
    </section>
  );
}
