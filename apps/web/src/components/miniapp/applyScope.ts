import { allBlocks, BLOCK_PART, stylePart, type AppBlock, type MiniApp, type PartStyle } from '@hob/flow';

// "Apply to all / the same kind / the selected blocks": which blocks a change reaches, and the changes themselves.

export type ApplyScope = 'all' | 'type' | 'selected';

/** The ids of the blocks a scope reaches: every block of every page, every block of the same type as `like`, or the selected ones */
export function applyTargets(app: Pick<MiniApp, 'blocks' | 'pages'>, scope: ApplyScope, selected: string[], like: Pick<AppBlock, 'type'>): Set<string> {
  if (scope === 'selected') return new Set(selected);
  return new Set(allBlocks(app).filter((b) => scope === 'all' || b.type === like.type).map((b) => b.id));
}

/** Gives a block the animation (with its speed and delay) of another */
export const withAnimationOf =
  (from: Pick<AppBlock, 'anim' | 'animSpeed' | 'animDelay'>) =>
  (block: AppBlock): AppBlock => ({ ...block, anim: from.anim, animSpeed: from.animSpeed, animDelay: from.animDelay });

/** Gives a block the settings that are set in a style (the rest of its own look stays); `only` limits it to some of them */
export const withLookOf =
  (look: PartStyle | undefined, only?: (keyof PartStyle)[]) =>
  (block: AppBlock): AppBlock => {
    const patch = Object.fromEntries(Object.entries(look ?? {}).filter(([key]) => !only || only.includes(key as keyof PartStyle)));
    return Object.keys(patch).length ? stylePart(block, BLOCK_PART, patch) : block;
  };

/** Gives a block the font of a style, or removes its own when the style has none */
export const withFontOf =
  (look: PartStyle | undefined) =>
  (block: AppBlock): AppBlock =>
    stylePart(block, BLOCK_PART, { font: look?.font });
