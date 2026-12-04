import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, FolderCog, FolderPlus, Network, Plus } from 'lucide-react';
import { type PaperCatalogRow } from '../../shared/paperCatalog';
import { mindMapCollectionKey, type MindMapCollection, type MindMapListing } from '../../shared/libraryMindMap';
import { api, json } from '../api';
import { collectionTrail } from '../collections';
import type { Article, Field } from '../types';
import { type ZoteroCollection, zoteroFolders } from '../zotero';
import { ActionMenu } from '../components/ActionMenu';
import { AppHeader } from '../components/AppHeader';
import { FieldDialog } from '../components/FieldDialog';
import { LibraryFilters } from '../components/LibraryFilters';
import { hasPaperFilters } from '../libraryFilters';
import { LibraryEntries } from '../components/LibraryEntries';
import { MindMapCollectionsDialog } from '../components/MindMapCollectionsDialog';
import { MindMapNameDialog } from '../components/MindMapNameDialog';
import { MindMapWorkspace } from '../components/MindMapWorkspace';
import { Modal } from '../components/Modal';
import { PaperCollectionsDialog } from '../components/PaperCollectionsDialog';
import { PaperForm } from '../components/PaperForm';
import { LibrarySidebar } from './library/LibrarySidebar';
import { childFolders, groupLibraryPapers, groupLibraryProjects } from './library/libraryItems';
import { useLibraryData } from './library/useLibraryData';
import { useLibraryNavigation } from './library/useLibraryNavigation';
import { ArticlePage } from './ArticlePage';
import { ZoteroArticlePage } from './ZoteroArticlePage';

export function AllPapersPage() {
  const navigation = useLibraryNavigation();
  const { fieldId, zoteroKey, paperId, projectId, scope, filters, chooseCollection, showProject, showPaper,
    paperSearch, closePaper, changeFilter, clearFilters } = navigation;
  const { fields, fieldsError, projects, projectsError, treePapers, treeError, articles,
    catalogError: error, pending, refresh, updateProject } = useLibraryData(navigation);

  const contentPane = useRef<HTMLElement>(null);
  const [zoteroCollections, setZoteroCollections] = useState<ZoteroCollection[]>();
  const [creatingProject, setCreatingProject] = useState(false);
  const [organizingProject, setOrganizingProject] = useState<MindMapListing | null>(null);
  const [adding, setAdding] = useState(false);
  const [fieldDialog, setFieldDialog] = useState<{ field?: Field; parentId?: string | null } | null>(null);
  const [organizing, setOrganizing] = useState<PaperCatalogRow | null>(null);

  useLayoutEffect(() => {
    if (contentPane.current) contentPane.current.scrollTop = 0;
    if (window.matchMedia?.('(max-width: 720px)').matches) window.scrollTo(0, 0);
  }, [scope, projectId, paperId]);

  const selectedField = fields.find(field => field.id === fieldId);
  const selectedZotero = zoteroCollections?.find(collection => collection.key === zoteroKey);
  const remoteFolders = useMemo(() => zoteroFolders(zoteroCollections ?? []), [zoteroCollections]);
  const activeCollection: MindMapCollection | undefined = selectedZotero
    ? { source: 'ZOTERO', id: selectedZotero.key }
    : selectedField ? { source: 'LOCAL', id: selectedField.id } : undefined;
  const activeProject = projects.find(project => String(project.id) === projectId);
  const papersByCollection = useMemo(() => groupLibraryPapers(treePapers ?? []), [treePapers]);
  const projectsByCollection = useMemo(() => groupLibraryProjects(projects), [projects]);
  const viewingCollection = Boolean(fieldId || zoteroKey);
  const queryTerms = filters.q.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const matchesName = (name: string) => queryTerms.every(term => name.toLocaleLowerCase().includes(term));
  const folders = [
    ...(!zoteroKey ? childFolders(fields, 'LOCAL', fieldId) : []),
    ...(!fieldId ? childFolders(remoteFolders, 'ZOTERO', zoteroKey) : []),
  ].filter(folder => matchesName(folder.name));
  const collectionMaps = activeCollection ? projectsByCollection.get(mindMapCollectionKey(activeCollection)) : undefined;
  const visibleMaps = ((viewingCollection ? collectionMaps : projects) ?? []).filter(map => matchesName(map.title));
  const title = selectedField?.name ?? selectedZotero?.data.name ?? (viewingCollection ? 'Collection' : 'All papers');
  const breadcrumbs = activeCollection
    ? collectionTrail(activeCollection.source === 'LOCAL' ? fields : remoteFolders, activeCollection.id).slice(0, -1) : [];

  function fieldChanged(createdId?: string) {
    setFieldDialog(null);
    if (createdId) chooseCollection({ source: 'LOCAL', id: createdId });
    refresh();
  }

  return <div className="library-shell">
    <AppHeader />
    <main className="library-workspace">
      <LibrarySidebar fields={fields} remoteFolders={remoteFolders} fieldId={fieldId} zoteroKey={zoteroKey}
        paperId={paperId} projectId={projectId} papersByCollection={papersByCollection} projectsByCollection={projectsByCollection}
        fieldsError={fieldsError} treeError={treeError} refresh={refresh} newCollection={() => setFieldDialog({ parentId: null })}
        onChooseCollection={chooseCollection} onShowProject={showProject} paperSearch={paperSearch} onCollections={setZoteroCollections} />

      <section ref={contentPane} className="library-content" aria-labelledby="paper-view-title">
        {activeCollection && <nav className="library-breadcrumbs" aria-label="Collection path">
          <button type="button" onClick={() => chooseCollection()}>All papers</button>
          {breadcrumbs.map(folder => <span key={folder.id}><ChevronRight size={13} aria-hidden="true" />
            <button type="button" onClick={() => chooseCollection({ source: activeCollection.source, id: folder.id })}>{folder.name}</button>
          </span>)}
          <span><ChevronRight size={13} aria-hidden="true" /><span aria-current="location">{title}</span></span>
        </nav>}
        <header className="library-heading-row">
          <div className="library-heading-text">
            <h1 id="paper-view-title">{title}</h1>
            {selectedField?.description && <p>{selectedField.description}</p>}
          </div>
          <div className="library-heading-actions">
            {!zoteroKey && <ActionMenu label={selectedField ? 'Collection actions' : 'Library actions'}>
              <button type="button" onClick={() => setCreatingProject(true)}><Network size={16} /> New mind map</button>
              {selectedField && <button type="button" onClick={() => setFieldDialog({ parentId: selectedField.id })}>
                <FolderPlus size={16} /> New subcollection
              </button>}
              {selectedField && <button type="button" onClick={() => setFieldDialog({ field: selectedField })}>
                <FolderCog size={16} /> Manage collection
              </button>}
            </ActionMenu>}
            <button className="button primary library-add" onClick={() => zoteroKey ? setCreatingProject(true) : setAdding(true)}>
              <Plus size={17} /> {zoteroKey ? 'New mind map' : 'Add paper'}
            </button>
          </div>
        </header>
        <div className={projectId || paperId ? 'collection-workbench with-preview' : 'collection-workbench'}>
          {projectId && <section className="collection-map-workspace" aria-label="Mind map workspace">
            <MindMapWorkspace key={projectId} id={projectId} onClose={() => showProject(null)} onRenamed={updateProject}
              onManageCollections={activeProject ? () => setOrganizingProject(activeProject) : undefined} />
          </section>}
          {paperId && <section className="collection-map-workspace paper-workspace" aria-label="Paper workspace">
            {paperId.startsWith('zotero:') ?
              <ZoteroArticlePage key={paperId} itemKey={paperId.slice('zotero:'.length)} panel={{ onClose: closePaper, onChanged: refresh }} /> :
              <ArticlePage key={paperId} articleId={paperId} panel={{ onClose: closePaper, onChanged: refresh }} />}
          </section>}
          <div className="collection-paper-list">
            <LibraryFilters filters={filters} counts={{ folders: folders.length, maps: visibleMaps.length, papers: articles?.length ?? 0 }}
              loading={pending && !error} onChange={changeFilter} onClear={clearFilters} />
            {(error || projectsError) && <div className="error-state" role="alert">{error || projectsError}<button onClick={refresh}>Try again</button></div>}
            {(!error || folders.length > 0 || visibleMaps.length > 0) &&
              <LibraryEntries folders={folders} maps={visibleMaps} openMapId={projectId} openPaperId={paperId} papers={articles ?? []}
                loading={pending && !error} filtered={hasPaperFilters(filters)} collection={viewingCollection} paperSearch={paperSearch} onClear={clearFilters}
                onOpenFolder={folder => chooseCollection(folder)} onOpenMap={id => showProject(id)}
                onAdd={zoteroKey ? undefined : () => setAdding(true)} onOrganize={fields.length ? setOrganizing : undefined} />}
          </div>
        </div>
      </section>
    </main>
    {creatingProject && <MindMapNameDialog title="New mind map" onClose={() => setCreatingProject(false)} onSave={async title => {
      const saved = await api<MindMapListing>('/library-mind-map', json('POST', {
        title, collections: activeCollection ? [activeCollection] : [],
      }));
      updateProject(saved);
      showProject(saved.id);
    }} />}
    {organizingProject && <MindMapCollectionsDialog map={organizingProject} localFolders={fields} zoteroFolders={remoteFolders}
      onClose={() => setOrganizingProject(null)} onSaved={saved => {
        updateProject(saved);
        setOrganizingProject(null);
      }} />}
    {fieldDialog && <FieldDialog {...fieldDialog} fields={fields} onClose={() => setFieldDialog(null)}
      onChanged={fieldChanged} onDeleted={id => {
        if (id === fieldId) {
          const parentId = selectedField?.parentId;
          chooseCollection(parentId ? { source: 'LOCAL', id: parentId } : undefined);
        }
        fieldChanged();
      }} />}
    {organizing && <PaperCollectionsDialog paper={organizing} fields={fields} onClose={() => setOrganizing(null)}
      onSaved={() => { setOrganizing(null); refresh(); }} />}
    {adding && <Modal title="Add paper" onClose={() => setAdding(false)} wide>
      <PaperForm fields={fields} initialFieldId={selectedField?.id} onCancel={() => setAdding(false)} onSave={async data => {
        const article = await api<Article>('/articles', json('POST', data));
        setAdding(false);
        refresh();
        showPaper(article.id);
      }} />
    </Modal>}
  </div>;
}
