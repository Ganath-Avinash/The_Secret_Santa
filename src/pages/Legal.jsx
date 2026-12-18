import { Link } from 'react-router-dom';

const UPDATED = '18 December 2026';

function Doc({ title, children }) {
  return (
    <section className="onb"><div className="onb-in onb-narrow legal">
      <span className="pill">Last updated {UPDATED}</span>
      <h1>{title}</h1>
      {children}
    </div></section>
  );
}

export function Privacy() {
  return (
    <Doc title="Privacy policy">
      <p className="onb-sub">The short version: we keep what a Secret Santa needs to work, we show it only to the people who need it, and you can download or delete all of it whenever you like.</p>

      <h2>What we keep</h2>
      <ul>
        <li><strong>Your account:</strong> name, email, role and the delivery address you add (address line, city, state, pincode and an optional phone number).</li>
        <li><strong>What you do in a group:</strong> wishlists, chat messages, task answers, purchase details and the receipt photo you upload.</li>
        <li><strong>Sign-in:</strong> a one-time 6-digit code (stored only as a hash and deleted when used or expired) and a session cookie. There are no passwords.</li>
        <li>We do not use advertising or tracking cookies and we do not sell data.</li>
      </ul>

      <h2>Who can see it</h2>
      <ul>
        <li><strong>Your delivery address</strong> is shown only to your Secret Santa, after the draw. Nobody else in the group sees it, including the organizer.</li>
        <li><strong>Your match</strong> stays secret from you until the group reveal. An organizer who is not playing can see the pairings of their private group, and an organizer who is also playing cannot.</li>
        <li><strong>Receipt photos</strong> are visible to the Santa who uploaded them and to the organizer of a private group. They are served only to signed-in people with a right to see them.</li>
        <li><strong>Wishlists</strong> are visible to your Santa. In a private group the organizer may choose to share them with everyone in that group.</li>
      </ul>

      <h2>Who processes it for us</h2>
      <p>The database is hosted on Supabase, the site runs on Vercel and sign-in and group emails are sent through Resend. They process data only to run the service for us.</p>

      <h2>How long we keep it</h2>
      <p>Group data stays until you delete your account or the group is deleted. Sign-in codes are removed within minutes. When you delete your account we remove your profile, wishlists, receipts, notifications and messages right away.</p>

      <h2>Your rights</h2>
      <ul>
        <li><strong>Access and portability:</strong> download everything we hold about you as a file from your <Link to="/account">account page</Link>.</li>
        <li><strong>Correction:</strong> edit your name, address and phone from the same page or your profile.</li>
        <li><strong>Deletion:</strong> delete your account from the account page. If you are in a running group we repair the draw quietly so nobody is left without a match.</li>
        <li>If you are in India, the Digital Personal Data Protection Act gives you these rights. If you are in the EU or UK, the GDPR does. Write to us if you want help using them.</li>
      </ul>

      <h2>Children</h2>
      <p>The Secret Santa is meant for people aged 18 and over. Please do not sign up on behalf of a younger child.</p>

      <h2>Changes and contact</h2>
      <p>If this policy changes in a way that matters we will say so on the site. Questions: reply to any email we send you, or write to the address on your sign-in emails.</p>
    </Doc>
  );
}

export function Terms() {
  return (
    <Doc title="Terms of use">
      <p className="onb-sub">Plain-language terms for using The Secret Santa. By signing in you agree to them.</p>

      <h2>What this is</h2>
      <p>A tool that helps friends, families and teams run a gift exchange. We match people, keep the match private and send reminders. We do not buy, ship or insure gifts and we are not a party to any exchange.</p>

      <h2>Your account</h2>
      <ul>
        <li>Use your real name and an email you control. You are responsible for what happens under your account.</li>
        <li>You must be 18 or over.</li>
        <li>You can delete your account at any time from the <Link to="/account">account page</Link>.</li>
      </ul>

      <h2>Being a good Santa</h2>
      <ul>
        <li>Keep your match secret until the reveal.</li>
        <li>Spend within the group budget and send a real, safe gift. No illegal, harmful or unwanted items.</li>
        <li>Use delivery addresses only to send your gift. Do not store, share or contact people through them.</li>
        <li>Be kind in chat. No harassment, spam or impersonation. Organizers can remove people who break this.</li>
      </ul>

      <h2>Organizers</h2>
      <p>If you run a group you decide who is invited and you may cancel it. Please tell your people before you draw, and only add people who have agreed to take part.</p>

      <h2>Receipt photos and content</h2>
      <p>Only upload receipts you are happy for your organizer to see, with card numbers and personal details covered. You keep ownership of what you write; you allow us to store and show it to the people described in the privacy policy so the service can work.</p>

      <h2>Availability and liability</h2>
      <p>We work hard to keep the service up but it is provided as it is. We are not responsible for gifts that are late, lost, wrong or not sent, or for disagreements between players. To the extent the law allows, our liability is limited to the amount you paid us, which is nothing for the free service.</p>

      <h2>Stopping or changing</h2>
      <p>We may suspend accounts that abuse the service, and we may update these terms. Continuing to use the site after a change means you accept it. Read how we handle your data in the <Link to="/privacy">privacy policy</Link>.</p>
    </Doc>
  );
}
