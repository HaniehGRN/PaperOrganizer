import { mindMapCollectionKey, type MindMapCollection, type MindMapListing } from '../../../shared/libraryMindMap';
import type { PaperCatalogRow } from '../../../shared/paperCatalog';
import type { FolderItem } from '../../collections';

function groupByCollection<T>(entries: T[], collectionsOf: (entry: T) => string[]) {
  const groups = new Map<string, T[]>();
  for (const entry of entries) {
    for (const key of new Set(collectionsOf(entry))) {
      const group = groups.get(key) ?? [];
      group.push(entry);
      groups.set(key, group);
    }
  }
  return groups;
}

export function groupLibraryPapers(papers: PaperCatalogRow[]) {
  return groupByCollection(papers, paper => [
    ...paper.fieldIds.map(id => mindMapCollectionKey({ source: 'LOCAL', id })),
    ...(paper.zoteroCollections ?? []).map(id => mindMapCollectionKey({ source: 'ZOTERO', id })),
  ]);
}

export function groupLibraryProjects(projects: MindMapListing[]) {
  return groupByCollection(projects, project => project.collections.map(mindMapCollectionKey));
}

export function childFolders(folders: FolderItem[], source: MindMapCollection['source'], parentId: string | null) {
  return folders.filter(folder => folder.parentId === parentId)
    .map(folder => ({ name: folder.name, collection: { source, id: folder.id } }));
}
