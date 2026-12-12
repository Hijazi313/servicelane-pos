# Manual stock — frontend integration

Specification: [manual stock contract](spec.md#manual-stock-phase--approved). Availability: [IN-01 closeout](phase-tracker.md#in-01-acceptance-and-closeout--2026-12-12). Source and offline evidence are accepted; the user subsequently reported a real-database walkthrough with persistence across login and refresh. Concurrency, recovery and migration execution by the agent remain unverified.

## Staff journey

Signed-in staff can list items and balances, create an item with its opening quantity, inspect movement history, define a purchase package and record a direct or packaged receipt, waste or a physical count. Sales and recipes do not affect stock in this increment. The server resolves business, branch and actor. Quantities remain strings and the server is authoritative.

Use the eight operations and error semantics in the [HTTP contract](spec.md#http-contract--approved-for-in-01). Canonical response types are defined by the inventory API application contract; browser validation must check fields it consumes. Reads paginate with the returned opaque cursor. A count uses the revision read when the count was taken; a stale conflict requires a fresh read and physical recount.

## States and recovery

Show loading, empty, denied and unavailable states distinctly. Disable duplicate submission while pending. Generate one UUID per submission and retain the exact request and key for retry after an unknown outcome; do not assume an interrupted request failed. Reauthorize retries. A definite validation or conflict response permits correction; after a stale count, refresh and require a new count and key. Refresh affected reads after success without treating a failed refresh as a failed write. Session changes clear server-data caches. Browser navigation or refresh cannot preserve an uncertain request unless explicitly implemented; warn before losing it.

The retry is held in memory. After an uncertain result, staff can sign in on the same screen with the same staff and business identity and retry the original request. A mismatched, restricted or uncertain sign-in keeps retry locked; leaving that state first rechecks the application session and warns that the retry will be lost. A stale-count response after retry permits refresh and recount because the server checks for a committed retry before the revision. Closing or refreshing the page loses the pending request; the browser warns before leaving. See the [frontend evidence](../../../../../../../../docs/planning/frontend/inventory.md) for the user walkthrough and deferred recovery, UI and release checks.
