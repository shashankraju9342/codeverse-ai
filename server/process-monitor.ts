import { logger } from "./errors";
let installed = false;
export function observeProcessErrors() {
  if (installed) return;
  installed = true;
  // Terminate after reporting; never continue in an unknown state or dump raw secrets.
  process.once("uncaughtException", () => {
    logger.event("uncaught-exception", "error", { code: "PROCESS_FATAL" });
    process.exit(1);
  });
  process.once("unhandledRejection", () => {
    logger.event("unhandled-rejection", "error", { code: "PROCESS_FATAL" });
    process.exit(1);
  });
}
