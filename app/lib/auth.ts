import type { AppRole } from "@prisma/client";
import { prisma } from "./prisma";
import { ForbiddenError } from "./errors";
import { logger } from "./logger";

const ROLE_HIERARCHY: Record<AppRole, number> = {
  OWNER: 0,
  MANAGER: 1,
  STAFF: 2,
  VIEWER: 3,
};

/**
 * Enforce minimum role for a route.
 * Call after authenticate.admin() — pass the session's onlineAccessInfo.
 */
export function requireRole(
  userRole: AppRole | undefined,
  minRole: AppRole,
): void {
  if (!userRole) {
    throw new ForbiddenError("No role assigned");
  }
  if (ROLE_HIERARCHY[userRole] > ROLE_HIERARCHY[minRole]) {
    throw new ForbiddenError(
      `Requires ${minRole} role, you have ${userRole}`,
    );
  }
}

/**
 * Upsert Shop + AppUser after successful auth.
 * Call from afterAuth hook or from a loader when you need role info.
 */
export async function upsertShopAndUser(
  shopDomain: string,
  onlineUser?: {
    id: number;
    first_name?: string;
    last_name?: string;
    email?: string;
    account_owner?: boolean;
  },
): Promise<{ shopId: string; role?: AppRole }> {
  const shop = await prisma.shop.upsert({
    where: { domain: shopDomain },
    update: { updatedAt: new Date() },
    create: { domain: shopDomain },
  });

  if (!onlineUser) {
    return { shopId: shop.id };
  }

  const name = [onlineUser.first_name, onlineUser.last_name]
    .filter(Boolean)
    .join(" ") || undefined;

  const appUser = await prisma.appUser.upsert({
    where: {
      shopId_shopifyUserId: {
        shopId: shop.id,
        shopifyUserId: BigInt(onlineUser.id),
      },
    },
    update: {
      name,
      email: onlineUser.email,
      lastLoginAt: new Date(),
    },
    create: {
      shopId: shop.id,
      shopifyUserId: BigInt(onlineUser.id),
      name,
      email: onlineUser.email,
      role: onlineUser.account_owner ? "OWNER" : "STAFF",
      lastLoginAt: new Date(),
    },
  });

  logger.info(
    { shop: shopDomain, userId: onlineUser.id, role: appUser.role },
    "User authenticated",
  );

  return { shopId: shop.id, role: appUser.role };
}
