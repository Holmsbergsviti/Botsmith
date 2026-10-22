import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Copy, Menu, Plus, Trash2, X } from 'lucide-react';
import { BLOCK_PART, GRID_COLUMNS, allBlocks, resolveBooking, HOME_PAGE, MAX_HEIGHT_PX, MIN_HEIGHT_PX, appPages, blockHeightPx, blockSpan, blockStart, bookingDates, bookingSlots, heightPresetPx, partStyle, rowGroup, rowPart, videoEmbedUrl, type AnimDelay, type AnimSpeed, type AppBlock, type AppListOp, type ListItemView, type AppStats, type BlockAnimation, type MiniApp, type MyBooking, type PartStyle, type SizePatch } from '@hob/flow';
import SortableList from '../ui/SortableList';
import RichText from '../RichText';
import { SNAP_PIXELS, clamp, dragEdge, snap } from './resize';
import { fontsUrl, partCss, usedFonts } from './partStyle';
import { hasPickableParts } from './parts';
import { cornersClass, themeCss } from './themes';
import { useT } from '../../i18n';

// Renders a Mini App page. Used both inside Telegram (the real app) and as the
// live preview in the app builder, so what people design is what they get.

export interface AppHandlers {
  onSubmit: (blockId: string, values: Record<string, string>) => Promise<void>;
  onBuy: (productId: string) => Promise<void>;
  /** Read or change the visitor's own list. Without it (the builder's preview) the list lives in memory. */
  onList?: (blockId: string, op: AppListOp) => Promise<ListItemView[]>;
  /** The free times of a service on a day. Without it (the builder's preview) every time in opening hours shows as free. */
  onSlots?: (blockId: string, service: number, date: string) => Promise<string[]>;
  /** Save a booking; rejects with a readable message when the time was just taken. Without it the preview only pretends. */
  onBook?: (blockId: string, booking: { service: number; date: string; time: string; name: string; phone: string }) => Promise<void>;
  /** The visitor's own bookings still ahead, and what they can do with them. Without these (the builder's preview) the card is not shown. */
  onMyBookings?: (blockId: string) => Promise<MyBooking[]>;
  onCancelBooking?: (blockId: string, id: string, reason: string) => Promise<void>;
  onMoveTimes?: (blockId: string, id: string, date: string) => Promise<string[]>;
  onMoveBooking?: (blockId: string, id: string, date: string, time: string) => Promise<void>;
  onLink: (url: string) => void;
  onClose: () => void;
}

interface Props {
  app: MiniApp;
  stats: AppStats;
  handlers: AppHandlers;
  /** Which page to show, when the page around decides (the builder); otherwise the app keeps track itself */
  pageId?: string;
  onPage?: (id: string) => void;
  className?: string;
  /** Builder preview: clicking a block selects it instead of using it */
  selectedId?: string | null;
  /** The part of the selected block being styled (a title, a button...), when it is not the block as a whole */
  selectedPart?: string | null;
  /** `additive` is true when the click should add the block to the selection (Shift, Ctrl or Cmd held) */
  onSelect?: (id: string, part?: string, additive?: boolean) => void;
  /** Builder preview: the other blocks selected along with `selectedId` */
  alsoSelected?: string[];
  /** Builder preview: play a block's animation (or, for REPLAY_PAGE, the page transition) once more; `n` goes up each time */
  replay?: { id: string; n: number } | null;
  /** Builder preview: drag blocks by their grip to reorder */
  onReorder?: (blocks: AppBlock[]) => void;
  /** Builder preview: add a block at a place, and move, copy or delete the selected one */
  controls?: {
    insert: (index: number) => void;
    move: (id: string, dir: -1 | 1) => void;
    duplicate: (id: string) => void;
    remove: (id: string) => void;
    /** Resize: drag the block's left or right edge (width, and where it starts) or its bottom edge (height) */
    resize: (id: string, patch: SizePatch) => void;
    /** Drag a block's grip onto a page tab (the ones above the preview, or the app's own menu and tabs) to move it there */
    moveToPage?: (id: string, pageId: string) => void;
    /** Right-click (or press and hold on a phone) a block: open the builder's menu for it at that point of the screen */
    openMenu?: (id: string, at: { x: number; y: number }) => void;
  };
}

// Blocks sit on a grid of 120 columns: a block takes as many as its width needs, starting at its own
// column when it has one (left, centred, right, anywhere) or right after the previous block.
// Each block sits in a cell with 8px of padding all round, which makes the 16px gap between blocks.
const gridColumn = (block: AppBlock): string => {
  const span = blockSpan(block);
  const start = blockStart(block);
  return start ? `${start} / span ${span}` : `span ${span}`;
};
const CELL_PAD = 8;
const cellStyle = (block: AppBlock): React.CSSProperties => ({ gridColumn: gridColumn(block), padding: CELL_PAD });
// The cells' padding makes the gap between blocks, so the grid reaches that far out to line up with the page.
// Set inline, because the page's space-y would otherwise replace these margins.
const gridStyle = (belowBar: boolean): React.CSSProperties => ({
  gridTemplateColumns: `repeat(${GRID_COLUMNS}, minmax(0, 1fr))`,
  margin: `${belowBar ? CELL_PAD : -CELL_PAD}px ${-CELL_PAD}px ${-CELL_PAD}px`,
});
/** Pictures and videos set their own height; every other block only has a minimum */
const MEDIA_TYPES: AppBlock['type'][] = ['image', 'gallery', 'video'];
/** Pictures and videos become as tall as the block; a header's round picture steps through three sizes */
const mediaStyle = (block: AppBlock): React.CSSProperties | undefined => {
  const px = blockHeightPx(block);
  return px ? { height: px } : undefined;
};
const roundSize = (block: AppBlock) => {
  const px = blockHeightPx(block);
  return px === undefined ? 'w-24 h-24' : px <= 130 ? 'w-16 h-16' : px >= 250 ? 'w-40 h-40' : 'w-24 h-24';
};

// Telegram passes its theme as CSS variables; fall back to a light theme elsewhere
const T = {
  bg: 'var(--tg-theme-bg-color, #ffffff)',
  text: 'var(--tg-theme-text-color, #1f2937)',
  hint: 'var(--tg-theme-hint-color, #6b7280)',
  card: 'var(--tg-theme-secondary-bg-color, #f3f4f6)',
};

export default function AppRenderer({ app, stats, handlers, selectedId, selectedPart, onSelect, alsoSelected, replay, onReorder, controls, pageId, onPage, className }: Props) {
  const preview = !!onSelect;
  const { t } = useT();

  // Pages: the home page and any others, reached from a menu (☰) or tabs along the bottom
  const pages = appPages(app, t('Home'));
  const [ownPage, setOwnPage] = useState(HOME_PAGE);
  const page = pages.find((p) => p.id === (pageId ?? ownPage)) ?? pages[0]!;
  const blocks = page.blocks;
  const [menuOpen, setMenuOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  // A finger held on a block for half a second opens its menu, like a right-click does on a computer
  const hold = useRef<{ timer?: number; x: number; y: number }>({ x: 0, y: 0 });
  const stopHold = () => {
    window.clearTimeout(hold.current.timer);
    hold.current.timer = undefined;
  };
  const menuHandlers = (block: AppBlock): React.HTMLAttributes<HTMLDivElement> => {
    const open = controls?.openMenu;
    if (!preview || !open) return {};
    // The grip and the block's own tools keep their usual behaviour
    const own = (e: React.SyntheticEvent) => !!(e.target as HTMLElement).closest('[data-builder-control],[data-no-menu]');
    return {
      onContextMenu: (e) => {
        if (own(e)) return;
        e.preventDefault();
        e.stopPropagation();
        onSelect!(block.id);
        open(block.id, { x: e.clientX, y: e.clientY });
      },
      onPointerDown: (e) => {
        if (e.pointerType !== 'touch' || own(e)) return;
        stopHold();
        const at = { x: e.clientX, y: e.clientY };
        hold.current = {
          ...at,
          timer: window.setTimeout(() => {
            onSelect!(block.id);
            open(block.id, at);
          }, 500),
        };
      },
      onPointerMove: (e) => {
        if (hold.current.timer !== undefined && Math.hypot(e.clientX - hold.current.x, e.clientY - hold.current.y) > 10) stopHold();
      },
      onPointerUp: stopHold,
      onPointerCancel: stopHold,
    };
  };
  const go = (id: string) => {
    const target = pages.find((p) => p.id === id) ?? pages[0]!;
    setOwnPage(target.id);
    onPage?.(target.id);
    setMenuOpen(false);
    if (!preview) root.current?.scrollIntoView?.({ block: 'start' });
  };
  const nav = pages.length > 1 ? (app.nav ?? 'menu') : null;
  useAppFonts(app);

  // Drag a block's left or right edge to any width. The edge you did not touch stays where it is, so a block
  // can grow or shrink towards either side. It sticks to a third, half, two thirds and the full row when close.
  const dragWidth = (e: React.PointerEvent, block: AppBlock, side: 'left' | 'right') => {
    e.preventDefault();
    e.stopPropagation();
    const cell = (e.currentTarget as HTMLElement).closest('[data-block]')?.parentElement;
    const grid = cell?.parentElement;
    if (!cell || !grid || !controls) return;
    const row = grid.getBoundingClientRect();
    const box = cell.getBoundingClientRect();
    const step = row.width / GRID_COLUMNS;
    const startCol = Math.round((box.left - row.left) / step) + 1;
    const endCol = Math.round((box.right - row.left) / step); // last column the block covers
    const placed = block.x !== undefined || block.col !== undefined;
    let last = '';
    const move = (ev: PointerEvent) => {
      // The pointer is on the block's own edge, CELL_PAD inside its cell
      const edge = (ev.clientX + (side === 'right' ? CELL_PAD : -CELL_PAD) - row.left) / step;
      const patch = dragEdge(side, edge, startCol, endCol, placed);
      const key = `${patch.w ?? ''}/${patch.x ?? ''}`;
      if (key !== last) {
        last = key;
        controls.resize(block.id, patch);
      }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', () => window.removeEventListener('pointermove', move), { once: true });
  };
  // Drag the bottom edge to any height. A block is never shorter than its content, so the drag stops there.
  const dragHeight = (e: React.PointerEvent, block: AppBlock) => {
    e.preventDefault();
    e.stopPropagation();
    const el = (e.currentTarget as HTMLElement).closest<HTMLElement>('[data-block]');
    if (!el || !controls) return;
    const top = el.getBoundingClientRect().top;
    let content = 0;
    if (!MEDIA_TYPES.includes(block.type)) {
      const minHeight = el.style.minHeight;
      el.style.minHeight = '0px';
      content = Math.ceil(el.getBoundingClientRect().height);
      el.style.minHeight = minHeight;
    }
    const presets = (['small', 'medium', 'large'] as const).map((p) => heightPresetPx(block, p));
    let last: number | undefined;
    const move = (ev: PointerEvent) => {
      const h = snap(clamp(Math.round(ev.clientY - top), Math.max(MIN_HEIGHT_PX, content), MAX_HEIGHT_PX), presets, SNAP_PIXELS);
      if (h !== last) {
        last = h;
        controls.resize(block.id, { h });
      }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', () => window.removeEventListener('pointermove', move), { once: true });
  };

  const wrap = (block: AppBlock, index: number, handle?: React.ReactNode) => (
    <div
      data-block
      {...menuHandlers(block)}
      style={blockHeightPx(block) ? { minHeight: blockHeightPx(block) } : undefined}
      onClickCapture={
        preview
          ? (e) => {
              // The block's own buttons (add, move, copy, delete) work as buttons
              if ((e.target as HTMLElement).closest('[data-builder-control]')) return;
              e.preventDefault();
              e.stopPropagation();
              const additive = e.shiftKey || e.metaKey || e.ctrlKey;
              onSelect!(block.id, additive ? undefined : (e.target as HTMLElement).closest('[data-part]')?.getAttribute('data-part') ?? undefined, additive);
            }
          : undefined
      }
      className={
        preview
          ? `group relative rounded-xl cursor-pointer outline-offset-4 h-full [-webkit-touch-callout:none] ${selectedId === block.id || alsoSelected?.includes(block.id) ? 'outline outline-2 outline-sky-500' : 'hover:outline hover:outline-1 hover:outline-sky-300'}`
          : 'h-full'
      }
    >
      {handle && (
        <div
          data-no-menu
          className={`absolute -top-3 -left-3 z-10 rounded-md bg-white shadow border border-gray-200 ${
            selectedId === block.id || alsoSelected?.includes(block.id) ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
          }`}
        >
          {handle}
        </div>
      )}
      {preview && controls && (
        <button
          type="button"
          data-builder-control
          aria-label={t('Add a block here')}
          title={t('Add a block here')}
          onClick={() => controls.insert(index)}
          className="absolute -top-[18px] left-1/2 -translate-x-1/2 z-20 w-6 h-6 rounded-full bg-sky-500 text-white shadow flex items-center justify-center opacity-0 group-hover:opacity-100 focus:opacity-100"
        >
          <Plus className="w-4 h-4" />
        </button>
      )}
      {preview && controls && selectedId === block.id && !alsoSelected?.length && (
        <div data-builder-control className="absolute -top-3 right-0 z-20 hidden lg:flex items-center rounded-md bg-white shadow border border-gray-200 text-gray-500">
          <ToolButton label={t('Move up')} onClick={() => controls.move(block.id, -1)}><ChevronUp className="w-4 h-4" /></ToolButton>
          <ToolButton label={t('Move down')} onClick={() => controls.move(block.id, 1)}><ChevronDown className="w-4 h-4" /></ToolButton>
          <ToolButton label={t('Duplicate')} onClick={() => controls.duplicate(block.id)}><Copy className="w-4 h-4" /></ToolButton>
          <ToolButton label={t('Delete')} onClick={() => controls.remove(block.id)} danger><Trash2 className="w-4 h-4" /></ToolButton>
        </div>
      )}
      <Reveal key={preview ? 'edit' : 'view'} block={block} active={!preview} replay={replay?.id === block.id ? replay.n : 0}>
        <PartContext.Provider value={{ preview: preview && hasPickableParts(block.type), selected: selectedId === block.id ? selectedPart ?? null : null }}>
          {partStyle(block, BLOCK_PART) ? (
            <div className="h-full" style={partCss(partStyle(block, BLOCK_PART))}>
              <Block block={block} app={app} stats={stats} handlers={handlers} onPage={go} />
            </div>
          ) : (
            <Block block={block} app={app} stats={stats} handlers={handlers} onPage={go} />
          )}
        </PartContext.Provider>
      </Reveal>
      {preview && controls && selectedId === block.id && !alsoSelected?.length && (
        <>
          {(['left', 'right'] as const).map((side) => (
            <div
              key={side}
              data-builder-control
              role="separator"
              aria-orientation="vertical"
              aria-label={t('Drag to change the width')}
              title={t('Drag to change the width')}
              onPointerDown={(e) => dragWidth(e, block, side)}
              className={`absolute ${side === 'left' ? '-left-2' : '-right-2'} top-1/2 z-20 h-10 w-3 -translate-y-1/2 cursor-ew-resize touch-none rounded-full bg-sky-500 shadow`}
            />
          ))}
          <div
            data-builder-control
            role="separator"
            aria-orientation="horizontal"
            aria-label={t('Drag to change the height')}
            title={t('Drag to change the height')}
            onPointerDown={(e) => dragHeight(e, block)}
            className="absolute -bottom-2 left-1/2 z-20 h-3 w-10 -translate-x-1/2 cursor-ns-resize touch-none rounded-full bg-sky-500 shadow"
          />
        </>
      )}
    </div>
  );

  // The menu button: in the bar along the top (left, centre or right) or floating in a corner
  const menuPos = app.menuPos ?? 'left';
  const floating = menuPos !== 'left' && menuPos !== 'center' && menuPos !== 'right';
  const menuLook = app.menuStyle;
  const menuIcon = { width: menuLook?.iconSize ?? 20, height: menuLook?.iconSize ?? 20 };
  const burger = (
    <button
      type="button"
      aria-label={t('Menu')}
      aria-expanded={menuOpen}
      onClick={() => setMenuOpen((open) => !open)}
      className={
        floating
          ? `absolute flex items-center justify-center p-3 rounded-full shadow-lg ${menuPos.startsWith('top-') ? 'top-3' : 'bottom-3'} ${menuPos.endsWith('left') ? 'left-3' : 'right-3'}`
          : `flex items-center justify-center p-1.5 rounded-lg hover:bg-black/5 ${menuPos === 'left' ? '-ml-1.5' : menuPos === 'right' ? '-mr-1.5 ml-auto' : ''}`
      }
      style={{ ...(floating ? { background: app.accent, color: '#ffffff' } : null), ...partCss(menuLook) }}
    >
      {menuLook?.emoji || menuLook?.imageUrl ? <Icon style={menuLook} /> : menuOpen ? <X style={menuIcon} /> : <Menu style={menuIcon} />}
    </button>
  );
  const pageTitle = <span className="font-semibold truncate">{page.icon ? `${page.icon} ` : ''}{page.title}</span>;
  const pageList = (className: string) => (
    <ul className={`${className} rounded-xl border shadow-lg overflow-hidden py-1`} style={{ background: T.bg, borderColor: 'rgba(127,127,127,0.25)', ...partCss(app.menuListStyle) }}>
      {pages.map((p) => (
        <li key={p.id}>
          <button
            type="button"
            data-drop-page={preview ? p.id : undefined}
            onClick={() => go(p.id)}
            className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-black/5"
            style={{
              ...(app.menuListStyle?.align ? { justifyContent: app.menuListStyle.align === 'left' ? 'flex-start' : app.menuListStyle.align === 'right' ? 'flex-end' : 'center' } : null),
              ...(p.id === page.id ? { color: app.accent, fontWeight: 600 } : null),
            }}
          >
            <span className="w-6 text-center">{p.icon ?? '•'}</span>
            {p.title}
          </button>
        </li>
      ))}
    </ul>
  );

  return (
    <div ref={root} style={{ ...themeCss(app.theme), background: T.bg, color: T.text, minHeight: '100%' }} className={`flex flex-col px-4 py-4 space-y-4 text-[15px] ${cornersClass(app.theme)} ${className ?? ''}`}>
      {nav === 'menu' && !floating && (
        <div
          className={`sticky top-0 z-30 -mx-4 -mt-4 px-4 py-2.5 border-b ${menuPos === 'center' ? 'grid grid-cols-[1fr_auto_1fr] items-center gap-3' : 'flex items-center gap-3'}`}
          style={{ background: T.bg, borderColor: 'rgba(127,127,127,0.2)' }}
        >
          {menuPos === 'right' ? pageTitle : null}
          {menuPos === 'center' ? <div className="min-w-0">{pageTitle}</div> : null}
          {burger}
          {menuPos === 'left' ? pageTitle : null}
          {menuPos === 'center' ? <span /> : null}
          {menuOpen && (
            <>
              <div className="fixed inset-0" onClick={() => setMenuOpen(false)} />
              {pageList('absolute left-2 right-2 top-full mt-1')}
            </>
          )}
        </div>
      )}
      {nav === 'menu' && floating && menuPos.startsWith('top-') && (
        <div className="sticky top-0 z-30 h-0" style={{ margin: '0 -16px' }}>
          {burger}
          {menuOpen && (
            <>
              <div className="fixed inset-0" onClick={() => setMenuOpen(false)} />
              {pageList(`absolute top-14 w-64 max-w-[calc(100%-1.5rem)] ${menuPos.endsWith('left') ? 'left-3' : 'right-3'}`)}
            </>
          )}
        </div>
      )}
      {!blocks.length ? null : onReorder ? (
        <SortableList
          className="grid"
          style={gridStyle(nav === 'menu' && !floating)}
          grid
          items={blocks}
          getId={(b) => b.id}
          onReorder={onReorder}
          itemStyle={cellStyle}
          onDropTarget={controls?.moveToPage ? (id, el) => controls.moveToPage!(id, el.dataset.dropPage!) : undefined}
          renderItem={(block, i, handle) => wrap(block, i, handle)}
        />
      ) : (
        <div key={`${page.id}:${replay?.id === REPLAY_PAGE ? replay.n : 0}`} className={`grid ${nav && app.transition && app.transition !== 'none' ? `app-page-${app.transition}` : ''}`} style={gridStyle(nav === 'menu' && !floating)}>
          {blocks.map((block, i) => (
            <div key={block.id} style={cellStyle(block)}>
              {wrap(block, i)}
            </div>
          ))}
        </div>
      )}
      {preview && controls && (
        <button
          type="button"
          onClick={() => controls.insert(blocks.length)}
          className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-sky-300 py-3 text-sm font-medium text-sky-600 hover:bg-sky-50"
        >
          <Plus className="w-4 h-4" /> {t('Add a block')}
        </button>
      )}
      {!blocks.length && <p style={{ color: T.hint }} className="text-center py-10">{t('Add blocks to build your app.')}</p>}
      {nav === 'tabs' && (
        <nav className="sticky bottom-0 z-30 -mx-4 -mb-4 !mt-auto flex overflow-x-auto border-t" style={{ background: T.bg, borderColor: 'rgba(127,127,127,0.2)' }}>
          {pages.map((p) => (
            <button
              key={p.id}
              type="button"
              data-drop-page={preview ? p.id : undefined}
              onClick={() => go(p.id)}
              aria-current={p.id === page.id ? 'page' : undefined}
              className="flex-1 min-w-[4.5rem] px-2 py-2 flex flex-col items-center gap-0.5 text-[11px] leading-tight"
              style={p.id === page.id ? { color: app.accent, fontWeight: 600 } : { color: T.hint }}
            >
              <span className="text-lg leading-none">{p.icon ?? '•'}</span>
              <span className="max-w-full truncate">{p.title}</span>
            </button>
          ))}
        </nav>
      )}
      {nav === 'menu' && floating && menuPos.startsWith('bottom-') && (
        <div className="sticky bottom-0 z-30 h-0" style={{ margin: 'auto -16px -16px' }}>
          {burger}
          {menuOpen && (
            <>
              <div className="fixed inset-0" onClick={() => setMenuOpen(false)} />
              {pageList(`absolute bottom-14 w-64 max-w-[calc(100%-1.5rem)] ${menuPos.endsWith('left') ? 'left-3' : 'right-3'}`)}
            </>
          )}
        </div>
      )}
    </div>
  );
}

// How a block looks before it appears, per animation
const REVEAL_FROM: Record<Exclude<BlockAnimation, 'pulse'>, string> = {
  fade: 'none',
  up: 'translateY(24px)',
  down: 'translateY(-24px)',
  left: 'translateX(-32px)',
  right: 'translateX(32px)',
  zoom: 'scale(0.92)',
};
const DURATION: Record<AnimSpeed, number> = { fast: 300, normal: 600, slow: 1000 };
const DELAY: Record<AnimDelay, number> = { short: 200, long: 500 };
const prefersStill = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** The `replay` id that plays the page transition instead of a block's animation */
export const REPLAY_PAGE = '@page';

/**
 * Plays a block's animation when it scrolls into view. The builder's edit view keeps blocks still while you
 * edit, except that when you pick an animation (`replay` goes up) the block plays it once, as people will see it.
 */
function Reveal({ block, active, replay, children }: { block: AppBlock; active: boolean; replay: number; children: React.ReactNode }) {
  const anim = block.anim;
  if (!anim || prefersStill()) return <>{children}</>;
  if (anim === 'pulse') {
    // Always pulsing for people; in the builder it pulses a few times when picked
    if (active) return <div className="app-pulse h-full">{children}</div>;
    return replay ? <div key={replay} className="app-pulse h-full" style={{ animationIterationCount: 3 }}>{children}</div> : <>{children}</>;
  }
  if (active) return <RevealOnScroll block={block} anim={anim}>{children}</RevealOnScroll>;
  return replay ? <RevealNow key={replay} block={block} anim={anim}>{children}</RevealNow> : <>{children}</>;
}

const revealStyle = (block: AppBlock, anim: Exclude<BlockAnimation, 'pulse'>, shown: boolean): React.CSSProperties => {
  const ms = DURATION[block.animSpeed ?? 'normal'];
  const delay = block.animDelay ? DELAY[block.animDelay] : 0;
  return {
    opacity: shown ? 1 : 0,
    transform: shown ? 'none' : REVEAL_FROM[anim],
    transition: `opacity ${ms}ms ease ${delay}ms, transform ${ms}ms ease ${delay}ms`,
  };
};

function RevealOnScroll({ block, anim, children }: { block: AppBlock; anim: Exclude<BlockAnimation, 'pulse'>; children: React.ReactNode }) {
  const [shown, setShown] = useState(typeof IntersectionObserver === 'undefined');
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (shown || !el) return;
    const watcher = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) {
        setShown(true);
        watcher.disconnect();
      }
    }, { threshold: 0.1 });
    watcher.observe(el);
    return () => watcher.disconnect();
  }, [shown]);
  return <div ref={ref} className="h-full" style={revealStyle(block, anim, shown)}>{children}</div>;
}

/** Starts hidden and shows itself on the next frames, so the animation plays as soon as it appears */
function RevealNow({ block, anim, children }: { block: AppBlock; anim: Exclude<BlockAnimation, 'pulse'>; children: React.ReactNode }) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    let second = 0;
    const first = requestAnimationFrame(() => (second = requestAnimationFrame(() => setShown(true))));
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
    };
  }, []);
  return <div className="h-full" style={revealStyle(block, anim, shown)}>{children}</div>;
}

/** Loads the web fonts the app uses, once, when some block asks for one */
function useAppFonts(app: MiniApp) {
  const url = fontsUrl(usedFonts(app));
  useEffect(() => {
    if (!url || document.querySelector(`link[data-app-fonts][href="${url}"]`)) return;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = url;
    link.dataset.appFonts = '';
    document.head.appendChild(link);
  }, [url]);
}

/** The `part` and `inherit` props for one field of one row: its own style wins over the one for every row */
const rowProps = (array: string, index: number, field: string) => ({ part: rowPart(array, index, field), inherit: rowGroup(array, field) });

/** A small emoji or picture shown next to a text, as a part's style asks */
function Icon({ style }: { style: PartStyle | undefined }) {
  if (!style?.emoji && !style?.imageUrl) return null;
  const size = style.iconSize ?? 20;
  return style.imageUrl ? (
    <img src={style.imageUrl} alt="" className="shrink-0 rounded object-cover" style={{ width: size, height: size, display: 'inline-block', verticalAlign: 'middle' }} />
  ) : (
    <span aria-hidden className="shrink-0 leading-none" style={{ fontSize: size, verticalAlign: 'middle' }}>{style.emoji}</span>
  );
}

// In the builder's preview every part can be clicked and shows an outline; the part being styled keeps it
const PartContext = createContext<{ preview: boolean; selected: string | null }>({ preview: false, selected: null });

/**
 * One styleable piece of a block: its text, button or picture. Draws the part's own style on top of the
 * default look in `style`/`className`, with its icon, and marks it for clicking in the preview.
 */
function Part({
  block,
  part,
  as: Tag = 'span',
  className = '',
  style,
  icon = true,
  inherit,
  children,
  ...rest
}: {
  block: AppBlock;
  part: string;
  /** The key of a style that every row shares; the part's own style is drawn on top of it */
  inherit?: string;
  as?: React.ElementType;
  className?: string;
  style?: React.CSSProperties;
  /** Show the part's emoji or picture next to its content */
  icon?: boolean;
  children?: React.ReactNode;
} & Record<string, unknown>) {
  const { preview, selected } = useContext(PartContext);
  const own = partStyle(block, part);
  const shared = inherit ? partStyle(block, inherit) : undefined;
  const look = shared && own ? { ...shared, ...own } : own ?? shared;
  const mark = preview ? `cursor-pointer ${selected === part ? 'outline outline-2 outline-violet-500 outline-offset-2' : 'hover:outline hover:outline-1 hover:outline-violet-300 hover:outline-offset-2'}` : '';
  const props = { 'data-part': preview ? part : undefined, className: `${className} ${mark}`, style: { ...style, ...partCss(look) }, ...rest };
  // A picture has no content to put anything inside
  if (children === undefined) return <Tag {...props} />;
  return (
    <Tag {...props}>
      {icon && look?.iconSide !== 'right' && <Icon style={look} />}
      {icon && (look?.emoji || look?.imageUrl) && look.iconSide !== 'right' ? ' ' : null}
      {/* Words with bold, italic and the like in them (see RichText) show as formatted, in every part */}
      {typeof children === 'string' ? <RichText text={children} /> : children}
      {icon && (look?.emoji || look?.imageUrl) && look.iconSide === 'right' ? ' ' : null}
      {icon && look?.iconSide === 'right' && <Icon style={look} />}
    </Tag>
  );
}

function ToolButton({ label, onClick, danger, children }: { label: string; onClick: () => void; danger?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" title={label} aria-label={label} onClick={onClick} className={`p-1.5 hover:bg-gray-100 ${danger ? 'hover:text-red-600' : 'hover:text-hob-indigo'}`}>
      {children}
    </button>
  );
}

function Block({ block, app, stats, handlers, onPage }: { block: AppBlock; app: MiniApp; stats: AppStats; handlers: AppHandlers; onPage: (id: string) => void }) {
  const accent = app.accent;
  const { t } = useT();
  switch (block.type) {
    case 'header':
      return (
        <div className="text-center space-y-2">
          {block.imageUrl && (
            <Part as="img" block={block} part="photo" icon={false} src={block.imageUrl} alt="" className={`mx-auto rounded-full object-cover ${roundSize(block)}`} />
          )}
          <Part as="h1" block={block} part="title" className="text-2xl font-bold" style={{ fontFamily: 'inherit' }}>{block.title}</Part>
          {block.subtitle && <Part as="p" block={block} part="subtitle" style={{ color: T.hint }}>{block.subtitle}</Part>}
        </div>
      );
    case 'text':
      return <Part as="p" block={block} part="text" className="whitespace-pre-wrap leading-relaxed">{block.text}</Part>;
    case 'image':
      return (
        <figure>
          <Part as="img" block={block} part="picture" icon={false} src={block.url} alt={block.caption ?? ''} className="w-full rounded-xl object-cover" style={mediaStyle(block)} />
          {block.caption && <Part as="figcaption" block={block} part="caption" style={{ color: T.hint }} className="block text-xs mt-1 text-center">{block.caption}</Part>}
        </figure>
      );
    case 'button': {
      return (
        <Part
          as="button"
          block={block}
          part="button"
          onClick={() => (block.action === 'close' ? handlers.onClose() : block.action === 'page' ? onPage(block.page || HOME_PAGE) : block.url && handlers.onLink(block.url))}
          className={`w-full ${partStyle(block, 'button')?.pad === undefined ? 'py-3' : ''} rounded-xl font-semibold text-white inline-flex items-center justify-center gap-2`}
          style={{ background: accent }}
        >
          {block.label}
        </Part>
      );
    }
    case 'product':
      return <Product block={block} accent={accent} onBuy={handlers.onBuy} />;
    case 'form':
      return <Form block={block} accent={accent} onSubmit={handlers.onSubmit} />;
    case 'progress': {
      const value = stats.progress[block.id] ?? 0;
      const pct = Math.min(100, Math.round((value / block.goal) * 100));
      const unit = block.source === 'stars' ? ' ⭐' : '';
      return (
        <div className="rounded-xl p-4 space-y-2" style={{ background: T.card }}>
          <div className="flex justify-between text-sm">
            <Part block={block} part="label" className="font-semibold">{block.label}</Part>
            <span style={{ color: T.hint }}>{pct}%</span>
          </div>
          <div className="h-3 rounded-full overflow-hidden" style={{ background: 'rgba(127,127,127,0.2)' }}>
            <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: accent }} />
          </div>
          <Part as="p" block={block} part="numbers" className="text-sm" style={{ color: T.hint }}>
            {value.toLocaleString()}
            {unit} of {block.goal.toLocaleString()}
            {unit}
          </Part>
        </div>
      );
    }
    case 'leaderboard': {
      const rows = stats.leaderboard.slice(0, block.limit);
      return (
        <div className="rounded-xl p-4" style={{ background: T.card }}>
          <Part as="h2" block={block} part="title" className="block font-semibold mb-2">{block.title}</Part>
          {!rows.length ? (
            <p className="text-sm" style={{ color: T.hint }}>{t('No one yet. Be the first!')}</p>
          ) : (
            <ol className="space-y-1.5">
              {rows.map((r, i) => (
                <li key={i} className="flex items-center gap-3 text-sm">
                  <span className="w-6 text-center">{['🥇', '🥈', '🥉'][i] ?? `${i + 1}.`}</span>
                  <span className="flex-1 truncate">{r.name}</span>
                  <span className="font-semibold">{r.stars.toLocaleString()} ⭐</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      );
    }
    case 'divider':
      return <hr style={{ borderColor: 'rgba(127,127,127,0.25)' }} />;
    case 'faq':
      return (
        <div className="space-y-2">
          {block.title && <Part as="h2" block={block} part="title" className="font-semibold text-lg">{block.title}</Part>}
          {block.items.map((item, i) => (
            <Part as="details" key={i} block={block} icon={false} {...rowProps('items', i, 'card')} className="rounded-xl px-4 py-3" style={{ background: T.card }}>
              <Part as="summary" block={block} {...rowProps('items', i, 'q')} className="font-medium cursor-pointer">{item.q}</Part>
              <Part as="p" block={block} {...rowProps('items', i, 'a')} className="mt-2 text-sm whitespace-pre-wrap" style={{ color: T.hint }}>{item.a}</Part>
            </Part>
          ))}
        </div>
      );
    case 'gallery':
      return (
        <div className="grid grid-cols-2 gap-2">
          {block.images.map((image, i) => (
            <figure key={i}>
              <Part as="img" block={block} icon={false} {...rowProps('images', i, 'picture')} src={image.url} alt={image.caption ?? ''} className={`w-full rounded-xl object-cover ${blockHeightPx(block) ? '' : 'aspect-square'}`} style={mediaStyle(block)} />
              {image.caption && <Part as="figcaption" block={block} {...rowProps('images', i, 'caption')} style={{ color: T.hint }} className="block text-xs mt-1 text-center">{image.caption}</Part>}
            </figure>
          ))}
        </div>
      );
    case 'countdown':
      return <Countdown block={block} accent={accent} />;
    case 'booking':
      return <Booking block={resolveBooking(block, allBlocks(app))} accent={accent} handlers={handlers} onPage={onPage} />;
    case 'contact':
      return (
        <div className="rounded-xl p-4 space-y-2 text-sm" style={{ background: T.card }}>
          {block.phone && (
            <ContactRow block={block} part="phone" icon="📞" label={block.phone} onClick={() => handlers.onLink(`tel:${block.phone!.replace(/[^+\d]/g, '')}`)} />
          )}
          {block.email && <ContactRow block={block} part="email" icon="✉️" label={block.email} onClick={() => handlers.onLink(`mailto:${block.email}`)} />}
          {block.address && (
            <ContactRow
              block={block}
              part="address"
              icon="📍"
              label={block.address}
              onClick={() => handlers.onLink(block.mapUrl ?? `https://maps.google.com/?q=${encodeURIComponent(block.address!)}`)}
            />
          )}
          {!block.address && block.mapUrl && <ContactRow block={block} part="address" icon="📍" label={t('Open the map')} onClick={() => handlers.onLink(block.mapUrl!)} />}
          {block.hours && <p className="flex gap-3"><span>🕒</span><Part block={block} part="hours" className="whitespace-pre-wrap">{block.hours}</Part></p>}
        </div>
      );
    case 'video': {
      const embed = videoEmbedUrl(block.url);
      return (
        <figure>
          {embed ? (
            <iframe
              src={embed}
              title={block.caption ?? t('Video')}
              className={`w-full rounded-xl ${blockHeightPx(block) ? '' : 'aspect-video'}`}
              style={mediaStyle(block)}
              allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen"
              allowFullScreen
            />
          ) : (
            <video src={block.url} controls playsInline className="w-full rounded-xl object-cover" style={mediaStyle(block)} />
          )}
          {block.caption && <Part as="figcaption" block={block} part="caption" style={{ color: T.hint }} className="block text-xs mt-1 text-center">{block.caption}</Part>}
        </figure>
      );
    }
    case 'list':
      return (
        <div className="space-y-3">
          {block.title && <Part as="h2" block={block} part="title" className="block font-semibold text-lg">{block.title}</Part>}
          {block.items.map((item, i) => (
            <div key={i} className="flex gap-3">
              <Part block={block} {...rowProps('items', i, 'emoji')} className="text-xl leading-6 w-7 text-center shrink-0">{item.emoji || '•'}</Part>
              <div>
                <Part as="p" block={block} {...rowProps('items', i, 'title')} className="font-medium">{item.title}</Part>
                {item.text && <Part as="p" block={block} {...rowProps('items', i, 'text')} className="text-sm" style={{ color: T.hint }}>{item.text}</Part>}
                {block.fields?.some((f) => item.values?.[f.key]) && (
                  <p className="text-sm flex flex-wrap gap-x-3 gap-y-0.5">
                    {block.fields.map((f) =>
                      item.values?.[f.key] ? (
                        <span key={f.key}>
                          <span style={{ color: T.hint }}>{f.label} </span>
                          <Part block={block} {...rowProps('items', i, f.key)} className="font-medium">{item.values[f.key]}</Part>
                        </span>
                      ) : null,
                    )}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      );
    case 'reviews':
      return (
        <div className="space-y-2">
          {block.title && <Part as="h2" block={block} part="title" className="block font-semibold text-lg">{block.title}</Part>}
          {block.items.map((item, i) => (
            <Part as="div" key={i} block={block} icon={false} {...rowProps('items', i, 'card')} className="rounded-xl p-4" style={{ background: T.card }}>
              <Part as="p" block={block} icon={false} {...rowProps('items', i, 'stars')} className="text-sm" aria-label={t('{rating} out of 5', { rating: item.rating })}>
                {'★'.repeat(item.rating)}
                <span style={{ opacity: 0.3 }}>{'★'.repeat(5 - item.rating)}</span>
              </Part>
              <Part as="p" block={block} {...rowProps('items', i, 'text')} className="mt-1 whitespace-pre-wrap">{item.text}</Part>
              <Part as="p" block={block} {...rowProps('items', i, 'name')} className="text-sm mt-1" style={{ color: T.hint }}>— {item.name}</Part>
            </Part>
          ))}
        </div>
      );
    case 'mylist':
      return <MyList block={block} accent={accent} onList={handlers.onList} />;
    case 'rows':
      return (
        <div className="rounded-xl p-4" style={{ background: T.card }}>
          {block.title && <Part as="h2" block={block} part="title" className="block font-semibold mb-2">{block.title}</Part>}
          <dl className="space-y-1.5 text-sm">
            {block.rows.map((row, i) => (
              <div key={i} className="flex justify-between gap-4">
                <div className="min-w-0">
                  <Part as="dt" block={block} {...rowProps('rows', i, 'label')}>{row.label}</Part>
                  {/* The extra fields (a short description...) sit under the name, without their field names */}
                  {block.fields?.map((f) =>
                    row.values?.[f.key] ? (
                      <Part as="dd" key={f.key} block={block} {...rowProps('rows', i, f.key)} className="text-xs" style={{ color: T.hint }}>{row.values[f.key]}</Part>
                    ) : null,
                  )}
                </div>
                <Part as="dd" block={block} {...rowProps('rows', i, 'value')} className="font-semibold text-right">{row.value}</Part>
              </div>
            ))}
          </dl>
        </div>
      );
  }
}

/** The visitor's own list, saved to their account. In the builder's preview it only lives in memory. */
function MyList({ block, accent, onList }: { block: Extract<AppBlock, { type: 'mylist' }>; accent: string; onList?: AppHandlers['onList'] }) {
  const { t } = useT();
  const [items, setItems] = useState<ListItemView[] | null>(onList ? null : []);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (op: AppListOp) => {
    setBusy(true);
    setError(null);
    try {
      if (onList) {
        setItems(await onList(block.id, op));
      } else {
        setItems((current) => {
          const list = current ?? [];
          if (op.op === 'add') return [...list, { id: Math.random().toString(36).slice(2), text: op.text.trim(), done: false }];
          if (op.op === 'toggle') return list.map((i) => (i.id === op.itemId ? { ...i, done: !i.done } : i));
          if (op.op === 'remove') return list.filter((i) => i.id !== op.itemId);
          return list;
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('Something went wrong. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (onList) void run({ op: 'list' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [block.id, block.list]);

  return (
    <div className="rounded-xl p-4" style={{ background: T.card }}>
      {block.title && <Part as="h2" block={block} part="title" className="block font-semibold mb-2">{block.title}</Part>}
      {items === null ? (
        <p className="text-sm opacity-60">{t('Loading…')}</p>
      ) : items.length === 0 ? (
        <p className="text-sm opacity-60">{block.emptyText || t('Nothing here yet. Add the first one below.')}</p>
      ) : (
        <ul className="space-y-1">
          {items.map((item) => (
            <li key={item.id} className="flex items-center gap-2 text-sm">
              <button
                type="button"
                disabled={busy}
                aria-label={item.done ? t('Mark as not done') : t('Mark as done')}
                onClick={() => void run({ op: 'toggle', itemId: item.id })}
                className="w-5 h-5 shrink-0 rounded-full border-2 flex items-center justify-center text-[10px] text-white"
                style={{ borderColor: accent, background: item.done ? accent : 'transparent' }}
              >
                {item.done && '✓'}
              </button>
              <span className={`flex-1 break-words ${item.done ? 'line-through opacity-50' : ''}`}>{item.text}</span>
              <button type="button" disabled={busy} aria-label={t('Remove')} onClick={() => void run({ op: 'remove', itemId: item.id })} className="px-1 opacity-50 hover:opacity-100">
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && <p className="text-sm text-red-500 mt-2">{error}</p>}
      <form
        className="flex gap-2 mt-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim() || busy) return;
          void run({ op: 'add', text }).then(() => setText(''));
        }}
      >
        <input
          value={text}
          maxLength={500}
          onChange={(e) => setText(e.target.value)}
          placeholder={block.placeholder || t('Add something…')}
          className="flex-1 min-w-0 rounded-lg px-3 py-2 text-sm outline-none"
          style={{ background: T.bg, color: T.text }}
        />
        <Part as="button" block={block} part="add" disabled={busy || !text.trim()} className="px-4 rounded-lg font-semibold text-white disabled:opacity-50 inline-flex items-center gap-1" style={{ background: accent }}>
          {t('Add')}
        </Part>
      </form>
    </div>
  );
}

function ContactRow({ block, part, icon, label, onClick }: { block: AppBlock; part: string; icon: string; label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex gap-3 w-full text-left">
      <span>{icon}</span>
      <Part block={block} part={part} className="underline underline-offset-2 break-all">{label}</Part>
    </button>
  );
}

/** Days, hours, minutes and seconds to go, ticking every second. */
function Countdown({ block, accent }: { block: Extract<AppBlock, { type: 'countdown' }>; accent: string }) {
  const { t } = useT();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const left = Math.max(0, new Date(block.until).getTime() - now);
  if (!left) {
    return (
      <div className="rounded-xl p-4 text-center font-semibold" style={{ background: T.card }}>
        <Part block={block} part="done">{block.doneText || t("It's started! 🎉")}</Part>
      </div>
    );
  }
  const parts = [
    [Math.floor(left / 86_400_000), t('days')],
    [Math.floor(left / 3_600_000) % 24, t('hours')],
    [Math.floor(left / 60_000) % 60, t('min')],
    [Math.floor(left / 1000) % 60, t('sec')],
  ] as const;
  return (
    <div className="rounded-xl p-4 text-center space-y-2" style={{ background: T.card }}>
      <Part as="p" block={block} part="label" className="font-semibold">{block.label}</Part>
      <div className="flex justify-center gap-2" aria-live="off">
        {parts.map(([n, unit]) => (
          <Part as="div" block={block} part="clock" icon={false} key={unit} className="rounded-lg px-3 py-2 min-w-[3.5rem] text-white" style={{ background: accent }}>
            <p className="text-xl font-bold tabular-nums">{String(n).padStart(2, '0')}</p>
            <p className="text-[10px] uppercase tracking-wide opacity-80">{unit}</p>
          </Part>
        ))}
      </div>
    </div>
  );
}

function Product({
  block,
  accent,
  onBuy,
}: {
  block: Extract<AppBlock, { type: 'product' }>;
  accent: string;
  onBuy: AppHandlers['onBuy'];
}) {
  const [busy, setBusy] = useState(false);
  const { t } = useT();
  return (
    <div className="rounded-xl overflow-hidden" style={{ background: T.card }}>
      {block.imageUrl && <Part as="img" block={block} part="image" icon={false} src={block.imageUrl} alt="" className="w-full h-44 object-cover" />}
      <div className="p-4 space-y-2">
        <Part as="h3" block={block} part="title" className="block font-semibold text-lg">{block.title}</Part>
        {block.description && <Part as="p" block={block} part="description" className="text-sm" style={{ color: T.hint }}>{block.description}</Part>}
        <Part
          as="button"
          block={block}
          part="buy"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await onBuy(block.id);
            } finally {
              setBusy(false);
            }
          }}
          className={`w-full ${partStyle(block, 'buy')?.pad === undefined ? 'py-2.5' : ''} rounded-xl font-semibold text-white disabled:opacity-60 inline-flex items-center justify-center gap-2`}
          style={{ background: accent }}
        >
          {busy ? '…' : t('Buy for {stars} ⭐', { stars: block.price })}
        </Part>
      </div>
    </div>
  );
}

const bookingChip = (accent: string, selected: boolean): React.CSSProperties =>
  selected ? { background: accent, color: '#ffffff' } : { background: T.bg, color: T.text, boxShadow: 'inset 0 0 0 1px rgba(127,127,127,0.3)' };

/**
 * The visitor's own bookings that are still ahead, each with Move and Cancel. Cancelling asks for an optional reason
 * (the owner is told); moving offers the free days and times for the same service.
 */
function MyBookings({ block, accent, handlers, refreshKey, className }: { block: Extract<AppBlock, { type: 'booking' }>; accent: string; handlers: AppHandlers; refreshKey: number; className: string }) {
  const { t, locale } = useT();
  const { onMyBookings, onCancelBooking, onMoveTimes, onMoveBooking } = handlers;
  const [list, setList] = useState<MyBooking[]>([]);
  const [reload, setReload] = useState(0);
  const [open, setOpen] = useState<{ id: string; mode: 'cancel' | 'move' } | null>(null);
  const [reason, setReason] = useState('');
  const [day, setDay] = useState<string | null>(null);
  const [times, setTimes] = useState<string[] | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [again, setAgain] = useState(0);

  useEffect(() => {
    if (!onMyBookings) return;
    let current = true;
    onMyBookings(block.id).then((rows) => current && setList(rows)).catch(() => current && setList([]));
    return () => {
      current = false;
    };
  }, [onMyBookings, block.id, refreshKey, reload]);

  const dates = bookingDates(block, Date.now());
  useEffect(() => {
    setTime(null);
    if (!open || open.mode !== 'move' || !day || !onMoveTimes) return setTimes(null);
    let current = true;
    setTimes(null);
    onMoveTimes(block.id, open.id, day).then((rows) => current && setTimes(rows)).catch(() => current && setTimes([]));
    return () => {
      current = false;
    };
  }, [open, day, again, onMoveTimes, block.id]);

  if (!onMyBookings || (!list.length && !notice)) return null;

  const close = () => {
    setOpen(null);
    setReason('');
    setDay(null);
    setTime(null);
    setError(null);
  };
  const run = async (job: () => Promise<void>, done: string) => {
    setBusy(true);
    setError(null);
    try {
      await job();
      close();
      setNotice(done);
      setReload((n) => n + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('Something went wrong. Please try again.'));
      // The time may have just been taken, or the booking cancelled by the owner: show what is true now
      setReload((n) => n + 1);
      setAgain((n) => n + 1);
    } finally {
      setBusy(false);
    }
  };
  const dayName = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
  const small = 'rounded-lg px-3 py-1.5 text-sm font-semibold';

  return (
    <div className={`rounded-xl p-4 space-y-3 ${className}`} style={{ background: T.card }}>
      <p className="font-semibold">{t('Your bookings')}</p>
      {notice && <p className="text-sm" style={{ color: T.hint }}>✅ {notice}</p>}
      {list.map((b) => {
        const mine = open?.id === b.id ? open.mode : null;
        return (
          <div key={b.id} className="space-y-2 rounded-lg p-3" style={{ background: T.bg }}>
            <div>
              <p className="font-semibold text-sm">{b.service}</p>
              <p className="text-sm" style={{ color: T.hint }}>{[dayName(b.date), b.time, b.price].filter(Boolean).join(' · ')}</p>
            </div>
            {!mine && (
              <div className="flex gap-2">
                {onMoveBooking && (
                  <button type="button" className={small} style={bookingChip(accent, false)} onClick={() => { close(); setNotice(null); setOpen({ id: b.id, mode: 'move' }); }}>
                    {t('Move')}
                  </button>
                )}
                {onCancelBooking && (
                  <button type="button" className={small} style={{ background: T.card, color: '#ef4444', boxShadow: 'inset 0 0 0 1px rgba(239,68,68,0.4)' }} onClick={() => { close(); setNotice(null); setOpen({ id: b.id, mode: 'cancel' }); }}>
                    {t('Cancel booking')}
                  </button>
                )}
              </div>
            )}
            {mine === 'cancel' && (
              <div className="space-y-2">
                <textarea aria-label={t('Reason (optional)')} placeholder={t('Reason (optional)')} rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} className="w-full rounded-lg px-3 py-2 text-sm outline-none" style={{ background: T.card, color: T.text }} />
                {error && <p className="text-sm text-red-500">{error}</p>}
                <div className="flex gap-2">
                  <button type="button" disabled={busy} className={`${small} text-white disabled:opacity-60`} style={{ background: '#ef4444' }} onClick={() => void run(() => onCancelBooking!(block.id, b.id, reason.trim()), t('Your booking was cancelled.'))}>
                    {busy ? '…' : t('Yes, cancel it')}
                  </button>
                  <button type="button" disabled={busy} className={small} style={bookingChip(accent, false)} onClick={close}>{t('Keep it')}</button>
                </div>
              </div>
            )}
            {mine === 'move' && (
              <div className="space-y-2">
                <p className="text-xs font-medium" style={{ color: T.hint }}>{t('Pick another day and time')}</p>
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {dates.map((date) => (
                    <button type="button" key={date} aria-pressed={date === day} onClick={() => setDay(date)} className="shrink-0 rounded-lg px-3 py-2 text-center text-sm" style={bookingChip(accent, date === day)}>
                      {dayName(date)}
                    </button>
                  ))}
                </div>
                {day && (times === null ? (
                  <p className="text-sm" style={{ color: T.hint }}>{t('Loading…')}</p>
                ) : times.length ? (
                  <div className="grid grid-cols-4 gap-2">
                    {times.map((slot) => (
                      <button type="button" key={slot} aria-pressed={slot === time} onClick={() => setTime(slot)} className="rounded-lg py-2 text-sm font-semibold" style={bookingChip(accent, slot === time)}>{slot}</button>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm" style={{ color: T.hint }}>{t('Nothing free on {day}. Pick another day.', { day: dayName(day) })}</p>
                ))}
                {error && <p className="text-sm text-red-500">{error}</p>}
                <div className="flex gap-2">
                  <button type="button" disabled={busy || !day || !time} className={`${small} text-white disabled:opacity-50`} style={{ background: accent }} onClick={() => void run(() => onMoveBooking!(block.id, b.id, day!, time!), t('Your booking was moved.'))}>
                    {busy ? '…' : t('Move here')}
                  </button>
                  <button type="button" disabled={busy} className={small} style={bookingChip(accent, false)} onClick={close}>{t('Back')}</button>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** Pick a service, a day and a free time, leave a name, and the booking goes to the owner's Submissions */
function Booking({ block, accent, handlers, onPage }: { block: Extract<AppBlock, { type: 'booking' }>; accent: string; handlers: AppHandlers; onPage: (id: string) => void }) {
  const { t, locale } = useT();
  const [service, setService] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [times, setTimes] = useState<string[] | null>(null);
  const [reload, setReload] = useState(0);
  const [state, setState] = useState<'idle' | 'sending' | 'done'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [booked, setBooked] = useState(0);
  // In the builder's preview the button that comes after booking is shown too, so it can be seen and styled
  const { preview: editing } = useContext(PartContext);

  const dates = bookingDates(block, Date.now());
  // The block can change under the visitor in the builder: forget a day or service that no longer exists
  const day = picked && dates.includes(picked) ? picked : null;
  const chosen = Math.min(service, block.services.length - 1);
  const { onSlots } = handlers;
  const rules = JSON.stringify([block.opens, block.closes, block.stepMinutes, block.days, block.services.map((s) => s.minutes)]);

  useEffect(() => {
    setTime(null);
    if (!day) return setTimes(null);
    let current = true;
    setTimes(null);
    const load = onSlots ? onSlots(block.id, chosen, day) : Promise.resolve(bookingSlots(block, chosen, day, [], Date.now()));
    load.then((list) => current && setTimes(list)).catch(() => current && setTimes([]));
    return () => {
      current = false;
    };
    // `block` itself changes on every edit in the builder, so watch only what decides the times
  }, [day, chosen, reload, onSlots, block.id, rules]); // eslint-disable-line react-hooks/exhaustive-deps

  const service_ = block.services[chosen]!;
  const mine = (className: string) => <MyBookings block={block} accent={accent} handlers={handlers} refreshKey={booked} className={className} />;
  if (state === 'done') {
    return (
      <>
      <div className="rounded-xl p-4 text-center space-y-1" style={{ background: T.card }}>
        <p>✅ {block.successText || t('Booked! See you then.')}</p>
        <p className="text-sm" style={{ color: T.hint }}>{service_.name} · {day} · {time}</p>
        {block.afterLink && (
          <Part
            as="button"
            type="button"
            block={block}
            part="after"
            onClick={() => (block.afterLink!.action === 'page' ? onPage(block.afterLink!.page || HOME_PAGE) : block.afterLink!.url && handlers.onLink(block.afterLink!.url))}
            className={`mt-3 w-full ${partStyle(block, 'after')?.pad === undefined ? 'py-2.5' : ''} rounded-xl font-semibold text-white inline-flex items-center justify-center gap-2`}
            style={{ background: accent }}
          >
            {block.afterLink.label}
          </Part>
        )}
      </div>
      {mine('mt-3')}
      </>
    );
  }

  const weekday = (date: string, style: 'short' | 'long') => new Date(`${date}T00:00:00Z`).toLocaleDateString(locale, { weekday: style, timeZone: 'UTC' });
  const chip = (selected: boolean) => bookingChip(accent, selected);
  const label = 'text-xs font-medium';
  const ready = !!day && !!time && !!name.trim() && (!block.askPhone || !!phone.trim());

  return (
    <>
    {mine('mb-3')}
    <form
      className="rounded-xl p-4 space-y-4"
      style={{ background: T.card }}
      onSubmit={async (e) => {
        e.preventDefault();
        if (!day || !time) return;
        setState('sending');
        setError(null);
        try {
          await handlers.onBook?.(block.id, { service: chosen, date: day, time, name: name.trim(), phone: phone.trim() });
          setBooked((n) => n + 1);
          setState('done');
        } catch (err) {
          setError(err instanceof Error ? err.message : t('Could not book. Try again.'));
          setState('idle');
          setReload((n) => n + 1);
        }
      }}
    >
      {block.title && <Part as="h3" block={block} part="title" className="block font-semibold text-lg">{block.title}</Part>}
      <div className="space-y-1.5">
        <p className={label} style={{ color: T.hint }}>{t('Service')}</p>
        <div className="flex flex-wrap gap-2">
          {block.services.map((s, i) => (
            <Part as="button" type="button" block={block} part="chip" key={i} aria-pressed={i === chosen} onClick={() => setService(i)} className="rounded-lg px-3 py-2 text-sm text-left" style={chip(i === chosen)}>
              <span className="font-semibold">{s.name}</span>
              <span className="block text-xs opacity-80">{[s.price, t('{n} min', { n: s.minutes })].filter(Boolean).join(' · ')}</span>
            </Part>
          ))}
        </div>
      </div>
      <div className="space-y-1.5">
        <p className={label} style={{ color: T.hint }}>{t('Day')}</p>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {dates.map((date) => (
            <Part as="button" type="button" block={block} part="chip" key={date} aria-pressed={date === day} onClick={() => setPicked(date)} className="shrink-0 rounded-lg px-3 py-2 text-center text-sm min-w-[3.5rem]" style={chip(date === day)}>
              <span className="block text-[11px] uppercase opacity-80">{weekday(date, 'short')}</span>
              <span className="block font-semibold">{Number(date.slice(8))}</span>
            </Part>
          ))}
          {!dates.length && <p className="text-sm" style={{ color: T.hint }}>{t('No days to book right now.')}</p>}
        </div>
      </div>
      {day && (
        <div className="space-y-1.5">
          <p className={label} style={{ color: T.hint }}>{t('Time')}</p>
          {times === null ? (
            <p className="text-sm" style={{ color: T.hint }}>{t('Loading…')}</p>
          ) : times.length ? (
            <div className="grid grid-cols-4 gap-2">
              {times.map((slot) => (
                <Part as="button" type="button" block={block} part="chip" key={slot} aria-pressed={slot === time} onClick={() => setTime(slot)} className="rounded-lg py-2 text-sm font-semibold" style={chip(slot === time)}>
                  {slot}
                </Part>
              ))}
            </div>
          ) : (
            <p className="text-sm" style={{ color: T.hint }}>{t('Nothing free on {day}. Pick another day.', { day: weekday(day, 'long') })}</p>
          )}
        </div>
      )}
      {day && time && (
        <div className="space-y-2">
          <input aria-label={t('Your name')} placeholder={t('Your name')} required value={name} onChange={(e) => setName(e.target.value)} maxLength={80} className="w-full rounded-lg px-3 py-2 text-sm outline-none" style={{ background: T.bg, color: T.text }} />
          {block.askPhone && (
            <input aria-label={t('Phone')} placeholder={t('Phone')} type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={40} className="w-full rounded-lg px-3 py-2 text-sm outline-none" style={{ background: T.bg, color: T.text }} />
          )}
        </div>
      )}
      {error && <p className="text-sm text-red-500">{error}</p>}
      <Part as="button" type={editing ? 'button' : 'submit'} block={block} part="submit" disabled={!editing && (!ready || state === 'sending')} className={`w-full ${partStyle(block, 'submit')?.pad === undefined ? 'py-2.5' : ''} rounded-xl font-semibold text-white disabled:opacity-50 inline-flex items-center justify-center gap-2`} style={{ background: accent }}>
        {state === 'sending' ? t('Booking…') : block.submitLabel || t('Book')}
      </Part>
    </form>
    {editing && block.afterLink && (
      <div className="mt-3 space-y-1.5 text-center">
        <p className="text-[11px] uppercase tracking-wide" style={{ color: T.hint }}>{t('Shown after booking')}</p>
        <Part as="button" type="button" block={block} part="after" className={`w-full ${partStyle(block, 'after')?.pad === undefined ? 'py-2.5' : ''} rounded-xl font-semibold text-white inline-flex items-center justify-center gap-2`} style={{ background: accent }}>
          {block.afterLink.label}
        </Part>
      </div>
    )}
    </>
  );
}

function Form({
  block,
  accent,
  onSubmit,
}: {
  block: Extract<AppBlock, { type: 'form' }>;
  accent: string;
  onSubmit: AppHandlers['onSubmit'];
}) {
  const { t } = useT();
  const [values, setValues] = useState<Record<string, string>>({});
  const [state, setState] = useState<'idle' | 'sending' | 'done'>('idle');
  const [error, setError] = useState<string | null>(null);

  if (state === 'done') {
    return (
      <div className="rounded-xl p-4 text-center" style={{ background: T.card }}>
        ✅ {block.successText || t('Thanks! We got it.')}
      </div>
    );
  }

  const inputType = (t: string) => (t === 'phone' ? 'tel' : t === 'longtext' ? 'text' : t);
  return (
    <form
      className="rounded-xl p-4 space-y-3"
      style={{ background: T.card }}
      onSubmit={async (e) => {
        e.preventDefault();
        setState('sending');
        setError(null);
        try {
          await onSubmit(block.id, values);
          setState('done');
        } catch (err) {
          setError(err instanceof Error ? err.message : t('Could not send. Try again.'));
          setState('idle');
        }
      }}
    >
      {block.fields.map((f, i) => (
        <label key={f.name} className="block text-sm">
          <Part block={block} {...rowProps('fields', i, 'label')} className="block mb-1">
            {f.label}
            {f.required && ' *'}
          </Part>
          {f.type === 'longtext' ? (
            <Part
              as="textarea"
              block={block}
              {...rowProps('fields', i, 'input')}
              rows={3}
              required={f.required}
              value={values[f.name] ?? ''}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setValues((v) => ({ ...v, [f.name]: e.target.value }))}
              className="w-full rounded-lg px-3 py-2 outline-none"
              style={{ background: T.bg, color: T.text }}
            />
          ) : (
            <Part
              as="input"
              block={block}
              {...rowProps('fields', i, 'input')}
              type={inputType(f.type)}
              required={f.required}
              value={values[f.name] ?? ''}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setValues((v) => ({ ...v, [f.name]: e.target.value }))}
              className="w-full rounded-lg px-3 py-2 outline-none"
              style={{ background: T.bg, color: T.text }}
            />
          )}
        </label>
      ))}
      {error && <p className="text-sm text-red-500">{error}</p>}
      <Part as="button" block={block} part="submit" disabled={state === 'sending'} className={`w-full ${partStyle(block, 'submit')?.pad === undefined ? 'py-2.5' : ''} rounded-xl font-semibold text-white disabled:opacity-60 inline-flex items-center justify-center gap-2`} style={{ background: accent }}>
        {state === 'sending' ? t('Sending…') : block.submitLabel}
      </Part>
    </form>
  );
}
