import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { validateEnvironment } from "./environment";
const { databaseURL } = validateEnvironment(process.env);
const globalDB = globalThis as unknown as { prisma?: PrismaClient };
export const db =
  globalDB.prisma ??
  new PrismaClient({
    adapter: new PrismaPg({
      connectionString: databaseURL,
      // PGlite's socket server can mis-handle concurrent unnamed prepared
      // statements across pooled connections. The browser fixture opts in.
      max: process.env.PGLITE_POOL_MAX === "1" ? 1 : 8,
      connectionTimeoutMillis: 10000,
    }),
  });
if (process.env.NODE_ENV !== "production") globalDB.prisma = db;
