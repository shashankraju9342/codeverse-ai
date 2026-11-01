ALTER TABLE "GateTestAttempt" ADD COLUMN "submissionReason" TEXT;
CREATE INDEX "GateTestAttempt_due" ON "GateTestAttempt" ("expiresAt") WHERE "submittedAt" IS NULL;
CREATE TABLE "MaintenanceJob" (
  "id" TEXT PRIMARY KEY,
  "startedAt" TIMESTAMP(3) NOT NULL,
  "finishedAt" TIMESTAMP(3),
  "succeededAt" TIMESTAMP(3),
  "processed" INTEGER NOT NULL DEFAULT 0,
  "failed" INTEGER NOT NULL DEFAULT 0,
  "runs" INTEGER NOT NULL DEFAULT 0
);
