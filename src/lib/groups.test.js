import { describe, it, expect } from 'vitest';
import { validateGroupInput, parseEmails, codeFromInput, canOrganize, canParticipate } from './groups.js';

describe('groups rules', () => {
  it('validates name and budget', () => {
    expect(validateGroupInput({ name: ' Office ', budget: '500' }).value).toEqual({ name: 'Office', budget: 500, description: null });
    expect(validateGroupInput({ name: 'Office', budget: 500, description: ' Party on 24 Dec ' }).value.description).toBe('Party on 24 Dec');
    expect(validateGroupInput({ name: 'Office', budget: 500, description: 'x'.repeat(301) }).errors.description).toBeTruthy();
    expect(validateGroupInput({ name: 'x', budget: 500 }).errors.name).toBeTruthy();
    expect(validateGroupInput({ name: 'Office', budget: 10 }).errors.budget).toBeTruthy();
    expect(validateGroupInput({ name: 'Office', budget: 99999 }).errors.budget).toBeTruthy();
    expect(validateGroupInput({ name: 'Office', budget: 12.5 }).errors.budget).toBeTruthy();
  });
  it('parses pasted emails, dedupes and reports rejects', () => {
    const r = parseEmails('A@x.com, b@y.org\nA@X.com; nope  c@z.in');
    expect(r.valid).toEqual(['a@x.com', 'b@y.org', 'c@z.in']);
    expect(r.invalid).toEqual(['nope']);
  });
  it('extracts invite codes from links or bare codes', () => {
    expect(codeFromInput('https://x.app/join/ABCD2345EF')).toBe('ABCD2345EF');
    expect(codeFromInput('https://x.app/join/ABCD2345EF/?a=1')).toBe('ABCD2345EF');
    expect(codeFromInput('ABCD2345EF')).toBe('ABCD2345EF');
    expect(codeFromInput('https://evil.com/other')).toBeNull();
    expect(codeFromInput('')).toBeNull();
  });
  it('role capabilities', () => {
    expect(canOrganize('O') && canOrganize('OP') && !canOrganize('P')).toBe(true);
    expect(canParticipate('OP') && canParticipate('P') && !canParticipate('O')).toBe(true);
  });
});
