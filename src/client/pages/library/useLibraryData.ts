import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api';
import type { PaperCatalogRow } from '../../../shared/paperCatalog';
import type { MindMapListing } from '../../../shared/libraryMindMap';
import type { Field } from '../../types';

export function useLibraryResource<T>(path: string, revision = 0) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    api<T>(path, { signal }).then(result => {
      if (signal.aborted) return;
      setData(result);
      setError('');
    }).catch((reason: Error) => {
      if (!signal.aborted) setError(reason.message);
    });
    return () => controller.abort();
  }, [path, revision]);
  return { data, error, setData };
}

export function useLibraryData({ query, scope, waitingForFilters }: {
  query: string;
  scope: string;
  waitingForFilters: boolean;
}) {
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision(value => value + 1), []);
  const fields = useLibraryResource<Field[]>('/fields', revision);
  const projects = useLibraryResource<MindMapListing[]>('/library-mind-map', revision);
  const tree = useLibraryResource<PaperCatalogRow[]>('/articles/catalog', revision);
  const [catalog, setCatalog] = useState<{ scope: string; papers: PaperCatalogRow[] }>();
  const [loading, setLoading] = useState(true);
  const [catalogError, setCatalogError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setLoading(true);
    setCatalogError('');
    api<PaperCatalogRow[]>(`/articles/catalog?${query}`, { signal })
      .then(papers => { if (!signal.aborted) setCatalog({ scope, papers }); })
      .catch((reason: Error) => { if (!signal.aborted) setCatalogError(reason.message); })
      .finally(() => { if (!signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [query, scope, revision]);

  // Keep the previous results while filtering, but never display another folder's papers.
  const articles = catalog?.scope === scope ? catalog.papers : undefined;
  function updateProject(saved: MindMapListing) {
    projects.setData(current => {
      const maps = current ?? [];
      return maps.some(map => map.id === saved.id)
        ? maps.map(map => map.id === saved.id ? saved : map)
        : [saved, ...maps];
    });
  }

  return {
    fields: fields.data ?? [], fieldsError: fields.error,
    projects: projects.data ?? [], projectsError: projects.error,
    treePapers: tree.data, treeError: tree.error,
    articles, catalogError, pending: loading || !articles || waitingForFilters,
    refresh, updateProject,
  };
}
