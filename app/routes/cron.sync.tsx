import type { ActionFunctionArgs } from "@remix-run/node";
import { json } from "@remix-run/node";
import { env } from "../lib/env";
import { logger } from "../lib/logger";

/**
 * Cron sync endpoint. Call via:
 *   curl -X POST https://your-app.fly.dev/cron/sync -H "Authorization: Bearer $CRON_SECRET"
 *
 * Configure in your hosting provider:
 * - Fly.io: fly machine run with scheduled restart
 * - Railway: cron service
 * - Vercel: vercel.json crons
 */
export const action = async ({ request }: ActionFunctionArgs) => {
  const cronSecret = env().CRON_SECRET;
  if (!cronSecret) {
    return json({ error: "Cron not configured" }, { status: 501 });
  }

  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${cronSecret}`) {
    return json({ error: "Unauthorized" }, { status: 401 });
  }

  logger.info("Cron sync started");

  try {
    // TODO: Implement your sync logic here
    // Example: iterate over shops, sync data from Shopify, etc.

    logger.info("Cron sync completed");
    return json({ success: true });
  } catch (error) {
    logger.error({ err: error }, "Cron sync failed");
    return json({ error: "Sync failed" }, { status: 500 });
  }
};
