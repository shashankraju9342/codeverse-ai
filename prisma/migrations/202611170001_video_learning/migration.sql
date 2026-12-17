-- Additive video learning: new tables only. Existing lessons, courses, progress and certificates are unchanged.
CREATE TABLE "VideoAsset" (
    "id" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "providerAssetId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "durationSeconds" INTEGER,
    "thumbnailUrl" TEXT,
    "captions" JSONB NOT NULL DEFAULT '[]',
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VideoAsset_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "LessonVideo" (
    "id" TEXT NOT NULL,
    "lessonId" TEXT NOT NULL,
    "videoAssetId" TEXT NOT NULL,
    "completionThreshold" INTEGER NOT NULL DEFAULT 90,
    "required" BOOLEAN NOT NULL DEFAULT true,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LessonVideo_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "VideoProgress" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "lessonVideoId" TEXT NOT NULL,
    "positionSeconds" INTEGER NOT NULL DEFAULT 0,
    "durationSeconds" INTEGER,
    "watchedSeconds" INTEGER NOT NULL DEFAULT 0,
    "maxPositionSeconds" INTEGER NOT NULL DEFAULT 0,
    "percent" INTEGER NOT NULL DEFAULT 0,
    "completedAt" TIMESTAMP(3),
    "lastPlayedAt" TIMESTAMP(3),
    "lastEventAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastEventId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VideoProgress_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "LessonCheckpoint" (
    "id" TEXT NOT NULL,
    "lessonVideoId" TEXT NOT NULL,
    "timestampSeconds" INTEGER NOT NULL,
    "kind" TEXT NOT NULL,
    "prompt" TEXT NOT NULL,
    "options" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "correctOption" INTEGER,
    "acceptedAnswers" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "explanation" TEXT NOT NULL DEFAULT '',
    "required" BOOLEAN NOT NULL DEFAULT false,
    "exerciseId" TEXT,
    "archived" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LessonCheckpoint_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CheckpointAttempt" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "checkpointId" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "answer" JSONB NOT NULL,
    "correct" BOOLEAN NOT NULL,
    "feedback" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CheckpointAttempt_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "VideoAsset_provider_status_idx" ON "VideoAsset"("provider", "status");

CREATE UNIQUE INDEX "VideoAsset_provider_providerAssetId_key" ON "VideoAsset"("provider", "providerAssetId");

CREATE UNIQUE INDEX "LessonVideo_lessonId_key" ON "LessonVideo"("lessonId");

CREATE INDEX "VideoProgress_userId_updatedAt_idx" ON "VideoProgress"("userId", "updatedAt");

CREATE UNIQUE INDEX "VideoProgress_userId_lessonVideoId_key" ON "VideoProgress"("userId", "lessonVideoId");

CREATE INDEX "LessonCheckpoint_lessonVideoId_archived_timestampSeconds_idx" ON "LessonCheckpoint"("lessonVideoId", "archived", "timestampSeconds");

CREATE UNIQUE INDEX "LessonCheckpoint_lessonVideoId_timestampSeconds_key" ON "LessonCheckpoint"("lessonVideoId", "timestampSeconds");

CREATE INDEX "CheckpointAttempt_userId_checkpointId_createdAt_idx" ON "CheckpointAttempt"("userId", "checkpointId", "createdAt");

CREATE UNIQUE INDEX "CheckpointAttempt_userId_requestId_key" ON "CheckpointAttempt"("userId", "requestId");

ALTER TABLE "LessonVideo" ADD CONSTRAINT "LessonVideo_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "Lesson"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "LessonVideo" ADD CONSTRAINT "LessonVideo_videoAssetId_fkey" FOREIGN KEY ("videoAssetId") REFERENCES "VideoAsset"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "VideoProgress" ADD CONSTRAINT "VideoProgress_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "VideoProgress" ADD CONSTRAINT "VideoProgress_lessonVideoId_fkey" FOREIGN KEY ("lessonVideoId") REFERENCES "LessonVideo"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "LessonCheckpoint" ADD CONSTRAINT "LessonCheckpoint_lessonVideoId_fkey" FOREIGN KEY ("lessonVideoId") REFERENCES "LessonVideo"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "LessonCheckpoint" ADD CONSTRAINT "LessonCheckpoint_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "CourseExercise"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "CheckpointAttempt" ADD CONSTRAINT "CheckpointAttempt_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "CheckpointAttempt" ADD CONSTRAINT "CheckpointAttempt_checkpointId_fkey" FOREIGN KEY ("checkpointId") REFERENCES "LessonCheckpoint"("id") ON DELETE CASCADE ON UPDATE CASCADE;
