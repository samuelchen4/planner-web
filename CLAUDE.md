# planner-web

The browser version of **Planner**. A local-first React app: it reads and writes a SQLite database in the browser (PowerSync), which syncs with the iPhone app through the same Supabase project, PowerSync instance and backend.

## Running locally

```bash
pnpm install
pnpm dev          # http://localhost:5173
pnpm typecheck && pnpm lint && pnpm build
```

Defaults in `src/lib/config.ts` point at the dev Supabase project, PowerSync instance and Cloud Run backend. Override with `VITE_SUPABASE_URL`, `VITE_SUPABASE_KEY`, `VITE_POWERSYNC_URL`, `VITE_API_URL` (e.g. in `.env.local`).

## How it fits together

- **Sign in:** Sign in with Apple through Supabase (`src/auth/`), the same account as the iPhone app.
- **Data:** `src/db/database.ts` opens the browser database (`@powersync/web`, `vfs: 'auto'`), connects to PowerSync for downloads and uploads changes to the backend's `POST /sync/upload` (`src/db/connector.ts`). Screens read in-memory copies of the tables (`src/db/local-table.ts`) and change data only through the actions in `src/db/tasks.ts` and `src/db/habits.ts`.
- **Look:** Tailwind with the same design tokens as the iPhone app (`design/`).

## Shared code (copied for now)

These are copies from `planner-app` and must be kept in step by hand until they move to a shared `planner-utils` package:

- `src/db/schema/` (data models), `src/db/powersync-schema.ts`
- `src/db/local-table.ts`, `src/db/tasks.ts`, `src/db/habits.ts`, `src/db/owner.ts`
- `src/lib/time.ts`, `src/lib/habit-days.ts`
- `src/app/calendar/layout.ts` (from `features/day-view/layout.ts`)
- `design/tokens.cjs`, `design/tailwind-preset.cjs`

## Blocked on Samuel

- Sign in with Apple for the web: an Apple **Services ID** and a **Sign in with Apple key**, added to Supabase's Apple provider, with the site's URL as a return URL. Until then, signing in on the web fails.
- The backend must allow the site's origin (`CORS_ORIGINS` on Cloud Run; `http://localhost:5173` is allowed by default).
- Hosting (e.g. Firebase Hosting in the `planner-514904` GCP project).

## Working agreement

- No comments in any file unless Samuel asks for one.
- Don't commit or push: Samuel reviews, commits and pushes. Never use the `gh` CLI (it's logged into his work account).
- Layout: top bar, slim icon rail on the left, and the calendar (`src/app/calendar/`) as the main page, structured like a booking calendar: toolbar (‹ Today range ›, Day/Week, Add), a date row, an all-day row right below the dates, then the time grid. Blocks, all-day chips and checks copy the iPhone app's look. Clicking a block or all-day chip (without dragging) opens `TaskDialog` (`src/app/task/`), the web version of the iPhone's item details: title + done check, subtasks (local while open, saved on close with `saveEntries`; a first subtask makes the task a list), Date and Time rows (moving the start keeps the duration; × makes it all-day / undated), notes, Delete with confirmation. Closing a task with no title deletes it. Clicking an empty slot still creates a task with its title typed in place.
- Habits (`src/app/habits/`): habit list on the left, the selected habit's page on the right (last-7-days strip, streak and best-streak cards, month calendar, selected day's done state and note). Icon and colour are kept out of the page: a quiet "Edit icon & colour" button (or clicking the badge) opens `LookDialog`. The `icon` column holds the iPhone's SF Symbol names; `habit-look.ts` maps each to a lucide icon and must keep the same 20 names as the phone's `HABIT_ICONS`. Note colours come from `noteColors` as `--note-<color>-paper` / `--note-<color>-edge` CSS variables (`tailwind.config.cjs`, helpers in `src/app/note-colors.ts`).
- Lists (`src/app/lists/`): a board of sticky notes (CSS columns), like the iPhone's list cards: paper fill + 1.5px edge, title row with "N left" and the list's own check, entries as the calendar's all-day chips. Items are added, renamed (clear to delete) and checked inline; colour, calendar date, notes and Delete sit behind a hover ⋯ in `ListSettings`. Delete confirms with `ConfirmDialog`.
- Calendars (`src/app/settings/calendars.tsx`, rail gear → `/settings/calendars`): connected Google accounts and their calendars with on/off switches (`calendars.is_selected`, the only column the backend accepts from the app; `connector.ts` uploads it as a boolean PATCH and skips the read-only calendar tables). Connect/Reconnect/Disconnect call the backend's `/integrations/*` (`src/lib/integrations.ts`); Google returns to `/settings/calendars?calendar_connect=done|error`. Mirrored events (`external_events`) show read-only in the calendar in their calendar's colour (`src/app/calendar/events.ts`, `event-items.tsx`), sharing columns with overlapping tasks; clicking one opens `EventDialog`.
