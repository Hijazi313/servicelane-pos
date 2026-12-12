# Web capability index

| Inventory | [Inventory screen](../src/features/inventory/inventory-screen.tsx) | Manual frontend accepted under user-directed development scope; user-reported persistence and synthetic review are recorded, while independent UI measurements and database concurrency and recovery remain deferred. [Evidence and limits](../../../docs/planning/frontend/inventory.md). |

Identity-only source change: signed-in staff can access Menu. Inactivity settings were removed; sessions expire after 12 hours or revocation. Browser verification remains pending; earlier administrator-only descriptions below are historical.

| Capability | Entry point | Status and constraints |
| --- | --- | --- |
| Staff access client | [Application](../src/app/app.tsx), [access operations](../src/features/access/access-api.ts), [screens](../src/features/access/access-screens.tsx), [routes](../src/app/router.tsx) | Login, required password change, server-checked home placeholder and logout source implemented with explicit paths. The user reports local HTTPS login, logout, re-login and hard refresh. Full route/session behavior and production hosting remain unverified; see [tracker](../../../docs/planning/frontend-access/phase-tracker.md). |
| Session inactivity settings | — | Removed from active navigation and API; the 12-hour maximum remains. |

| Menu setup | [Menu page](../src/features/menu/menu-page.tsx), [drawer](../src/features/menu/menu-form.tsx) | Initial administrator workflow accepted under the user-reported local walkthrough; broader UI and recovery verification is deferred. Performance remains open; photo upload is disabled. [Plan and evidence](../../../docs/planning/frontend/initial-menu-setup.md). |

| Menu offering validation | [Menu public interface](../src/features/menu/public.ts) | Exposes `validateOffering` for Cashier's active-catalogue response validation. Menu owns the validator; consumers use this interface rather than internal files. |

| Cashier order capture | [Cashier screen](../src/features/cashier/cashier-screen.tsx) | Source implements active-menu selection, takeaway capture and paginated saved-order readback with separately fetched Kitchen status. User-directed journey walkthrough accepted; independent UI and recovery checks deferred; listing PostgreSQL and large-history performance are unverified. [Scope and evidence](../../../docs/planning/frontend/cashier-order-capture.md). |

| Cashier shift and settlement | [Cashier screen](../src/features/cashier/cashier-screen.tsx) | Development increment accepted under the user-directed evidence scope and merged in PR #45; supports drawer operations and cash payment against existing backend contracts. Configured billing policy editing and UI/recovery verification remain incomplete; see [journey handoff](../../../docs/planning/frontend/cashier-settlement.md). Not accepted for live use. |

| Shared HTTP client | [Client](../src/shared/api/http-client.ts) | Same-origin JSON requests and fresh CSRF proof for writes; HTTP failures expose status. Feature operations validate responses and decide recovery. Requests are not automatically retried. |

| Server data | [Query client](../src/app/query-client.ts), [Menu workflow](../src/features/menu/use-menu.ts) | Menu reads and saves use TanStack Query. Queries and mutations do not retry automatically or depend on browser online status; session transitions clear the cache. Menu refreshes after save and does not treat a failed readback as a failed write. Browser recovery verification remains pending. |

| Kitchen preparation | [Kitchen screen](../src/features/kitchen/kitchen-screen.tsx) | Source supports saved-order dispatch, queue, detail and forward preparation states. User-directed development walkthrough accepted; independent UI and recovery checks deferred; [scope and evidence](../../../docs/planning/frontend/kitchen-screen.md). |

| Cash drawer management | [Drawer management](../src/features/cashier/drawer-management.tsx) | Merged list and side form create/rename drawers. Synthetic verification only; independent UI and persistence checks remain pending. |

| Settings | [Settings screens](../src/features/cashier/settings-screen.tsx), [drawer management](../src/features/cashier/drawer-management.tsx) | Merged navigation for drawer and initial payment configuration. Existing billing policies cannot yet be edited; browser and independent rendered review remain pending. |
