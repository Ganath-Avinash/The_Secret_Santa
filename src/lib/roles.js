// Shared by UI and API. O = organizer only, OP = organizer + participant, P = participant only.
export const ROLES = ['O', 'OP', 'P'];

export const ROLE_INFO = {
  O: { title: 'Organizer', tag: 'O', blurb: 'Create groups, add members by email and start the draw. You help run it, but you don’t give or receive a gift.', icon: 'users' },
  OP: { title: 'Organizer + Participant', tag: 'O + P', blurb: 'Do everything an organizer does and take part too: you give one gift and receive one.', icon: 'gift' },
  P: { title: 'Participant', tag: 'P', blurb: 'Join a private group with an invite link, or jump into a public group in your budget. Give one gift, receive one.', icon: 'heart' },
};

// Participants get gifts delivered, so they need an address. Organizer-only users don't.
export const needsAddress = (role) => role === 'OP' || role === 'P';

export const hasAddress = (u) => Boolean(u?.addressLine && u?.city && u?.state && u?.pincode);

export const profileComplete = (u) => Boolean(u?.name && u?.role && (!needsAddress(u.role) || hasAddress(u)));
