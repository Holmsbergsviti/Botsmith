// Links in the test chat: what a button's address really points to, and the web addresses inside a message's text.

export type LinkTarget = { kind: 'web'; href: string } | { kind: 'other'; scheme: string };

/** A button's address as the browser would open it. Addresses without a scheme ("t.me/x") are web addresses; tg:, mailto: and the like only work on a phone. */
export function linkTarget(url: string): LinkTarget {
  const address = url.trim();
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(address)?.[1]?.toLowerCase();
  if (!scheme || /^[a-z0-9.-]+:\d+/i.test(address)) return { kind: 'web', href: `https://${address}` };
  return scheme === 'http' || scheme === 'https' ? { kind: 'web', href: address } : { kind: 'other', scheme };
}

export type TextPart = { text: string; href?: string };

/** The message text cut into plain pieces and web addresses (full-stop or bracket after an address is not part of it) */
export function splitLinks(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let last = 0;
  for (const m of text.matchAll(/https?:\/\/[^\s<>]+/gi)) {
    const href = m[0].replace(/[.,;:!?)\]}'"]+$/, '');
    if (m.index > last) parts.push({ text: text.slice(last, m.index) });
    parts.push({ text: href, href });
    last = m.index + href.length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}
