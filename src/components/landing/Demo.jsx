import Reveal from '../Reveal.jsx';
import { DEMO_VIDEO_FILE, DEMO_POSTER_FILE, DEMO_YOUTUBE_URL } from '../../data/demo.js';

const steps = ['Sign in with a code', 'Create a group', 'Add wishlists', 'Draw names', 'Buy and deliver', 'The reveal'];

// The video is a file that lives in this repo (public/assets), played by the browser's own <video> element.
// preload="none" means nothing is downloaded until someone presses play, so the page stays fast.
export default function Demo() {
  return (
    <section id="demo" className="section" aria-labelledby="demo-title">
      <div className="container">
        <Reveal className="section-head">
          <span className="eyebrow">See it in action</span>
          <h2 id="demo-title">Watch how it works</h2>
          <p>A short walkthrough, from creating a group to the final reveal.</p>
        </Reveal>
        <Reveal className="demo-frame">
          <video controls playsInline preload="none" poster={DEMO_POSTER_FILE} aria-label="The Secret Santa demo video">
            <source src={DEMO_VIDEO_FILE} type="video/mp4" />
            Your browser cannot play this video. <a href={DEMO_YOUTUBE_URL}>Watch it on YouTube</a>.
          </video>
        </Reveal>
        <ol className="demo-steps" aria-label="What the video covers">{steps.map((s) => <li key={s}>{s}</li>)}</ol>
        <p className="demo-alt"><a href={DEMO_YOUTUBE_URL} target="_blank" rel="noopener noreferrer">Prefer YouTube? Watch it there</a></p>
      </div>
    </section>
  );
}
