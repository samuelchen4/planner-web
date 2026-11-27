import { PowerSyncDatabase, type Transaction } from '@powersync/web';

import { connector } from './connector';
import type { TableWriter } from './local-table';
import { AppSchema } from './powersync-schema';
import type { Calendar, CalendarAccount, ExternalEvent, HabitDay, Task } from './schema';
import type { StoredRows } from './tables';

const db = new PowerSyncDatabase({
  schema: AppSchema,
  database: { dbFilename: 'planner.db', vfs: 'auto' },
});

db.registerListener({
  statusChanged: (s) => {
    const { downloadError, uploadError } = s.dataFlowStatus;
    if (downloadError) console.warn('[sync] Download error:', downloadError);
    if (uploadError) console.warn('[sync] Upload error:', uploadError);
    if (import.meta.env.DEV) {
      console.log(
        `[sync] connected=${s.connected} connecting=${s.connecting} downloading=${s.dataFlowStatus.downloading} hasSynced=${s.hasSynced}`,
      );
    }
  },
});

const DATA_VERSION = 2;

const migrations: Record<number, (tx: Transaction) => Promise<void>> = {};

type Statement = [sql: string, params: unknown[]];

const value = (v: unknown) => (v === undefined ? null : typeof v === 'boolean' ? Number(v) : v);

const SET_META = 'INSERT OR REPLACE INTO local_meta (id, value) VALUES (?, ?)';

async function getMeta(key: string): Promise<string | null> {
  const row = await db.getOptional<{ value: string }>('SELECT value FROM local_meta WHERE id = ?', [
    key,
  ]);
  return row?.value ?? null;
}

async function migrate(from: number) {
  for (let version = from + 1; version <= DATA_VERSION; version++) {
    const step = migrations[version];
    await db.writeTransaction(async (tx) => {
      if (step) await step(tx);
      await tx.execute(SET_META, ['data_version', String(version)]);
    });
  }
}

type Stored<Row, Flags extends keyof Row> = Omit<Row, Flags> & Record<Flags, boolean | number>;

const readCalendars = async (): Promise<Calendar[]> =>
  (
    await db.getAll<Stored<Calendar, 'is_primary' | 'is_selected' | 'is_planner_calendar'>>(
      'SELECT * FROM calendars',
    )
  ).map((c) => ({
    ...c,
    is_primary: !!c.is_primary,
    is_selected: !!c.is_selected,
    is_planner_calendar: !!c.is_planner_calendar,
  }));

const readers: { [K in keyof StoredRows]: [table: string, read: () => Promise<StoredRows[K]>] } = {
  tasks: [
    'tasks',
    async () =>
      (await db.getAll<Task>('SELECT * FROM tasks')).map((t) => ({
        ...t,
        priority: t.priority ?? 0,
      })),
  ],
  habitDays: ['habit_days', () => db.getAll<HabitDay>('SELECT * FROM habit_days')],
  calendarAccounts: [
    'calendar_accounts',
    () => db.getAll<CalendarAccount>('SELECT * FROM calendar_accounts'),
  ],
  calendars: ['calendars', readCalendars],
  externalEvents: [
    'external_events',
    () => db.getAll<ExternalEvent>("SELECT * FROM external_events WHERE status != 'cancelled'"),
  ],
};

const ROW_KEYS = Object.keys(readers) as (keyof StoredRows)[];
const WATCHED = ROW_KEYS.map((k) => readers[k][0]);

async function readRows<K extends keyof StoredRows>(keys: K[]): Promise<Pick<StoredRows, K>> {
  const rows = {} as Pick<StoredRows, K>;
  for (const key of keys) rows[key] = await readers[key][1]();
  return rows;
}

export async function openDatabase(userId: string): Promise<StoredRows> {
  if (import.meta.env.DEV) console.log('[auth] Signed in as user', userId);
  await db.init();
  const version = await getMeta('data_version');
  if (version) await migrate(Number(version));
  else await db.execute(SET_META, ['data_version', String(DATA_VERSION)]);

  if ((await getMeta('owner')) !== userId) {
    await db.disconnectAndClear();
    await db.execute(SET_META, ['data_version', String(DATA_VERSION)]);
    await db.execute(SET_META, ['owner', userId]);
  }

  db.connect(connector).catch((e) => console.warn('[sync] Connecting failed:', e));
  return readRows(ROW_KEYS);
}

const baseName = (table: string) => table.replace(/^ps_data(_local)?__/, '');

export function watchRemoteChanges(onRows: (rows: Partial<StoredRows>) => void): () => void {
  const dirty = new Set<keyof StoredRows>();
  const reload = async () => {
    await flush();
    if (pending.length || !dirty.size) return;
    const keys = [...dirty];
    dirty.clear();
    const rows = await readRows(keys);
    if (pending.length) for (const key of keys) dirty.add(key);
    else onRows(rows);
  };
  return db.onChange(
    {
      onChange: ({ changedTables }) => {
        const changed = new Set(changedTables.map(baseName));
        for (const key of ROW_KEYS) if (changed.has(readers[key][0])) dirty.add(key);
        void reload();
      },
    },
    { tables: WATCHED, throttleMs: 100 },
  );
}

export async function pendingUploads(): Promise<number> {
  return (await db.getUploadQueueStats()).count;
}

export async function closeDatabase() {
  await flush();
  await db.disconnectAndClear();
}

let pending: Statement[] = [];
let saving: Promise<void> = Promise.resolve();

function queue(statement: Statement) {
  if (!pending.length) queueMicrotask(() => void flush());
  pending.push(statement);
}

function flush(): Promise<void> {
  const batch = pending;
  pending = [];
  if (!batch.length) return saving;
  saving = saving
    .then(() =>
      db.writeTransaction(async (tx) => {
        for (const [sql, params] of batch) await tx.execute(sql, params);
      }),
    )
    .catch((e) => console.warn('[db] Saving failed:', e));
  return saving;
}

export const writer: TableWriter = {
  insert(table, row) {
    const cols = Object.keys(row);
    queue([
      `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`,
      cols.map((c) => value(row[c as keyof typeof row])),
    ]);
  },
  update(table, id, patch) {
    const cols = Object.keys(patch).filter((c) => c !== 'id');
    if (!cols.length) return;
    queue([
      `UPDATE ${table} SET ${cols.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`,
      [...cols.map((c) => value(patch[c as keyof typeof patch])), id],
    ]);
  },
  delete(table, ids) {
    queue([`DELETE FROM ${table} WHERE id IN (${ids.map(() => '?').join(', ')})`, ids]);
  },
};
