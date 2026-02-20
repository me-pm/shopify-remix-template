# Shopify Remix Template

## Quick Start
1. Copy .env.example → .env, fill in DATABASE_URL
2. npx prisma migrate dev
3. shopify app dev

## Architecture
- Shopify Remix framework with file-based routing
- Auth handled by @shopify/shopify-app-remix (authenticate.admin())
- GraphQL Admin API via admin.graphql() with retry wrapper
- PostgreSQL + Prisma for sessions and app data
- Shopify Polaris UI components
- Embedded in Shopify Admin by default

## Adding a New Resource (e.g., "orders")
1. Add Prisma model to schema.prisma, run `npx prisma migrate dev`
2. Create app/routes/app.orders.tsx with loader using authenticate.admin()
3. Add nav item in app/routes/app.tsx (NavMenu component)
4. Use graphqlWithRetry() for Shopify API calls

## Key Files
- app/shopify.server.ts — Shopify app config, auth, session storage, afterAuth hook
- app/lib/graphql-client.ts — graphqlWithRetry() wrapper with exponential backoff
- app/lib/auth.ts — requireRole(), upsertShopAndUser(), ROLE_HIERARCHY
- app/lib/errors.ts — AppError, UnauthorizedError, ForbiddenError, NotFoundError
- app/lib/logger.ts — Pino structured logger
- app/lib/env.ts — Zod-validated custom env vars
- app/lib/prisma.ts — Prisma singleton

## Loader Pattern (READ)
```ts
export async function loader({ request }: LoaderFunctionArgs) {
  const { admin, session } = await authenticate.admin(request);
  const data = await graphqlWithRetry(admin, query, { variables });
  return json({ data });
}
```

## Action Pattern (WRITE)
```ts
export async function action({ request }: ActionFunctionArgs) {
  const { admin, session } = await authenticate.admin(request);
  const formData = await request.formData();
  // ... validate and mutate
  return json({ success: true });
}
```

## Webhook Pattern
```ts
export async function action({ request }: ActionFunctionArgs) {
  const { topic, shop, payload } = await authenticate.webhook(request);
  // ... handle webhook
  return new Response();
}
```

## GraphQL with Retry
```ts
import { graphqlWithRetry } from "../lib/graphql-client";

const data = await graphqlWithRetry(admin, `query { shop { name } }`);
```

## Role-Based Access
```ts
import { requireRole } from "../lib/auth";
import { prisma } from "../lib/prisma";

// In a loader/action after authenticate.admin():
const appUser = await prisma.appUser.findUnique({
  where: { shopId_shopifyUserId: { shopId, shopifyUserId: BigInt(userId) } },
});
requireRole(appUser?.role, "MANAGER"); // Throws ForbiddenError if insufficient
```

## Webhook Topics Registered
APP_UNINSTALLED, APP_SCOPES_UPDATE, CUSTOMERS_DATA_REQUEST, CUSTOMERS_REDACT, SHOP_REDACT

## Environment Variables
- DATABASE_URL — PostgreSQL connection string (in .env)
- CRON_SECRET — Bearer token for /cron/sync endpoint (optional, in .env)
- Shopify vars (API key, secret, scopes) — managed in shopify.app.toml

## Database Models
- **Session** — OAuth sessions (managed by @shopify/shopify-app-session-storage-prisma)
- **Shop** — Installed shops with metadata
- **AppUser** — Users with roles (OWNER, MANAGER, STAFF, VIEWER)

## Project Structure
```
app/
├── root.tsx               # HTML shell
├── shopify.server.ts      # Shopify app config + afterAuth hook
├── db.server.ts           # Re-exports prisma singleton
├── entry.server.tsx       # SSR entry point
├── lib/
│   ├── graphql-client.ts  # graphqlWithRetry()
│   ├── auth.ts            # requireRole() + upsertShopAndUser()
│   ├── errors.ts          # Error classes
│   ├── logger.ts          # Pino logger
│   ├── env.ts             # Zod env validation
│   └── prisma.ts          # Prisma singleton
├── routes/
│   ├── app.tsx            # App shell with NavMenu
│   ├── app._index.tsx     # Dashboard
│   ├── app.products.tsx   # Products IndexTable example
│   ├── auth.$.tsx         # Auth catch-all
│   ├── auth.login/        # Login page
│   ├── cron.sync.tsx      # Cron endpoint with bearer auth
│   ├── webhooks.app.uninstalled.tsx
│   ├── webhooks.app.scopes_update.tsx
│   ├── webhooks.customers.data_request.tsx
│   ├── webhooks.customers.redact.tsx
│   └── webhooks.shop.redact.tsx
prisma/
│   └── schema.prisma      # PostgreSQL schema
extensions/                 # Shopify extensions (checkout UI, theme, etc.)
shopify.app.toml           # App config (scopes, webhooks)
```

## Conventions
- All app routes authenticate via authenticate.admin() in loaders/actions
- GraphQL only (no REST) for Shopify Admin API — always use graphqlWithRetry()
- Webhook handlers use authenticate.webhook() for HMAC verification
- afterAuth hook auto-creates Shop + AppUser records
- Polaris components for all UI
- Structured logging with pino (never console.log in production code)

## Development
- `shopify app dev` — starts dev server with auto-tunnel to Shopify
- `shopify app generate extension` — scaffold checkout UI, theme blocks, etc.
- `npm run build` — production build
- `npm run deploy` — deploy to Shopify
