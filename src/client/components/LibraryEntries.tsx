import { ChevronRight, FileText, Folder, FolderCog, Network, SearchX } from 'lucide-react';
import { Link } from 'react-router-dom';
import { catalogPaperKey, type PaperCatalogRow } from '../../shared/paperCatalog';
import { mindMapCollectionKey, type MindMapCollection, type MindMapListing } from '../../shared/libraryMindMap';

const statusLabels: Record<string, string> = { UNREAD: 'Unread', READING: 'Reading', READ: 'Read' };

export type LibraryFolder = { name: string; collection: MindMapCollection };

export function LibraryEntries({ papers, folders, maps, openMapId, openPaperId, loading, filtered, collection, paperSearch,
  onOpenFolder, onOpenMap, onClear, onAdd, onOrganize }: {
  papers: PaperCatalogRow[];
  folders: LibraryFolder[];
  maps: MindMapListing[];
  openMapId: string | null;
  openPaperId: string | null;
  onOpenFolder: (folder: MindMapCollection) => void;
  onOpenMap: (id: number) => void;
  loading: boolean;
  filtered: boolean;
  collection: boolean;
  paperSearch: (id: string) => string;
  onClear: () => void;
  onAdd?: () => void;
  onOrganize?: (paper: PaperCatalogRow) => void;
}) {
  const empty = !papers.length && !folders.length && !maps.length;
  if (empty && loading) return <div className="library-list-loading" role="status">
    <span className="sr-only">Loading collection contents</span>
    {[1, 2, 3].map(id => <div key={id}><i /><span /></div>)}
  </div>;

  if (empty) return <div className="library-list-empty">
    <span className="library-empty-icon">{filtered ? <SearchX size={25} /> : <FileText size={25} />}</span>
    <h2>{filtered ? 'No matching items' : collection ? 'This collection is empty' : 'Your library is empty'}</h2>
    <p>{filtered ? 'Try a different query or clear your filters.' :
      collection && onAdd ? 'Add a paper, create a subcollection, or add a mind map.' :
        collection ? 'Create a mind map here or sync this collection from Zotero.' : 'Add a paper or sync your Zotero library to get started.'}</p>
    {filtered ? <button className="button secondary" onClick={onClear}>Clear search and filters</button> :
      onAdd && <button className="button secondary" onClick={onAdd}>Add paper</button>}
  </div>;

  return <ul className="library-paper-index" aria-label="Collection contents" aria-busy={loading}>
    {folders.map(({ name, collection: folder }) => <li key={mindMapCollectionKey(folder)} className="library-paper-row">
      <button type="button" className="library-paper-link library-entry-button" onClick={() => onOpenFolder(folder)}>
        <span className="library-paper-icon" aria-hidden="true"><Folder size={18} /></span>
        <span className="library-paper-details"><strong>{name}</strong></span>
        <span className="library-entry-type">{folder.source === 'ZOTERO' ? 'Zotero folder' : 'Folder'}</span>
        <ChevronRight className="library-entry-chevron" size={16} aria-hidden="true" />
      </button>
    </li>)}
    {maps.map(map => <li key={`map:${map.id}`} className="library-paper-row">
      <button type="button" className="library-paper-link library-entry-button" aria-current={String(map.id) === openMapId || undefined}
        onClick={() => onOpenMap(map.id)}>
        <span className="library-paper-icon" aria-hidden="true"><Network size={18} /></span>
        <span className="library-paper-details"><strong>{map.title}</strong></span>
        <span className="library-entry-type">Mind map</span>
      </button>
    </li>)}
    {papers.map(paper => {
      const key = catalogPaperKey(paper);
      const authors = paper.authors ?? [];
      const byline = authors.length > 3 ? `${authors.slice(0, 3).join(', ')} et al.` : authors.join(', ');
      const metadata = [byline, paper.publicationYear].filter(Boolean).join(' · ');
      const status = statusLabels[paper.readingStatus] ?? paper.readingStatus;
      return <li key={`paper:${key}`} className="library-paper-row">
        <Link to={{ search: paperSearch(key) }} className="library-paper-link" aria-current={key === openPaperId || undefined}>
          <span className="library-paper-icon" aria-hidden="true"><FileText size={18} /></span>
          <span className="library-paper-details">
            <strong>{paper.title}</strong>
            {metadata && <small>{metadata}</small>}
          </span>
        </Link>
        <div className="library-paper-meta">
          {paper.source === 'ZOTERO' && <span className="library-source">Zotero</span>}
          <span className={`library-status ${paper.readingStatus.toLowerCase()}`}>{status}</span>
        </div>
        {onOrganize && <button type="button" className="icon-button library-paper-action"
          title="Manage collections" aria-label={`Manage collections for ${paper.title}`} onClick={() => onOrganize(paper)}>
          <FolderCog size={17} />
        </button>}
      </li>;
    })}
  </ul>;
}
