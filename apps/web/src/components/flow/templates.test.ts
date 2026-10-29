import { describe, expect, it } from 'vitest';
import { HOME_PAGE, allBlocks, appPages, appSchema, flowSchema, flowWarnings } from '@hob/flow';
import { FLOW_TEMPLATES } from './templates';
import { APP_TEMPLATES } from '../miniapp/appBlocks';
import { BUNDLES } from '../../content/bundles';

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

  it('have no dead buttons, endless loops or blocks nobody reaches', () => {
    const found = FLOW_TEMPLATES.flatMap((tpl) => flowWarnings(flowSchema.parse({ version: 1, nodes: tpl.nodes })).map((w) => `${tpl.id}: ${JSON.stringify(w)}`));
    expect(found).toEqual([]);
  });

  it('bundles have unique ids and are valid on both sides', () => {
    const ids = BUNDLES.map((b) => b.id);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
    for (const b of BUNDLES) {
      expect(flowSchema.safeParse({ version: 1, nodes: b.flow }).success, `${b.id} flow`).toBe(true);
      expect(appSchema.safeParse(b.app).success, `${b.id} app`).toBe(true);
    }
  });

  it('bundles link the chat to the app, and share form names where both collect answers', () => {
    for (const b of BUNDLES) {
      const opensApp = b.flow.some((n) => n.type === 'message' && n.buttons?.some((btn) => btn.openOwnApp));
      expect(opensApp, `${b.id} chat opens the app`).toBe(true);
      expect(allBlocks(b.app).some((blk) => blk.type === 'button' && blk.action === 'close'), `${b.id} app goes back to the chat`).toBe(true);
      // A form of the app, or a list that one of its progress bars counts (a scoreboard fed by the chat)
      const appForms = new Set(allBlocks(b.app).flatMap((blk) => (blk.type === 'form' ? [blk.formName] : blk.type === 'progress' && blk.formName ? [blk.formName] : [])));
      const chatForms = b.flow.flatMap((n) => (n.type === 'form' ? [n.formName] : []));
      for (const name of chatForms) expect(appForms.has(name), `${b.id}: chat form "${name}" exists in the app`).toBe(true);
    }
  });

  it('split Mini App templates into pages whose buttons go to pages that exist', () => {
    const paged = APP_TEMPLATES.filter((tpl) => tpl.app.pages?.length);
    expect(paged.length).toBeGreaterThanOrEqual(8);
    for (const tpl of paged) {
      const ids = new Set(appPages(tpl.app).map((p) => p.id));
      for (const b of allBlocks(tpl.app)) {
        if (b.type === 'button' && b.action === 'page') expect(ids.has(b.page || HOME_PAGE), `${tpl.id}: ${b.label}`).toBe(true);
      }
      for (const page of appPages(tpl.app)) expect(page.blocks.length, `${tpl.id}: ${page.title} is empty`).toBeGreaterThan(0);
    }
  });
});
