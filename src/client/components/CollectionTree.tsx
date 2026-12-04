import { ChevronRight, Folder, FolderOpen } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { collectionTrail, type FolderItem } from '../collections';

export function CollectionTree({ folders, selected, onSelect, renderItems }: {
  folders: FolderItem[];
  selected: string | null;
  onSelect: (id: string) => void;
  renderItems?: (id: string) => ReactNode[];
}) {
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  useEffect(() => {
    const ancestors = selected ? new Set(collectionTrail(folders, selected).slice(0, -1).map(folder => folder.id)) : new Set<string>();
    setCollapsed(current => [...current].some(id => ancestors.has(id))
      ? new Set([...current].filter(id => !ancestors.has(id)))
      : current);
  }, [folders, selected]);
  const ids = new Set(folders.map(folder => folder.id));
  const groups = new Map<string | null, FolderItem[]>();
  for (const folder of folders) {
    const parent = folder.parentId && ids.has(folder.parentId) ? folder.parentId : null;
    const items = groups.get(parent) ?? [];
    items.push(folder);
    groups.set(parent, items);
  }

  function toggle(id: string) {
    setCollapsed(previous => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function branch(parent: string | null, items: ReactNode[] = []) {
    const children = groups.get(parent) ?? [];
    if (!children.length && !items.length) return null;
    return <ul className="collection-tree">
      {children.map(({ id, name }) => {
        const contents = renderItems?.(id) ?? [];
        const hasChildren = groups.has(id) || contents.length > 0;
        const expanded = hasChildren && !collapsed.has(id);
        const Icon = selected === id ? FolderOpen : Folder;
        return <li key={id}>
          <div className="collection-tree-row">
            {hasChildren ? <button type="button" className="collection-toggle" aria-expanded={expanded}
              aria-label={`${expanded ? 'Collapse' : 'Expand'} ${name}`} onClick={() => toggle(id)}>
              <ChevronRight size={14} aria-hidden="true" />
            </button> : <span className="collection-toggle" />}
            <button type="button" className="collection-link" aria-current={selected === id || undefined} onClick={() => onSelect(id)}>
              <Icon size={16} aria-hidden="true" /> <span>{name}</span>
            </button>
          </div>
          {expanded && branch(id, contents)}
        </li>;
      })}
      {items}
    </ul>;
  }

  return branch(null);
}
