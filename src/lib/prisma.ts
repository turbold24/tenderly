/**
 * The app's database client, created on first use so that importing a page
 * (as `next build` does) never needs DATABASE_URL or a reachable database.
 */
import type { PrismaClient } from "@/generated/prisma/client";
import { createPrismaClient } from "./db";

const globalForPrisma = globalThis as unknown as { tusviinMurPrisma?: PrismaClient };

export function getPrisma(): PrismaClient {
  // Kept on globalThis so dev-server reloads reuse one connection pool.
  globalForPrisma.tusviinMurPrisma ??= createPrismaClient();
  return globalForPrisma.tusviinMurPrisma;
}
