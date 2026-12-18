// Mini-task bank, clues and dares. Shared by the API (authoritative) and the UI (labels only).
export const TASK_HOURS = 24;
export const MAX_TASKS = 3;

export const TASK_BANK = [
  { id: 'song', title: 'Name a song you could listen to on repeat' },
  { id: 'snack', title: 'Tell your Santa your favourite snack' },
  { id: 'weekend', title: 'Describe your perfect lazy weekend in one sentence' },
  { id: 'colour', title: 'Which colour makes you happiest, and why?' },
  { id: 'trip', title: 'Where would you go on a surprise trip?' },
  { id: 'hobby', title: 'Share a hobby you would love to try' },
];
export const taskTitle = (id) => TASK_BANK.find((t) => t.id === id)?.title ?? null;

// Playful, harmless dares shown to a Santa whose receiver missed a task.
export const DARES = [
  'Dare: hum a holiday tune for 10 seconds, loudly.',
  'Dare: wear something red for the rest of today.',
  'Dare: tell one person a terrible, harmless joke.',
  'Dare: do five jumping jacks while saying "ho ho ho".',
  'Dare: take a dramatic sip of your drink, as if it were a toast.',
];
export const dareFor = (n) => DARES[Math.abs(n) % DARES.length];

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// The n-th clue (0-based) comes only from details the Santa gave themself: city, join month, name.
export function clueFor(n, { city, name, joinedAt }) {
  const first = String(name || '').trim().split(/\s+/)[0] || '';
  const clues = [
    city ? `Your Santa lives in a city that starts with “${city.trim()[0].toUpperCase()}”.` : null,
    joinedAt ? `Your Santa joined this group in ${MONTHS[new Date(joinedAt).getMonth()]}.` : null,
    first ? `Your Santa’s first name has ${first.length} letters.` : null,
  ].filter(Boolean);
  return clues[n] ?? clues[clues.length - 1] ?? 'Your Santa is smiling about this.';
}
