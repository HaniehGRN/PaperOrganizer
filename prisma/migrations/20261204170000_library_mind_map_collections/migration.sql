CREATE TABLE "LibraryMindMapField" (
  "mapId" INTEGER NOT NULL,
  "fieldId" TEXT NOT NULL,
  PRIMARY KEY ("mapId", "fieldId"),
  FOREIGN KEY ("mapId") REFERENCES "LibraryMindMap" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  FOREIGN KEY ("fieldId") REFERENCES "ResearchField" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "LibraryMindMapField_fieldId_idx" ON "LibraryMindMapField" ("fieldId");

CREATE TABLE "LibraryMindMapZoteroCollection" (
  "mapId" INTEGER NOT NULL,
  "userId" TEXT NOT NULL,
  "key" TEXT NOT NULL,
  PRIMARY KEY ("mapId", "userId", "key"),
  FOREIGN KEY ("mapId") REFERENCES "LibraryMindMap" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
