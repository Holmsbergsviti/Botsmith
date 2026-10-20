import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';

// A Webhook block sends data to an address the bot owner typed. These checks stop it from being aimed at
// our own network or at cloud metadata services.

/** Whether an IP address is private, loopback, link-local, reserved or otherwise not on the public internet. */
export function isPrivateAddress(address: string): boolean {
  const ip = address.toLowerCase().replace(/^\[|\]$/g, '');
  const kind = isIP(ip);
  if (kind === 4) {
    const [a, b = 0, c = 0] = ip.split('.').map(Number) as [number, number?, number?];
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) || // carrier-grade NAT
      (a === 169 && b === 254) || // link-local, includes the cloud metadata address
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 0 && c === 0) ||
      (a === 192 && b === 168) ||
      (a === 198 && (b === 18 || b === 19)) ||
      a >= 224 // multicast and reserved
    );
  }
  if (kind === 6) {
    if (ip === '::' || ip === '::1') return true;
    // An IPv4 address wearing an IPv6 coat (::ffff:7f00:1) is judged as that IPv4 address
    const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(ip)?.[1];
    if (mapped) return isPrivateAddress(mapped);
    if (ip.startsWith('::ffff:')) return true;
    return /^(fc|fd|fe[89ab])/.test(ip) || ip.startsWith('ff');
  }
  return true;
}

/** Rejects non-https URLs, logins inside the address, and obvious private or local hosts. */
export function isPublicHttpsUrl(raw: string): boolean {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:' || url.username || url.password) return false;
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.internal') || host.endsWith('.local') || host.endsWith('.lan')) return false;
  if (isIP(host)) return !isPrivateAddress(host);
  return host.includes('.');
}

/**
 * Looks the host up and refuses it if any answer is a private address, so a public-looking name can't
 * point inside our network. (A name could still change between this check and the request; the request
 * itself has a short timeout and follows no redirects.)
 */
export async function resolvesToPublicAddress(host: string): Promise<boolean> {
  const name = host.replace(/^\[|\]$/g, '');
  if (isIP(name)) return !isPrivateAddress(name);
  try {
    const answers = await lookup(name, { all: true });
    return answers.length > 0 && answers.every((a) => !isPrivateAddress(a.address));
  } catch {
    return false;
  }
}
