import { describe, expect, it } from 'vitest';
import { PLANS, PLAN_IDS, planForPeople } from './plans';

describe('plans', () => {
  it('grow in price, people and bots from plan to plan', () => {
    const list = PLAN_IDS.map((id) => PLANS[id]);
    for (let i = 1; i < list.length; i++) {
      expect(list[i]!.price).toBeGreaterThan(list[i - 1]!.price);
      expect(list[i]!.people).toBeGreaterThan(list[i - 1]!.people);
      expect(list[i]!.aiPerDay).toBeGreaterThan(list[i - 1]!.aiPerDay);
    }
  });
  it('suggests the cheapest plan that fits an audience', () => {
    expect(planForPeople(0)?.id).toBe('FREE');
    expect(planForPeople(250)?.id).toBe('FREE');
    expect(planForPeople(251)?.id).toBe('STARTER');
    expect(planForPeople(4_000)?.id).toBe('GROWTH');
    expect(planForPeople(30_000)).toBeNull();
  });
});
