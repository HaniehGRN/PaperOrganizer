PRAGMA foreign_keys=OFF;

CREATE TABLE "new_MindMapNode" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "articleId" TEXT NOT NULL,
  "nodeType" TEXT,
  "title" TEXT,
  "content" TEXT,
  "positionX" REAL NOT NULL,
  "positionY" REAL NOT NULL,
  "styleVariant" TEXT NOT NULL DEFAULT 'STANDARD',
  "width" REAL,
  "height" REAL,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL,
  CONSTRAINT "MindMapNode_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "Article" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

INSERT INTO "new_MindMapNode" SELECT "id", "articleId", "nodeType", "title", "content", "positionX", "positionY", "styleVariant", "width", "height", "createdAt", "updatedAt" FROM "MindMapNode";
DROP TABLE "MindMapNode";
ALTER TABLE "new_MindMapNode" RENAME TO "MindMapNode";
CREATE INDEX "MindMapNode_articleId_idx" ON "MindMapNode"("articleId");

PRAGMA foreign_keys=ON;
