import { describe, expect, it } from 'vitest';
import { calendarDates, googleLink, icsFor } from './calendar.js';
import { ideasFor } from './giftIdeas.js';

describe('calendar', () => {
  const start = Date.UTC(2026, 11, 18, 10, 0, 0);
  it('puts buy-by on day 5 and delivery on day 7', () => {
    const [buy, deliver] = calendarDates(start);
    expect(new Date(buy.ms).toISOString().slice(0, 10)).toBe('2026-12-22');
    expect(new Date(deliver.ms).toISOString().slice(0, 10)).toBe('2026-12-24');
  });
  it('builds a valid all-day calendar file with escaped text', () => {
    const ics = icsFor('Office, Santa; 2026', start, Date.UTC(2026, 11, 18));
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(ics).toContain('DTSTART;VALUE=DATE:20261222');
    expect(ics).toContain('DTEND;VALUE=DATE:20261223');
    expect(ics).toContain('Office\\, Santa\\; 2026');
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });
  it('makes a Google link', () => { expect(googleLink('X', calendarDates(start)[0])).toContain('dates=20261222%2F20261223'); });
});

describe('gift ideas', () => {
  it('picks the tier that fits the budget', () => {
    expect(ideasFor(250).label).toBe('Under ₹300');
    expect(ideasFor(300).label).toBe('Under ₹300');
    expect(ideasFor(301).label).toBe('₹300 to ₹600');
    expect(ideasFor(50000).label).toBe('₹2,000 and up');
  });
});
