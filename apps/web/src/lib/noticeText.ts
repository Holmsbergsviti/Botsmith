import type { Notice } from './api';
import type { TFn } from '../i18n';

/**
 * The words for an account notice. The server stores what happened (kind and values), and the
 * wording is made here so it follows the reader's language. A notice never changes anything by
 * itself, and the texts say so where a plan is involved.
 */
export function noticeText(n: Notice, t: TFn, locale: string): { title: string; body: string } {
  const d = n.data;
  const date = (iso: unknown) => (typeof iso === 'string' ? new Date(iso).toLocaleDateString(locale, { dateStyle: 'long' }) : '');
  switch (n.kind) {
    case 'bot_pausing':
      return {
        title: t('"{bot}" will pause on {date}', { bot: String(d.bot ?? ''), date: date(d.pausesAt) }),
        body: t('Nobody has used it for a while (Free plan). Message it or edit it to keep it running, or switch to Grow so it never pauses.'),
      };
    case 'bot_paused':
      return {
        title: t('"{bot}" was paused', { bot: String(d.bot ?? '') }),
        body: t('Nobody used it for 30 days (Free plan). Open it and press Activate to restart it any time.'),
      };
    case 'key_problem':
      return {
        title: t('Telegram rejected the key of "{bot}"', { bot: String(d.bot ?? '') }),
        body: t("The key was probably revoked or changed in @BotFather, so the bot can't answer anyone. Paste the new key on the bot page."),
      };
    case 'usage_warning':
      return {
        title: t("You are at {percent}% of the Free plan's people", { percent: Number(d.percent) }),
        body: t('Your bots reached {people} of the {limit} people in the Free plan this month. Grow has no limit. Your plan only changes if you change it.', {
          people: Number(d.people),
          limit: Number(d.limit),
        }),
      };
    case 'usage_limit':
      return {
        title: t('You reached the Free plan limit'),
        body: t('Your bots reached {limit} people this month, the limit of the Free plan. Grow has no limit. Your plan only changes if you change it.', { limit: Number(d.limit) }),
      };
    case 'payment_failed':
      return {
        title: t("A payment didn't go through"),
        body: t('Update your card on the Account page to keep Grow and selling.'),
      };
    case 'subscription_ending':
      return {
        title: t('Your subscription ends on {date}', { date: date(d.date) }),
        body: t('After that your account goes back to the Free plan. You can start Grow again on the Account page whenever you like.'),
      };
    case 'plan_ended':
      return {
        title: t('You are back on the Free plan'),
        body: t('Your subscription ended, so your account moved to Free. You can switch back to Grow on the Account page any time.'),
      };
    case 'card_missing':
      return {
        title: t('A customer could not pay'),
        body: t("Your bot can't take payments until you add a card on your Account page. Botsmith charges a small share of what your bots sell."),
      };
    default:
      return { title: t('Notice'), body: '' };
  }
}
