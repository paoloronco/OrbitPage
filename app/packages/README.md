# Shared application packages

This directory contains packages shared across OrbitPage application boundaries.

[`analytics.js`](./analytics.js) keeps AI referrer/UTM attribution consistent
between SQLite and managed Analytics Engine reports. It generates conditions
only from trusted internal column names; it does not collect prompts or infer
untagged AI visits.

[`dashboard-routes.ts`](./dashboard-routes.ts) defines dashboard destinations, default tabs and valid paths. The browser and the server use the same rules for navigation and direct refreshes.

## `shop`

[Shared Shop](./shop/README.md) owns portable commerce behavior. Its payment
validation is used by both the self-hosted server and the hosted adapter.

## Maps

`map-location.js` and `map-preview.js` share map URL parsing, preview URLs and
bounded short-link expansion between the renderer and both server editions.
Address previews use Google Maps website embeds; coordinates use OpenStreetMap.
No geocoding or paid Maps API is called. Only short-link expansion makes a server
request, with provider allowlisting, a timeout and a bounded 30-day cache.
Requests reconstruct one of two fixed HTTPS origins from a validated short-link
identifier. Every redirect is checked again before another request.

## `page-schema`

`@orbitpage/page-schema` defines the canonical public content structures for blocks, menus, subpages, discovery settings, profiles, and themes. It intentionally excludes hosted tenant, owner, billing, provider and persistence metadata. The application consumes it through the local dependency declared in `app/package.json`.

When changing the schema:

1. Preserve parsing of data produced by supported earlier releases.
2. Prefer additive optional fields and explicit defaults.
3. Update both frontend and backend boundary tests.
4. Add normalization or migration coverage for legacy shapes.
5. Keep hosted-only fields out of the public self-hosted contract unless the shared renderer genuinely needs them.

Do not create a second copy of page or block types in another directory. Import or derive from this package so validation and rendering remain aligned.

The menu schema also owns the curated theme catalog and footer default.
Parsing invalid content throws `OrbitPageValidationError` (an `Error` subclass),
so adapters can return actionable validation feedback while keeping unexpected
infrastructure failures private. Validation must still reject unsupported
fields, unsafe URLs, duplicate IDs and broken hierarchies.
