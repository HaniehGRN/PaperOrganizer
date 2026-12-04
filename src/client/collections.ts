export type FolderItem = { id: string; name: string; parentId: string | null };

function traceFolder(byId: Map<string, FolderItem>, id: string) {
  const path: FolderItem[] = [];
  const visited = new Set<string>();
  let folder = byId.get(id);
  while (folder && !visited.has(folder.id)) {
    visited.add(folder.id);
    path.unshift(folder);
    folder = folder.parentId ? byId.get(folder.parentId) : undefined;
  }
  return path;
}

export function collectionTrail(folders: FolderItem[], id: string) {
  return traceFolder(new Map(folders.map(folder => [folder.id, folder])), id);
}

export function collectionPaths(folders: FolderItem[]) {
  const byId = new Map(folders.map(folder => [folder.id, folder]));
  return folders.map(({ id }) => {
    const trail = traceFolder(byId, id);
    return { id, label: trail.map(folder => folder.name).join(' / '), trail };
  }).sort((a, b) => a.label.localeCompare(b.label));
}
