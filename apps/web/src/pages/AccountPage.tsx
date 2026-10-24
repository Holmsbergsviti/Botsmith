import React, { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Activity, AlertTriangle, Check, CreditCard, ExternalLink, KeyRound, LogOut, Send, Trash2 } from 'lucide-react';
import { authApi, billingApi, type BillingInfo, type Plan } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useLogout } from '../lib/useLogout';
import { useConfirm } from '../context/ConfirmContext';
import { useToast } from '../context/ToastContext';
import Navbar from '../components/layout/Navbar';
import BackButton from '../components/BackButton';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Spinner from '../components/ui/Spinner';
import { cn } from '../lib/utils';
import PricingPlans from '../components/pricing/PricingPlans';
import UsageMeter from '../components/UsageMeter';
import { PLANS, formatUsd } from '@hob/flow';
import { useT, withNodes } from '../i18n';

const errorMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? fallback;


export default function AccountPage() {
  const logOutAndLeave = useLogout();
  const { toast } = useToast();
  const { t, locale } = useT();
  const qc = useQueryClient();
  const { data: user, isLoading } = useQuery({
    queryKey: ['me'],
    queryFn: () => authApi.me().then((r) => r.data.user),
    // The usage figures change as people use your bots, so they're re-read while this page is open
    refetchInterval: 30_000,
  });
  const { data: billing } = useQuery({
    queryKey: ['billing'],
    queryFn: () => billingApi.get().then((r) => r.data),
    refetchInterval: 30_000,
  });
  const [busy, setBusy] = useState<string | null>(null);

  // Landing page "Choose plan" links here with #plan
  useEffect(() => {
    if (user && window.location.hash === '#plan') document.getElementById('plan')?.scrollIntoView({ behavior: 'smooth' });
  }, [user]);

  // Back from Lemon Squeezy's checkout: the card shows up once its webhook arrives
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('billing') !== 'done') return;
    toast(t('Thanks! Your card is saved. It can take a minute to show here.'), 'success');
    window.history.replaceState(null, '', '/account#plan');
    const timer = setInterval(() => {
      qc.invalidateQueries({ queryKey: ['billing'] });
      qc.invalidateQueries({ queryKey: ['me'] });
    }, 4000);
    const stop = setTimeout(() => clearInterval(timer), 40_000);
    return () => {
      clearInterval(timer);
      clearTimeout(stop);
    };
  }, [qc, toast, t]);

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    try {
      await fn();
    } catch (err) {
      toast(errorMessage(err, t('Something went wrong. Please try again.')), 'error');
    } finally {
      setBusy(null);
    }
  };
  const openCheckout = (plan: Plan) =>
    run(`checkout-${plan}`, async () => {
      const { data } = await billingApi.checkout(plan);
      window.location.href = data.url;
    });
  const switchPlan = (plan: Plan) =>
    run(`plan-${plan}`, async () => {
      await billingApi.setPlan(plan);
      toast(t("You're on {plan} now", { plan: PLANS[plan].name }), 'success');
      qc.invalidateQueries({ queryKey: ['me'] });
      qc.invalidateQueries({ queryKey: ['billing'] });
    });
  const openPortal = () =>
    run('portal', async () => {
      const { data } = await billingApi.portal();
      window.open(data.url, '_blank', 'noopener');
    });

  if (isLoading || !user) {
    return (
      <div className="min-h-screen bg-hob-cream">
        <Navbar />
        <div className="flex justify-center py-24"><Spinner className="w-10 h-10" /></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-hob-cream">
      <Navbar />
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6">
        <BackButton />
        <h1 className="font-serif text-2xl sm:text-3xl font-bold text-hob-indigo">{t('Your account')}</h1>

        <section className="flex flex-wrap items-center gap-4 rounded-2xl border border-gray-100 bg-white p-5 sm:p-6 shadow-sm">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-hob-indigo font-serif text-2xl font-bold text-white">
            {((user.email ?? user.telegramName ?? '?').trim()[0] ?? '?').toUpperCase()}
          </div>
          <div className="min-w-0 flex-1 basis-48">
            <p className="truncate font-semibold text-hob-charcoal">{user.email ?? user.telegramName ?? t('Not set yet')}</p>
            {user.email && user.telegramName && <p className="truncate text-sm text-gray-500">Telegram: {user.telegramName}</p>}
            <p className="mt-0.5 text-sm text-gray-500">
              {t('Member since {date}', { date: new Date(user.createdAt).toLocaleDateString(locale) })}
              {' · '}
              {t('{used} of {limit} bots', { used: user.botCount ?? 0, limit: user.botLimit === null ? t('unlimited') : user.botLimit ?? 1 })}
            </p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void logOutAndLeave()}
          >
            <LogOut className="w-4 h-4" /> {t('Log out')}
          </Button>
        </section>

        <div id="plan" className="space-y-6">
          <Card icon={<Activity className="w-5 h-5" />} title={t('Usage and cost')}>
            <UsageMeter
              plan={user.plan ?? 'FREE'}
              people={user.peopleCount ?? 0}
              limit={user.peopleLimit === undefined ? PLANS.FREE.peopleLimit : user.peopleLimit}
              stars={user.starsEarned ?? 0}
              bill={user.bill}
              growBill={user.growBill}
            />
          </Card>
          <Card icon={<CreditCard className="w-5 h-5" />} title={t('Your plan')}>
            <p className="mb-5 text-sm text-gray-600">
              {withNodes(t('You are on {plan}.'), { plan: <strong className="text-hob-charcoal">{PLANS[user.plan ?? 'FREE'].name}</strong> })}
            </p>
            <div>
              <PricingPlans
                current={user.plan ?? 'FREE'}
                initialPeople={Math.max(user.peopleCount ?? 0, 50)}
                initialStars={user.starsEarned ?? 0}
                initialAi={user.aiAnswers ?? 0}
                action={(plan) => {
                  const current = plan === (user.plan ?? 'FREE');
                  if (current) return <span className="block text-center text-xs font-semibold text-hob-indigo py-2">{t('Current plan')}</span>;
                  const hasCard = !!billing?.canSell && !!billing.card;
                  if (plan === 'GROW' && billing?.enabled && !hasCard) {
                    return (
                      <Button size="sm" className="w-full" loading={busy === 'checkout-GROW'} onClick={() => openCheckout('GROW')}>
                        {t('Add a card and start Grow')}
                      </Button>
                    );
                  }
                  return (
                    <Button size="sm" variant={plan === 'GROW' ? 'primary' : 'ghost'} className="w-full" loading={busy === `plan-${plan}`} onClick={() => switchPlan(plan)}>
                      {t('Switch to {plan}', { plan: PLANS[plan].name })}
                    </Button>
                  );
                }}
              />
            </div>
            {billing && (
              <CardOnFile
                billing={billing}
                busy={busy}
                onAdd={() => openCheckout(user.plan ?? 'FREE')}
                onManage={openPortal}
              />
            )}
          </Card>
        </div>

        <TelegramCard connected={!!user.viaTelegram} name={user.telegramName} canDisconnect={!!user.email} />
        <ChangePassword hasPassword={!!user.hasPassword} hasEmail={!!user.email} />
        <SignOutEverywhere />
        <DeleteAccount
          hasPassword={!!user.hasPassword}
          onDeleted={() => void logOutAndLeave()}
        />
      </main>
    </div>
  );
}

/** Connect the Telegram account that gets the bot's messages to this account, so one account works on the website and in Telegram */
export function TelegramCard({ connected, name, canDisconnect }: { connected: boolean; name?: string | null; /** Another sign-in exists, so Telegram can go without locking the person out */ canDisconnect?: boolean }) {
  const { t } = useT();
  const { toast } = useToast();
  const confirm = useConfirm();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [waiting, setWaiting] = useState(false);
  // Shown too, in case the browser did not let the link open by itself
  const [link, setLink] = useState<string | null>(null);

  // While the person confirms in Telegram, look for the connection every few seconds (for two minutes)
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => void qc.invalidateQueries({ queryKey: ['me'] }), 3000);
    const stop = setTimeout(() => setWaiting(false), 120_000);
    return () => {
      clearInterval(timer);
      clearTimeout(stop);
    };
  }, [waiting, qc]);
  useEffect(() => {
    if (connected && waiting) {
      setWaiting(false);
      toast(t('Telegram connected'), 'success');
    }
  }, [connected, waiting, toast, t]);

  const connect = async () => {
    setBusy(true);
    try {
      const { data } = await authApi.telegramLink();
      setLink(data.url);
      window.open(data.url, '_blank', 'noopener');
      setWaiting(true);
    } catch (err) {
      toast(errorMessage(err, t('Could not start connecting Telegram. Try again.')), 'error');
    } finally {
      setBusy(false);
    }
  };

  const disconnect = async () => {
    const ok = await confirm({
      title: t('Disconnect Telegram?'),
      message: t('Your bots stay in this account. Botsmith will stop messaging you in Telegram about leads and payments, and signing in with Telegram will start a new, empty account. You can connect again any time.'),
      confirmLabel: t('Disconnect'),
      danger: true,
    });
    if (!ok) return;
    setBusy(true);
    try {
      await authApi.telegramUnlink();
      await qc.invalidateQueries({ queryKey: ['me'] });
      toast(t('Telegram disconnected'), 'success');
    } catch (err) {
      toast(errorMessage(err, t('Could not disconnect Telegram. Try again.')), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card icon={<Send className="w-5 h-5" />} title={t('Telegram')}>
      {connected ? (
        <div className="space-y-1 text-sm text-gray-600">
          <p className="flex items-center gap-2 font-medium text-hob-charcoal">
            <Check className="w-4 h-4 text-green-600" /> {name ? t('Connected: {name}', { name }) : t('Connected')}
          </p>
          <p>{t('You can sign in with Telegram or with your other sign-in. It is the same account, with the same bots.')}</p>
          {canDisconnect && (
            <Button size="sm" variant="ghost" className="mt-2" onClick={() => void disconnect()} loading={busy}>
              {t('Disconnect Telegram')}
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-3 text-sm text-gray-600">
          <p>{t('Connect your Telegram so one account works on the website and in Telegram: the same bots, and you can sign in with either.')}</p>
          <Button size="sm" onClick={() => void connect()} loading={busy}>
            <Send className="w-4 h-4" /> {t('Connect Telegram')}
          </Button>
          {waiting && (
            <p className="text-xs text-gray-500">
              {t('Open Telegram, tap Start and confirm. This page updates by itself.')}{' '}
              {link && (
                <a href={link} target="_blank" rel="noopener noreferrer" className="font-medium text-hob-indigo underline">
                  {t('Open Telegram again')}
                </a>
              )}
            </p>
          )}
        </div>
      )}
    </Card>
  );
}

/** The saved card: needed to take payments in bots, and for Grow. */
function CardOnFile({
  billing,
  busy,
  onAdd,
  onManage,
}: {
  billing: BillingInfo;
  busy: string | null;
  onAdd: () => void;
  onManage: () => void;
}) {
  const { t, locale } = useT();
  const date = (iso: string) => new Date(iso).toLocaleDateString(locale);
  if (!billing.enabled) {
    return <p className="text-xs text-gray-400 mt-4">{t("Online payments aren't set up on this site yet, so nothing is charged.")}</p>;
  }
  const card = billing.card;
  const troubled = card && ['past_due', 'unpaid', 'paused'].includes(card.status);
  return (
    <div className="mt-6 rounded-xl border border-gray-100 p-4 space-y-3">
      <p className="font-medium text-hob-charcoal flex items-center gap-2">
        <CreditCard className="w-4 h-4 text-hob-indigo" /> {t('Card on file')}
      </p>
      {card && billing.canSell ? (
        <>
          <p className="text-sm text-gray-600">
            {card.brand ? card.brand[0]!.toUpperCase() + card.brand.slice(1) : t('Card')} {card.lastFour ? `•••• ${card.lastFour}` : ''}
            {card.status === 'cancelled' && card.endsAt ? ` · ${t('cancelled, works until {date}', { date: date(card.endsAt) })}` : ''}
          </p>
          {troubled && (
            <p className="text-sm text-red-600 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4" /> {t("The last payment didn't go through. Update your card to keep selling.")}
            </p>
          )}
          {billing.bill && billing.periodStart && (
            <p className="text-sm text-gray-600">
              {t('So far this billing period (since {date}):', { date: date(billing.periodStart) })}{' '}
              <strong className="text-hob-charcoal">{formatUsd(billing.bill.total)}</strong>
              {card.renewsAt ? `, ${t('charged on {date}', { date: date(card.renewsAt) })}` : ''}.
            </p>
          )}
          <Button size="sm" variant="ghost" loading={busy === 'portal'} onClick={onManage}>
            <ExternalLink className="w-4 h-4" /> {t('Change card or see invoices')}
          </Button>
        </>
      ) : (
        <>
          <p className="text-sm text-gray-600">
            {card
              ? t("Your card stopped working, so your bots can't take payments right now. Add a card to turn selling back on.")
              : t('Add a card so your bots can take payments in Telegram Stars. On Free you only pay the share of sales, charged monthly.')}
          </p>
          <Button size="sm" loading={busy?.startsWith('checkout-')} onClick={onAdd}>
            <CreditCard className="w-4 h-4" /> {t('Add a card')}
          </Button>
        </>
      )}
      <p className="text-xs text-gray-400">{t('Payments are handled by Lemon Squeezy. Botsmith never sees your card number.')}</p>
    </div>
  );
}

function Card({ icon, title, children, danger }: { icon: React.ReactNode; title: string; children: React.ReactNode; danger?: boolean }) {
  return (
    <section className={cn('bg-white rounded-2xl border shadow-sm p-6', danger ? 'border-red-100' : 'border-gray-100')}>
      <div className="flex items-center gap-2 mb-4">
        <span className={danger ? 'text-red-600' : 'text-hob-indigo'}>{icon}</span>
        <h2 className={cn('font-serif text-xl font-bold', danger ? 'text-red-700' : 'text-hob-indigo')}>{title}</h2>
      </div>
      {children}
    </section>
  );
}

function SignOutEverywhere() {
  const { toast } = useToast();
  const confirm = useConfirm();
  const { user, login } = useAuth();
  const [busy, setBusy] = useState(false);
  const { t } = useT();
  return (
    <Card icon={<LogOut className="w-5 h-5" />} title={t('Signed-in devices')}>
      <p className="text-sm text-gray-500 mb-4">{t('Lost a phone or used a shared computer? Sign out everywhere. You stay signed in here.')}</p>
      <Button
        variant="ghost"
        loading={busy}
        onClick={async () => {
          const ok = await confirm({
            message: t('Everyone signed in to this account, on any device, will have to log in again.'),
            confirmLabel: t('Sign out everywhere'),
            danger: true,
          });
          if (!ok) return;
          setBusy(true);
          try {
            const { data } = await authApi.logoutEverywhere();
            if (user) login(data.token, user);
            toast(t('Signed out on all other devices'), 'success');
          } catch {
            toast(t('Something went wrong. Please try again.'), 'error');
          } finally {
            setBusy(false);
          }
        }}
      >
        {t('Sign out everywhere')}
      </Button>
    </Card>
  );
}

/** Change the password, or (for accounts made in Telegram) add an email and password for the website. */
function ChangePassword({ hasPassword, hasEmail }: { hasPassword: boolean; hasEmail: boolean }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const { user, login } = useAuth();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [email, setEmail] = useState('');
  const [saving, setSaving] = useState(false);
  const { t } = useT();
  const needsEmail = !hasEmail;
  return (
    <Card icon={<KeyRound className="w-5 h-5" />} title={hasPassword ? t('Password') : t('Sign in on the website')}>
      {!hasPassword && (
        <p className="text-sm text-gray-500 mb-4">
          {t('You signed up through Telegram. Add an email and password to also sign in on the Botsmith website.')}
        </p>
      )}
      <form
        className="grid sm:grid-cols-[1fr_1fr_auto] gap-3 items-end"
        onSubmit={async (e) => {
          e.preventDefault();
          setSaving(true);
          try {
            const { data } = await authApi.changePassword(current, next, needsEmail ? email : undefined);
            // Other devices were signed out; this one gets a fresh sign-in
            if (user) login(data.token, user);
            toast(hasPassword ? t('Password changed') : t('Saved. You can now sign in on the website too.'), 'success');
            qc.invalidateQueries({ queryKey: ['me'] });
            setCurrent('');
            setNext('');
          } catch (err) {
            toast(errorMessage(err, t('Could not change the password')), 'error');
          } finally {
            setSaving(false);
          }
        }}
      >
        {hasPassword ? (
          <Input id="current-password" label={t('Current password')} type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
        ) : needsEmail ? (
          <Input id="account-email" label={t('Email')} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        ) : null}
        <Input id="new-password" label={t('New password')} type="password" autoComplete="new-password" placeholder={t('At least 8 characters')} value={next} onChange={(e) => setNext(e.target.value)} />
        <Button type="submit" loading={saving} disabled={(hasPassword ? !current : needsEmail && !email) || next.length < 8}>
          {hasPassword ? t('Change') : t('Save')}
        </Button>
      </form>
    </Card>
  );
}

function DeleteAccount({ onDeleted, hasPassword }: { onDeleted: () => void; hasPassword: boolean }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [deleting, setDeleting] = useState(false);
  const { t } = useT();
  return (
    <Card icon={<Trash2 className="w-5 h-5" />} title={t('Delete account')} danger>
      <p className="text-sm text-gray-500">
        {t('Deletes your account, all your bots, their flows, apps, chats and submissions. Your bots stop answering in Telegram.')}{' '}
        {t("This can't be undone.")}
      </p>
      {open ? (
        <form
          className="mt-4 flex flex-col sm:flex-row gap-3 sm:items-end"
          onSubmit={async (e) => {
            e.preventDefault();
            setDeleting(true);
            try {
              await authApi.deleteAccount(hasPassword ? { password } : { confirm: password });
              toast(t('Your account was deleted'), 'info');
              onDeleted();
            } catch (err) {
              toast(errorMessage(err, t('Could not delete the account')), 'error');
              setDeleting(false);
            }
          }}
        >
          <div className="flex-1">
            {hasPassword ? (
              <Input label={t('Enter your password to confirm')} type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            ) : (
              <Input label={t('Type DELETE to confirm')} autoComplete="off" value={password} onChange={(e) => setPassword(e.target.value)} />
            )}
          </div>
          <Button type="submit" variant="danger" loading={deleting} disabled={hasPassword ? !password : password !== 'DELETE'} className="sm:mb-0.5">
            {t('Delete everything')}
          </Button>
        </form>
      ) : (
        <Button variant="danger" size="sm" className="mt-4" onClick={() => setOpen(true)}>
          {t('Delete my account')}
        </Button>
      )}
    </Card>
  );
}
