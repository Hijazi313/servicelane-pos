# Known issues

This is an index of selected cross-application issues and their current evidence, not an exhaustive defect list. Feature trackers remain authoritative for feature-specific requirements and acceptance. Record confirmed observations separately from hypotheses and proposed actions; an entry does not authorize implementation or change existing contracts.

## KI-01 — Slow authenticated workflows on the development database

**Status:** Development phase accepted by user on 2026-12-01; further performance investigation deferred. **Affected:** Menu setup was observed; other authenticated workflows may be affected but have not been measured.

**Impact and evidence:** On 2026-11-21, the user reported slow Menu creation and refresh. API completion logs for two saves showed CSRF bootstrap taking 5.9–7.2 seconds and Menu POST taking 7.8–10.2 seconds. The three subsequent listing/context requests overlapped; the slowest completed in 15.4–19.5 seconds. Five read-only simple queries on the configured remote development database took approximately 288, 291, 292, 348 and 1,000 ms. These are observations on one development target, not production benchmarks. The [Menu closeout](docs/planning/frontend/initial-menu-setup.md#acceptance-and-closeout--2026-11-21) owns workflow evidence and limits.

**What is known:** Each save obtains CSRF proof before writing; the refresh requests definitions, active offerings and context. Access transactions use a shared installation-local advisory lock, and authentication and Menu operations make multiple database round trips. Earlier cold connections approached or exceeded the old 2.5-second pool timeout; the timeout was increased and a local login subsequently succeeded. The `Server-Timing` header reports aggregate API time, not the time spent in each stage.

**Hypothesis, not confirmed cause:** Remote query latency and serialized access work contribute to the delay. Existing evidence does not quantify lock wait, individual authorization/database stages or performance of other workflows. The intended deployment topology uses a local database; no local-installation performance claim has been verified.

**User observation — 2026-12-01:** The user reports that saved-order listing is fast after its single-access-check change, while the Menu API remains slow. No timing or request-level breakdown was supplied; this does not establish the Menu bottleneck or quantify the improvement.

**Investigation — 2026-12-01:** On the running development application, opening Menu produced overlapping successful requests: context 6,346 ms, definitions 7,871 ms and offerings 9,192 ms, from the aggregate `Server-Timing` header. A separate connection using the application's database TLS configuration took 1,218 ms to connect; five sequential `SELECT 1` operations in a read-only transaction took 190, 187, 203, 214 and 219 ms. These are a small sample on the configured remote target, not a deployment benchmark. The user authorized ordinary session activity updates for this measurement; no migrations or catalogue changes were made.

Source inspection shows each Menu listing performs a guard authorization followed by another access check to obtain context, and the three refresh requests share the installation-local access lock. Each check includes multiple database round trips. This is a plausible contributor, not a measured attribution: aggregate request timing does not separate connection, lock wait, authorization and Menu reads. A read-only `pg_stat_activity` category sampler returned no visible API sessions and therefore provided no lock-wait evidence. The main cause and improvement remain unverified; obtain stage-level measurements before selecting a fix. No API code or contract changed.

**Local read optimization — 2026-12-01:** Following the user's request to remove redundant checks, 19 read/preview routes reuse the guard's verified context, with administrator enforcement for Menu definitions and session settings. Staff listing performs its sole administrator check inside its existing read transaction. Menu HTTP tests count one access transaction for each of its five changed reads and cover role denial; the other affected modules have focused offline HTTP checks. The saved-order listing already used this pattern. The user's instruction to preserve authorization-before-validation error ordering means mutation guard checks remain. The speedup, individual stage costs and PostgreSQL concurrency behavior for these changes have not been measured. No migrations or catalogue writes were performed.

A subsequent cashier Menu reload returned 200 with aggregate server time 3,263 ms. The development build on disk contains the changed Menu policy, but the running process version was not independently verified; this single request is not a controlled before/after measurement.

**User closeout — 2026-12-01:** The user reports speed is acceptable for the current development phase and directed closing and integrating this work. This is user acceptance of the observed development experience, not a local-installation benchmark or proof of PostgreSQL concurrency, deployment or recovery behavior. The [identity/session specification](apps/api/src/modules/authentication/docs/features/access/spec.md#authentication-and-access--specification) records the current source behavior and limits.

**Proposed next actions:**

1. Measure connection acquisition, lock wait, authorization and Menu operations for representative requests without logging credentials, tokens or customer data. Establish a comparison baseline and agreed target before selecting changes.
2. Evaluate reusing the session-bound CSRF token in memory to avoid repeated bootstrap requests, including refresh, logout, session rotation and failure handling. The server must continue validating proof and origin on every mutation.
3. Investigate redundant access and refresh work and lock contention. Preserve server-side authorization, transactional revocation guarantees, concurrency behavior and existing API contracts; verify those invariants for any proposed change.
4. Compare against an authorized representative local deployment. Test other workflows before claiming a product-wide impact or improvement.

No performance fix or new verification is authorized by this record. Reconcile this entry with the owning tracker when work is actually completed.

## KI-02 — Kitchen queue cursors do not survive API restarts

**Status:** Open; existing Kitchen contract unchanged. **Affected:** Kitchen queue pagination.

**Impact and evidence:** The [Kitchen cursor implementation](apps/api/src/modules/kitchen/application/kitchen-queue-cursor.ts) creates a random signing key per service instance. A cursor from before a restart or from another instance is rejected; the client must start a fresh first-page scan. The [Kitchen specification](apps/api/src/modules/kitchen/docs/features/preparation/spec.md#rest-api-adoption--2026-10-25) documents this behavior, and the [focused test](apps/api/tests/kitchen.test.mjs) covers a newly created service instance. A real deployment restart is not established by that test.

**User requirement — 2026-12-11:** Cursor endpoints must offer consistent behavior, including across service restarts. The recommended common behavior is that an unexpired cursor continues after a restart or on another instance with the same configured signing key; key rotation may invalidate it and require a fresh scan. The exact common lifetime and client recovery policy still need design.

**Proposed next action:** Design the Kitchen contract migration to use a stable shared signing key while preserving its finite queue scan. Define key rotation, handling of previously issued cursors and client recovery; verify consistency with the other cursor endpoints. Implementation and verification require separate authorization.

## KI-03 — Cursor signing and validation are duplicated

**Status:** Open; follow-up deferred by user on 2026-12-11. **Affected:** API pagination in Inventory, Kitchen and Orders.

**Evidence and impact:** [Inventory](apps/api/src/modules/inventory/application/inventory-cursor.ts), [Kitchen](apps/api/src/modules/kitchen/application/kitchen-queue-cursor.ts) and [Orders](apps/api/src/modules/orders/application/order-list-cursor.ts) each implement token encoding, signing and signature validation. Duplicated security-sensitive mechanics increase maintenance and review effort; no cursor vulnerability is established by this observation. Inventory's current source remains subject to its [verification limits](apps/api/src/modules/inventory/docs/features/stock-cycle/phase-tracker.md#in-01-source-and-offline-verification--2026-12-11).

**Proposed next action:** Evaluate a small shared signing, decoding and verification component while retaining each module's own cursor position, scope and query validation, error mapping and scan behavior. Define a consistent externally visible cursor lifecycle across endpoints, including restart, multi-instance and key-rotation behavior. Preserve existing token formats where practical and explicitly plan any compatibility change; Kitchen's existing restart behavior must change to meet the user requirement. Kitchen's process-local key and restart limitation are tracked separately in [KI-02](#ki-02--kitchen-queue-cursors-do-not-survive-api-restarts); Orders and Inventory use stable configured keys. Review key separation, tamper rejection, scope binding and compatibility with focused tests before changing implementations. This entry does not authorize a refactor or change an API contract.

## KI-04 — JSON media-type handling is not shared across the API

**Status:** Open; follow-up deferred by user on 2026-12-11. **Affected:** JSON request-body endpoints; the behavior of existing endpoints has not been audited comprehensively.

**Evidence and impact:** The [REST convention](docs/architecture/rest-api-convention.md#request-contracts) specifies 415 for unsupported media types. During IN-01 offline verification, an Inventory request using `text/plain` returned 400 from body validation. The Inventory source now uses an [Inventory-specific guard](apps/api/src/modules/inventory/http/inventory-json.guard.ts) to return 415 for that case; its [HTTP test](apps/api/tests/inventory-http.test.mjs) covers the resulting behavior. This demonstrates a shared-boundary concern, but does not establish which other endpoints currently differ. Adapter-level parsing can occur before route contract selection, as documented in the [shared HTTP guide](apps/api/src/infrastructure/http/README.md).

**Recommended approach:** Implement one reusable check in the shared HTTP boundary, with each endpoint declaring whether it accepts JSON, another media type or no body. JSON endpoints would return 415 for an unsupported `Content-Type` and 400 for malformed JSON. Require `Content-Type` when a JSON body is received; specify bodyless requests per route. This is a proposed application policy, not a claim that HTTP requires that treatment of a missing header. Avoid applying a blanket JSON rule to every POST, PUT or PATCH. Replace the Inventory-specific guard when its endpoint adopts the shared check.

**Compatibility and verification:** Fastify may parse or reject content before a Nest guard runs, so determine the appropriate integration point and how early errors receive the expected response format. Preserve authorization-versus-validation error ordering and inspect existing endpoint contracts and consumers before changing their responses. Plan route-by-route adoption and any contract migration explicitly; cover supported JSON types and parameters, missing and unsupported headers, malformed bodies, bodyless and non-JSON routes, early parser failures and error ordering with focused tests. Existing endpoint migrations and implementation require separate authorization.
