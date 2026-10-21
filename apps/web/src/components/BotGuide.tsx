import React from 'react';
import { Link } from 'react-router-dom';
import { AtSign, BarChart3, ClipboardList, Crown, Gift, Inbox, Megaphone, Radio, Shield, Smartphone, Sparkles, Workflow, X } from 'lucide-react';
import Button from './ui/Button';
import { useT } from '../i18n';

/**
 * A short guide on the bot page: what the two builders are, how a change reaches Telegram, and
 * what each section is for. Meant for someone who has just made their first bot.
 */
export default function BotGuide({ botId, practice, onPublish, onClose }: { botId: string; practice: boolean; onPublish: () => void; onClose: () => void }) {
  const { t } = useT();
  return (
    <section className="mb-6 sm:mb-8 rounded-2xl border border-hob-indigo/20 bg-white p-4 sm:p-6 shadow-sm animate-fade-up" aria-label={t('Quick guide')}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-serif text-xl font-bold text-hob-indigo">{t('Quick guide')}</h2>
          <p className="text-sm text-gray-500">{t('Your bot has two parts that work together. Here is what each one does, and where to find everything.')}</p>
        </div>
        <button onClick={onClose} aria-label={t('Hide the guide')} title={t('Hide the guide')} className="shrink-0 rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600">
          <X className="w-5 h-5" />
        </button>
      </div>

      <ol className="mt-5 grid gap-4 md:grid-cols-2">
        <Step
          n={1}
          icon={<Workflow className="w-5 h-5" />}
          title={t('The chat: Flow builder')}
          text={t('What your bot says in the chat: menus and buttons, questions, forms and payments. You build it as steps from top to bottom, and try it in the Test chat on the right.')}
        >
          <Link to={`/bots/${botId}/flow`}>
            <Button size="sm">{t('Open flow builder')}</Button>
          </Link>
        </Step>
        <Step
          n={2}
          icon={<Smartphone className="w-5 h-5" />}
          title={t('The page: Mini App')}
          text={t('A page that opens inside Telegram from a button next to the message box: prices, photos, products, forms. You build it block by block, like a small website.')}
        >
          <Link to={`/bots/${botId}/app`}>
            <Button size="sm">{t('Open app builder')}</Button>
          </Link>
        </Step>
        <Step
          n={3}
          title={t('Save, then publish')}
          text={t('Save draft keeps your changes for later. Publish makes them live for people. A bar under the editor tells you when something is not saved or not live yet.')}
        />
        <Step
          n={4}
          title={practice ? t('Put it on Telegram') : t('Share your bot')}
          text={
            practice
              ? t('Your bot is a draft: you can try everything here without Telegram. When you are ready, publish it to Telegram with a bot key from @BotFather.')
              : t('Send people your bot link. Every change you publish goes live for them at once.')
          }
        >
          {practice && (
            <Button size="sm" variant="ghost" onClick={onPublish}>
              {t('Publish to Telegram')}
            </Button>
          )}
        </Step>
      </ol>

      <h3 className="mt-6 mb-3 text-sm font-semibold uppercase tracking-wide text-gray-500">{t('What is where')}</h3>
      <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-4 text-sm">
        <Group title={t('Build')}>
          <Item icon={<Sparkles className="w-4 h-4" />} title={t('AI answers')} text={t('Answer questions from your business info')} />
        </Group>
        <Group title={t('Talk')}>
          <Item icon={<Inbox className="w-4 h-4" />} title={t('Inbox')} text={t('Read chats and reply as a person')} />
          <Item icon={<Megaphone className="w-4 h-4" />} title={t('Broadcasts')} text={t('Message everyone, or one tag')} />
          <Item icon={<Radio className="w-4 h-4" />} title={t('Channels')} text={t('Post and schedule to your channels')} />
        </Group>
        <Group title={t('Grow')}>
          <Item icon={<Shield className="w-4 h-4" />} title={t('Groups')} text={t('Welcome, captcha and anti-spam')} />
          <Item icon={<Gift className="w-4 h-4" />} title={t('Giveaways & referrals')} text={t('Grow your audience')} />
          <Item icon={<Crown className="w-4 h-4" />} title={t('Paid members')} text={t('Monthly Stars subscriptions')} />
          <Item icon={<AtSign className="w-4 h-4" />} title={t('Answers in any chat')} text={t('Answers people get by typing @your bot')} />
        </Group>
        <Group title={t('Results')}>
          <Item icon={<BarChart3 className="w-4 h-4" />} title={t('Analytics')} text={t('New people, activity, Stars, top blocks')} />
          <Item icon={<ClipboardList className="w-4 h-4" />} title={t('Submissions')} text={t('Leads, orders and payments')} />
        </Group>
      </div>
      <p className="mt-4 text-xs text-gray-500">
        {practice
          ? t('Talk, Grow and Results unlock when your bot is live. Settings (name, welcome message, start fresh) are at the top of this page.')
          : t('Settings (name, welcome message, start fresh, delete) are at the top of this page.')}
      </p>
    </section>
  );
}

function Step({ n, icon, title, text, children }: { n: number; icon?: React.ReactNode; title: string; text: string; children?: React.ReactNode }) {
  return (
    <li className="flex gap-3 rounded-xl bg-hob-cream/60 p-4">
      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-hob-indigo text-xs font-bold text-white">{n}</span>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 font-semibold text-hob-charcoal">
          {icon && <span className="text-hob-indigo">{icon}</span>} {title}
        </p>
        <p className="mt-1 text-sm text-gray-600">{text}</p>
        {children && <div className="mt-3">{children}</div>}
      </div>
    </li>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 font-serif font-bold text-hob-indigo">{title}</p>
      <ul className="space-y-2">{children}</ul>
    </div>
  );
}

function Item({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return (
    <li className="flex gap-2">
      <span className="mt-0.5 text-hob-indigo">{icon}</span>
      <span>
        <span className="block font-medium text-hob-charcoal">{title}</span>
        <span className="block text-xs text-gray-500">{text}</span>
      </span>
    </li>
  );
}
