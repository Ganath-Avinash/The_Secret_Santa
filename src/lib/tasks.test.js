import { describe, expect, it } from 'vitest';
import { clueFor, dareFor, taskTitle, DARES } from './tasks.js';

const santa = { city: 'chennai', name: 'Asha Rao', joinedAt: '2026-12-05T10:00:00Z' };
describe('clues', () => {
  it('uses only the Santa’s own details, one per completed task', () => {
    expect(clueFor(0, santa)).toContain('“C”');
    expect(clueFor(1, santa)).toContain('December');
    expect(clueFor(2, santa)).toContain('4 letters');
  });
  it('never fails on missing data', () => {
    expect(clueFor(0, {})).toBeTruthy();
    expect(clueFor(5, santa)).toContain('4 letters');
  });
});
describe('bank', () => {
  it('knows its tasks and dares', () => {
    expect(taskTitle('song')).toBeTruthy();
    expect(taskTitle('nope')).toBeNull();
    expect(DARES).toContain(dareFor(7));
  });
});
