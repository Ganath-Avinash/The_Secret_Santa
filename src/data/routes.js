// Placeholder routes for pages defined in the spec. Replace one by one with real pages in src/pages/.
export const placeholderRoutes = [
  { path: 'auth', title: 'Sign in / Sign up', eyebrow: 'Step 1', blurb: 'Two-column sign in and sign up with email verification (OTP).', points: ['Full name, email + OTP, password', 'Delivery address is collected later, on the Details step'] },
  { path: 'options', title: 'Choose your role', eyebrow: 'Step 2', blurb: 'Read how it works, then pick Organizer (O), Organizer + Participant (O + P) or Participant (P).', points: ['Instructions card before committing', 'Three role cards'] },
  { path: 'details', title: 'Your details', eyebrow: 'Step 3', blurb: 'Confirm the profile details used for matching and delivery.', points: ['Full name, email', 'Shipping / delivery address'] },
  { path: 'group', title: 'Group', eyebrow: 'Step 4', blurb: 'Create a private circle and invite friends, or join a random budget-tier pool of 10 to 20 people. OTP secured.', points: ['Add friends (private group)', 'Join a random group', 'Email invites'] },
  { path: 'wishlist', title: 'Wishlist & reveal', eyebrow: 'Step 5', blurb: 'Add 3 to 10 wishlist items, then reveal who you are gifting.', points: ['Budget-matched gift discovery', 'Order proof, buy and delivery dates', 'Emergency cancellation with a quiet sorry message'] },
  { path: 'game', title: 'Games', eyebrow: 'Coming later', blurb: 'A modular space reserved for icebreakers and mini-games.', points: ['Plug-in architecture, no games yet'] },
];

export const navLinks = [
  { label: 'Home', to: '/' },
  { label: 'How it works', to: '/#how' },
  { label: 'Roles', to: '/#roles' },
  { label: 'Features', to: '/#features' },
  { label: 'Seasons', to: '/#seasons' },
  { label: 'FAQ', to: '/#faq' },
];
