# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Developer testing portal (React 18 + TypeScript + Vite) for the PKFARE adapter `adapter-v1v3-pkfare` (Spring, API on :9084, actuator on :7111, from its `application.yaml`). SEARCH is live. Pricing (QTE) is live (request builder, Price Offer flow, structured result view). Booking (Order) is live (Place Order on the QTE result -> `/booking` request builder -> `/booking/results`). `README.md` has more detail on the airline lookup and the Entrygate token plugin.

## Commands

```sh
npm install
npm run dev        # http://localhost:5173
npm run build      # tsc --noEmit && vite build (type-check is the only lint; there is no ESLint/Prettier)
npm test           # vitest run (all tests)
npx vitest run src/__tests__/pricing.test.ts            # one file
npx vitest run -t "defaultQteForm"                      # one test by name
```

Tests live in `src/__tests__/` and run in vitest's default node environment (no DOM), so they cover pure logic (e.g. `buildQte`, `results/model`) and use fixtures from `src/features/search/results/__fixtures__/`.

## Dev server and backends

- Vite proxies `/qa-api` -> `https://pkfare-adapter.sandbox.verteil.com` (prefix stripped; that host exposes only `/search`, `/qte` and `/order`), `/api` -> `localhost:9084` (prefix stripped), `/actuator-api` -> `localhost:7111` (prefix stripped), and `/entrygate` -> `https://qaapi.sandbox.verteil.com`. Base URLs are per server environment (`api/serverEnv.ts`: QA, Local), editable in the Settings drawer (stored in localStorage) and applied via `setBaseUrls`. The header `ServerEnvToggle` switches environments; on page load `SettingsProvider` probes each environment's actuator and selects Local if it is up. QA has no actuator (empty URL, `hasActuator` false): `http()` skips the health pre-check and health follows API call outcomes, `HealthIndicator` shows "No health check", the Server tools are hidden, and detection never picks QA but keeps it when it was the last selection. An environment with an empty API URL is skipped and disabled. Local uses the `/api` and `/actuator-api` proxies.
- The adapter proxies are built by `proxyTo()` in `vite.config.ts`: when the proxy cannot reach the backend (bad TLS certificate, connection refused, DNS, timeout) it answers 502 with an `X-Proxy-Error` header and a `{proxyError:{code,detail}}` body instead of Vite's empty 500, and `http()` turns that into `ex.error = "Server unreachable: <detail>"` with no `ex.response`. An HTTP error with an empty body also gets an `ex.error`.
- `vite.config.ts` has a dev-only `entrygate-token` plugin that fetches and caches an OAuth2 client_credentials token and injects it into `/entrygate` requests. It needs `ENTRYGATE_CLIENT_ID` and `ENTRYGATE_CLIENT_SECRET` in `.env.local` (git-ignored). Restart the dev server after changing it. This only works under `vite dev`, not `vite preview` or a production build.
- Adapter endpoints: API :9084 has `GET /ping` (text/plain), `POST /search`, `POST /qte`, `POST /order`, `POST /reload` (ClusterReloadResult). Actuator :7111 has `/actuator/health`, `/actuator/metrics` (JSON) and `/actuator/prometheus` (text). `/ping`, `/reload`, metrics and prometheus are wrapped in `src/api/adminApi.ts` and exposed in the Settings drawer "Server" panel (`components/layout/ServerTools.tsx`). Pass `responseType: 'text'` to `http()` for text endpoints; `skipHealthCheck` bypasses the actuator pre-check (used by `ping`).
- PKFARE always answers HTTP 200. Success is `status` 0 in the body (3 auth/other, 4 bad request, 5 internal). There is no auth header; the backend uses an IP whitelist plus `vendorCode` in the request body.

## Architecture

- **No service layer or state library.** `src/api/httpClient.ts` exposes `http()`, which never throws. It always resolves with an `HttpExchange` (request, response, timing, `error`, `aborted`). Pages render from the exchange, so error handling is "check `ex.error` / `ex.response`". Before any non-actuator call it pre-checks actuator health while the server isn't known to be up, and `HealthIndicator` subscribes to the same `setServerUp` / `onServerUpChange` state.
- **Typed per-service APIs:** `src/api/<x>Api.ts` (thin wrappers over `http`) plus `src/types/<x>.ts`. Types are generated from the PKFARE YAML schemas (`SEARCH_SCHEMA.yaml`, `qte_schema.yaml`); optional fields are marked `?` because the schema doesn't require them. `pricingApi.PRICING_PATH` is `/qte` (connector-pkfare `OfferController`).
- **Response validation** is client-side: `src/utils/validateAgainstSchema.ts` walks a response against a required-field tree (`SEARCH_RESPONSE_SCHEMA` in `types/search.ts`) and returns JSON-path warnings, which go to `WarningsContext` and the header Warnings button. `validateSearchSemantics` adds reference checks.
- **Cross-page handoff uses module-level stores, not router state.** `features/pricing/selectedOffer.ts` (offer picked on the results page) and `pendingPricing.ts` (in-flight QTE request) are plain module variables exposed with `useSyncExternalStore`, as is the pending search. They are in memory only, so a page reload on `/pricing` loses the selection.
- **History and results:** each run does `history.add({service, ...})` then `setActiveId(id)` and navigates to the results route. Results pages read the active history entry from `HistoryContext`.
- **Search results model:** `features/search/results/model.ts` (`buildOffers`) turns the raw search response plus request into the `Offer` view-model used by `OfferCard` and the pricing flow. `offerRaw.ts` maps an `Offer` back to its raw response nodes for QTE.
- **Pricing flow:** OfferCard -> `setSelectedOffer` -> `/pricing` builds the QTE form with `buildQte.ts` (`defaultQteForm`, `buildQteRequest`, `validateQte`, which mirrors `qte_schema.yaml`) -> `price()` -> `/pricing/results`. The results page converts the QTE response to a search `Offer` (`pricedOffer.ts`) to reuse the search result components. QTE response quirks: `codeShare` is the string "true"/"false", segments have no `flightSeq`, `priceList` has no `maxFare`, and error responses carry null `sessionId`/`maxSeats`/`routing`. Changing passengers marks the fare stale. "Refresh search" re-runs the search and re-selects the same itinerary via `sameItinerary.ts`.
- **Order flow:** Place Order on `/pricing/results` -> `features/booking/pricedForOrder.ts` (QTE request + possibly edited response, in memory) -> `/booking` builds the Order form with `buildOrder.ts` (`defaultOrderForm`, `buildOrderRequest`, `validateOrder`, mirroring `order_schema.yaml` plus the adapter's passenger checks) -> `placeOrder()` (`api/orderApi.ts`, `POST /order`) -> `/booking/results`. Passengers are fixed to the QTE adult/child/infant counts. `orderNumber` is an 18 digit number, so it is kept as a string and `orderJson()` writes it as a bare integer; the body is always sent as that JSON text. `/pricing/results` falls back to the latest pricing entry when the active history entry is an order.
- **Airline names:** after each successful search, `features/search/airlinesCache.ts` calls the Entrygate OpenData `airlines` resource (`api/openDataApi.ts`), filters to the carriers in the response, and stores them in localStorage key `pkfare.airlines`. UI code reads them through `useAirlines()` / `airlineLabel()`. It fails silently and falls back to the raw code.
- **Providers** (nested in `main.tsx`): Theme, Settings, Warnings, History (plus `ResponseModifiedContext`). `AppShell` provides the header and the framer-motion route transitions.
- **Service registry** `src/services/registry.ts` drives the landing cards and breadcrumbs. `README.md` has the checklist for adding a service (registry entry, `api/`, `types/`, `features/<x>/`, routes in `App.tsx`, `history.add({service})`).

## Styling

CSS modules plus global design tokens in `src/styles/` (`tokens.css`, `themes.css`, ...). Four themes are set via `<html data-theme="light|dark|ocean|sky">`. Use the semantic CSS variables (`--primary`, `--surface-glass`, `--text-muted`, ...) rather than hard-coded colors, and reuse the global classes (`.btn`, `.card`, `.badge`, `.chip`, `.field`, ...). `docs/DESIGN.md` lists them all. Accent colors stay blue, with only a small teal accent, except in the QA environments: `SettingsProvider` sets `<html data-env="qa">` for QA, and `themes.css` overrides `--primary`/`--accent` (and related tokens) to green `#22aa22` on every theme. Icons are 24px `<Name>Icon` components in `src/assets/icons/`, using `currentColor`.
