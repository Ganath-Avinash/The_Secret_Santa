import Hero from '../components/landing/Hero.jsx';
import HowItWorks from '../components/landing/HowItWorks.jsx';
import Demo from '../components/landing/Demo.jsx';
import Roles from '../components/landing/Roles.jsx';
import EnvelopeReveal from '../components/landing/EnvelopeReveal.jsx';
import Features from '../components/landing/Features.jsx';
import SplitBands from '../components/landing/SplitBands.jsx';
import Seasons from '../components/landing/Seasons.jsx';
import Faq from '../components/landing/Faq.jsx';
import Newsletter from '../components/landing/Newsletter.jsx';

export default function Landing() {
  return (
    <>
      <Hero />
      <HowItWorks />
      <Demo />
      <Roles />
      <EnvelopeReveal />
      <Features />
      <SplitBands />
      <Seasons />
      <Faq />
      <Newsletter />
    </>
  );
}
