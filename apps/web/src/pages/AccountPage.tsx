import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Check, CreditCard, ExternalLink, KeyRound, LogOut, Trash2, UserCircle } from 'lucide-react';
import { authApi, billingApi, type BillingInfo, type Plan } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useConfirm } from '../context/ConfirmContext';
import { useToast } from '../context/ToastContext';
import Navbar from '../components/layout/Navbar';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Spinner from '../components/ui/Spinner';
import { cn } from '../lib/utils';
import PricingPlans from '../components/pricing/PricingPlans';
import { PLANS, formatUsd, type Bill } from '@hob/flow';
import { useT, withNodes } from '../i18n';

const errorMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? fallback;


export default function AccountPage() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { t, locale } = useT();
  const qc = useQueryClient();
  const { data: user, isLoading } = useQuery({
    queryKey: ['me'],
    queryFn: () => authApi.me().then((r) => r.data.user),
  });
  const { data: billing } = useQuery({ queryKey: ['billing'], queryFn: () => billingApi.get().then((r) => r.data) });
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
        <h1 className="font-serif text-2xl sm:text-3xl font-bold text-hob-indigo">{t('Your account')}</h1>

        <Card icon={<UserCircle className="w-5 h-5" />} title={t('Details')}>
          <dl className="grid sm:grid-cols-3 gap-4 text-sm">
            <Detail label={t('Email')} value={user.email ?? t('Not set yet')} />
            {user.telegramName && <Detail label={t('Telegram')} value={user.telegramName} />}
            <Detail label={t('Member since')} value={new Date(user.createdAt).toLocaleDateString(locale)} />
            <Detail
              label={t('Bots')}
              value={t('{used} of {limit}', { used: user.botCount ?? 0, limit: user.botLimit === null ? t('unlimited') : user.botLimit ?? 1 })}
            />
          </dl>
          <Button
            variant="ghost"
            size="sm"
            className="mt-5"
            onClick={() => {
              logout();
              navigate('/');
            }}
          >
            <LogOut className="w-4 h-4" /> {t('Log out')}
          </Button>
        </Card>

        <div id="plan">
          <Card icon={<CreditCard className="w-5 h-5" />} title={t('Plan and usage')}>
            <PeopleUsage
              plan={user.plan ?? 'FREE'}
              used={user.peopleCount ?? 0}
              limit={user.peopleLimit === undefined ? PLANS.FREE.peopleLimit : user.peopleLimit}
              stars={user.starsEarned ?? 0}
              bill={user.bill}
              growBill={user.growBill}
            />
            <div className="mt-6">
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

        <ChangePassword hasPassword={!!user.hasPassword} hasEmail={!!user.email} />
        <SignOutEverywhere />
        <DeleteAccount
          hasPassword={!!user.hasPassword}
          onDeleted={() => {
            logout();
            navigate('/');
          }}
        />
      </main>
    </div>
  );
}

/** The last 30 days: people, Stars earned, and what that costs on your plan. */
function PeopleUsage({
  plan,
  used,
  limit,
  stars,
  bill,
  growBill,
}: {
  plan: Plan;
  used: number;
  limit: number | null;
  stars: number;
  bill?: Bill;
  growBill?: Bill;
}) {
  const { t, locale } = useT();
  const num = (n: number) => n.toLocaleString(locale);
  const over = limit !== null && used > limit;
  const share = limit ? Math.min(1, used / limit) : 0;
  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-600">
        {withNodes(t("You're on {plan}. In the last 30 days:"), { plan: <strong className="text-hob-charcoal">{PLANS[plan].name}</strong> })}
      </p>
      <div className="grid grid-cols-3 gap-2 text-center">
        <Figure label={t('People')} value={limit === null ? num(used) : `${num(used)} / ${num(limit)}`} warn={over} />
        <Figure label={t('Stars earned')} value={`${num(stars)} ⭐`} />
        <Figure label={t('Would cost')} value={bill ? formatUsd(bill.total) : '…'} />
      </div>
      {limit !== null && (
        <div
          className="h-2.5 rounded-full bg-gray-100 overflow-hidden"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={limit}
          aria-valuenow={used}
          aria-label={t('People this month')}
        >
          <div
            className={cn('h-full rounded-full', over ? 'bg-red-500' : share >= 0.8 ? 'bg-hob-gold' : 'bg-hob-indigo')}
            style={{ width: `${Math.max(share * 100, used ? 2 : 0)}%` }}
          />
        </div>
      )}
      {bill && (
        <p className="text-xs text-gray-500">
          {plan === 'FREE' ? 'Free: ' : `Grow: ${t('{usd} for people', { usd: formatUsd(bill.usage) })}, `}
          {plan !== 'FREE' && bill.aiAnswers
            ? `${t('{usd} for {answers} AI answers', { usd: formatUsd(bill.ai), answers: num(bill.aiAnswers), count: bill.aiAnswers })}, `
            : ''}
          {bill.fee > 0
            ? t('{usd} for the {percent}% share of sales', { usd: formatUsd(bill.fee), percent: Math.round(PLANS[plan].salesFee * 100) })
            : t('no sales share')}
          .
          {plan === 'FREE' && growBill && (over || used > (limit ?? 0) * 0.8)
            ? ` ${t('On Grow, the same month would cost {usd} with no people limit.', { usd: formatUsd(growBill.total) })}`
            : ''}
        </p>
      )}
      {over && <p className="text-xs text-red-600">{t("You're over the Free plan's people. Grow has no limit.")}</p>}
    </div>
  );
}

function Figure({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className="rounded-xl bg-gray-50 px-2 py-3">
      <p className={cn('text-base sm:text-lg font-bold tabular-nums', warn ? 'text-red-600' : 'text-hob-charcoal')}>{value}</p>
      <p className="text-[11px] text-gray-500">{label}</p>
    </div>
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

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-gray-400 text-xs uppercase tracking-wide">{label}</dt>
      <dd className="text-hob-charcoal font-medium mt-0.5 break-all">{value}</dd>
    </div>
  );
}

/** Ends every sign-in of this account, for when a device is lost or a login may have leaked. */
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
