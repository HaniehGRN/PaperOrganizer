import { prisma } from '../server/db.js';

export async function resetDatabase() {
  await prisma.$transaction(async tx => {
    for (const table of ['LibraryMindMapField','LibraryMindMapZoteroCollection','LibraryMindMap','ArticlePdf','ZoteroLibrary','ZoteroConnection','Comment','MindMapEdge','MindMapNode','ArticleCustomField','ArticleKeyword','ArticleAuthor','ArticleField','Article','Keyword','Author','ResearchField']) {
      // Research fields restrict deletion while a child still references its parent.
      if (table === 'ResearchField') await tx.researchField.updateMany({ data: { parentId: null } });
      await tx.$executeRawUnsafe(`DELETE FROM "${table}"`);
    }
  });
}
