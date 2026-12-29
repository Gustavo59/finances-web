# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.34.0] - 2026-12-29

### Added

- Configurações: from how much of a spending limit the warning shows (it was always 80%), and which verbas "Futuro" shows.

### Changed

- The verbas picked in "Futuro" are kept on the server, so the app shows the same ones. What this browser had picked goes there once.

### Fixed

- "Contas" no longer comes back to "Futuro" when it is renamed: it was left out by its name.

## [0.33.0] - 2026-12-27

### Changed

- Every library updated to the latest compatible version.

## [0.32.0] - 2026-12-27

### Added

- `docker ps` shows whether the site answers.
- `node scripts/check.mjs`: format, lint, types and tests in one command, run before every push.

## [0.31.0] - 2026-12-27

### Added

- The filters that are on show above Transações, Parcelamentos and Recorrentes, each with its own "x", and "Limpar" for all of them.

### Fixed

- The smallest buttons have a bigger area to touch on a phone, and the search box a name.

## [0.30.0] - 2026-12-27

### Changed

- The filters of Transações, Parcelamentos and Recorrentes stay in the address: reloading or coming back finds them. A list left empty by them offers "Limpar filtros".

## [0.29.0] - 2026-12-27

### Added

- Transações: a filter by limit, trip or goal.
- Parcelamentos: search, and filters by status (em andamento, quitados) and category beside the verba's.
- Contas recorrentes: search, and filters by verba and by bills or income; the monthly total follows them.

### Fixed

- Parcelamentos on a narrow window: a purchase's name and amounts no longer get squeezed by its buttons.

### Security

- "Exportar CSV": a note that starts like a formula, such as a shop's name from an imported invoice, is shown by Excel instead of run.
- The page only runs its own scripts and only talks to the API, and no other site can show it inside a frame.
- Updated axios' follow-redirects, react-router and two others with known flaws.

## [0.28.1] - 2026-12-26

### Fixed

- Password managers such as Bitwarden no longer take the select fields (Verba, Categoria, Limite, Viagem…) and the note of a transaction for password fields.

## [0.28.0] - 2026-12-24

### Added

- "Estorno", beside Gasto and Receita: money back from a purchase. It takes from what the chosen category and limit show as spent, and from "Gastos" in the cash flow, instead of counting as income. The note suggests the purchases, so the category and limit come along. An income already saved can be turned into one by editing it.

### Changed

- Transações: the "Gastos" filter brings the refunds too, so its total is what was really spent.

## [0.27.0] - 2026-12-24

### Added

- A transaction or installment purchase already saved can change verba (or wallet, for a transaction): just pick another when editing. Its limit and goal are the old verba's, so they are cleared; when the currency changes, the form asks to check the amount.

## [0.26.0] - 2026-12-24

### Changed

- Clearer names: "Com devedor" is now "Depois de pagar tudo", "Comprometido" is "Falta pagar", "Dashboard" is "Início", and what was sometimes "conta" and sometimes "verba" is always "verba" (the menu's "Contas" too). What a verba gets each month is its "valor mensal". "Contas" now only means bills.

## [0.25.0] - 2026-12-24

### Added

- Transações: "Exportar CSV" downloads the list on screen, with its filters, ready for Excel.
- Importar fatura: rows already in the ledger come unticked and marked "já lançada" (installments and recurring bills included); each row brings the category and limit of the last similar purchase, to change before importing.
- Dashboard: "Pode gastar" at the top, in place of the limits line: what is left of the limit this month, for how many days and how much a day, and the balance of its verba, saying so when it is already negative.
- "Por que está negativo?": clicking a verba's balance (dashboard, Contas) shows what adds up to it, a line per month with its result, the month it turned negative and the largest expenses since. Each opens what it shows.
- Transações: the selected ones can have their category, limit or trip changed at once, and "Sem categoria (n)" shows only what still has none.
- Futuro: confirming a planned item asks for the real amount and day (the planned amount, and today when its day is still ahead).
- "Gastos por categoria": in a month, each category says its average over the 3 months before, up to the same day, and how much more or less this one is.
- Shortcuts: N new transaction, T transfer, / search; Enter saves the transaction, transfer and planned forms.
- Transações: "Buscar em todo o período" when a search finds little, and "Desfazer" after deleting.
- Rows open what they show: recent transactions, categories and commitments on the dashboard, a trip's transactions, and an installment opens its purchase. "Ver todas" on the recent ones.
- Nova transação: the note suggests the ones used before (accents don't matter); choosing one fills the category, subcategory and limit of the last time, except what was already picked by hand.

### Changed

- Searching transactions ignores accents and finds every word, in any order.
- Helper text is darker, easier to read. "Sem categoria" and "Enviado para carteiras" no longer share one grey.
- Importar fatura: the destination starts at the account that gets the rest of the salary, like new purchases.

### Fixed

- Nova transação: going to another account and back keeps the limit.
- On a phone's width the header no longer overlaps the page, and wide tables scroll inside their cards.

## [0.24.0] - 2026-12-24

### Changed

- Each page loads its own code when opened and the chart library only where there is a chart, so pages without one download less than half of what they did.
- Files are served compressed and cached by the browser, so opening the app again downloads almost nothing.
- Going back and forth between pages reuses what was loaded in the last 30 seconds instead of asking for all of it again.
- Transações answers at once when ticking a row or typing in the search with a whole year on screen.
- Rows that open something (transactions, bills, goals, trips, the dashboard's accounts) can be reached and opened with the keyboard, and icon-only buttons and filters have names for screen readers.
- The first numbers show up about half a second sooner: the app no longer waits for an IPv6 address the API doesn't listen on.

### Fixed

- Clearing a transaction's category or subcategory is saved, and a trip filled in by the date leaves with it.
- Importar fatura: choosing another PDF after analysing one no longer breaks the page.
- "Excluir selecionadas" only deletes what is on screen.
- A future month no longer shows today's balances while it loads, and lists the spending the limits expect.
- Yearly bills count 1/12 in the monthly totals.
- Removing a budget change and saving no longer puts it back.
- "Dá pra fazer?" works with the account that gets the rest of the salary hidden.
- "Últimas transações" shows a wallet's spending in its own currency.
- Deleting an account, a goal, a limit or a trip refreshes every list that showed it, not only its own.
- When the API doesn't answer, the page says so, with a button to try again, instead of "Crie uma conta para começar" or R$ 0,00.
- A save or delete that fails says why; most of them failed silently.
- The app keeps working without internet: the API is on this computer, but the lists came up empty.
- Opening the app no longer flashes "Crie uma conta para começar" while the accounts load.
- Transações: answering "Cancelar" to "Excluir transação?" no longer opens the transaction.

## [0.23.1] - 2026-12-24

### Security

- The page is only served to this computer, no longer to the whole home network.

## [0.23.0] - 2026-12-22

### Added

- Parcelamentos: "Editar" fixes a purchase (total, installments, first date, category, description and tags); its installments are redone to match.
- The amount per installment shows under the total while filling in a purchase in installments.

### Changed

- Containers restart with Docker (`restart: unless-stopped`), so the app comes up on its own after Docker or the machine starts, instead of only when brought up by hand.

## [0.22.1] - 2026-12-20

### Fixed

- Transações: within a day, the last one saved comes first.
- "Criar outro" also clears the note.

## [0.22.0] - 2026-12-20

### Changed

- New/edit transaction modal redone to fit without scrolling: two columns (type and "Parcelado", amount and date, account and category, limit and note), the amount focused on open, Pessoal with its Desejos limit chosen by default, category searchable by typing (accents ignored), and trip / subcategory / goal under "Mais opções" (subcategory only when the category has any).

### Added

- "Criar outro" in the new transaction modal: after saving it stays open with the same choices and an empty amount, ready for the next one.

## [0.21.0] - 2026-12-18

### Changed

- Planejados are ordered by their next occurrence (a confirmed yearly one moves to next year) and say "próximo dd/mm/aaaa · último recebido/pago em …" instead of "confirmado até mm/aaaa"; a one-off that happened shows "aconteceu em …" at the end, without the confirm button.

## [0.20.0] - 2026-12-17

### Added

- Recurring bills can repeat every year ("Repete: Todo ano"): the full amount on the renewal date; the list shows "todo ano em dd/mm".

## [0.19.0] - 2026-12-17

### Changed

- Contas recorrentes split into "Em vigor" (already started, being paid), "Começam no futuro" grouped by the month they start (projection only) and "Encerradas", each with its monthly total; the header sums only what is paid today.

## [0.18.0] - 2026-12-17

### Changed

- Parcelamentos lists every account's purchases together, each tagged with its account, with a filter by account and the total still due.

## [0.17.0] - 2026-12-17

### Changed

- "Gastos por categoria" uses each category's own color (related kinds share a hue family) instead of a gray ramp.
- Dashboard: "Saldo projetado" removed; the wallets moved out of the limits strip into their own "Carteiras" card beside Verbas.
- Contas e verbas redesigned: the salary card shows this month, what the verbas take and what is left side by side, with the history as a table (with each raise's change) and the new-salary form aligned under it; verbas are an aligned table (verba/mês and fixed bills show the upcoming amount and month when they only start later); limits and wallets sit side by side as tables.

## [0.16.1] - 2026-12-17

### Fixed

- Dashboard on wide screens: the limits strip took a row of the full-height grid and squeezed "Verbas" and "Saldo projetado" to nothing; it now shares the top row with the summary.

## [0.16.0] - 2026-12-17

### Added

- Spending limits ("Limites de gasto" in Contas): a monthly ceiling for one kind of spending in a verba (e.g. Desejos R$ 2.500 in Pessoal). A new expense or installment purchase can be tagged with one; the dashboard shows this month's usage, warning at 80% and red past the ceiling. Futuro shows the spending the limits expect.
- Wallets ("Carteiras" in Contas): money kept apart from the verbas (Revolut, Nomad), in any currency, with each currency's balance, what it cost in reais and the effective exchange rate. Transactions in a wallet carry their currency.
- Exchanges: the transfer modal moves between currencies when a wallet is involved — what leaves (fee included), what arrives, the fee shown and the effective rate — also inside one wallet.
- Viagens (`/trips`): what each trip cost in reais, adding up everything tagged with it from any verba or wallet (other currencies at what they cost; reimbursements reduce it), per currency and category. New transactions dated inside a trip come tagged with it.

### Changed

- Verba lists, the dashboard and Futuro only show verbas; wallets live in their own card. Futuro now hides only Contas by default (Pessoal holds the savings).

## [0.15.0] - 2026-12-16

### Removed

- The Histórico page: past records are imported as ordinary transactions instead.

## [0.14.0] - 2026-12-16

### Added

- Histórico (`/history`): past records brought from other apps (the Wallet by BudgetBakers Records list as PDF) and old invoices, for reference only — never in balances, budgets, debts or projections. Year totals (in, out, result), out by month (click a month to see only it), out by category, the records with account/category filters, and the imports, each removable. "Importar" previews the file (Wallet: checked against its own day totals) before saving.

## [0.13.0] - 2026-12-16

### Changed

- Futuro shows only the budgets that build up money: a selector picks which ones appear, and by default the spending ones (Pessoal, Contas, Moradia — always spent by the end of the month) are left out; the choice is remembered in the browser. The total, the chart and "Dá pra fazer?" follow it.

## [0.12.0] - 2026-12-16

### Added

- Futuro: a 10-year horizon, to see plans as far as 2032 and beyond.

## [0.11.0] - 2026-12-16

### Added

- "Futuro" page: every budget month by month for 1–5 years (salary, budgets, recurring bills, installments, estimated yield and planned items, from finances-api's `/dashboard/future`), a chart of the balances, the planned items (one-off or yearly; edit, delete, or "confirmar" to turn one into the real transaction) and "Dá pra fazer?": whether an expense fits in a budget in a given month without leaving it negative at any point after — or the first month it fits.
- Choosing a future month (or year) in the header shows it projected on "Visão geral": balances at the end of that month, the month's budgets, yield, bills and planned items.
- Contas e verbas: the salary as a history ("a partir de"), an account can "receive the remainder of the salary" (its budget follows the salary minus the others), and an estimated monthly yield per account.

## [0.10.0] - 2026-12-16

### Added

- "Visão geral" shows every account at once by default: totals (balance, balance with debt, committed, monthly budgets vs. salary) and a "Verbas" table with each account's balance, balance with debt, monthly budget and when it's free of debt, plus a total row; cash flow, expenses, commitments (with the account), recent transactions and the projection cover all accounts (finances-api 0.9.0). Clicking a row narrows everything to that account, clicking it again (or "ver todas") goes back; the choice is remembered.

### Changed

- Much less color: neutral surfaces everywhere, the account's color only as a small dot, grey tags, a slate donut and projection chart, the sidebar's selected item as a subtle highlight, red only for negative amounts and green only for income (an expense in a list is no longer red).

## [0.9.0] - 2026-12-15

### Changed

- New look: theme tokens (rounder cards, softer background, navy sidebar with a logo), a sticky header showing today's date, and the same page header (title, one-line explanation, actions) on every page.
- Dashboard ("Visão geral") redesigned to fill the window: account tiles are white cards tinted with the account's color (no more solid saturated blocks), one summary card (balance, balance with debt, committed, budget and recovery), every label in Portuguese ("Fluxo de caixa", "Gastos por categoria"), lists with category icons, and a smoother projection chart with compact axis labels (R$ 1,5 mil). Narrow windows stack the cards.
- Lists: transactions show a category icon and the note as the title with lighter tags, filters sit in their own panel; installment purchases are cards with the next due date and what is left; accounts show their emoji (or initial) in their color.

## [0.8.0] - 2026-12-15

### Added

- "Quitar" on Parcelamentos: pays off what is left of a purchase today (confirmation shows the amount) — the installments still due leave the budget at once and stop being committed; the purchase shows "quitado em dd/mm/aaaa" and "Desfazer quitação" puts the installments back on their original dates (finances-api 0.8.0).

## [0.7.0] - 2026-12-15

### Added

- "Metas" page: goals inside an account, each with an icon, target amount, optional target date and a share of the account (the form shows what other goals already take and refuses going past 100%). Per goal: saved amount and progress bar, when it reaches the target at the current pace, the monthly pace and, with a target date, how much it needs per month and whether it's on track; per account, the free part (finances-api 0.7.0).
- New transactions and installment purchases (and edits) can be tagged with a goal of their account ("Meta"), shown as a tag in Transações: the amount then belongs to that goal alone instead of being split by the shares.

## [0.6.0] - 2026-12-15

### Added

- "Contas recorrentes" page: bills (rent, subscriptions) and recurring income with amount, day of the month, account, category and first/last month; each one is launched as a transaction on its day by the API (finances-api 0.6.0). The first month defaults to this one when the day is still ahead, the next one otherwise, and the form warns when saving will launch occurrences already due. Shows the next date and the monthly total.
- Dashboard and Contas e verbas show the account's fixed bills per month; "Compromissos futuros" lists this month's bills not launched yet (they're part of "Comprometido"). Launched transactions are tagged "Recorrente" in Transações.

## [0.5.0] - 2026-12-15

### Added

- Transfers between budgets: "Transferir" in the header, and "Cobrir" on any negative account in Contas e verbas (prefills the destination and exactly what it owes). In Transações both legs show as "Transferência para/de …"; clicking one edits the transfer (amount, date, note) or deletes it. Transfers don't count as income or spending on the dashboard (finances-api 0.5.0).

## [0.4.0] - 2026-12-15

### Added

- Monthly budgets ("verbas") on the Contas page, now "Contas e verbas": each account can get a monthly amount that lands on the 1st of every month, changed from a chosen month on (earlier months keep theirs), with its history in the edit modal. Each row shows the balance, the balance with debt (saldo com devedor: minus every future expense) and the month each gets back to positive.
- Monthly salary on the same page, with how much of it the budgets take and how much is left without one.
- Accounts can be edited (name, color), not only created and deleted.
- Dashboard: "Saldo com devedor" next to the balance, the budget's monthly amount and when the account gets back to positive; the account tiles show the balance with debt too, and the projection chart draws it as a second line.

### Changed

- The account tiles load every balance in one request (`/dashboard/budgets`) instead of one per account.
- "Comprometido" counts every future expense, not only installments (follows finances-api 0.4.0).

### Fixed

- "Últimas transações" listed future installments as if they had already happened; it now stops at today.

## [0.3.1] - 2026-09-05

### Fixed

- Dashboard no longer needs the page to scroll to see everything: Cash Flow, Últimas transações, and Compromissos futuros now share one row at equal height (previously Cash Flow/Expenses Structure and Saldo projetado/Compromissos futuros were paired instead, with mismatched heights pushing Últimas transações off the bottom); Expenses Structure and Saldo projetado share the row below, also equal height. Each card's own content now scrolls internally instead of growing the card past its row's height. Trimmed header height, content margins, and several font sizes so the whole thing fits one screen without needing any of that room back.

## [0.3.0] - 2026-08-26

### Added

- New "Importar fatura" page: upload a Banco Inter credit-card invoice PDF, review the detected expense lines in a checkbox-preview table (all pre-checked, bill payments/auto-debit payments already excluded server-side), and bulk-import the ones you keep as transactions on a chosen account. Category is left unset — assign it later on the Transações page like any manually-typed transaction.
- "Parcelado?" toggle on the transaction modal — creating an expense can now be split into N monthly installments right there (reuses the same `/installment-purchases` flow the Parcelamentos page used to expose through its own modal), no need to leave the flow to record a parceled purchase.

### Changed

- **Breaking:** Renamed "Records" to "Transações" throughout — route `/records` → `/transactions`, nav label and page title, header "Record" button → "Transação", `LedgerRecord`/`RecordInput` types → `Transaction`/`TransactionInput` (this also retires the old workaround naming, since `Transaction` doesn't collide with TypeScript's built-in `Record<K, V>`).
- Removed the "Forma de pagamento" field and filter — every transaction is just an expense or income now, matching the backend's removal of `payment_type`.
- Parcelamentos page no longer has its own "Nova compra parcelada" creation modal — creating an installment purchase now happens exclusively through the "Parcelado?" toggle on the "+ Transação" flow; this page is list/track/delete only.

## [0.2.0] - 2026-08-26

### Added

- New accounts now default to a random color from a curated palette, chosen to avoid repeating a color already used by an existing account.
- Dashboard shows an accounts overview grid (one colored tile per account with its current balance) at the top, mirroring Wallet by BudgetBakers' home screen. Clicking a tile selects that account across the whole page.
- Dashboard now also has Cash Flow (income vs. expense this month), Expenses Structure (spending by category, donut + legend), and Last Records widgets — closing the gap against Wallet's own dashboard, which had these but this app didn't.
- "Add record" is now a button in the app header, reachable from every page — mirrors Wallet, where this isn't scoped to one page either. Includes its own account picker (defaulting to the currently selected account) since it can now be opened without a page-level account context driving it.
- Dashboard has a real period navigator ("Este mês" with prev/next arrows, matching Wallet) instead of a static label — switch between weeks/months/years, jump directly to one via the popover's date picker, or step through with the arrows. Drives Cash Flow and Expenses Structure; Balance/Projection/Commitments stay anchored to "now" regardless of the period being browsed, same as before.
- App-wide dayjs locale set to pt-br, so month names in the period navigator (and the projection chart's axis) render in Portuguese instead of English.
- Records page overhaul, bringing over the parts of Wallet's Records screen that make sense for a single-currency, no-bank-sync personal tracker: the same period navigator used on the Dashboard now scopes the list across _all_ accounts (was previously unfiltered by date, but locked to whichever single account was globally selected); account is instead just one of the filters, alongside search (matches note, category, and account name), category, payment type, income/expense, and amount range; sort by date or amount; records grouped by day with a running day total when sorted by date; multi-select with bulk delete; a net total for the current filtered set; and clicking a record now opens an edit form (previously delete was the only action).
- "Add record" modal doubles as the edit form (`AddRecordModal`), reusing the same fields/validation for both — no separate edit modal needed.
- New Categorias page (nav item + `/categories`) for managing the two-level category/subcategory hierarchy: create/edit/delete categories (name, color, emoji icon) and, within each, subcategories (name, own emoji icon) — e.g. a "Hobby" category can now hold distinct "Mangás" and "Vinil" subcategories instead of lumping them into one. A new `IconPicker` (curated emoji grid + manual paste, no external library) handles the icon field on both.
- Record/installment-purchase forms gained a "Subcategoria (opcional)" select next to Categoria, filtered live to the chosen category's own subcategories and cleared whenever the category changes — assigning just the bare category is still valid, drilling into a subcategory is optional.
- Records page's category filter is now grouped by category, each with a "whole category" option plus its individual subcategories, and matches records under any of that category's subcategories too — not just an exact id match. Search also matches subcategory name. Records now display "Categoria › Subcategoria" when a record has one.

### Changed

- Removed the account dropdown selector from the Dashboard — redundant now that the accounts overview grid's tiles already select an account on click.
- Records page no longer has its own local "Novo record" button/modal — superseded by the header's global one, which now also does its job.
- Moved the period navigator from the Dashboard page body into the app header, centered between the sidebar and the Record button — only rendered on the Dashboard route, since it has no effect on the other pages.

### Fixed

- Account tiles now actually show a hover state (lift + shadow), via real CSS instead of an unstyled `<button>`.
- Account overview grid used `auto-fill` instead of `auto-fit`, which left dead space at the end of the row instead of letting existing tiles stretch to fill it — especially visible with only a handful of accounts.
- Period navigator's "Semanas" label was clipped with an ellipsis in the granularity popover — widened the popover.
- Month label now shows the full month name ("Agosto 2026") instead of "agosto de 2026" — capitalized, no "de".
- Period navigator's calendar now opens immediately, matching Wanderlog — previously it showed a closed date input that needed a second click to reveal the actual calendar grid.
- Shrunk the accounts overview tiles and the Saldo atual / Comprometido / Parcelas pendentes stat cards (smaller padding, smaller font) — they were taking up disproportionate vertical space at the top of the Dashboard.
- Fixed a deprecation warning from antd's `Statistic` (`valueStyle` → `styles.content`) introduced while making the above stat cards more compact.
- Accounts page and the account dropdown (Installments) rendered each account's color as a 24px antd `Tag` with no text — antd's `Tag` defaults custom hex colors to a "filled" variant that washes the background out to 95% lightness (meant to sit behind colored text, not to be the color itself) and carries its own padding/line-height that doesn't hold a forced size cleanly, so the swatches came out both pale and lopsided. Replaced with a plain `ColorDot` span sized directly — solid color, true circle. Accounts page rows also switched from a bare bottom-border list to the same card-style row (`.list-row`) used on Records.

## [0.1.0] - 2026-08-26

### Added

- Initial project scaffold: React + Vite + TypeScript + Ant Design, Docker (nginx) setup.
- Account selector shared across pages, Dashboard (balance, projection chart, committed total, upcoming commitments), Accounts CRUD, Records CRUD, Installment purchases (create + progress list).
