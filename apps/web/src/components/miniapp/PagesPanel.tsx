import React from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { HOME_PAGE, appPages, pageTransitions, type AppNavStyle, type AppPage, type MenuPosition, type MiniApp, type PartStyle } from '@hob/flow';
import Button from '../ui/Button';
import { useT } from '../../i18n';
import { StyleFields } from './StyleControls';

export const MAX_PAGES = 10;

const CORNER_ICON: Record<'top-left' | 'top-right' | 'bottom-left' | 'bottom-right', string> = { 'top-left': '↖', 'top-right': '↗', 'bottom-left': '↙', 'bottom-right': '↘' };
const CORNER_LABEL: Record<'top-left' | 'top-right' | 'bottom-left' | 'bottom-right', string> = {
  'top-left': 'Floating, top left',
  'top-right': 'Floating, top right',
  'bottom-left': 'Floating, bottom left',
  'bottom-right': 'Floating, bottom right',
};

/** The menu button's style with a change applied; a style with nothing set is dropped */
function mergeStyle(style: PartStyle | undefined, patch: Partial<PartStyle>): PartStyle | undefined {
  const next = Object.fromEntries(Object.entries({ ...style, ...patch }).filter(([, v]) => v !== undefined)) as PartStyle;
  return Object.keys(next).length ? next : undefined;
}

interface Props {
  app: MiniApp;
  current: string;
  onSelect: (id: string) => void;
  onChange: (fn: (app: MiniApp) => MiniApp) => void;
  onAdd: () => void;
  onRemove: (id: string) => void;
  /** Shows the page transition in the preview */
  onPlay?: () => void;
}

const field =
  'px-2.5 py-1.5 border border-gray-200 rounded-lg text-sm bg-white text-hob-charcoal outline-none focus:border-hob-indigo focus:ring-2 focus:ring-hob-indigo/20';

/** The app's pages: how people move between them, and each page's name, emoji and order */
export default function PagesPanel({ app, current, onSelect, onChange, onAdd, onRemove, onPlay }: Props) {
  const { t } = useT();
  const pages = appPages(app, t('Home'));
  const nav: AppNavStyle = app.nav ?? 'menu';

  const patchPage = (id: string, patch: Partial<Pick<AppPage, 'title' | 'icon'>>) =>
    onChange((a) => {
      if (id === HOME_PAGE) {
        return {
          ...a,
          ...(patch.title !== undefined ? { homeTitle: patch.title || undefined } : null),
          ...(patch.icon !== undefined ? { homeIcon: patch.icon || undefined } : null),
        };
      }
      return { ...a, pages: a.pages?.map((p) => (p.id === id ? { ...p, ...patch, icon: 'icon' in patch ? patch.icon || undefined : p.icon } : p)) };
    });

  const move = (id: string, dir: -1 | 1) =>
    onChange((a) => {
      const list = [...(a.pages ?? [])];
      const i = list.findIndex((p) => p.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= list.length) return a;
      [list[i], list[j]] = [list[j]!, list[i]!];
      return { ...a, pages: list };
    });

  const menuPos: MenuPosition = app.menuPos ?? 'left';
  const setMenuPos = (pos: MenuPosition) => onChange((a) => ({ ...a, menuPos: pos === 'left' ? undefined : pos }));

  const segment = (active: boolean) =>
    `flex-1 px-2 py-1.5 text-sm rounded-lg ${active ? 'bg-hob-indigo text-white' : 'text-gray-600 hover:text-hob-indigo'}`;

  return (
    <div className="space-y-3 border-t border-gray-100 pt-4">
      <div>
        <p className="text-sm font-semibold text-hob-charcoal">{t('Pages')}</p>
        <p className="text-xs text-gray-500">{t('Split the app into pages, like Prices, Book and Contact. Pick the page in the bar above the preview.')}</p>
      </div>

      {pages.length > 1 && (
        <div>
          <p className="mb-1 text-xs text-gray-500">{t('How people move between pages')}</p>
          <div className="flex gap-1 rounded-xl border border-gray-200 bg-white p-0.5" role="group" aria-label={t('Navigation')}>
            {(['menu', 'tabs'] as const).map((style) => (
              <button key={style} type="button" aria-pressed={nav === style} className={segment(nav === style)} onClick={() => onChange((a) => ({ ...a, nav: style === 'menu' ? undefined : style }))}>
                {style === 'menu' ? t('☰ Menu') : t('Tabs at the bottom')}
              </button>
            ))}
          </div>
        </div>
      )}

      {pages.length > 1 && nav === 'menu' && (
        <div className="space-y-2">
          <p className="text-xs text-gray-500">{t('Where the ☰ button sits')}</p>
          <div className="flex gap-1 rounded-xl border border-gray-200 bg-white p-0.5" role="group" aria-label={t('In the top bar')}>
            {(['left', 'center', 'right'] as const).map((pos) => (
              <button key={pos} type="button" aria-pressed={menuPos === pos} className={segment(menuPos === pos)} onClick={() => setMenuPos(pos)}>
                {pos === 'left' ? t('Left') : pos === 'center' ? t('Middle') : t('Right')}
              </button>
            ))}
          </div>
          <div className="flex gap-1 rounded-xl border border-gray-200 bg-white p-0.5" role="group" aria-label={t('Floating in a corner')}>
            {(['top-left', 'top-right', 'bottom-left', 'bottom-right'] as const).map((pos) => (
              <button key={pos} type="button" aria-pressed={menuPos === pos} className={segment(menuPos === pos)} title={t(CORNER_LABEL[pos])} aria-label={t(CORNER_LABEL[pos])} onClick={() => setMenuPos(pos)}>
                {CORNER_ICON[pos]}
              </button>
            ))}
          </div>
          <details className="rounded-xl border border-gray-200 bg-white p-2">
            <summary className="cursor-pointer text-sm font-medium text-hob-charcoal">{t('Look of the ☰ button')}</summary>
            <div className="mt-3">
              <StyleFields kind="menu" style={app.menuStyle} onChange={(patch) => onChange((a) => ({ ...a, menuStyle: mergeStyle(a.menuStyle, patch) }))} />
            </div>
          </details>
          <details className="rounded-xl border border-gray-200 bg-white p-2">
            <summary className="cursor-pointer text-sm font-medium text-hob-charcoal">{t('Look of the menu list')}</summary>
            <div className="mt-3">
              <StyleFields kind="panel" style={app.menuListStyle} onChange={(patch) => onChange((a) => ({ ...a, menuListStyle: mergeStyle(a.menuListStyle, patch) }))} />
            </div>
          </details>
        </div>
      )}

      {pages.length > 1 && (
        <div>
          <p className="mb-1 text-xs text-gray-500">{t('Moving between pages')}</p>
          <div className="flex gap-1 rounded-xl border border-gray-200 bg-white p-0.5" role="group" aria-label={t('Page transition')}>
            {pageTransitions.map((tr) => (
              <button key={tr} type="button" aria-pressed={(app.transition ?? 'none') === tr} className={segment((app.transition ?? 'none') === tr)} onClick={() => { onChange((a) => ({ ...a, transition: tr === 'none' ? undefined : tr })); if (tr !== 'none') onPlay?.(); }}>
                {tr === 'none' ? t('No animation') : tr === 'fade' ? t('Fade') : t('Slide')}
              </button>
            ))}
          </div>
        </div>
      )}

      <ul className="space-y-1.5">
        {pages.map((page, i) => (
          <li
            key={page.id}
            data-drop-page={page.id}
            className={`flex items-center gap-1.5 rounded-xl border p-1.5 ${page.id === current ? 'border-hob-indigo bg-hob-indigo/5' : 'border-gray-200'}`}
            onClick={() => onSelect(page.id)}
          >
            <input
              aria-label={t('Emoji')}
              title={t('Emoji')}
              className={`${field} w-11 text-center`}
              maxLength={8}
              placeholder="🙂"
              value={page.icon ?? ''}
              onFocus={() => onSelect(page.id)}
              onChange={(e) => patchPage(page.id, { icon: e.target.value })}
            />
            <input
              aria-label={t('Page name')}
              className={`${field} min-w-0 flex-1`}
              maxLength={24}
              value={page.id === HOME_PAGE ? (app.homeTitle ?? '') : page.title}
              placeholder={page.id === HOME_PAGE ? t('Home') : undefined}
              onFocus={() => onSelect(page.id)}
              onChange={(e) => patchPage(page.id, { title: e.target.value })}
            />
            {page.id !== HOME_PAGE && (
              <>
                <button type="button" className="p-1.5 text-gray-400 hover:text-hob-indigo disabled:opacity-30" title={t('Move up')} aria-label={t('Move up')} disabled={i <= 1} onClick={(e) => { e.stopPropagation(); move(page.id, -1); }}>
                  <ArrowUp className="w-4 h-4" />
                </button>
                <button type="button" className="p-1.5 text-gray-400 hover:text-hob-indigo disabled:opacity-30" title={t('Move down')} aria-label={t('Move down')} disabled={i === pages.length - 1} onClick={(e) => { e.stopPropagation(); move(page.id, 1); }}>
                  <ArrowDown className="w-4 h-4" />
                </button>
                <button type="button" className="p-1.5 text-gray-400 hover:text-red-600" title={t('Delete page')} aria-label={t('Delete page')} onClick={(e) => { e.stopPropagation(); onRemove(page.id); }}>
                  <Trash2 className="w-4 h-4" />
                </button>
              </>
            )}
          </li>
        ))}
      </ul>
      <Button size="sm" variant="secondary" onClick={onAdd} disabled={pages.length >= MAX_PAGES}>
        <Plus className="w-4 h-4" /> {t('Add a page')}
      </Button>
    </div>
  );
}
