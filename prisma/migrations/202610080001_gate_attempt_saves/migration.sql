ALTER TABLE "GateTestAttempt" ADD COLUMN "visitedIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "GateTestAttempt" ADD COLUMN "version" INTEGER NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX "GateTestAttempt_one_active" ON "GateTestAttempt" ("userId", "testId") WHERE "submittedAt" IS NULL;
