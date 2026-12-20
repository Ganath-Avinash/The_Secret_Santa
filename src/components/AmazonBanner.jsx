import Icon from './Icon.jsx';
import { AmazonIcon } from './WishItem.jsx';
import { amazonBudgetUrl } from '../lib/amazon.js';

// A banner that opens Amazon with gifts already limited to the group's budget.
export default function AmazonBanner({ budget }) {
  return (
    <a className="amazon-banner" href={amazonBudgetUrl(budget)} target="_blank" rel="noopener noreferrer">
      <span className="amazon-banner-logo"><AmazonIcon /></span>
      <span className="amazon-banner-text"><strong>Browse gifts on Amazon up to ₹{budget}</strong><span>Opens amazon.in with your group's budget already set.</span></span>
      <Icon name="arrow" />
    </a>
  );
}
