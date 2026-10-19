import { describe, expect, it } from 'vitest';
import { appSchema, flowSchema } from '@hob/flow';
import { FLOW_TEMPLATES } from './templates';
import { APP_TEMPLATES } from '../miniapp/appBlocks';

// The Templates page keys cards by id and ?template=<id> picks one, so ids must be unique.
describe('templates', () => {
  it('have unique ids', () => {
    for (const list of [FLOW_TEMPLATES, APP_TEMPLATES]) {
      const ids = list.map((t) => t.id);
      expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
    }
  });

  it('are valid flows and apps', () => {
    for (const t of FLOW_TEMPLATES) expect(flowSchema.safeParse({ version: 1, nodes: t.nodes }).success, t.id).toBe(true);
    for (const t of APP_TEMPLATES) expect(appSchema.safeParse(t.app).success, t.id).toBe(true);
  });
});
