import { describe, expect, it } from 'vitest';
import { isBucketName, storageOrigin, storageUrl } from './storage';

describe('storage addresses', () => {
  it('accepts an https project address and drops any path', () => {
    expect(storageOrigin('https://abc.supabase.co/')).toBe('https://abc.supabase.co');
    expect(storageOrigin('https://abc.supabase.co/rest/v1')).toBe('https://abc.supabase.co');
  });
  it('refuses http (except localhost), logins and junk', () => {
    expect(storageOrigin('http://abc.supabase.co')).toBeNull();
    expect(storageOrigin('http://localhost:54321')).toBe('http://localhost:54321');
    expect(storageOrigin('https://user:pw@abc.supabase.co')).toBeNull();
    expect(storageOrigin('nonsense')).toBeNull();
    expect(storageOrigin(undefined)).toBeNull();
  });
  it('checks bucket names', () => {
    expect(isBucketName('images')).toBe(true);
    expect(isBucketName('../x')).toBe(false);
    expect(isBucketName('a/b')).toBe(false);
  });
  it('builds addresses that stay on the origin', () => {
    expect(storageUrl('https://abc.supabase.co', 'object/public/images/u1/a.jpg')).toBe('https://abc.supabase.co/storage/v1/object/public/images/u1/a.jpg');
    expect(storageUrl('https://abc.supabase.co', 'object/public/images/..%2F..%2Fx')).not.toContain('/../');
  });
});
