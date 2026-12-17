import { inject } from "vitest";

// Runs before application imports in every worker, including suites using dotenv/config.
Object.assign(process.env, inject("testDatabaseEnvironment"));
