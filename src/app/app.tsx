import { Settings } from 'lucide-react';
import { useState, type ReactNode } from 'react';

import { signOut, useSession } from '@/auth/session';
import { pendingUploads } from '@/db/database';
import { CALENDARS_PATH, readConnectResult } from '@/lib/integrations';

import { CalendarView } from './calendar/calendar';
import { HabitsView } from './habits/habits';
import { CalendarIcon, HabitsIcon, ListsIcon } from './icons';
import { ListsView } from './lists/lists';
import { CalendarSettingsView } from './settings/calendars';

const VIEWS = {
  calendar: { label: 'Calendar', icon: <CalendarIcon /> },
  habits: { label: 'Habits', icon: <HabitsIcon /> },
  lists: { label: 'Lists', icon: <ListsIcon /> },
  settings: { label: 'Settings', icon: <Settings size={24} strokeWidth={1.8} /> },
} satisfies Record<string, { label: string; icon: ReactNode }>;
type View = keyof typeof VIEWS;

const initialView = (): View =>
  window.location.pathname.startsWith('/settings') || readConnectResult(window.location.search)
    ? 'settings'
    : 'calendar';

function showView(view: View) {
  const path = view === 'settings' ? CALENDARS_PATH : '/';
  if (window.location.pathname !== path) window.history.replaceState(null, '', path);
}

async function confirmSignOut() {
  const unsynced = await pendingUploads();
  const message = unsynced
    ? `${unsynced} change(s) haven’t been backed up yet and will be lost. Sign out anyway?`
    : 'Sign out? Your data stays in your account.';
  if (window.confirm(message)) await signOut();
}

export function App() {
  const [view, setViewState] = useState<View>(initialView);
  const setView = (next: View) => {
    showView(next);
    setViewState(next);
  };
  const session = useSession();

  return (
    <div className="flex h-screen flex-col bg-app">
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-border bg-card px-5">
        <p className="font-rounded text-title3 font-bold text-ink">Planner</p>
        <div className="flex items-center gap-4">
          {session?.user.email && (
            <p className="truncate text-footnote text-muted">{session.user.email}</p>
          )}
          <button
            type="button"
            onClick={() => void confirmSignOut()}
            className="rounded-full border border-border px-3 py-1 text-footnote font-semibold text-danger hover:bg-app"
          >
            Sign out
          </button>
        </div>
      </header>
      <div className="flex min-h-0 flex-1">
        <nav className="flex w-16 shrink-0 flex-col items-center gap-2 border-r border-border bg-card py-3">
          {(Object.keys(VIEWS) as View[]).map((key) => (
            <button
              key={key}
              type="button"
              title={VIEWS[key].label}
              aria-label={VIEWS[key].label}
              aria-current={view === key ? 'page' : undefined}
              onClick={() => setView(key)}
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                key === 'settings' ? 'mt-auto' : ''
              } ${
                view === key ? 'bg-accent text-on-accent' : 'text-muted hover:bg-app hover:text-ink'
              }`}
            >
              {VIEWS[key].icon}
            </button>
          ))}
        </nav>
        <main className="min-w-0 flex-1">
          {view === 'calendar' && <CalendarView />}
          {view === 'habits' && <HabitsView />}
          {view === 'lists' && <ListsView />}
          {view === 'settings' && <CalendarSettingsView />}
        </main>
      </div>
    </div>
  );
}
