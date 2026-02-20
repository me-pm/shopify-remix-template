import "@shopify/shopify-app-remix/adapters/node";
import {
  ApiVersion,
  AppDistribution,
  shopifyApp,
} from "@shopify/shopify-app-remix/server";
import { PrismaSessionStorage } from "@shopify/shopify-app-session-storage-prisma";
import { prisma } from "./lib/prisma";
import { upsertShopAndUser } from "./lib/auth";
import { logger } from "./lib/logger";

const shopify = shopifyApp({
  apiKey: process.env.SHOPIFY_API_KEY,
  apiSecretKey: process.env.SHOPIFY_API_SECRET || "",
  apiVersion: ApiVersion.January25,
  scopes: process.env.SCOPES?.split(","),
  appUrl: process.env.SHOPIFY_APP_URL || "",
  authPathPrefix: "/auth",
  sessionStorage: new PrismaSessionStorage(prisma),
  distribution: AppDistribution.AppStore,
  future: {
    unstable_newEmbeddedAuthStrategy: true,
    expiringOfflineAccessTokens: true,
  },
  hooks: {
    afterAuth: async ({ session }) => {
      // Register webhooks for the shop
      shopify.registerWebhooks({ session });

      // Upsert Shop + AppUser records
      const onlineUser = session.onlineAccessInfo?.associated_user;
      try {
        await upsertShopAndUser(
          session.shop,
          onlineUser
            ? {
                id: Number(onlineUser.id),
                first_name: onlineUser.first_name,
                last_name: onlineUser.last_name,
                email: onlineUser.email,
                account_owner: onlineUser.account_owner,
              }
            : undefined,
        );
      } catch (error) {
        logger.error({ err: error, shop: session.shop }, "Failed to upsert shop/user after auth");
      }
    },
  },
  ...(process.env.SHOP_CUSTOM_DOMAIN
    ? { customShopDomains: [process.env.SHOP_CUSTOM_DOMAIN] }
    : {}),
});

export default shopify;
export const apiVersion = ApiVersion.January25;
export const addDocumentResponseHeaders = shopify.addDocumentResponseHeaders;
export const authenticate = shopify.authenticate;
export const unauthenticated = shopify.unauthenticated;
export const login = shopify.login;
export const registerWebhooks = shopify.registerWebhooks;
export const sessionStorage = shopify.sessionStorage;
