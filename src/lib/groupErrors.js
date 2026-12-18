const MESSAGES = {
  role_cannot_participate: 'Your role is Organizer only, so you can’t join as a participant. Change your role to Organizer + Participant to take part.',
  role_cannot_organize: 'Only organizers can create groups. Change your role first.',
  profile_incomplete: 'Add your delivery address before joining a group.',
  group_closed: 'This group is no longer open.',
  group_full: 'This group is full.',
  removed: 'The organizer removed you from this group.',
  not_found: 'We couldn’t find that group. Check the link and try again.',
  too_many_open_groups: 'You already have 10 open groups. Cancel one first.',
  no_valid_emails: 'No valid email addresses found.',
  too_many_emails: 'Add up to 20 emails at a time.',
};
export const groupMsg = (e) => MESSAGES[e?.code] || 'Something went wrong. Please try again.';
