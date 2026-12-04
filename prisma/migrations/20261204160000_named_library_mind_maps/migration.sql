CREATE TABLE "NamedLibraryMindMap" (
  "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
  "title" TEXT NOT NULL,
  "graph" TEXT NOT NULL
);
INSERT INTO "NamedLibraryMindMap" ("id", "title", "graph")
SELECT "id", 'Research Mind Map', "graph" FROM "LibraryMindMap";
DROP TABLE "LibraryMindMap";
ALTER TABLE "NamedLibraryMindMap" RENAME TO "LibraryMindMap";
