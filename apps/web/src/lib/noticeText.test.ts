import { describe, expect, it } from 'vitest';
import { noticeText } from './noticeText';
import type { Notice } from './api';

// The kinds the server can add (apps/api/src/lib/notices.ts). Each needs words.
const KINDS = ['bot_pausing', 'bot_paused', 'key_problem', 'usage_warning', 'usage_limit', 'payment_failed', 'subscription_ending', 'plan_ended', 'card_missing'];
const t = (text: string, vars?: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (_, k) => String(vars?.[k] ?? `{${k}}`));

const notice = (kind: string): Notice => ({
  id: kind,
  kind,
  data: { bot: 'Barber', pausesAt: '2026-11-20T00:00:00.000Z', date: '2026-11-20T00:00:00.000Z', percent: 80, people: 40, limit: 50 },
  link: null,
  createdAt: '2026-10-21T00:00:00.000Z',
  readAt: null,
});

describe('noticeText', () => {
  it('has a title and text for every kind, with its values filled in', () => {
    for (const kind of KINDS) {
      const { title, body } = noticeText(notice(kind), t, 'en');
      expect(title, kind).not.toBe('Notice');
      expect(body, kind).not.toBe('');
      expect(`${title} ${body}`, kind).not.toMatch(/\{\w+\}/);
    }
  });

  it('says a plan only changes if the owner changes it', () => {
    expect(noticeText(notice('usage_limit'), t, 'en').body).toMatch(/only changes if you change it/);
  });
});
