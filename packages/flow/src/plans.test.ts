import { describe, expect, it } from 'vitest';
import { GROW_BASE_PRICE, estimateBill, growPrice, needsGrow } from './plans';

describe('pricing', () => {
  it('charges the base fee up to the included people', () => {
    expect(growPrice(0)).toBe(GROW_BASE_PRICE);
    expect(growPrice(500)).toBe(9);
  });

  it('adds each band at its own rate', () => {
    expect(growPrice(5_000)).toBe(54);
    expect(growPrice(25_000)).toBe(194);
    expect(growPrice(100_000)).toBe(494);
    expect(growPrice(200_000)).toBe(694);
    expect(growPrice(1_500)).toBe(19);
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
    expect(estimateBill('GROW', 500, 10_000)).toMatchObject({ usage: 9, feeStars: 200, fee: 2.6, total: 11.6 });
  });

  it('knows when Free is too small', () => {
    expect(needsGrow(50)).toBe(false);
    expect(needsGrow(51)).toBe(true);
  });
});
