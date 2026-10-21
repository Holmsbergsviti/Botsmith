import type { OutButton } from '@hob/flow';

/**
 * Turns "open this bot's Mini App" buttons into real Mini App links. A button that can't open
 * anything (the bot has no published app, or no public https address) is left out, so people
 * never see a button that does nothing.
 */
export function resolveOwnApp(buttons: OutButton[] | undefined, appUrl: string | null): OutButton[] | undefined {
  if (!buttons?.some((b) => b.ownApp)) return buttons;
  const usable = appUrl?.startsWith('https://') ? appUrl : null;
  const resolved = buttons.flatMap((b): OutButton[] => {
    if (!b.ownApp) return [b];
    return usable ? [{ label: b.label, url: usable, app: true }] : [];
  });
  return resolved.length ? resolved : undefined;
}
