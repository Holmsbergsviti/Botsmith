import { describe, expect, it } from 'vitest';
import { isPrivateAddress, isPublicHttpsUrl } from './netSafety';

describe('isPrivateAddress', () => {
  it('flags private, loopback, link-local and reserved IPv4', () => {
    for (const ip of ['127.0.0.1', '10.1.2.3', '172.16.0.1', '172.31.255.1', '192.168.1.1', '169.254.169.254', '0.0.0.0', '100.64.0.1', '224.0.0.1', '255.255.255.255']) {
      expect(isPrivateAddress(ip), ip).toBe(true);
    }
  });
  it('lets public IPv4 through', () => {
    for (const ip of ['8.8.8.8', '1.1.1.1', '172.15.0.1', '172.32.0.1', '100.63.0.1']) expect(isPrivateAddress(ip), ip).toBe(false);
  });
  it('flags private IPv6, including IPv4-mapped', () => {
    for (const ip of ['::1', '::', 'fd00::1', 'fe80::1', '::ffff:127.0.0.1', '::ffff:7f00:1', 'ff02::1']) expect(isPrivateAddress(ip), ip).toBe(true);
    expect(isPrivateAddress('2606:4700:4700::1111')).toBe(false);
  });
});

describe('isPublicHttpsUrl', () => {
  it('accepts normal https addresses', () => {
    expect(isPublicHttpsUrl('https://hooks.example.com/path?x=1')).toBe(true);
    expect(isPublicHttpsUrl('https://8.8.8.8/hook')).toBe(true);
  });
  it('refuses http, logins in the address, local names and private IPs', () => {
    for (const url of [
      'http://example.com',
      'https://user:pass@example.com',
      'https://localhost/x',
      'https://printer.local',
      'https://db.internal',
      'https://intranet',
      'https://127.0.0.1',
      'https://2130706433', // 127.0.0.1 written as one number
      'https://0x7f000001',
      'https://[::1]/x',
      'https://[::ffff:127.0.0.1]/x',
      'https://169.254.169.254/latest/meta-data',
      'not a url',
    ]) {
      expect(isPublicHttpsUrl(url), url).toBe(false);
    }
  });
});
