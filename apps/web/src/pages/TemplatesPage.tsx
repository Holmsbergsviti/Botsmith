import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BookTemplate, ChevronRight } from 'lucide-react';
import { templatesApi, botsApi } from '../lib/api';
import { useToast } from '../context/ToastContext';
import Navbar from '../components/layout/Navbar';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Spinner from '../components/ui/Spinner';

export default function TemplatesPage() {
  const { toast } = useToast();
  const [applying, setApplying] = useState<string | null>(null);

  const { data: templates, isLoading: loadingTemplates } = useQuery({
    queryKey: ['templates'],
    queryFn: () => templatesApi.list().then((r) => r.data.templates),
  });

  const { data: botsData } = useQuery({
    queryKey: ['bots'],
    queryFn: () => botsApi.list().then((r) => r.data.bots),
  });

  const userBot = botsData?.[0];

  const applyTemplate = async (templateId: string) => {
    if (!userBot) {
      toast('Create a bot first to apply a template.', 'error');
      return;
    }
    if (!confirm(`Apply this template to "${userBot.name}"? Existing commands will be replaced.`)) return;
    setApplying(templateId);
    try {
      await botsApi.applyTemplate(userBot.id, templateId);
      toast('Template applied! Check your bot commands.', 'success');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Failed to apply template';
      toast(msg, 'error');
    } finally {
      setApplying(null);
    }
  };

  return (
    <div className="min-h-screen bg-hob-cream">
      <Navbar />
      <main className="max-w-5xl mx-auto px-6 py-12">
        <div className="mb-10">
          <h1 className="font-serif text-4xl font-bold text-hob-indigo mb-3">Bot Templates</h1>
          <p className="text-gray-500 text-lg">
            Pick a template and launch your bot in seconds. All commands are fully customizable.
          </p>
        </div>

        {loadingTemplates ? (
          <div className="flex justify-center py-20"><Spinner className="w-10 h-10" /></div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {templates?.map((tpl) => (
              <div
                key={tpl.id}
                className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 flex flex-col gap-4 hover:shadow-md transition-shadow"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="bg-hob-indigo/10 text-hob-indigo p-2.5 rounded-xl">
                    <BookTemplate className="w-5 h-5" />
                  </div>
                  <Badge variant="category">{tpl.category}</Badge>
                </div>

                <div>
                  <h3 className="font-serif text-xl font-bold text-hob-indigo mb-1">{tpl.name}</h3>
                  <p className="text-sm text-gray-500 leading-relaxed">{tpl.description}</p>
                </div>

                <div className="bg-gray-50 rounded-xl p-3 text-xs font-mono text-gray-600 italic line-clamp-2">
                  "{tpl.previewText}"
                </div>

                <div className="text-xs text-gray-400">
                  {tpl.commands.length} command{tpl.commands.length !== 1 ? 's' : ''} included
                </div>

                <div className="mt-auto space-y-2">
                  {tpl.commands.slice(0, 3).map((cmd) => (
                    <div key={cmd.id} className="flex items-center gap-2">
                      <code className="bg-hob-indigo/10 text-hob-indigo text-xs px-2 py-0.5 rounded font-mono">
                        {cmd.trigger}
                      </code>
                      <span className="text-xs text-gray-400 truncate">{cmd.responseText.slice(0, 40)}…</span>
                    </div>
                  ))}
                </div>

                <Button
                  variant="primary"
                  size="sm"
                  className="w-full mt-2"
                  loading={applying === tpl.id}
                  onClick={() => applyTemplate(tpl.id)}
                  disabled={!userBot}
                >
                  {userBot ? (
                    <>Apply to {userBot.name} <ChevronRight className="w-4 h-4" /></>
                  ) : (
                    'Create a bot first'
                  )}
                </Button>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
