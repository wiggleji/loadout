import { describe, it, expect } from 'vitest';

import { hashString } from '../../../src/utils/hash.js';

describe('hashString', () => {
  it('returns consistent SHA-256 for same input', () => {
    const input = 'hello world';
    const hash1 = hashString(input);
    const hash2 = hashString(input);

    expect(hash1).toBe(hash2);
    // SHA-256 produces a 64-character hex string
    expect(hash1).toHaveLength(64);
    expect(hash1).toMatch(/^[0-9a-f]{64}$/);
  });

  it('returns different hash for different input', () => {
    const hash1 = hashString('input one');
    const hash2 = hashString('input two');

    expect(hash1).not.toBe(hash2);
  });

  it('returns known SHA-256 for empty string', () => {
    const hash = hashString('');
    // SHA-256 of empty string is well-known
    expect(hash).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  });

  it('handles unicode content', () => {
    const hash1 = hashString('cafe\u0301');
    const hash2 = hashString('cafe\u0301');

    expect(hash1).toBe(hash2);
    expect(hash1).toHaveLength(64);
  });

  it('is sensitive to whitespace differences', () => {
    const hash1 = hashString('hello world');
    const hash2 = hashString('hello  world');

    expect(hash1).not.toBe(hash2);
  });
});
