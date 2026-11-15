import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

export function createPrismaClient(connectionString = process.env.DATABASE_URL): PrismaClient {
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is not set. Locally: copy .env.example to .env. On a host such as Vercel: add it to the " +
        "project's environment variables and redeploy (see Deployment in README.md).",
    );
  }
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}
