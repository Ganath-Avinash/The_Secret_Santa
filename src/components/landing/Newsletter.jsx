import { Link } from 'react-router-dom';
import Icon from '../Icon.jsx';
import Reveal from '../Reveal.jsx';

// Closing call to action. (Replaces a mailing-list form that did not store anything.)
export default function Newsletter() {
  return (
    <section id="start" className="news" aria-labelledby="news-title">
      <Reveal className="container news-in">
        <div>
          <span className="eyebrow">Ready when you are</span>
          <h2 id="news-title">Start your circle in two minutes</h2>
          <p>Sign in with a code, pick a budget, share one link. We handle the draw, the reminders and the reveal.</p>
        </div>
        <div className="news-cta">
          <Link className="btn btn-primary btn-lg" to="/auth?mode=signup">Start a draw <Icon name="arrow" /></Link>
          <Link className="btn btn-ghost btn-lg" to="/how-it-works">Read the guide</Link>
        </div>
      </Reveal>
    </section>
  );
}
