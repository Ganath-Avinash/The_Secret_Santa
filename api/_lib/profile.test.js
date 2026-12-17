import { describe, it, expect } from 'vitest';
import { validateProfilePatch as v } from './profile.js';
import { profileComplete } from '../../src/lib/roles.js';

describe('validateProfilePatch', () => {
  it('accepts a valid role and rejects an unknown one', () => {
    expect(v({ role: 'OP' }).value).toEqual({ role: 'OP' });
    expect(v({ role: 'admin' }).errors.role).toBeTruthy();
  });
  it('normalises phones and clears blanks', () => {
    expect(v({ phone: '+91 98765-43210' }).value.phone).toBe('9876543210');
    expect(v({ phone: '' }).value.phone).toBeNull();
    expect(v({ phone: '12345' }).errors.phone).toBeTruthy();
  });
  it('validates PIN code and address pieces', () => {
    expect(v({ pincode: '600001' }).value.pincode).toBe('600001');
    expect(v({ pincode: '012345' }).errors.pincode).toBeTruthy();
    expect(v({ addressLine: '12 MG Road', city: 'Chennai', state: 'Tamil Nadu' }).value)
      .toEqual({ address_line: '12 MG Road', city: 'Chennai', state: 'Tamil Nadu' });
    expect(v({ addressLine: 'x' }).errors.addressLine).toBeTruthy();
  });
  it('ignores fields it does not know (no mass assignment)', () => {
    expect(v({ email: 'a@b.co', id: 'x', role: 'P' }).value).toEqual({ role: 'P' });
  });
});

describe('profileComplete', () => {
  const addr = { addressLine: '12 MG Road', city: 'Chennai', state: 'TN', pincode: '600001' };
  it('organizer-only needs no address', () => expect(profileComplete({ name: 'A', role: 'O' })).toBe(true));
  it('participants need an address', () => {
    expect(profileComplete({ name: 'A', role: 'P' })).toBe(false);
    expect(profileComplete({ name: 'A', role: 'P', ...addr })).toBe(true);
  });
  it('needs a role', () => expect(profileComplete({ name: 'A', ...addr })).toBe(false));
});
