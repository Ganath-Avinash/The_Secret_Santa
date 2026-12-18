import { Link } from 'react-router-dom';
import Icon from '../Icon.jsx';
import Reveal from '../Reveal.jsx';

function Band({ id, flip, eyebrow, title, text, points, img, alt, cta }) {
  return (
    <section id={id} className="section" aria-labelledby={`${id}-title`}>
      <div className={`container split${flip ? ' flip' : ''}`}>
        <Reveal><img src={img} alt={alt} width="1200" height="900" loading="lazy" /></Reveal>
        <Reveal delay={0.1}>
          <span className="eyebrow">{eyebrow}</span>
          <h2 id={`${id}-title`}>{title}</h2>
          <p>{text}</p>
          <ul>{points.map((p) => <li key={p}><Icon name="check" />{p}</li>)}</ul>
          <Link to={cta[1]} className="btn btn-primary">{cta[0]} <Icon name="arrow" /></Link>
        </Reveal>
      </div>
    </section>
  );
}

export default function SplitBands() {
  return (
    <>
      <Band id="repair" eyebrow="Plans change" title="Quiet dropout repair"
        text="Life gets in the way. When someone has to step out, the draw is mended without a group announcement or a spoiled secret."
        points={['The leaver\'s Santa simply gets a new person to gift', 'Only the two affected people get a gentle note', 'Nobody learns who had drawn whom']}
        img="/assets/invites.webp" alt="Cream envelopes sealed with green wax leaf stamps beside a kraft gift and a ceramic mug"
        cta={['Start a draw', '/auth?mode=signup']} />
      <div className="alt-bg">
        <Band id="wishlists" flip eyebrow="Gifts people actually want" title="Wishlists that make it easy"
          text="Each person adds three to ten ideas. Every price must fit the group budget, and your Santa gets a quick ten-second peek before they shop."
          points={['3 to 10 items per wishlist', 'Prices checked against your group\'s budget in ₹', 'Purchase proof and a 7-day timeline for every gift']}
          img="/assets/wishlist.webp" alt="Flat lay of a wrapped gift with olive ribbon, a candle, a knitted scarf and a blank note card"
          cta={['Build a wishlist', '/wishlist']} />
      </div>
    </>
  );
}
