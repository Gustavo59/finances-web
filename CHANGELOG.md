# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- New accounts now default to a random color from a curated palette, chosen to avoid repeating a color already used by an existing account.
- Dashboard shows an accounts overview grid (one colored tile per account with its current balance) at the top, mirroring Wallet by BudgetBakers' home screen. Clicking a tile selects that account across the whole page.

## [0.1.0] - 2026-08-26

### Added

- Initial project scaffold: React + Vite + TypeScript + Ant Design, Docker (nginx) setup.
- Account selector shared across pages, Dashboard (balance, projection chart, committed total, upcoming commitments), Accounts CRUD, Records CRUD, Installment purchases (create + progress list).
