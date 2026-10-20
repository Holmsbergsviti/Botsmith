import { describe, expect, it } from 'vitest';
import { GROW_BASE_PRICE, estimateBill, growPrice, needsGrow } from './plans';

describe('pricing', () => {
  it('charges the base fee up to the included people', () => {
    expect(growPrice(0)).toBe(GROW_BASE_PRICE);
    expect(growPrice(500)).toBe(4.99);
  });

  it('adds each band at its own rate', () => {
    expect(growPrice(5_000)).toBe(27.49);
    expect(growPrice(25_000)).toBe(87.49);
    expect(growPrice(100_000)).toBe(237.49);
    expect(growPrice(200_000)).toBe(337.49);
    expect(growPrice(1_500)).toBe(9.99);
  });

  it('costs more in total but less per person as the audience grows', () => {
    const sizes = [500, 5_000, 25_000, 100_000, 500_000];
    for (let i = 1; i < sizes.length; i++) {
      const small = estimateBill('GROW', sizes[i - 1]!);
      const big = estimateBill('GROW', sizes[i]!);
      expect(big.total).toBeGreaterThan(small.total);
      expect(big.centsPerPerson).toBeLessThan(small.centsPerPerson);
    }
  });

  it('takes a smaller share of sales on Grow than on Free', () => {
    expect(estimateBill('FREE', 40, 10_000)).toMatchObject({ usage: 0, feeStars: 500, fee: 6.5, total: 6.5 });
    expect(estimateBill('GROW', 500, 10_000)).toMatchObject({ usage: 4.99, feeStars: 200, fee: 2.6, total: 7.59 });
  });

  it('knows when Free is too small', () => {
    expect(needsGrow(50)).toBe(false);
    expect(needsGrow(51)).toBe(true);
  });
});

describe('AI answers', () => {
  it('are not part of Free', () => {
    expect(estimateBill('FREE', 40, 0, 1_000)).toMatchObject({ aiAnswers: 0, ai: 0, total: 0 });
  });
  it('are included up to 300 a month on Grow, then $1 per 1,000', () => {
    expect(estimateBill('GROW', 500, 0, 300)).toMatchObject({ ai: 0, total: 4.99 });
    expect(estimateBill('GROW', 500, 0, 2_300)).toMatchObject({ ai: 2, total: 6.99 });
    expect(estimateBill('GROW', 500, 0, 10_300)).toMatchObject({ ai: 10, total: 14.99 });
  });
});
