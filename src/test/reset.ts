import { prisma } from '../server/db.js';

export async function resetDatabase() {
  await prisma.$executeRawUnsafe('PRAGMA foreign_keys = OFF');
  try {
    for (const table of ['LibraryMindMapField','LibraryMindMapZoteroCollection','LibraryMindMap','ArticlePdf','ZoteroLibrary','ZoteroConnection','Comment','MindMapEdge','MindMapNode','ArticleCustomField','ArticleKeyword','ArticleAuthor','ArticleField','Article','Keyword','Author','ResearchField']) {
      await prisma.$executeRawUnsafe(`DELETE FROM "${table}"`);
    }
  } finally {
    await prisma.$executeRawUnsafe('PRAGMA foreign_keys = ON');
  }
}
