import React from 'react';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragMoveEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  rectSortingStrategy,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useT } from '../../i18n';

interface Props<T> {
  items: T[];
  getId: (item: T) => string;
  onReorder: (items: T[]) => void;
  renderItem: (item: T, index: number, handle: React.ReactNode) => React.ReactNode;
  className?: string;
  /** Style of the list itself, e.g. its grid columns */
  style?: React.CSSProperties;
  /** Items sit in a grid (not a single column): sort by position on the grid */
  grid?: boolean;
  /** Extra classes for each item's wrapper */
  itemClassName?: (item: T, index: number) => string | undefined;
  /**
   * Dropping an item on an element marked `data-drop-page` (a page tab, say) hands it over instead of reordering it.
   * Such an element lights up (`data-drop-over`) while an item is dragged over it.
   */
  onDropTarget?: (id: string, target: HTMLElement) => void;
  /** Extra style for each item's wrapper, e.g. which grid columns it takes */
  itemStyle?: (item: T, index: number) => React.CSSProperties | undefined;
}

/**
 * A vertical list you can reorder by dragging the grip handle (or with the
 * keyboard: focus the handle, Space, arrow keys, Space).
 */
export default function SortableList<T>({ items, getId, onReorder, renderItem, className, style, grid, itemClassName, itemStyle, onDropTarget }: Props<T>) {
  const sensors = useSensors(
    // A small distance keeps plain clicks on the handle from starting a drag
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  // The element marked as a drop target under the pointer, if the drag was made with one
  const targetAt = (e: { activatorEvent: Event; delta: { x: number; y: number } }): HTMLElement | null => {
    const start = e.activatorEvent as Partial<PointerEvent>;
    if (!onDropTarget || typeof start.clientX !== 'number' || typeof start.clientY !== 'number') return null;
    return document.elementFromPoint(start.clientX + e.delta.x, start.clientY + e.delta.y)?.closest<HTMLElement>('[data-drop-page]') ?? null;
  };
  const lit = React.useRef<HTMLElement | null>(null);
  const light = (el: HTMLElement | null) => {
    if (lit.current === el) return;
    lit.current?.removeAttribute('data-drop-over');
    el?.setAttribute('data-drop-over', '');
    lit.current = el;
  };
  const onDragMove = (e: DragMoveEvent) => light(targetAt(e));

  const onDragEnd = (e: DragEndEvent) => {
    const { active, over } = e;
    const target = targetAt(e);
    light(null);
    if (target) return onDropTarget!(String(active.id), target);
    if (!over || active.id === over.id) return;
    const from = items.findIndex((i) => getId(i) === active.id);
    const to = items.findIndex((i) => getId(i) === over.id);
    if (from >= 0 && to >= 0) onReorder(arrayMove(items, from, to));
  };

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragMove={onDropTarget ? onDragMove : undefined} onDragEnd={onDragEnd} onDragCancel={() => light(null)}>
      <SortableContext items={items.map(getId)} strategy={grid ? rectSortingStrategy : verticalListSortingStrategy}>
        <div className={className} style={style}>
          {items.map((item, index) => (
            <SortableRow key={getId(item)} id={getId(item)} className={itemClassName?.(item, index)} style={itemStyle?.(item, index)}>
              {(handle) => renderItem(item, index, handle)}
            </SortableRow>
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}

function SortableRow({ id, className, style, children }: { id: string; className?: string; style?: React.CSSProperties; children: (handle: React.ReactNode) => React.ReactNode }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id });
  const { t } = useT();
  const handle = (
    <button
      type="button"
      ref={setActivatorNodeRef}
      {...attributes}
      {...listeners}
      title={t('Drag to move')}
      aria-label={t('Drag to move')}
      className="p-1 text-gray-300 hover:text-gray-500 cursor-grab active:cursor-grabbing touch-none"
    >
      <GripVertical className="w-4 h-4" />
    </button>
  );
  return (
    <div
      ref={setNodeRef}
      style={{ ...style, transform: CSS.Transform.toString(transform), transition }}
      className={cn('relative', className, isDragging && 'z-10 opacity-80 shadow-lg rounded-xl')}
    >
      {children(handle)}
    </div>
  );
}
