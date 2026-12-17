import { Link } from 'react-router-dom';
import Icon from './Icon.jsx';

export default function Logo() {
  return (
    <Link to="/" className="logo" aria-label="The Secret Santa, home">
      <Icon name="gift" />
      <span>The Secret Santa<small>Quietly thoughtful</small></span>
    </Link>
  );
}
