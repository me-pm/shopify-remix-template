import type { ActionFunctionArgs } from "@remix-run/node";
import { authenticate } from "../shopify.server";
import { logger } from "../lib/logger";

export const action = async ({ request }: ActionFunctionArgs) => {
  const { topic, shop, payload } = await authenticate.webhook(request);

  logger.info({ topic, shop }, "Webhook received");

  // TODO: Respond to GDPR data request
  // Return the customer data your app stores for the requested customer.
  // See: https://shopify.dev/docs/apps/build/privacy-law-compliance

  return new Response();
};
