import { describe, expect, it } from 'vitest';
import { PASSWORD_TOO_COMMON, PASSWORD_TOO_LONG, passwordProblem } from './passwordPolicy';

describe('passwordProblem', () => {
  it('accepts a normal password', () => {
    expect(passwordProblem('correct horse battery staple')).toBeNull();
    expect(passwordProblem('Tr0ub4dor&3x')).toBeNull();
  });
  it('refuses the usual suspects, in any case', () => {
    expect(passwordProblem('Password123')).toBe(PASSWORD_TOO_COMMON);
    expect(passwordProblem('12345678')).toBe(PASSWORD_TOO_COMMON);
    expect(passwordProblem('aaaaaaaaaa')).toBe(PASSWORD_TOO_COMMON);
  });
  it('refuses the email address or its name part', () => {
    expect(passwordProblem('vladislav', 'vladislav@example.com')).toBe(PASSWORD_TOO_COMMON);
    expect(passwordProblem('vladislav@example.com', 'vladislav@example.com')).toBe(PASSWORD_TOO_COMMON);
  });
  it('refuses what bcrypt would cut off (72 bytes)', () => {
    expect(passwordProblem('a1'.repeat(36))).toBeNull();
    expect(passwordProblem('a1'.repeat(37))).toBe(PASSWORD_TOO_LONG);
    expect(passwordProblem('я'.repeat(37))).toBe(PASSWORD_TOO_LONG); // two bytes each
  });
});
