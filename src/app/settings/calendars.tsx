import { CalendarDays, CircleAlert, CircleCheck, LoaderCircle, X } from 'lucide-react';
import { useEffect, useState } from 'react';

import { setCalendarSelected } from '@/db/calendars';
import type { Calendar, CalendarAccount } from '@/db/schema';
import { useCalendarAccounts, useCalendars } from '@/db/tables';
import {
  connectMessage,
  connectUrl,
  disconnectAccount,
  PROVIDER_NAMES,
  readConnectResult,
  stripConnectResult,
  type ConnectResult,
} from '@/lib/integrations';

import { eventColor } from '../calendar/event-items';
import { safeColor } from '../calendar/events';
import { ConfirmDialog } from '../ui';

const errorText = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong.');

function Switch({
  on,
  label,
  onChange,
}: {
  on: boolean;
  label: string;
  onChange: (on: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={`relative h-[26px] w-11 shrink-0 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 ${
        on ? 'bg-done' : 'bg-border'
      }`}
    >
      <span
        className={`absolute left-[3px] top-[3px] h-5 w-5 rounded-full bg-white shadow transition-transform ${
          on ? 'translate-x-[18px]' : ''
        }`}
      />
    </button>
  );
}

function Notice({
  tone,
  children,
  onDismiss,
}: {
  tone: 'success' | 'error';
  children: string;
  onDismiss?: () => void;
}) {
  const Icon = tone === 'success' ? CircleCheck : CircleAlert;
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`flex items-center gap-3 rounded-2xl px-4 py-3 text-subhead ${
        tone === 'success' ? 'bg-success/10 text-ink' : 'bg-danger/10 text-ink'
      }`}
    >
      <Icon size={18} className={tone === 'success' ? 'text-success' : 'text-danger'} />
      <p className="flex-1">{children}</p>
      {onDismiss && (
        <button
          type="button"
          aria-label="Dismiss"
          onClick={onDismiss}
          className="rounded-full p-1 text-muted hover:bg-card hover:text-ink"
        >
          <X size={15} />
        </button>
      )}
    </div>
  );
}

function CalendarRow({ calendar }: { calendar: Calendar }) {
  return (
    <li className="flex items-center gap-3 px-5 py-3">
      <span
        className="h-3 w-3 shrink-0 rounded-full"
        style={{ background: eventColor(safeColor(calendar.color)) }}
      />
      <div className="min-w-0 flex-1">
        <p className="truncate text-subhead text-ink">{calendar.name || 'Untitled calendar'}</p>
        {calendar.is_primary && <p className="text-caption text-muted">Primary</p>}
      </div>
      <Switch
        on={calendar.is_selected}
        label={`Show ${calendar.name || 'calendar'} in Planner`}
        onChange={(on) => setCalendarSelected(calendar.id, on)}
      />
    </li>
  );
}

function AccountCard({
  account,
  calendars,
  disconnecting,
  connecting,
  onReconnect,
  onDisconnect,
}: {
  account: CalendarAccount;
  calendars: Calendar[];
  disconnecting: boolean;
  connecting: boolean;
  onReconnect: () => void;
  onDisconnect: () => void;
}) {
  const broken = account.status !== 'active';
  const provider = PROVIDER_NAMES[account.provider] ?? account.provider;
  return (
    <section
      className={`overflow-hidden rounded-card bg-card shadow-sm ${disconnecting ? 'opacity-60' : ''}`}
    >
      <div className="flex items-center gap-3 px-5 py-4">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-app text-muted">
          <CalendarDays size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-headline font-semibold text-ink">{account.email}</p>
          <p className="text-footnote text-muted">
            {provider} Calendar
            {broken && (
              <span className="font-semibold text-warning">
                {' · '}
                {account.status === 'revoked' ? 'Access removed' : 'Needs reconnecting'}
              </span>
            )}
          </p>
        </div>
        {disconnecting ? (
          <span className="flex items-center gap-1.5 text-footnote text-muted">
            <LoaderCircle size={14} className="animate-spin" />
            Disconnecting…
          </span>
        ) : (
          <>
            {broken && (
              <button
                type="button"
                disabled={connecting}
                onClick={onReconnect}
                className="rounded-full bg-accent px-4 py-1.5 text-footnote font-semibold text-on-accent hover:bg-accent/90 disabled:opacity-60"
              >
                Reconnect
              </button>
            )}
            <button
              type="button"
              onClick={onDisconnect}
              className="rounded-full px-3 py-1.5 text-footnote font-semibold text-danger hover:bg-danger/10"
            >
              Disconnect
            </button>
          </>
        )}
      </div>
      {broken && !disconnecting && (
        <p className="border-t border-border px-5 py-3 text-footnote text-muted">
          Planner can’t reach this account anymore, so its events aren’t updating. Reconnect to fix
          it.
        </p>
      )}
      {calendars.length ? (
        <ul className="divide-y divide-border border-t border-border">
          {calendars.map((c) => (
            <CalendarRow key={c.id} calendar={c} />
          ))}
        </ul>
      ) : (
        <p className="flex items-center gap-2 border-t border-border px-5 py-3 text-footnote text-muted">
          <LoaderCircle size={14} className="animate-spin" />
          Loading calendars…
        </p>
      )}
    </section>
  );
}

function ConnectButton({ busy, onClick }: { busy: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      disabled={busy}
      onClick={onClick}
      className="flex items-center gap-2 rounded-full bg-accent px-4 py-2 text-subhead font-semibold text-on-accent hover:bg-accent/90 disabled:opacity-60"
    >
      {busy && <LoaderCircle size={16} className="animate-spin" />}
      {busy ? 'Opening Google…' : 'Connect Google Calendar'}
    </button>
  );
}

export function CalendarSettingsView() {
  const accounts = useCalendarAccounts();
  const calendars = useCalendars();
  const [result, setResult] = useState<ConnectResult | null>(() =>
    readConnectResult(window.location.search),
  );
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<CalendarAccount | null>(null);
  const [disconnecting, setDisconnecting] = useState<ReadonlySet<string>>(new Set());

  useEffect(() => {
    if (!readConnectResult(window.location.search)) return;
    window.history.replaceState(null, '', stripConnectResult(new URL(window.location.href)));
  }, []);

  const connect = async () => {
    setConnecting(true);
    setError(null);
    setResult(null);
    try {
      window.location.assign(await connectUrl('google'));
    } catch (e) {
      setError(errorText(e));
      setConnecting(false);
    }
  };

  const disconnect = async (account: CalendarAccount) => {
    setError(null);
    setDisconnecting((s) => new Set(s).add(account.id));
    try {
      await disconnectAccount(account.id);
    } catch (e) {
      setError(`Couldn’t disconnect ${account.email}. ${errorText(e)}`);
      setDisconnecting((s) => {
        const next = new Set(s);
        next.delete(account.id);
        return next;
      });
    }
  };

  const waiting = result?.ok && accounts.length === 0;

  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 items-center gap-4 border-b border-border bg-app px-8 py-3">
        <div className="min-w-0 flex-1">
          <p className="text-footnote font-semibold uppercase text-muted">Settings</p>
          <h1 className="font-rounded text-title2 font-bold text-ink">Calendars</h1>
        </div>
        {accounts.length > 0 && <ConnectButton busy={connecting} onClick={() => void connect()} />}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-8 py-6">
        <div className="mx-auto max-w-2xl space-y-5">
          {result && (
            <Notice tone={result.ok ? 'success' : 'error'} onDismiss={() => setResult(null)}>
              {connectMessage(result)}
            </Notice>
          )}
          {error && (
            <Notice tone="error" onDismiss={() => setError(null)}>
              {error}
            </Notice>
          )}
          {accounts.length === 0 ? (
            <div className="flex flex-col items-center gap-4 rounded-card bg-card px-6 py-12 text-center shadow-sm">
              {waiting ? (
                <LoaderCircle size={40} className="animate-spin text-subtle" />
              ) : (
                <CalendarDays size={40} className="text-subtle" />
              )}
              <div>
                <p className="text-headline font-semibold text-ink">
                  {waiting ? 'Bringing in your calendars…' : 'No calendars connected'}
                </p>
                <p className="mx-auto max-w-sm text-subhead text-muted">
                  {waiting
                    ? 'This takes a few seconds.'
                    : 'Connect Google Calendar to see your meetings and events next to your tasks. Planner only reads them.'}
                </p>
              </div>
              {!waiting && <ConnectButton busy={connecting} onClick={() => void connect()} />}
            </div>
          ) : (
            accounts.map((account) => (
              <AccountCard
                key={account.id}
                account={account}
                calendars={calendars.filter(
                  (c) => c.account_id === account.id && !c.is_planner_calendar,
                )}
                connecting={connecting}
                disconnecting={disconnecting.has(account.id)}
                onReconnect={() => void connect()}
                onDisconnect={() => setConfirming(account)}
              />
            ))
          )}
        </div>
      </div>
      {confirming && (
        <ConfirmDialog
          title="Disconnect calendar account?"
          message={
            <>
              <span className="font-semibold text-ink">{confirming.email}</span> and its events will
              be removed from Planner. Nothing changes in{' '}
              {PROVIDER_NAMES[confirming.provider] ?? 'your'} Calendar itself.
            </>
          }
          confirmLabel="Disconnect"
          onConfirm={() => void disconnect(confirming)}
          onClose={() => setConfirming(null)}
        />
      )}
    </div>
  );
}
