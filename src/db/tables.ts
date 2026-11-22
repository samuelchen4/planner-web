import { closeDatabase, openDatabase, watchRemoteChanges, writer } from './database';
import { LocalTable, useRows } from './local-table';
import { setOwner } from './owner';
import type { Calendar, CalendarAccount, ExternalEvent, HabitDay, Task } from './schema';

export interface StoredRows {
  tasks: Task[];
  habitDays: HabitDay[];
  calendarAccounts: CalendarAccount[];
  calendars: Calendar[];
  externalEvents: ExternalEvent[];
}

const EMPTY: StoredRows = {
  tasks: [],
  habitDays: [],
  calendarAccounts: [],
  calendars: [],
  externalEvents: [],
};

export const taskTable = new LocalTable<Task>(
  'tasks',
  writer,
  (a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at),
);

export const habitDayTable = new LocalTable<HabitDay>('habit_days', writer, (a, b) =>
  a.date.localeCompare(b.date),
);

export const calendarAccountTable = new LocalTable<CalendarAccount>(
  'calendar_accounts',
  writer,
  (a, b) => a.created_at.localeCompare(b.created_at) || a.email.localeCompare(b.email),
);

export const calendarTable = new LocalTable<Calendar>(
  'calendars',
  writer,
  (a, b) => Number(b.is_primary) - Number(a.is_primary) || a.name.localeCompare(b.name),
);

const eventStart = (e: ExternalEvent) => e.start_at ?? e.all_day_start ?? '';

export const externalEventTable = new LocalTable<ExternalEvent>(
  'external_events',
  writer,
  (a, b) => eventStart(a).localeCompare(eventStart(b)) || a.title.localeCompare(b.title),
);

function loadAll(rows: StoredRows) {
  taskTable.load(rows.tasks);
  habitDayTable.load(rows.habitDays);
  calendarAccountTable.load(rows.calendarAccounts);
  calendarTable.load(rows.calendars);
  externalEventTable.load(rows.externalEvents);
}

let stopWatching = () => {};

export async function loadTables(userId: string) {
  setOwner(userId);
  let rows: StoredRows;
  try {
    rows = await openDatabase(userId);
  } catch (e) {
    console.warn('[db] Opening the database failed, running unsaved:', e);
    rows = EMPTY;
  }
  loadAll(rows);
  stopWatching();
  stopWatching = watchRemoteChanges((next) => {
    if (next.tasks) taskTable.replace(next.tasks);
    if (next.habitDays) habitDayTable.replace(next.habitDays);
    if (next.calendarAccounts) calendarAccountTable.replace(next.calendarAccounts);
    if (next.calendars) calendarTable.replace(next.calendars);
    if (next.externalEvents) externalEventTable.replace(next.externalEvents);
  });
}

export async function clearTables() {
  stopWatching();
  stopWatching = () => {};
  await closeDatabase();
  loadAll(EMPTY);
}

export const useTasks = () => useRows(taskTable);
export const useHabitDays = () => useRows(habitDayTable);
export const useCalendarAccounts = () => useRows(calendarAccountTable);
export const useCalendars = () => useRows(calendarTable);
export const useExternalEvents = () => useRows(externalEventTable);
