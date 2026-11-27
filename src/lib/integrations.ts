import { accessToken } from '@/auth/supabase';
import type { CalendarProvider } from '@/db/schema';

import { config } from './config';

export const CALENDARS_PATH = '/settings/calendars';

async function call(method: 'POST' | 'DELETE', path: string, body?: object): Promise<Response> {
  const token = await accessToken();
  if (!token) throw new Error('You’re signed out. Sign in again and retry.');
  let res: Response;
  try {
    res = await fetch(`${config.apiUrl}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('Couldn’t reach Planner. Check your connection and try again.');
  }
  if (!res.ok) {
    const detail = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(detail?.error ?? `Something went wrong (${res.status}). Try again.`);
  }
  return res;
}

export async function connectUrl(provider: CalendarProvider): Promise<string> {
  const res = await call('POST', `/integrations/${provider}/start`, {
    returnUrl: `${window.location.origin}${CALENDARS_PATH}`,
  });
  const { url } = (await res.json()) as { url?: string };
  if (!url) throw new Error('Couldn’t start connecting. Try again.');
  return url;
}

export async function disconnectAccount(id: string): Promise<void> {
  await call('DELETE', `/integrations/accounts/${encodeURIComponent(id)}`);
}

export interface ConnectResult {
  ok: boolean;
  provider: string;
  reason: string | null;
}

export function readConnectResult(search: string): ConnectResult | null {
  const params = new URLSearchParams(search);
  const status = params.get('calendar_connect');
  if (status !== 'done' && status !== 'error') return null;
  return {
    ok: status === 'done',
    provider: params.get('provider') ?? 'google',
    reason: params.get('reason'),
  };
}

export function stripConnectResult(url: URL): string {
  for (const key of ['calendar_connect', 'provider', 'reason']) url.searchParams.delete(key);
  return `${url.pathname}${url.search}${url.hash}`;
}

export const PROVIDERS: readonly CalendarProvider[] = ['google', 'microsoft'];

const PROVIDER_NAMES: Record<CalendarProvider, string> = {
  google: 'Google Calendar',
  microsoft: 'Outlook',
};

export const CONNECT_LABELS: Record<CalendarProvider, string> = {
  google: 'Connect Google Calendar',
  microsoft: 'Connect Outlook Calendar',
};

export function providerName(provider: string, fallback = 'your calendar'): string {
  return (PROVIDER_NAMES as Record<string, string>)[provider] ?? fallback;
}

export function connectMessage(result: ConnectResult): string {
  const name = providerName(result.provider);
  if (result.ok)
    return `${name[0].toUpperCase()}${name.slice(1)} is connected. Your events will appear in a few seconds.`;
  if (result.reason === 'access_denied') return `Connecting ${name} was cancelled.`;
  return `Couldn’t connect ${name}${result.reason ? ` (${result.reason})` : ''}. Try again.`;
}
