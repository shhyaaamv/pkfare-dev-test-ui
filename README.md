# PKFARE Verteil Developer Testing Portal

Dev tool for the PKFARE adapter (`connector-pkfare`, Spring on :9084, actuator :7111). SEARCH is live. Pricing (QTE) is live: request builder and Price Offer flow (`/pricing`), structured priced-offer view plus raw Response/Request tabs (`/pricing/results`). Booking (Order) is live: Place Order on the pricing result opens the order builder (`/booking`: contact, passengers, advanced fields, editable raw JSON) and the result view (`/booking/results`: PNR, vendorOrderNumber, passengers, itinerary, raw Response/Request).

Adapter endpoints used by the portal: API :9084 `GET /ping`, `POST /search`, `POST /qte`, `POST /order`, `POST /reload`; actuator :7111 `/actuator/health`, `/actuator/metrics`, `/actuator/prometheus`. Ping, Health, Metrics, Prometheus and Reload (asks for confirmation) are buttons in the Settings drawer "Server" panel (`src/api/adminApi.ts`, `components/layout/ServerTools.tsx`).
Location: `/home/shyam/Documents/Verteil/REACT/pkfare`.

```sh
npm install && npm run dev     # http://localhost:5173
npm run build
```
Vite proxies `/api` to `http://localhost:9084` and `/actuator-api` to `http://localhost:7111` (no CORS). Base URLs are editable in the Settings drawer (localStorage).

PKFARE always answers HTTP 200; `status` 0 ok, 3 auth/other, 4 bad request, 5 internal; `msg` < 64 chars. No auth header: IP whitelist + `vendorCode` in the body.

## Airline lookup (OpenData)
After a successful search, `cacheAirlinesFor` (`features/search/airlinesCache.ts`) calls Entrygate once: `POST /entrygate/rest/request` with headers `Service: OpenData`, `Resource: airlines`, `Method: POST` and no body (`src/api/openDataApi.ts`). The list is filtered to carriers present in the search response (marketing, operating, validating) and stored in localStorage key `pkfare.airlines` as `{[airlineCode]: {airlineName, icaoCode, country, ...}}`. Use `getAirline(code)` / `airlineName(code)` anywhere in the booking flow. UI: `useAirlines()` (reactive) + `airlineLabel(code, map)` render "EK Emirates" next to codes in the results filter chips, offer cards (carrier tab, validating carrier, flight tooltip) and the pricing page. It overwrites on each new search and fails silently (code is shown instead of the name).
Entrygate needs a bearer token. The Vite dev server (plugin `entrygate-token` in `vite.config.ts`) gets one from `POST https://qaapi.sandbox.verteil.com/oauth2/token` (Basic auth, `grant_type=client_credentials`; note: single slash, `//oauth2/token` fails), caches it until expiry (~12h) and injects `Authorization: Bearer` into proxied `/entrygate` calls, so credentials never reach the browser. Put `ENTRYGATE_CLIENT_ID` and `ENTRYGATE_CLIENT_SECRET` in `.env.local` (git-ignored; restart `npm run dev` after changing). The proxy also strips `Origin`/`Referer` to avoid a CORS 403.

## Architecture
- `src/services/registry.ts`: service registry `{id,label,description,path,status,icon}`. Drives landing cards and breadcrumbs.
- `src/api/`: `httpClient` (never throws, returns an `HttpExchange` with request/response/timing/error, AbortController), `searchApi`, `healthApi`.
- `src/types/search.ts`: types from `SEARCH_SCHEMA.yaml` (optional fields marked `?`) plus `SEARCH_RESPONSE_SCHEMA` required-field tree.
- `src/utils/validateAgainstSchema.ts`: walks a response, returns `{path,message}` warnings (JSON paths). `validateSearchSemantics` adds Postman-style reference checks.
- `src/context/`: Theme, Settings, Warnings, History providers (nested in `main.tsx`).
- `src/components/layout/`: AppShell (header, theme, warnings, health, settings), animated route outlet (framer-motion `AnimatePresence`).
- `src/components/ui/`: Button, Card, Modal, Popover, Spinner, Skeleton, Badge, Toast, Breadcrumbs, Logo.
- `src/features/<service>/`: one folder per service. Styling: CSS modules + designer tokens in `src/styles`.

## Patterns
Search run flow: `const ex = await search(rq)` -> `setWarnings(validateAgainstSchema(ex.response?.body))` -> `history.add({service:'search',...})` -> `setActiveId(id)` -> `navigate('/search/results')`.

Pricing flow: OfferCard (arrow or "Select Offer") -> `setSelectedOffer({offer, request})` -> `/pricing` builds the QTE request from the offer (`features/pricing/buildQte.ts`, validated against `qte_schema.yaml`) -> Price Offer -> `price(rq)` (`POST /qte`, `PRICING_PATH` in `src/api/pricingApi.ts`) -> response checked against `QTE_RESPONSE_SCHEMA` (Warnings button) -> `history.add({service:'pricing'})` -> `/pricing/results`. The results page re-shapes the QTE response into a search `Offer` (`pricedOffer.ts`: `toPricedOffer`) so it reuses `DirectionBlock`/`TicketDetails`, and shows the priced total vs the search fare (`priceDelta`) and the re-minted `routing.data` token (differs from the search `data`; it is the one to carry forward to booking). Changing passengers on `/pricing` flags the fare as stale; "Refresh search" re-runs the search with the new counts and re-selects the same itinerary (`sameItinerary.ts`). `ExchangeHead` is the shared status/time bar used by search results, pricing and pricing results.

## Adding a service
1. Add an entry to `services` in `registry.ts` (status `planned` until ready).
2. Add `src/api/<x>Api.ts` and `src/types/<x>.ts`.
3. Create `src/features/<x>/` pages; add routes in `src/App.tsx`.
4. Use `useHistory().add({service:'<id>', ...})`; breadcrumbs pick the service up from the registry.
5. Flip status to `live`.
