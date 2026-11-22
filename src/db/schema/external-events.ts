import { index, pgTable, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core';

import { calendarAccounts, calendars, CALENDAR_PROVIDERS } from './calendars';
import { day, timestamptz } from './columns';

export const EVENT_STATUSES = ['confirmed', 'tentative', 'cancelled'] as const;
export const PUSH_STATES = ['synced', 'pending', 'conflict'] as const;

export const externalEvents = pgTable(
  'external_events',
  {
    id: uuid().primaryKey().defaultRandom(),
    user_id: uuid().notNull(),
    account_id: uuid()
      .notNull()
      .references(() => calendarAccounts.id, { onDelete: 'cascade' }),
    calendar_id: uuid()
      .notNull()
      .references(() => calendars.id, { onDelete: 'cascade' }),
    provider: text({ enum: CALENDAR_PROVIDERS }).notNull(),
    external_id: text().notNull(),
    title: text().notNull().default(''),
    description: text(),
    location: text(),
    start_at: timestamptz(),
    end_at: timestamptz(),
    time_zone: text(),
    all_day_start: day(),
    all_day_end: day(),
    status: text({ enum: EVENT_STATUSES }).notNull().default('confirmed'),
    series_id: text(),
    original_start_at: timestamptz(),
    web_link: text(),
    version: text(),
    provider_updated_at: timestamptz(),
    push_state: text({ enum: PUSH_STATES }).notNull().default('synced'),
    updated_at: timestamptz().notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('external_events_source_idx').on(t.calendar_id, t.external_id),
    index('external_events_user_idx').on(t.user_id),
  ],
);

export type ExternalEvent = typeof externalEvents.$inferSelect;
