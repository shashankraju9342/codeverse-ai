-- Additive: legacy lessons, submissions and certificates retain their values.
ALTER TABLE "Lesson" ADD COLUMN IF NOT EXISTS "interactive" JSONB;
ALTER TABLE "ExerciseSubmission" ADD COLUMN IF NOT EXISTS "evaluation" JSONB;
ALTER TABLE "ExerciseSubmission" ADD COLUMN IF NOT EXISTS "contentVersion" INTEGER;
