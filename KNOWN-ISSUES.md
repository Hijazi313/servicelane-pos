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

**Proposed next action:** When Kitchen pagination is migrated, assess a stable shared signing key, key rotation, client recovery and compatibility with the finite queue scan. A contract change and its verification require separate authorization.
