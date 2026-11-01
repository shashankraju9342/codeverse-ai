CREATE TABLE "StudyNotebook" (
 "id" TEXT PRIMARY KEY, "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
 "title" TEXT NOT NULL, "folder" TEXT NOT NULL DEFAULT '', "courseId" TEXT, "lessonId" TEXT,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "StudyNotebook_userId_updatedAt_idx" ON "StudyNotebook"("userId","updatedAt");
CREATE TABLE "StudySource" (
 "id" TEXT PRIMARY KEY, "notebookId" TEXT NOT NULL REFERENCES "StudyNotebook"("id") ON DELETE CASCADE,
 "title" TEXT NOT NULL, "kind" TEXT NOT NULL, "provenance" TEXT NOT NULL DEFAULT '',
 "status" TEXT NOT NULL DEFAULT 'PROCESSING', "error" TEXT, "chunks" JSONB NOT NULL DEFAULT '[]',
 "bytes" INTEGER NOT NULL DEFAULT 0, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "StudySource_notebookId_createdAt_idx" ON "StudySource"("notebookId","createdAt");
CREATE TABLE "StudyResource" (
 "id" TEXT PRIMARY KEY, "notebookId" TEXT NOT NULL REFERENCES "StudyNotebook"("id") ON DELETE CASCADE,
 "kind" TEXT NOT NULL, "question" TEXT NOT NULL, "level" TEXT NOT NULL, "provider" TEXT NOT NULL,
 "content" JSONB NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "StudyResource_notebookId_createdAt_idx" ON "StudyResource"("notebookId","createdAt");
CREATE TABLE "CodingAssistantRun" (
 "id" TEXT PRIMARY KEY, "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
 "agentId" TEXT, "remoteRunId" TEXT, "status" TEXT NOT NULL DEFAULT 'STARTING',
 "prompt" TEXT NOT NULL, "result" JSONB, "cancelRequested" BOOLEAN NOT NULL DEFAULT false,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "CodingAssistantRun_userId_createdAt_idx" ON "CodingAssistantRun"("userId","createdAt");
