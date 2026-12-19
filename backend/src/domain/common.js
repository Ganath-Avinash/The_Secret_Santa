import { randomBytes, randomInt } from 'node:crypto';

export const secureRand = () => randomInt(0, 2 ** 31) / 2 ** 31;
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I; 32 letters so a byte maps without bias
export const newInviteCode = (len = 10) => Array.from(randomBytes(len), (b) => ALPHABET[b % ALPHABET.length]).join('');
export const nowIso = () => new Date().toISOString();
export const pairOrder = (a, b) => (a < b ? [a, b] : [b, a]);
