# Demo data

Goal: every ERP feature shows at least 20 records for a demo, and the records are connected, so inventory,
accounting, the reports and the dashboard all show the same story. Status: ✅ built and checked 2026-12-03.

## How it works

- `pnpm seed:demo` runs `scripts/demo-data/index.ts` (plain Node, no build step). It signs in as the demo ERP admin and
  calls the **real ERP API**, the same calls the screens make: create, then approve.
- Nothing is written to the database directly. Approving a receive, delivery, return, payment, collection,
  adjustment or transfer runs the normal posting, so stock balances, the stock ledger and the journals are filled by the
  API itself. Reports and the dashboard read those tables, so they match.
- It runs for every business unit the admin can open (Dhaka Depot and Chattogram Depot).
- It can run again. For each feature it counts what is already there and only creates the rest up to the target. A run
  that stopped half way continues where it stopped. A second run creates nothing.
- A feature the account or business unit does not have (Panel) is skipped with a note. Enable it and run again to
  fill it.
- The request bodies use the generated types of `@erp/api-client`, so a contract change shows up in
  `pnpm exec tsc -p scripts`.
- Settings: `ERP_API_URL` (default `http://localhost:5000`), `ERP_DEMO_LOGIN` and `ERP_DEMO_PASSWORD` (default the
  `Seed:ErpAdmin` user of `appsettings.Development.json`).
- Files: `api.ts` (sign-in, calls, dates), `data.ts` (names and amounts), `setup.ts` (master data, partners, people,
  banks, pricing), `inventory.ts`, `procurement.ts`, `sales.ts`, `accounting.ts`, `index.ts` (order of the steps).

## Order and targets (per business unit)

Each step needs the one before it. The last two documents of each type stay **pending**, so My Approvals has work in
it too; the rest are approved.

| #   | Feature                                            | Target       | Built from                                                |
| --- | -------------------------------------------------- | ------------ | --------------------------------------------------------- |
| 1   | Item departments, categories, sub categories, UOMs | 20           | names in `data.ts` (minor categories already 35)          |
| 2   | Suppliers / customers                              | 20 / 25      | groups, price types, districts from lookups               |
| 3   | Items                                              | 32–42        | every item in `data.ts` whose minor category the unit has |
| 4   | Roles / employees with a user login                | 20 / 20      | permission tree; designation and department lookups       |
| 5   | Bank and mobile accounts                           | 20           | each gets its own ledger account                          |
| 6   | Price lists / pricing rules (discounts and offers) | 20 / 20      | one list per customer, group or price type (no overlap)   |
| 7   | Manual journals                                    | 20           | first one is the owner's capital into cash and every bank |
| 8   | Stock adjustment                                   | 20           | first one is the opening stock of every item              |
| 9   | Purchase requisition → order → receive             | 30 → 28 → 25 | each from an approved one of the step before              |
| 10  | Purchase return / purchase payment                 | 20 / 22      | approved receives; payments deduct VDS and TDS            |
| 11  | Tax deposit                                        | 20           | VDS and TDS still due on approved payments                |
| 12  | Stock transfer                                     | 20           | between the warehouses of the unit                        |
| 13  | Sales quotation → order → delivery                 | 30 → 28 → 30 | 8 direct deliveries in the last 24 days, 22 from orders   |
| 14  | Sales return / collection                          | 22 / 22      | approved deliveries; 2 returns without reference          |

Some approved orders stay open (not delivered) and some deliveries stay unpaid, so Customer Due and the open-order
lists have data. Approved deliveries are also confirmed, except the last few.

## Dates

Documents are spread over the last six months up to today, oldest first, so the dashboard ranges (today, 7 days,
30 days, quarter) and the monthly reports all have data. A document is always dated after the one it comes from.
Purchases start earlier than sales, so there is stock to deliver. No month is closed.

## Not covered

- Lookup lists, screen settings and approval levels: these are Panel configuration, not ERP data.
- Period closing: closing a month would block the back-dated documents; close one by hand after seeding if needed.
- Reports, stock balance, stock ledger and the dashboard have no data of their own; they show what the steps above
  posted.

## Checked on a fresh database

Trial balance debit = credit in both units, no cash or bank account below zero, no negative stock, the Sales Report due
equals the dashboard Customer Due, the 7-day and 30-day dashboard ranges show sales and collections, and My Approvals
has 28 pending documents per unit. A full run takes about two minutes.
