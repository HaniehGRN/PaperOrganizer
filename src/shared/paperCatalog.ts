import type { PaperReference } from './libraryMindMap.js';

export type PaperCatalogRow = {
  id: string;
  title: string;
  readingStatus: string;
  source: 'LOCAL' | 'ZOTERO';
  zoteroKey?: string;
  zoteroUserId?: string;
  fieldIds: string[];
  zoteroCollections: string[];
  authors: string[];
  publicationYear: string;
  doi: string | null;
  addedAt: string | null;
};

export function catalogPaperKey(paper: Pick<PaperCatalogRow, 'id' | 'zoteroKey'>) {
  return paper.zoteroKey ? `zotero:${paper.zoteroKey}` : paper.id;
}

export function catalogPaperReference(paper: PaperCatalogRow): PaperReference | undefined {
  if (paper.source === 'LOCAL') return { source: 'LOCAL', id: paper.id };
  if (paper.zoteroKey && paper.zoteroUserId) {
    return { source: 'ZOTERO', id: paper.zoteroKey, userId: paper.zoteroUserId };
  }
}
