import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { FlowNode } from '@hob/flow';
import { flowsApi } from '../../lib/api';
import Button from '../ui/Button';
import Spinner from '../ui/Spinner';
import { useT } from '../../i18n';

/** Earlier published versions of the flow. Opening one puts it on the canvas as the draft; it goes live when published. */
export default function VersionHistory({
  botId,
  onOpen,
  onClose,
}: {
  botId: string;
  onOpen: (nodes: FlowNode[], publishedAt: string) => void;
  onClose: () => void;
}) {
  const { t, locale } = useT();
  const [opening, setOpening] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { data, isLoading } = useQuery({
    queryKey: ['flow-versions', botId],
    queryFn: () => flowsApi.versions(botId).then((r) => r.data.versions),
  });

  const open = async (id: string) => {
    setOpening(id);
    setError(null);
    try {
      const { data: version } = await flowsApi.version(botId, id);
      onOpen(version.flow.nodes, version.publishedAt);
    } catch {
      setError(t('That version could not be opened. Try again.'));
    } finally {
      setOpening(null);
    }
  };

  const when = (iso: string) => new Date(iso).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' });

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full p-6 max-h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <h2 className="font-serif text-2xl font-bold text-hob-indigo">{t('Published versions')}</h2>
        <p className="text-sm text-gray-500 mb-5">
          {t('Open an earlier version to put it back on the canvas. Your live bot changes only when you publish it again.')}
        </p>
        {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-xl mb-3">{error}</div>}
        {isLoading ? (
          <div className="py-8 flex justify-center">
            <Spinner />
          </div>
        ) : !data?.length ? (
          <p className="text-sm text-gray-600 py-4">{t('Nothing published yet. Each time you publish, the version is kept here.')}</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {data.map((v) => (
              <li key={v.id} className="flex items-center gap-3 py-3">
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-hob-charcoal">
                    {when(v.publishedAt)}
                    {v.live && <span className="ml-2 text-[11px] font-semibold uppercase tracking-wide text-green-700 bg-green-50 rounded-full px-2 py-0.5">{t('Live')}</span>}
                  </div>
                  <div className="text-xs text-gray-500">{t('{count} blocks', { count: v.blocks })}</div>
                </div>
                <Button size="sm" variant="secondary" loading={opening === v.id} disabled={!!opening} onClick={() => open(v.id)}>
                  {t('Open')}
                </Button>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-5 text-right">
          <Button variant="ghost" size="sm" onClick={onClose}>
            {t('Cancel')}
          </Button>
        </div>
      </div>
    </div>
  );
}
