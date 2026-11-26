import { describe, expect, it } from 'vitest';
import { check, current } from '../tools/version.mjs';

describe('version', () => {
  it('VERSION is MAJOR.MINOR.PATCH and every file carries it', () => {
    expect(current().version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(check()).toEqual([]);
  });
});
