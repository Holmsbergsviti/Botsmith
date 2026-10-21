import { describe, expect, it } from 'vitest';
import { PLANS, inputTypes, waitUnits } from '@hob/flow';
import { RU } from './ru';
import { BLOCKS, OPERATOR_TEXT, PALETTE_GROUPS } from '../components/flow/blocks';
import { FLOW_CATEGORIES, FLOW_TEMPLATES } from '../components/flow/templates';
import { nodeTexts } from '../components/flow/localize';
import { APP_BLOCKS, APP_CATEGORIES, APP_PALETTE_GROUPS, APP_TEMPLATES } from '../components/miniapp/appBlocks';
import { appTexts } from '../components/miniapp/localize';
import { CHANGELOG } from '../content/changelog';
import { GOALS } from '../content/goals';
import { BUNDLES } from '../content/bundles';

// Texts kept in data (block names, templates, plans) reach the screen through t(variable),
// which i18n.test.ts can't see, so they're listed here.
// Texts without letters ("6", "10") stay as they are
const missing = (texts: string[]) => [...new Set(texts)].filter((text) => /\p{L}/u.test(text) && !(text in RU));

describe('i18n data', () => {
  it('translates flow blocks', () => {
    expect(
      missing([
        ...Object.values(BLOCKS).flatMap((b) => [b.label, b.hint]),
        ...PALETTE_GROUPS.map((g) => g.title),
        ...Object.values(OPERATOR_TEXT),
        ...inputTypes,
        ...waitUnits,
      ]),
    ).toEqual([]);
  });

  it('translates bot templates', () => {
    expect(
      missing([...FLOW_CATEGORIES, ...FLOW_TEMPLATES.flatMap((t) => [t.name, t.category, t.description, ...nodeTexts(t.nodes)])]),
    ).toEqual([]);
  });

  it('translates Mini App blocks and templates', () => {
    expect(
      missing([
        ...Object.values(APP_BLOCKS).flatMap((b) => [b.label, b.hint]),
        ...APP_PALETTE_GROUPS.map((g) => g.title),
        ...APP_CATEGORIES,
        ...APP_TEMPLATES.flatMap((t) => [t.name, t.category, t.description, ...appTexts(t.app)]),
      ]),
    ).toEqual([]);
  });

  it("translates What's new", () => {
    expect(missing(CHANGELOG.flatMap((e) => [e.tag, e.title, ...e.items]))).toEqual([]);
  });

  it('translates the welcome goals and points at real templates', () => {
    expect(missing(GOALS.flatMap((g) => [g.title, g.hint]))).toEqual([]);
    const flows = new Set(FLOW_TEMPLATES.map((tpl) => tpl.id));
    const apps = new Set(APP_TEMPLATES.map((tpl) => tpl.id));
    const bundles = new Set(BUNDLES.map((b) => b.id));
    expect(GOALS.flatMap((g) => g.bundle).filter((id) => !bundles.has(id))).toEqual([]);
    expect(GOALS.flatMap((g) => g.flow).filter((id) => !flows.has(id))).toEqual([]);
    expect(GOALS.flatMap((g) => g.app).filter((id) => !apps.has(id))).toEqual([]);
  });

  it('translates bundles (chat and Mini App together)', () => {
    expect(
      missing(BUNDLES.flatMap((b) => [b.name, b.category, b.description, ...nodeTexts(b.flow), ...appTexts(b.app)])),
    ).toEqual([]);
  });

  it('translates plans', () => {
    expect(missing(Object.values(PLANS).flatMap((p) => [p.blurb, ...p.extras]))).toEqual([]);
  });
});
