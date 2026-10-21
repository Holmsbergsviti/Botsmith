import { describe, expect, it } from 'vitest';
import { appSchema, blockStart, centeredStart, videoEmbedUrl } from './app';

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

  it('lets every kind of block be resized, and rejects sizes that do not exist', () => {
    const base = { version: 1, buttonText: 'Open', accent: '#112233' };
    const block = { id: 'a', type: 'text', text: 'Hi' };
    expect(appSchema.safeParse({ ...base, blocks: [{ ...block, width: 'half', height: 'large' }] }).success).toBe(true);
    expect(appSchema.safeParse({ ...base, blocks: [{ id: 'd', type: 'divider', width: 'third' }] }).success).toBe(true);
    expect(appSchema.safeParse({ ...base, blocks: [{ ...block, width: 'wide' }] }).success).toBe(false);
    expect(appSchema.safeParse({ ...base, blocks: [{ ...block, height: 'tiny' }] }).success).toBe(false);
  });
});

describe('block position', () => {
  it('accepts a start column and rejects one off the grid', () => {
    const base = { version: 1, buttonText: 'Open', accent: '#112233' };
    const block = { id: 'a', type: 'text', text: 'Hi', width: 'half' };
    expect(appSchema.safeParse({ ...base, blocks: [{ ...block, col: 4 }] }).success).toBe(true);
    expect(appSchema.safeParse({ ...base, blocks: [{ ...block, col: 0 }] }).success).toBe(false);
    expect(appSchema.safeParse({ ...base, blocks: [{ ...block, col: 13 }] }).success).toBe(false);
  });
  it('keeps a block inside the row and ignores the column of a full-width one', () => {
    expect(blockStart({ width: 'half', col: 4 })).toBe(4);
    expect(blockStart({ width: 'half', col: 10 })).toBe(7);
    expect(blockStart({ width: 'half' })).toBeUndefined();
    expect(blockStart({ col: 3 })).toBeUndefined();
  });
  it('centres every width on a whole column', () => {
    expect(centeredStart('third')).toBe(5);
    expect(centeredStart('half')).toBe(4);
    expect(centeredStart('twothirds')).toBe(3);
  });
});
