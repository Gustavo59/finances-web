# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Frontend for Finances — React 19 + Vite + TypeScript, Ant Design (antd) for UI, `@ant-design/plots` for charts, TanStack Query, Axios, React Router. Talks to the sibling backend repo `../finances-api` (FastAPI). Lint is `oxlint` (Vite's current default), not ESLint.

## Architecture notes

- **`AccountContext`** (`src/context/AccountContext.tsx`) holds the currently-selected account (defaults to the first one returned by the API) and is read by every page via `useAccounts()` — there's no per-page account state. The `AccountSelector` component is the only UI that changes it.
- **`LedgerRecord`, not `Record`** (`src/api/types.ts`) — deliberately not named `Record` to avoid shadowing TypeScript's built-in `Record<K, V>` utility type, which several files in this codebase also use directly (e.g. the `PAYMENT_TYPE_LABELS: Record<string, string>` map in `RecordsPage.tsx`). Don't rename it back.
- A `LedgerRecord` whose `installment_purchase_id` is set can't be edited or deleted from `/records` directly (the backend rejects it with 409) — the delete/edit actions are hidden or routed to `/installment-purchases` accordingly in `RecordsPage`/`InstallmentsPage`.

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
