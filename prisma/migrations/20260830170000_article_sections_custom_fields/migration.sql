ALTER TABLE "Article" ADD COLUMN "recordType" TEXT;
ALTER TABLE "Article" ADD COLUMN "scope" TEXT;
ALTER TABLE "Article" ADD COLUMN "keyClaims" TEXT;
ALTER TABLE "Article" ADD COLUMN "limitations" TEXT;
ALTER TABLE "Article" ADD COLUMN "futureWork" TEXT;
ALTER TABLE "Article" ADD COLUMN "interestingToMe" TEXT;

UPDATE "Article" SET "recordType" = "venue" WHERE "recordType" IS NULL AND "venue" IS NOT NULL;

CREATE TABLE "ArticleCustomField" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "articleId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "content" TEXT,
  "displayOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL,
  CONSTRAINT "ArticleCustomField_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "Article" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "ArticleCustomField_articleId_name_key" ON "ArticleCustomField"("articleId", "name");
CREATE UNIQUE INDEX "ArticleCustomField_articleId_displayOrder_key" ON "ArticleCustomField"("articleId", "displayOrder");
CREATE INDEX "ArticleCustomField_articleId_displayOrder_idx" ON "ArticleCustomField"("articleId", "displayOrder");
