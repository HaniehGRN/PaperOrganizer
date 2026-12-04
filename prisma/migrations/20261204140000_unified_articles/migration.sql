ALTER TABLE "Article" ADD COLUMN "source" TEXT NOT NULL DEFAULT 'LOCAL';
ALTER TABLE "Article" ADD COLUMN "zoteroUserId" TEXT;
ALTER TABLE "Article" ADD COLUMN "zoteroKey" TEXT;
DROP INDEX "Article_doi_key";
CREATE INDEX "Article_doi_idx" ON "Article"("doi");
CREATE UNIQUE INDEX "Article_zoteroUserId_zoteroKey_key" ON "Article"("zoteroUserId", "zoteroKey");
ALTER TABLE "ArticlePdf" ADD COLUMN "analysis" TEXT;
ALTER TABLE "Article" ADD COLUMN "zoteroBaseline" TEXT;
ALTER TABLE "Article" ADD COLUMN "manualSections" TEXT NOT NULL DEFAULT '[]';
