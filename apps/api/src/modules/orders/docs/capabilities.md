# Orders capability index

Identity-only source change: capture-policy updates require signed-in identity and CSRF, not administrator role; earlier role descriptions below are historical.

OR-01 source is implemented with focused offline and bounded PostgreSQL integration evidence. Migration 0004 is applied on the authorized testing target; atomicity, scoped isolation, retries and fresh-API-process readback passed. Explicit user acceptance was recorded on 2026-10-21 for the bounded backend development scope; no production/recovery claim. [Evidence and limits](features/capture/phase-tracker.md).

| Capability | Public entry point | Purpose | Important constraints |
| --- | --- | --- | --- |
| Capture takeaway order | [OrdersController](../http/orders.controller.ts) `POST /api/v1/orders` | Exact merchandise/customer/instruction snapshot and scoped retry identity | Staff + existing session/CSRF; trusted business/branch; current Menu validation; atomic aggregate; no tax/payable/dispatch claim |
| List captured orders | [OrdersController](../http/orders.controller.ts) `GET /api/v1/orders` | Find compact order summaries | Source under review; staff, scoped business/branch; paginated; no search; PostgreSQL verification pending; [contract](features/capture/order-list.md) |
| Read captured order | [OrdersController](../http/orders.controller.ts) `GET /api/v1/orders/:id` | Read immutable saved history | Staff, scoped business/branch lookup; no live Menu re-resolution |
| Capture limits | [OrdersController](../http/orders.controller.ts) `GET/PUT /api/v1/orders/capture-policy` | Business-scoped defaults and revision-checked configuration | Staff read; administrator + CSRF update; configurable within 500 lines/1,000 units; does not alter history or byte safeguards |

| Preparation projection | [OrderPreparationService via public.ts](../public.ts) | Read captured preparation-only history in the caller’s authorized transaction | KT-01 source extension; no nested authorization/current Menu resolution, customer data, money or persistence export; offline projection checks only; Kitchen/PostgreSQL integration unverified |
| Captured consumption rule | [OrderPreparationService via public.ts](../public.ts) | Read the event bound when an order was first captured | IN-02 source under verification; historical orders without a rule are not backfilled; database behavior unverified. |

OrdersModule exports OrderPreparationService and OrderFinancialService for cross-module composition; no foreign persistence or order mutation service is exported.
## HTTP contract adoption — 2026-10-25

POST `/api/v1/orders` now returns `{data: OrderSnapshot, meta: {requestId}}` with 201 and Location for both initial creation and replay. Matched-route failures use root-relative RFC 9457 problems and selected price-confirmation details; unexpected failures use safe 500. Existing GET/policy routes remain legacy. Retry identity, transaction and saved snapshot limits are unchanged.

[Migration contract and evidence](../../../../../../docs/architecture/shared-http-pattern-proposal.md#first-application-integration--prepared-2026-10-25). Source/offline integration only; no database rerun or deployment.

HTTP inputs now use CreateOrderDto through Nest ValidationPipe/class-validator/class-transformer. Unknown nested fields and invalid types return `/problems/validation-failed` with safe `errors` entries; application/domain normalization and raw non-HTTP validation remain. Numeric strings are not implicitly converted.

## Billing financial projection — BP-01

| Capability | Public entry point | Purpose | Important constraints |
| --- | --- | --- | --- |
| Immutable captured financial projection | [OrderFinancialService via public.ts](../public.ts) | Return exact merchandise amounts and captured composition to Billing | Caller supplies trusted scoped active transaction; validates captured supported currency/scale, line multiplication and total; no customer/instructions/retry/policy/surcharges; no Menu re-resolution, Kitchen dependency or foreign persistence export |

Focused BP-01 offline projection checks cover allowlisting and corrupt monetary history. Accepted Orders/Kitchen work was not rerun; BP-02 scoped financial reads and unchanged captured-row digests passed on one disposable target; accepted Orders capture suites were not rerun.

## Readable order numbers — source pending migration

A new `orderNumber` decimal string is returned with order capture, read and listing. It is assigned once by a database sequence and returned unchanged on replay. Numbers increase per installation and can have gaps; they do not reset daily. Migration 0009 assigns existing orders in capture-time order, using UUID as a tie-breaker, without changing captured JSON. The migration is prepared and unexecuted; PostgreSQL backfill, concurrency and recovery are unverified. Backend and frontend require the migration and must be activated together.
