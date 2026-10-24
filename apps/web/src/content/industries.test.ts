import { describe, expect, it } from 'vitest';
import { appSchema, flowSchema } from '@hob/flow';
import { BUNDLES, chatOnly } from './bundles';
import { INDUSTRY_APPS, INDUSTRY_BUNDLES } from './industries';
import { FLOW_TEMPLATES } from '../components/flow/templates';
import { APP_TEMPLATES } from '../components/miniapp/appBlocks';

describe('industry templates', () => {
  it('has fifty kinds of business, each a chat and a Mini App', () => {
    expect(INDUSTRY_BUNDLES).toHaveLength(50);
    expect(INDUSTRY_APPS).toHaveLength(50);
    expect(new Set(INDUSTRY_BUNDLES.map((b) => b.id)).size).toBe(50);
    expect(INDUSTRY_BUNDLES.map((b) => b.id)).toEqual(INDUSTRY_APPS.map((a) => a.id));
  });

  it('are valid in English', () => {
    const problems: string[] = [];
    for (const b of INDUSTRY_BUNDLES) {
      const flow = flowSchema.safeParse({ version: 1, nodes: b.flow });
      if (!flow.success) flow.error.issues.forEach((i) => problems.push(`${b.id} chat ${i.path.join('.')}: ${i.message}`));
      const app = appSchema.safeParse(b.app);
      if (!app.success) app.error.issues.forEach((i) => problems.push(`${b.id} app ${i.path.join('.')}: ${i.message}`));
    }
    expect(problems).toEqual([]);
  });

  it('keeps every next step and button pointing at a block that exists', () => {
    const broken: string[] = [];
    for (const b of INDUSTRY_BUNDLES) {
      const ids = new Set(b.flow.map((n) => n.id));
      for (const node of b.flow) {
        const targets = [('next' in node ? node.next : undefined), ...(node.type === 'message' ? (node.buttons ?? []).map((btn) => btn.next) : [])];
        for (const target of targets) if (target && !ids.has(target)) broken.push(`${b.id}: ${node.id} -> ${target}`);
      }
    }
    expect(broken).toEqual([]);
  });

  it('gives the Mini App on its own no way back to a chat that is not there', () => {
    for (const a of INDUSTRY_APPS) expect(a.app.blocks.some((blk) => blk.type === 'button')).toBe(false);
    for (const b of INDUSTRY_BUNDLES) expect(b.app.blocks.some((blk) => blk.type === 'button' && blk.action === 'close')).toBe(true);
  });

  it('shows up in the chat, Mini App and Chat + app lists', () => {
    for (const b of INDUSTRY_BUNDLES) {
      expect(BUNDLES.some((x) => x.id === b.id)).toBe(true);
      expect(APP_TEMPLATES.some((x) => x.id === b.id)).toBe(true);
      expect(FLOW_TEMPLATES.some((x) => x.id === `${b.id}_chat`)).toBe(true);
    }
  });
});

describe('chat-only versions of the Chat + app templates', () => {
  it('exist for every bundle, with unique ids', () => {
    const chats = FLOW_TEMPLATES.filter((t) => t.id.endsWith('_chat'));
    expect(chats).toHaveLength(BUNDLES.length);
    expect(new Set(FLOW_TEMPLATES.map((t) => t.id)).size).toBe(FLOW_TEMPLATES.length);
  });

  it('leave out the buttons that open the Mini App, and nothing else', () => {
    for (const b of BUNDLES) {
      const nodes = chatOnly(b.flow);
      expect(nodes).toHaveLength(b.flow.length);
      expect(JSON.stringify(nodes)).not.toContain('openOwnApp');
      const before = b.flow.flatMap((n) => (n.type === 'message' ? (n.buttons ?? []) : []));
      const after = nodes.flatMap((n) => (n.type === 'message' ? (n.buttons ?? []) : []));
      expect(after).toEqual(before.filter((btn) => !btn.openOwnApp));
    }
  });

  it('are valid chats on their own', () => {
    for (const t of FLOW_TEMPLATES.filter((x) => x.id.endsWith('_chat'))) {
      expect(flowSchema.safeParse({ version: 1, nodes: t.nodes }).success, t.id).toBe(true);
    }
  });
});
