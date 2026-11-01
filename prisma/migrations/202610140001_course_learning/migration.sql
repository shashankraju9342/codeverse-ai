-- AlterTable
ALTER TABLE "Course" ADD COLUMN     "curriculumState" TEXT NOT NULL DEFAULT 'FOUNDATION',
ADD COLUMN     "curriculumVersion" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "roadmap" JSONB NOT NULL DEFAULT '[]';

-- AlterTable
ALTER TABLE "Module" ADD COLUMN     "completionCriteria" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "objectives" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "prerequisites" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "stage" TEXT NOT NULL DEFAULT 'BEGINNER',
ADD COLUMN     "status" TEXT NOT NULL DEFAULT 'PUBLISHED';

-- AlterTable
ALTER TABLE "Lesson" ADD COLUMN     "objectives" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "status" TEXT NOT NULL DEFAULT 'PUBLISHED';

-- AlterTable
ALTER TABLE "Enrollment" ADD COLUMN     "lastActivityAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "QuizQuestion" ADD COLUMN     "answerKey" JSONB,
ADD COLUMN     "difficulty" TEXT NOT NULL DEFAULT 'Easy',
ADD COLUMN     "kind" TEXT NOT NULL DEFAULT 'MCQ',
ADD COLUMN     "marks" DOUBLE PRECISION NOT NULL DEFAULT 1,
ADD COLUMN     "topic" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "Certificate" ADD COLUMN     "curriculumVersion" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "Project" ADD COLUMN     "brief" JSONB NOT NULL DEFAULT '{}',
ADD COLUMN     "moduleId" TEXT;

-- AlterTable
ALTER TABLE "ProjectSubmission" ADD COLUMN     "feedback" TEXT NOT NULL DEFAULT '';

-- CreateTable
CREATE TABLE "CourseExercise" (
    "id" TEXT NOT NULL,
    "lessonId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "language" TEXT NOT NULL,
    "difficulty" TEXT NOT NULL DEFAULT 'Easy',
    "topic" TEXT NOT NULL,
    "statement" TEXT NOT NULL,
    "starterCode" TEXT NOT NULL DEFAULT '',
    "examples" JSONB NOT NULL DEFAULT '[]',
    "hints" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "evaluationMode" TEXT NOT NULL DEFAULT 'EXACT',
    "acceptedAnswers" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "explanation" TEXT NOT NULL,
    "referenceSolution" TEXT NOT NULL,
    "required" BOOLEAN NOT NULL DEFAULT true,
    "position" INTEGER NOT NULL,

    CONSTRAINT "CourseExercise_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExerciseSubmission" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "exerciseId" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "source" TEXT NOT NULL DEFAULT '',
    "answer" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "feedback" TEXT NOT NULL DEFAULT '',
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExerciseSubmission_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CourseExercise_lessonId_position_key" ON "CourseExercise"("lessonId", "position");

-- CreateIndex
CREATE INDEX "ExerciseSubmission_userId_exerciseId_createdAt_idx" ON "ExerciseSubmission"("userId", "exerciseId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ExerciseSubmission_userId_requestId_key" ON "ExerciseSubmission"("userId", "requestId");

-- AddForeignKey
ALTER TABLE "Project" ADD CONSTRAINT "Project_moduleId_fkey" FOREIGN KEY ("moduleId") REFERENCES "Module"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CourseExercise" ADD CONSTRAINT "CourseExercise_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "Lesson"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExerciseSubmission" ADD CONSTRAINT "ExerciseSubmission_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExerciseSubmission" ADD CONSTRAINT "ExerciseSubmission_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "CourseExercise"("id") ON DELETE CASCADE ON UPDATE CASCADE;
