# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Frontend for Finances — React 19 + Vite + TypeScript, Ant Design (antd) for UI, `@ant-design/plots` for charts, TanStack Query, Axios, React Router. Talks to the sibling backend repo `../finances-api` (FastAPI). Lint is `oxlint` (Vite's current default), not ESLint.

## Architecture notes

- **`AccountContext`** (`src/context/AccountContext.tsx`) holds the currently-selected account (defaults to the first one returned by the API) and is read by every page via `useAccounts()` — there's no per-page account state. No UI changes it anymore: pages have their own account filters, and new things start in the account with `receives_remainder`.
- **Refreshing after a write** is automatic: `src/queryClient.ts` invalidates every query when any mutation settles (almost everything derives from the same rows, and only what is on screen refetches). Mutations never invalidate by hand, so always write through `useMutation`.
- **Failures**: a query that never got data throws to the `ErrorBoundary` around the page (never an empty state or R$ 0,00); a failed refetch or write shows a toast (`queryClient.ts`), unless the mutation has its own `onError`. That `onError` must not return `message.error(...)`: it is thenable, and the mutation would stay pending until the toast closes.
- Code uses `Transaction`/`transactions` (matches the backend); only displayed UI text says "Transações" — same pattern as `/installments` route + "Parcelamentos" label. Don't reintroduce the old `Record`/`records` naming.
- A `Transaction` whose `installment_purchase_id` is set can't be edited or deleted from `/transactions` directly (the backend rejects it with 409) — the delete/edit actions are hidden or routed to `/installment-purchases` accordingly in `TransactionsPage`/`InstallmentsPage`.
- Creating an installment purchase only happens through the "Parcelado?" toggle in `AddTransactionModal` (only shown for a new expense, never while editing). `InstallmentsPage` has no creation UI of its own anymore — list/progress, "Quitar" (`/settle`: pay off what is left today, undoable), "Editar" (the same `AddTransactionModal` with `purchase`, hidden while settled; the API rewrites every installment) and delete.
- **Budgets ("verbas") are accounts**: `AccountsPage` ("Contas e verbas") edits each account's monthly amount as `/allocations` rows (upsert by account + month; a row is only written when the amount really changes from that month on) and the salary via `/settings`. Balance, balance with debt (saldo com devedor) and recovery months all come computed from `/dashboard/budgets` (rules in `finances-api/app/services/budgets.py`) — never recompute them here.
- **Transfers** (`TransferModal`): a `Transaction` with `transfer_id` is one leg of a transfer — like installments it can't be edited/deleted via `/transactions` (409); `TransactionsPage` routes a click on it to the transfer modal and leaves it out of bulk selection.
- **Recurring bills** (`RecurringPage`, `/recurring`): the API launches each occurrence as a plain transaction (`recurrence_id`) on its day, so launched ones are ordinary rows (editable/deletable). Occurrences not launched yet come only from `/recurrences` (`next_date`); the dashboard's "Compromissos futuros" merges this month's into the commitments list since the API counts them as committed.
- **Goals** (`GoalsPage`, `/goals`): goals live inside an account with a share of it; `AddTransactionModal` shows a "Meta" select only when the chosen account has goals (and clears it when the account changes; it always sends `goal_id`, `null` to untag). Saved amounts and forecasts come from `/dashboard/goals` — never recompute them here.
- **Future planning** (`FuturePage`, `/future`): everything comes from `/dashboard/future` (balances month by month with their breakdown) — the only client-side math is the "Dá pra fazer?" simulator, which subtracts an amount from one account's projected series and checks the minimum from that month on. A future period in the header switches `DashboardPage` to that month projected (same endpoint, last month of the range). Salary is a history (`/salaries`); the account with `receives_remainder` has no allocation rows of its own to edit.
- **Wallets, limits, trips**: `AccountContext.accounts` holds only the verbas (kind "budget") — every budget page keeps working from it; `wallets` and `allAccounts` are where a transaction or transfer can happen. Wallet rows carry `currency` (formatted with `utils/currency.ts`; never added to R$ totals). `TransferModal` becomes an exchange when the two sides' currencies differ (`to_amount`, `fee`). Limits (`LimitsCard`, `SpendCard`: "Pode gastar", the dashboard's first block) and trips (`TripsPage`) read their numbers from the API (`/dashboard/limits`, `/dashboard/wallets`, `/trips/:id/summary`) — never recompute average costs here.
- `ImportInvoicePage` (`/import-invoice`) uploads a PDF to the backend's `/invoice-imports/parse` for a preview, then `/invoice-imports/confirm` to bulk-create the checked rows as transactions — no client-side parsing or matching: the PDF layout, what is "já lançada" (comes unticked) and the suggested category/limit all come from `finances-api`.

## Git & commits

This repo is on Git. Follow these rules for every change made here:

- **One logical change per commit.** Don't bundle unrelated fixes/features into a single commit — split as you go, not as an afterthought.
- **[Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/#specification)** for every message: `<type>(<scope>): <description>` — e.g. `feat(dashboard): add balance projection chart`, `fix(records): guard installment record delete`, `chore: bump deps`. Common types here: `feat`, `fix`, `refactor`, `chore`, `docs`, `test`, `style`. Breaking change → `!` after type/scope plus a `BREAKING CHANGE:` footer.
- **Update `CHANGELOG.md`** under `[Unreleased]` for any user-facing or otherwise notable change, following [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) (`Added`/`Changed`/`Deprecated`/`Removed`/`Fixed`/`Security`). Skip changes with no real effect (formatting, comments).
- **Co-author every commit made here** with a trailing `Co-Authored-By: Claude <noreply@anthropic.com>`.
- **Commit proactively, without asking first** — this is standing permission across every repo listed here, not something to confirm each time.
- **Rolling back is fine to do by rewriting history** (`git reset`/`git rebase`) when that's the cleaner fix, not limited to a revert commit. Use judgment on which fits the situation; don't ask which approach to take.
- Never commit `.env*`, secrets, or generated/build output (`node_modules/`, `dist/`) — check `.gitignore` covers any new file type before adding it.
- **Pre-commit hook** (husky + lint-staged) runs `oxlint --fix` and `prettier --write` on staged files and blocks the commit on any finding. Activates automatically on `npm install` (husky's `prepare` script) — no manual setup needed.
