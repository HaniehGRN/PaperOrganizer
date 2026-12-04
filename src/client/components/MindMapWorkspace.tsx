import { useEffect, useState } from 'react';
import { ArrowUpRight, FolderCog, Pencil, X } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { ActionMenu } from './ActionMenu';
import { MindMap } from './MindMap';
import { MindMapNameDialog } from './MindMapNameDialog';
import { api, json } from '../api';
import type { LibraryMap, MapPaper, MindMapListing } from '../../shared/libraryMindMap';

type Workspace = MindMapListing & { graph: LibraryMap; papers: MapPaper[] };

export function MindMapWorkspace({ id, onClose, onManageCollections, onRenamed }: {
  id: string;
  onClose?: () => void;
  onManageCollections?: () => void;
  onRenamed?: (map: MindMapListing) => void;
}) {
  const [workspace, setWorkspace] = useState<Workspace>();
  const [error, setError] = useState('');
  const [renaming, setRenaming] = useState(false);
  const { search, state } = useLocation();
  const papersSearch = onClose ? search :
    typeof state?.papersSearch === 'string' && state.papersSearch.startsWith('?') ? state.papersSearch : undefined;
  const endpoint = `/library-mind-map/${encodeURIComponent(id)}`;
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    api<Workspace>(endpoint, { signal })
      .then(result => { if (!signal.aborted) setWorkspace(result); })
      .catch((reason: Error) => { if (!signal.aborted) setError(reason.message); });
    return () => controller.abort();
  }, [endpoint]);

  return <>
    <div className="page-heading mind-map-workspace-heading">
      {onClose ? <h3>{workspace?.title ?? 'Mind map'}</h3> : workspace && <h1>{workspace.title}</h1>}
      <div className="paper-catalog-actions">
        {workspace && <ActionMenu label="Project actions">
          <button type="button" onClick={() => setRenaming(true)}><Pencil size={15} /> Rename project</button>
          {onManageCollections && <button type="button" onClick={onManageCollections}>
            <FolderCog size={15} /> Manage project collections
          </button>}
        </ActionMenu>}
        {onClose && <>
          <Link className="button secondary" to={`/mind-map/${id}`} state={{ papersSearch }}><ArrowUpRight size={15} /> Full page</Link>
          <button type="button" className="icon-button" aria-label="Close mind map" onClick={onClose}><X size={18} /></button>
        </>}
      </div>
    </div>
    {error && <p className="error-state" role="alert">{error}</p>}
    {!workspace && !error && <p role="status">Loading mind map…</p>}
    {workspace && <>
      <MindMap articleTitle={workspace.title} libraryMapId={workspace.id} libraryPapers={workspace.papers}
        initialNodes={workspace.graph.nodes} initialEdges={workspace.graph.edges} papersSearch={papersSearch} />
      {renaming && <MindMapNameDialog title="Rename mind map" initialName={workspace.title}
        onClose={() => setRenaming(false)} onSave={async title => {
          const saved = await api<MindMapListing>(endpoint, json('PATCH', { title }));
          setWorkspace(current => current ? { ...current, title: saved.title } : current);
          onRenamed?.(saved);
        }} />}
    </>}
  </>;
}
