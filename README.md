# PKFARE Verteil Developer Testing Portal

Dev tool for the PKFARE adapter (`connector-pkfare`, Spring on :9022, actuator :7045). Only SEARCH is live; Pricing (QTE) and Booking (Order) are routed "coming soon" pages.
Location: `/home/shyam/Documents/Verteil/REACT/pkfare`.

```sh
npm install && npm run dev     # http://localhost:5173
npm run build
```
Vite proxies `/api` to `http://localhost:9022` and `/actuator-api` to `http://localhost:7045` (no CORS). Base URLs are editable in the Settings drawer (localStorage).

PKFARE always answers HTTP 200; `status` 0 ok, 3 auth/other, 4 bad request, 5 internal; `msg` < 64 chars. No auth header: IP whitelist + `vendorCode` in the body.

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

## Adding a service
1. Add an entry to `services` in `registry.ts` (status `planned` until ready).
2. Add `src/api/<x>Api.ts` and `src/types/<x>.ts`.
3. Create `src/features/<x>/` pages; add routes in `src/App.tsx`.
4. Use `useHistory().add({service:'<id>', ...})`; breadcrumbs pick the service up from the registry.
5. Flip status to `live`.
