import { FileText, FolderPlus, Library, Network, PanelLeft } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { mindMapCollectionKey, type MindMapCollection, type MindMapListing } from '../../../shared/libraryMindMap';
import { catalogPaperKey, type PaperCatalogRow } from '../../../shared/paperCatalog';
import type { ZoteroCollection } from '../../../shared/zotero';
import type { FolderItem } from '../../collections';
import { CollectionTree } from '../../components/CollectionTree';
import { ZoteroLibrary } from '../../components/ZoteroLibrary';

export function LibrarySidebar({ fields, remoteFolders, fieldId, zoteroKey, paperId, projectId,
  papersByCollection, projectsByCollection, fieldsError, treeError, refresh, newCollection,
  onChooseCollection, onShowProject, paperSearch, onCollections }: {
  fields: FolderItem[];
  remoteFolders: FolderItem[];
  fieldId: string | null;
  zoteroKey: string | null;
  paperId: string | null;
  projectId: string | null;
  papersByCollection: Map<string, PaperCatalogRow[]>;
  projectsByCollection: Map<string, MindMapListing[]>;
  fieldsError: string;
  treeError: string;
  refresh: () => void;
  newCollection: () => void;
  onChooseCollection: (collection?: MindMapCollection) => void;
  onShowProject: (id: number, collection: MindMapCollection) => void;
  paperSearch: (id: string, collection?: MindMapCollection) => string;
  onCollections: (items: ZoteroCollection[]) => void;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  function choose(collection?: MindMapCollection) {
    setSidebarOpen(false);
    onChooseCollection(collection);
  }

  function folderItems(collection: MindMapCollection) {
    const key = mindMapCollectionKey(collection);
    const isCurrent = collection.id === (collection.source === 'LOCAL' ? fieldId : zoteroKey);
    return [
      ...(projectsByCollection.get(key) ?? []).map(project => <li key={`map:${project.id}`} className="collection-tree-row collection-leaf">
        <span className="collection-toggle" />
        <button type="button" className="collection-link" aria-current={isCurrent && projectId === String(project.id) || undefined}
          onClick={() => { setSidebarOpen(false); onShowProject(project.id, collection); }}>
          <Network size={15} aria-hidden="true" /><span dir="auto">{project.title}</span>
        </button>
      </li>),
      ...(papersByCollection.get(key) ?? []).map(paper => {
        const id = catalogPaperKey(paper);
        return <li key={`paper:${id}`} className="collection-tree-row collection-leaf">
          <span className="collection-toggle" />
          <Link className="collection-link" title={paper.title} to={{ search: paperSearch(id, collection) }}
            aria-current={isCurrent && paperId === id || undefined} onClick={() => setSidebarOpen(false)}>
            <FileText size={15} aria-hidden="true" /><span dir="auto">{paper.title}</span>
          </Link>
        </li>;
      }),
    ];
  }

  return <aside className="library-sidebar">
    <button type="button" className="button secondary library-sidebar-trigger" aria-expanded={sidebarOpen}
      aria-controls="library-navigation" onClick={() => setSidebarOpen(value => !value)}>
      <PanelLeft size={17} /> Collections
    </button>
    <nav id="library-navigation" className={sidebarOpen ? 'collection-sidebar is-open' : 'collection-sidebar'} aria-label="Paper collections">
      <button type="button" className="collection-link collection-all" aria-current={!fieldId && !zoteroKey || undefined}
        onClick={() => choose()}><Library size={17} aria-hidden="true" /> All Papers</button>
      <div className="collection-group-heading">
        <h2>Local collections</h2>
        <button type="button" className="icon-button" aria-label="New collection" title="New collection" onClick={newCollection}>
          <FolderPlus size={17} />
        </button>
      </div>
      {(fieldsError || treeError) && <p className="form-error" role="alert">
        {fieldsError || treeError} <button type="button" onClick={refresh}>Try again</button>
      </p>}
      <CollectionTree folders={fields} selected={fieldId} onSelect={id => choose({ source: 'LOCAL', id })}
        renderItems={id => folderItems({ source: 'LOCAL', id })} />
      <div className="collection-group-heading"><h2>Zotero collections</h2></div>
      <CollectionTree folders={remoteFolders} selected={zoteroKey} onSelect={id => choose({ source: 'ZOTERO', id })}
        renderItems={id => folderItems({ source: 'ZOTERO', id })} />
      <ZoteroLibrary embedded onSynced={refresh} onCollections={onCollections} />
    </nav>
  </aside>;
}
