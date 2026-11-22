import { boolean, index, pgTable, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core';

import { timestamptz } from './columns';

export const CALENDAR_PROVIDERS = ['google', 'microsoft'] as const;
export const ACCOUNT_STATUSES = ['active', 'needs_reconnect', 'revoked'] as const;
export const ACCESS_ROLES = ['owner', 'writer', 'reader', 'freeBusyReader'] as const;

export const calendarAccounts = pgTable(
  'calendar_accounts',
  {
    id: uuid().primaryKey().defaultRandom(),
    user_id: uuid().notNull(),
    provider: text({ enum: CALENDAR_PROVIDERS }).notNull(),
    email: text().notNull(),
    status: text({ enum: ACCOUNT_STATUSES }).notNull().default('active'),
    created_at: timestamptz().notNull().defaultNow(),
    updated_at: timestamptz().notNull().defaultNow(),
  },
  (t) => [index('calendar_accounts_user_idx').on(t.user_id)],
);

export const calendars = pgTable(
  'calendars',
  {
    id: uuid().primaryKey().defaultRandom(),
    user_id: uuid().notNull(),
    account_id: uuid()
      .notNull()
      .references(() => calendarAccounts.id, { onDelete: 'cascade' }),
    provider_calendar_id: text().notNull(),
    name: text().notNull().default(''),
    color: text(),
    is_primary: boolean().notNull().default(false),
    access_role: text({ enum: ACCESS_ROLES }).notNull().default('reader'),
    is_selected: boolean().notNull().default(false),
    is_planner_calendar: boolean().notNull().default(false),
    created_at: timestamptz().notNull().defaultNow(),
    updated_at: timestamptz().notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('calendars_source_idx').on(t.account_id, t.provider_calendar_id),
    index('calendars_user_idx').on(t.user_id),
  ],
);

export type CalendarAccount = typeof calendarAccounts.$inferSelect;
export type Calendar = typeof calendars.$inferSelect;
export type CalendarProvider = CalendarAccount['provider'];
