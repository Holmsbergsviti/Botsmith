import React, { useState } from 'react';
import type { ApplyScope } from './applyScope';
import { useT } from '../../i18n';

/** "Apply to: all blocks · the same kind · the selected ones": copies a setting to other blocks at once */
export default function ApplyTo({ label, onApply, selectedCount }: { label: string; onApply: (scope: ApplyScope) => void; selectedCount: number }) {
  const { t } = useT();
  const [done, setDone] = useState<ApplyScope | null>(null);
  const run = (scope: ApplyScope) => {
    onApply(scope);
    setDone(scope);
    setTimeout(() => setDone((d) => (d === scope ? null : d)), 1500);
  };
  const choices: [ApplyScope, string][] = [
    ['all', t('All blocks')],
    ['type', t('Same kind')],
    ...(selectedCount > 1 ? ([['selected', t('Selected ({n})', { n: selectedCount })]] as [ApplyScope, string][]) : []),
  ];
  return (
    <div className="rounded-xl bg-gray-50 p-2 space-y-1.5">
      <p className="text-xs text-gray-500">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {choices.map(([scope, text]) => (
          <button
            key={scope}
            type="button"
            onClick={() => run(scope)}
            className="rounded-full border border-gray-200 bg-white px-3 py-1 text-xs text-gray-600 hover:border-hob-indigo hover:text-hob-indigo"
          >
            {done === scope ? `✓ ${t('Done')}` : text}
          </button>
        ))}
      </div>
    </div>
  );
}
