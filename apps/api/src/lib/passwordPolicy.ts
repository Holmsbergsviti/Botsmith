// Rules for new passwords: long enough, not one everybody tries first, and short enough for bcrypt,
// which silently ignores everything after the 72nd byte.

export const PASSWORD_TOO_LONG = 'Password must be at most 72 characters';
export const PASSWORD_TOO_COMMON = 'That password is too easy to guess. Choose another one.';

const COMMON = new Set(
  (
    '12345678 123456789 1234567890 11111111 00000000 87654321 password password1 password12 password123 passw0rd p@ssw0rd p@ssword ' +
    'qwertyui qwerty123 qwertyuiop 1q2w3e4r 1q2w3e4r5t 1qaz2wsx zaq12wsx qazwsxedc asdfghjk asdfghjkl zxcvbnm1 iloveyou iloveyou1 ' +
    'letmein1 welcome1 welcome123 admin123 administrator abc12345 abcd1234 abcdefgh monkey123 dragon123 football1 baseball1 ' +
    'sunshine1 princess1 superman1 trustno1 changeme changeme123 master123 login123 botsmith botsmith1 botsmith123 telegram telegram1 ' +
    'qwertyqwerty 123123123 123321123 666666666 11223344 12341234 123qweasd 1234qwer 9876543210 0987654321 password!'
  ).split(' '),
);

/** Why a new password is refused, or null when it is fine. The messages are in the English server dictionary. */
export function passwordProblem(password: string, email?: string | null): string | null {
  if (Buffer.byteLength(password, 'utf8') > 72) return PASSWORD_TOO_LONG;
  const lower = password.toLowerCase();
  const local = email?.split('@')[0]?.toLowerCase();
  if (
    COMMON.has(lower) ||
    new Set(lower).size === 1 ||
    (local && local.length >= 4 && lower === local) ||
    (email && lower === email.toLowerCase())
  ) {
    return PASSWORD_TOO_COMMON;
  }
  return null;
}
