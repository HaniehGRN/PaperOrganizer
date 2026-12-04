import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CollectionTree } from '../CollectionTree';
import { zoteroFolders } from '../../zotero';
import type { ZoteroLibraryView } from '../../../shared/zotero';

export function ZoteroSnapshotList({ library }: { library: ZoteroLibraryView }) {
  const [selected, setSelected] = useState<string | null>(null);
  const folders = zoteroFolders(library.collections);
  const collection = folders.some(folder => folder.id === selected) ? selected : null;
  const papers = library.papers.filter(paper => !collection || paper.data.collections?.includes(collection));

  return <>
    <p role="status">{library.syncedAt ? `${library.papers.length} records · Last synced ${new Date(library.syncedAt).toLocaleString()}` :
      'Sync to load your Zotero records.'}</p>
    <div className={folders.length ? 'zotero-library-layout' : undefined}>
      {folders.length > 0 && <nav aria-label="Zotero collections" className="zotero-collection-nav">
        <button className="button secondary" aria-pressed={!collection} onClick={() => setSelected(null)}>All Zotero papers</button>
        <CollectionTree folders={folders} selected={collection} onSelect={setSelected} />
      </nav>}
      <div className="paper-summary-list">
        {!papers.length && library.syncedAt && <p>No papers in this view.</p>}
        {papers.map(paper => <Link className="paper-summary-row" key={paper.key}
          to={`/zotero/items/${paper.key}`} state={{ fromZoteroLibrary: true }}>
          <strong>{paper.data.title || 'Untitled'}</strong>
          <span className="status zotero-badge">Zotero</span>
        </Link>)}
      </div>
    </div>
  </>;
}
