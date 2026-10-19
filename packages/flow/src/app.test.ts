import { describe, expect, it } from 'vitest';
import { appSchema, videoEmbedUrl } from './app';

describe('video links', () => {
  it('turns YouTube and Vimeo links into players', () => {
    expect(videoEmbedUrl('https://www.youtube.com/watch?v=abc123')).toBe('https://www.youtube.com/embed/abc123');
    expect(videoEmbedUrl('https://youtu.be/abc123')).toBe('https://www.youtube.com/embed/abc123');
    expect(videoEmbedUrl('https://youtube.com/shorts/xyz')).toBe('https://www.youtube.com/embed/xyz');
    expect(videoEmbedUrl('https://vimeo.com/76979871')).toBe('https://player.vimeo.com/video/76979871');
  });
  it('leaves direct files alone', () => {
    expect(videoEmbedUrl('https://example.com/clip.mp4')).toBeNull();
  });
});

describe('new app blocks', () => {
  const app = (block: unknown) => appSchema.safeParse({ version: 1, buttonText: 'Open', accent: '#112233', blocks: [block] });
  it('accepts valid blocks', () => {
    expect(app({ id: 'f', type: 'faq', items: [{ q: 'Open on Sunday?', a: 'Yes, 10 to 16.' }] }).success).toBe(true);
    expect(app({ id: 'c', type: 'countdown', label: 'Launch in', until: '2026-12-01T10:00:00.000Z' }).success).toBe(true);
    expect(app({ id: 'r', type: 'reviews', items: [{ name: 'Ana', text: 'Great!', rating: 5 }] }).success).toBe(true);
  });
  it('rejects an empty contact card and bad ratings', () => {
    expect(app({ id: 'k', type: 'contact' }).success).toBe(false);
    expect(app({ id: 'r', type: 'reviews', items: [{ name: 'Ana', text: 'Hm', rating: 7 }] }).success).toBe(false);
  });
});
