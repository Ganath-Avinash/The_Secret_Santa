import { describe, expect, it } from 'vitest';
import { parseProof, validatePurchase } from './purchase.js';

const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(20)]).toString('base64');
describe('parseProof', () => {
  it('accepts a real jpeg data url', () => {
    expect(parseProof('data:image/jpeg;base64,' + jpeg).type).toBe('image/jpeg');
  });
  it('rejects mismatched type, non-image bytes and junk', () => {
    expect(parseProof('data:image/png;base64,' + jpeg).error).toBe('invalid_proof');
    expect(parseProof('data:image/jpeg;base64,' + Buffer.from('hello world, not an image').toString('base64')).error).toBe('invalid_proof');
    expect(parseProof('data:text/html;base64,AAAA').error).toBe('invalid_proof');
    expect(parseProof(undefined).error).toBe('invalid_proof');
  });
});
describe('validatePurchase', () => {
  it('enforces budget', () => {
    expect(validatePurchase({ item: 'Mug', price: 200 }, 300).errors).toBeNull();
    expect(validatePurchase({ item: 'Mug', price: 400 }, 300).errors.price).toBeTruthy();
    expect(validatePurchase({ item: '', price: 1 }, 300).errors.item).toBeTruthy();
  });
});
