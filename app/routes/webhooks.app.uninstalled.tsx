import type { ActionFunctionArgs } from "@remix-run/node";
import { authenticate } from "../shopify.server";
import { prisma } from "../lib/prisma";
import { logger } from "../lib/logger";

export const action = async ({ request }: ActionFunctionArgs) => {
  const { shop, session, topic } = await authenticate.webhook(request);

  logger.info({ topic, shop }, "Webhook received");

  if (session) {
    // Clean up sessions
    await prisma.session.deleteMany({ where: { shop } });

    // Clean up app data
    const shopRecord = await prisma.shop.findUnique({
      where: { domain: shop },
    });
    if (shopRecord) {
      await prisma.appUser.deleteMany({ where: { shopId: shopRecord.id } });
      await prisma.shop.delete({ where: { id: shopRecord.id } });
    }
  }

  return new Response();
};
