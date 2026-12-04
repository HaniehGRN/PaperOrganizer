import { useSearchParams } from 'react-router-dom';
import { useDebounced } from '../../hooks';
import { libraryDatePattern, libraryFilterDefaults, libraryFilterKeys, type LibraryFilterKey } from '../../libraryFilters';
import type { MindMapCollection } from '../../../shared/libraryMindMap';

function setCollection(query: URLSearchParams, collection?: MindMapCollection) {
  query.delete('field');
  query.delete('zoteroCollection');
  query.delete('q');
  if (collection) query.set(collection.source === 'LOCAL' ? 'field' : 'zoteroCollection', collection.id);
}

export function useLibraryNavigation() {
  const [params, setParams] = useSearchParams();
  const zoteroKey = params.get('zoteroCollection');
  const fieldId = zoteroKey ? null : params.get('field');
  const paperId = params.get('paper');
  const projectId = paperId ? null : params.get('map');
  const scope = fieldId ? `field:${fieldId}` : zoteroKey ? `zotero:${zoteroKey}` : '';

  const filters = { ...libraryFilterDefaults };
  for (const key of libraryFilterKeys) filters[key] = params.get(key) ?? libraryFilterDefaults[key];
  if (!['updatedAt', 'createdAt', 'publicationDate', 'title'].includes(filters.sort)) filters.sort = libraryFilterDefaults.sort;
  if (filters.direction !== 'asc') filters.direction = 'desc';

  const filterQuery = new URLSearchParams();
  for (const key of libraryFilterKeys) {
    const value = filters[key].trim();
    if (value && (key !== 'date' || libraryDatePattern.test(value))) filterQuery.set(key, value);
  }
  const debouncedFilters = useDebounced(filterQuery.toString());
  const query = new URLSearchParams(debouncedFilters);
  if (fieldId) query.set('fieldId', fieldId);
  if (zoteroKey) query.set('zoteroCollection', zoteroKey);

  function chooseCollection(collection?: MindMapCollection, project?: number) {
    const next = new URLSearchParams(params);
    setCollection(next, collection);
    next.delete('map');
    next.delete('paper');
    if (project !== undefined) next.set('map', String(project));
    setParams(next);
  }

  function showProject(id: number | null, collection?: MindMapCollection) {
    if (collection && id !== null) {
      chooseCollection(collection, id);
      return;
    }
    const next = new URLSearchParams(params);
    next.delete('paper');
    if (id === null) next.delete('map');
    else next.set('map', String(id));
    setParams(next);
  }

  function paperSearch(id: string, collection?: MindMapCollection) {
    const next = new URLSearchParams(params);
    if (collection && collection.id !== (collection.source === 'LOCAL' ? fieldId : zoteroKey)) setCollection(next, collection);
    next.delete('map');
    next.set('paper', id);
    return `?${next}`;
  }

  function closePaper() {
    const next = new URLSearchParams(params);
    next.delete('paper');
    setParams(next, { replace: true });
  }

  function changeFilter(key: LibraryFilterKey, value: string) {
    const next = new URLSearchParams(params);
    if (value === libraryFilterDefaults[key]) next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  }

  function clearFilters() {
    const next = new URLSearchParams(params);
    for (const key of libraryFilterKeys) {
      if (key !== 'sort' && key !== 'direction') next.delete(key);
    }
    setParams(next, { replace: true });
  }

  return {
    fieldId, zoteroKey, paperId, projectId, scope, filters, query: query.toString(),
    waitingForFilters: debouncedFilters !== filterQuery.toString(),
    chooseCollection, showProject, paperSearch, closePaper, changeFilter, clearFilters,
    showPaper: (id: string) => setParams(new URLSearchParams(paperSearch(id))),
  };
}
