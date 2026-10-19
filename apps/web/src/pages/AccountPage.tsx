import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, CreditCard, KeyRound, LogOut, Trash2, UserCircle } from 'lucide-react';
import { authApi, type Plan } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Navbar from '../components/layout/Navbar';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Spinner from '../components/ui/Spinner';
import { cn } from '../lib/utils';
import PricingPlans from '../components/pricing/PricingPlans';
import { PLANS, formatPeople, planForPeople } from '@hob/flow';

const errorMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? fallback;


export default function AccountPage() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const { data: user, isLoading } = useQuery({
    queryKey: ['me'],
    queryFn: () => authApi.me().then((r) => r.data.user),
  });

  // Landing page "Choose plan" links here with #plan
  useEffect(() => {
    if (user && window.location.hash === '#plan') document.getElementById('plan')?.scrollIntoView({ behavior: 'smooth' });
  }, [user]);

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
        <h1 className="font-serif text-3xl font-bold text-hob-indigo">Your account</h1>

        <Card icon={<UserCircle className="w-5 h-5" />} title="Details">
          <dl className="grid sm:grid-cols-3 gap-4 text-sm">
            <Detail label="Email" value={user.email ?? 'Not set yet'} />
            {user.telegramName && <Detail label="Telegram" value={user.telegramName} />}
            <Detail label="Member since" value={new Date(user.createdAt).toLocaleDateString()} />
            <Detail
              label="Bots"
              value={`${user.botCount ?? 0} of ${user.botLimit === null ? 'unlimited' : user.botLimit ?? 1}`}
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
            <LogOut className="w-4 h-4" /> Log out
          </Button>
        </Card>

        <div id="plan">
          <Card icon={<CreditCard className="w-5 h-5" />} title="Plan and usage">
            <PeopleUsage plan={user.plan ?? 'FREE'} used={user.peopleCount ?? 0} limit={user.peopleLimit ?? PLANS.FREE.people} />
            <div className="mt-6">
              <PricingPlans
                narrow
                current={user.plan ?? 'FREE'}
                initialPeople={Math.max(user.peopleCount ?? 0, 100)}
                action={(plan) =>
                  plan === (user.plan ?? 'FREE') ? (
                    <span className="block text-center text-xs font-semibold text-hob-indigo py-2">Current plan</span>
                  ) : (
                    <Button size="sm" className="w-full" disabled title="Online payments are being set up">
                      {PLANS[plan].price > PLANS[user.plan ?? 'FREE'].price ? 'Upgrade' : 'Switch'}, coming soon
                    </Button>
                  )
                }
              />
            </div>
            <p className="text-xs text-gray-400 mt-4">
              Online payments for plans are being set up. Until then nobody is cut off: your bots keep answering everyone, and you'll get a
              message in Telegram if you pass your plan's people.
            </p>
          </Card>
        </div>

        <ChangePassword hasPassword={!!user.hasPassword} hasEmail={!!user.email} />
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

/** How many people used your bots in the last 30 days, against the plan's allowance. */
function PeopleUsage({ plan, used, limit }: { plan: Plan; used: number; limit: number }) {
  const share = Math.min(1, used / limit);
  const over = used > limit;
  const fit = planForPeople(used);
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
        <span className="text-gray-600">
          You're on <strong className="text-hob-charcoal">{PLANS[plan].name}</strong>. People who used your bots in the last 30 days:
        </span>
        <span className={cn('font-semibold tabular-nums', over ? 'text-red-600' : 'text-hob-charcoal')}>
          {formatPeople(used)} of {formatPeople(limit)}
        </span>
      </div>
      <div
        className="mt-2 h-2.5 rounded-full bg-gray-100 overflow-hidden"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={limit}
        aria-valuenow={used}
        aria-label="People this month"
      >
        <div
          className={cn('h-full rounded-full', over ? 'bg-red-500' : share >= 0.8 ? 'bg-hob-gold' : 'bg-hob-indigo')}
          style={{ width: `${Math.max(share * 100, used ? 2 : 0)}%` }}
        />
      </div>
      {over && (
        <p className="text-xs text-red-600 mt-2">
          You're over your plan.{' '}
          {fit ? `${fit.name} covers up to ${formatPeople(fit.people)} people.` : "We'll set up a custom plan for an audience this size."}
        </p>
      )}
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

/** Change the password, or (for accounts made in Telegram) add an email and password for the website. */
function ChangePassword({ hasPassword, hasEmail }: { hasPassword: boolean; hasEmail: boolean }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [email, setEmail] = useState('');
  const [saving, setSaving] = useState(false);
  const needsEmail = !hasEmail;
  return (
    <Card icon={<KeyRound className="w-5 h-5" />} title={hasPassword ? 'Password' : 'Sign in on the website'}>
      {!hasPassword && (
        <p className="text-sm text-gray-500 mb-4">
          You signed up through Telegram. Add an email and password to also sign in on the Botsmith website.
        </p>
      )}
      <form
        className="grid sm:grid-cols-[1fr_1fr_auto] gap-3 items-end"
        onSubmit={async (e) => {
          e.preventDefault();
          setSaving(true);
          try {
            await authApi.changePassword(current, next, needsEmail ? email : undefined);
            toast(hasPassword ? 'Password changed' : 'Saved. You can now sign in on the website too.', 'success');
            qc.invalidateQueries({ queryKey: ['me'] });
            setCurrent('');
            setNext('');
          } catch (err) {
            toast(errorMessage(err, 'Could not change the password'), 'error');
          } finally {
            setSaving(false);
          }
        }}
      >
        {hasPassword ? (
          <Input id="current-password" label="Current password" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
        ) : needsEmail ? (
          <Input id="account-email" label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        ) : null}
        <Input id="new-password" label="New password" type="password" autoComplete="new-password" placeholder="At least 8 characters" value={next} onChange={(e) => setNext(e.target.value)} />
        <Button type="submit" loading={saving} disabled={(hasPassword ? !current : needsEmail && !email) || next.length < 8}>
          {hasPassword ? 'Change' : 'Save'}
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
  return (
    <Card icon={<Trash2 className="w-5 h-5" />} title="Delete account" danger>
      <p className="text-sm text-gray-500">
        Deletes your account, all your bots, their flows, apps, chats and submissions. Your bots stop answering in Telegram.
        This can't be undone.
      </p>
      {open ? (
        <form
          className="mt-4 flex flex-col sm:flex-row gap-3 sm:items-end"
          onSubmit={async (e) => {
            e.preventDefault();
            setDeleting(true);
            try {
              await authApi.deleteAccount(hasPassword ? { password } : { confirm: password });
              toast('Your account was deleted', 'info');
              onDeleted();
            } catch (err) {
              toast(errorMessage(err, 'Could not delete the account'), 'error');
              setDeleting(false);
            }
          }}
        >
          <div className="flex-1">
            {hasPassword ? (
              <Input label="Enter your password to confirm" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            ) : (
              <Input label="Type DELETE to confirm" autoComplete="off" value={password} onChange={(e) => setPassword(e.target.value)} />
            )}
          </div>
          <Button type="submit" variant="danger" loading={deleting} disabled={hasPassword ? !password : password !== 'DELETE'} className="sm:mb-0.5">
            Delete everything
          </Button>
        </form>
      ) : (
        <Button variant="danger" size="sm" className="mt-4" onClick={() => setOpen(true)}>
          Delete my account
        </Button>
      )}
    </Card>
  );
}
