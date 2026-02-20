import type { ActionFunctionArgs } from "@remix-run/node";
import { authenticate } from "../shopify.server";
import { logger } from "../lib/logger";

export const action = async ({ request }: ActionFunctionArgs) => {
  const { topic, shop, payload } = await authenticate.webhook(request);

  logger.info({ topic, shop }, "Webhook received");

  // TODO: Delete shop data your app stores (48 hours after uninstall)
  // See: https://shopify.dev/docs/apps/build/privacy-law-compliance

  return new Response();
};
