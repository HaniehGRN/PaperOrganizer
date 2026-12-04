import type { ZoteroCollection } from '../shared/zotero';

export type { ZoteroCollection } from '../shared/zotero';

export function zoteroFolders(collections: ZoteroCollection[]) {
  const keys = new Set(collections.map(({ key }) => key));
  return collections.map(({ key, data }) => ({
    id: key, name: data.name,
    parentId: data.parentCollection && keys.has(data.parentCollection) ? data.parentCollection : null,
  }));
}
