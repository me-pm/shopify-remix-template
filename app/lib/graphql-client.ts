import { logger } from "./logger";

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

/**
 * Wraps the Shopify admin.graphql() client with retry logic for
 * throttled/429/503 responses. Use this instead of calling admin.graphql() directly.
 *
 * Usage:
 *   const { admin } = await shopify.authenticate.admin(request);
 *   const response = await graphqlWithRetry(admin, query, { variables });
 */
export async function graphqlWithRetry<T = Record<string, unknown>>(
  admin: { graphql: (query: string, options?: { variables?: Record<string, unknown> }) => Promise<Response> },
  query: string,
  options?: { variables?: Record<string, unknown> },
  maxRetries = 3,
): Promise<T> {
  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await admin.graphql(query, options);
      const body = await response.json();

      if (body.errors?.length) {
        const throttled = body.errors.some(
          (e: { extensions?: { code?: string }; message?: string }) =>
            e.extensions?.code === "THROTTLED" ||
            e.message?.includes("Throttled"),
        );
        if (throttled && attempt < maxRetries) {
          const delay = Math.pow(2, attempt) * 1000;
          logger.warn({ attempt, delay }, "GraphQL throttled, retrying");
          await sleep(delay);
          continue;
        }
        throw new Error(
          `GraphQL errors: ${body.errors.map((e: { message: string }) => e.message).join(", ")}`,
        );
      }

      return body.data as T;
    } catch (error) {
      lastError = error as Error;

      const status = (error as { status?: number }).status;
      if ((status === 429 || status === 503) && attempt < maxRetries) {
        const delay = Math.pow(2, attempt) * 1000;
        logger.warn({ attempt, delay, status }, "Retrying GraphQL request");
        await sleep(delay);
        continue;
      }

      throw error;
    }
  }

  throw lastError ?? new Error("GraphQL request failed");
}
