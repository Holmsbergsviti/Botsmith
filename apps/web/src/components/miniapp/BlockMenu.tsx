import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';

export interface BlockMenuItem {
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
  danger?: boolean;
}

interface Props {
  /** Where it was asked for, in screen pixels */
  x: number;
  y: number;
  items: BlockMenuItem[];
  onClose: () => void;
}

const MARGIN = 8;

/** The small menu that opens on a block when it is right-clicked, or pressed and held on a phone */
export default function BlockMenu({ x, y, items, onClose }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState({ left: x, top: y });

  // Keep it on the screen: it opens at the pointer, but moves back when it would run off an edge
  useLayoutEffect(() => {
    const rect = box.current?.getBoundingClientRect();
    if (!rect) return;
    setAt({
      left: Math.max(MARGIN, Math.min(x, window.innerWidth - rect.width - MARGIN)),
      top: Math.max(MARGIN, Math.min(y, window.innerHeight - rect.height - MARGIN)),
    });
  }, [x, y, items.length]);

  useEffect(() => {
    const away = (e: Event) => {
      if (!box.current?.contains(e.target as Node)) onClose();
    };
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('pointerdown', away, true);
    document.addEventListener('keydown', key);
    window.addEventListener('resize', onClose);
    window.addEventListener('scroll', onClose, true);
    window.addEventListener('blur', onClose);
    return () => {
      document.removeEventListener('pointerdown', away, true);
      document.removeEventListener('keydown', key);
      window.removeEventListener('resize', onClose);
      window.removeEventListener('scroll', onClose, true);
      window.removeEventListener('blur', onClose);
    };
  }, [onClose]);

  return (
    <div
      ref={box}
      role="menu"
      style={at}
      onContextMenu={(e) => e.preventDefault()}
      className="fixed z-50 min-w-[13rem] overflow-hidden rounded-xl border border-gray-200 bg-white py-1 shadow-xl"
    >
      {items.map((item) => (
        <button
          key={item.label}
          type="button"
          role="menuitem"
          onClick={() => {
            onClose();
            item.onClick();
          }}
          className={`flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-sm hover:bg-gray-50 ${item.danger ? 'text-red-600' : 'text-hob-charcoal'}`}
        >
          <span className="shrink-0 text-gray-400">{item.icon}</span>
          {item.label}
        </button>
      ))}
    </div>
  );
}
