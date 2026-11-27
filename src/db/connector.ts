import {
  UpdateType,
  type AbstractPowerSyncDatabase,
  type CrudEntry,
  type PowerSyncBackendConnector,
  type PowerSyncCredentials,
} from '@powersync/web';

import { accessToken } from '@/auth/supabase';
import { config } from '@/lib/config';

interface Change {
  op: UpdateType;
  type: string;
  id: string;
  data?: Record<string, unknown>;
}

const READ_ONLY = new Set(['calendar_accounts', 'external_events']);

export function toChange(op: CrudEntry): Change | null {
  if (READ_ONLY.has(op.table)) return null;
  if (op.table === 'calendars') {
    const selected = op.opData?.is_selected;
    if (op.op !== UpdateType.PATCH || selected === undefined || selected === null) return null;
    return { op: op.op, type: op.table, id: op.id, data: { is_selected: !!selected } };
  }
  if (op.table === 'tasks' && op.opData && 'priority' in op.opData) {
    return {
      op: op.op,
      type: op.table,
      id: op.id,
      data: { ...op.opData, priority: Number(op.opData.priority ?? 0) },
    };
  }
  return { op: op.op, type: op.table, id: op.id, data: op.opData };
}

export const connector: PowerSyncBackendConnector = {
  async fetchCredentials(): Promise<PowerSyncCredentials | null> {
    const token = await accessToken();
    return token ? { endpoint: config.powerSyncUrl, token } : null;
  },

  async uploadData(database: AbstractPowerSyncDatabase) {
    const transaction = await database.getNextCrudTransaction();
    if (!transaction) return;
    const batch = transaction.crud.map(toChange).filter((c) => c !== null);
    if (!batch.length) {
      await transaction.complete();
      return;
    }
    const token = await accessToken();
    if (!token) throw new Error('Not signed in: uploads wait');
    const res = await fetch(`${config.apiUrl}/sync/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ batch }),
    });
    if (!res.ok) throw new Error(`Upload failed (${res.status}), will retry`);
    const result = (await res.json()) as { rejected?: unknown[] };
    if (result.rejected?.length) {
      console.warn('[sync] The server skipped changes:', result.rejected);
    }
    await transaction.complete();
  },
};
