import { BUY_DAYS, DAY_MS, DELIVER_DAYS } from './timeline.js';

// Calendar links for the two dates that matter. All-day events, so time zones never move them to the wrong day.
const ymd = (ms) => new Date(ms).toISOString().slice(0, 10).replace(/-/g, '');
const esc = (s) => String(s).replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');

export function calendarDates(startsAt) {
  const start = new Date(startsAt).getTime();
  return [
    { key: 'buy', title: 'Buy your Secret Santa gift', ms: start + (BUY_DAYS - 1) * DAY_MS, note: 'Last day to buy and mark your gift as bought.' },
    { key: 'deliver', title: 'Secret Santa gifts delivered', ms: start + (DELIVER_DAYS - 1) * DAY_MS, note: 'Gifts should have arrived. Receivers: say thank you in the app.' },
  ];
}

export function icsFor(groupName, startsAt, now = Date.now()) {
  const stamp = new Date(now).toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const events = calendarDates(startsAt).flatMap((d) => [
    'BEGIN:VEVENT',
    `UID:${ymd(d.ms)}-${d.key}-${esc(groupName).replace(/\s+/g, '')}@the-secret-santa`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${ymd(d.ms)}`,
    `DTEND;VALUE=DATE:${ymd(d.ms + DAY_MS)}`,
    `SUMMARY:${esc(`${d.title} (${groupName})`)}`,
    `DESCRIPTION:${esc(d.note)}`,
    'END:VEVENT',
  ]);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//The Secret Santa//EN', 'CALSCALE:GREGORIAN', ...events, 'END:VCALENDAR'].join('\r\n') + '\r\n';
}

export function googleLink(groupName, d) {
  const q = new URLSearchParams({ action: 'TEMPLATE', text: `${d.title} (${groupName})`, dates: `${ymd(d.ms)}/${ymd(d.ms + DAY_MS)}`, details: d.note });
  return `https://calendar.google.com/calendar/render?${q}`;
}
