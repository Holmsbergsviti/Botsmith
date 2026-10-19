import React from 'react';
import type { LucideIcon } from 'lucide-react';

export interface PickerItem {
  key: string;
  label: string;
  icon: LucideIcon;
  /** Tailwind classes for the icon chip */
  accent?: string;
}

/** Big tap targets in two columns, optionally grouped, for "Add a block" on phones. */
export default function PickerGrid({
  groups,
  onPick,
}: {
  groups: { title?: string; items: PickerItem[] }[];
  onPick: (key: string) => void;
}) {
  return (
    <div className="p-4 space-y-4">
      {groups.map((group, i) => (
        <div key={group.title ?? i}>
          {group.title && <p className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-2">{group.title}</p>}
          <div className="grid grid-cols-2 gap-2">
            {group.items.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onPick(item.key)}
                  className="flex items-center gap-2.5 rounded-xl border border-gray-200 bg-white px-3 py-3 text-left active:bg-hob-cream"
                >
                  <span className={`shrink-0 p-2 rounded-lg ${item.accent ?? 'bg-hob-indigo/10 text-hob-indigo'}`}>
                    <Icon className="w-4 h-4" />
                  </span>
                  <span className="text-sm font-medium text-hob-charcoal leading-tight">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
