CREATE TABLE "CodingProject" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "userId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "languageId" TEXT NOT NULL,
  "files" JSONB NOT NULL,
  "stdin" TEXT NOT NULL DEFAULT '',
  "version" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CodingProject_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "CodingProject_size_check" CHECK (octet_length("files"::text) <= 300000 AND octet_length("stdin") <= 10000),
  CONSTRAINT "CodingProject_version_check" CHECK ("version" >= 0)
);
CREATE INDEX "CodingProject_userId_updatedAt_idx" ON "CodingProject"("userId", "updatedAt");
