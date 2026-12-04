import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, json } from '../../api';
import type { ZoteroCollection, ZoteroLibraryView } from '../../../shared/zotero';

type Operation = 'oauth' | 'saving-key' | 'syncing';

export function useZoteroLibrary({ embedded, onSynced, onCollections }: {
  embedded: boolean;
  onSynced?: () => void;
  onCollections?: (collections: ZoteroCollection[]) => void;
}) {
  const [params] = useSearchParams();
  const [library, setLibrary] = useState<ZoteroLibraryView>();
  const [error, setError] = useState('');
  const [operation, setOperation] = useState<Operation>();
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setError('');
    api<ZoteroLibraryView>(embedded ? '/zotero?view=collections' : '/zotero', { signal }).then(result => {
      if (signal.aborted) return;
      setLibrary(result);
      onCollections?.(result.collections);
    }).catch((reason: Error) => {
      if (!signal.aborted) setError(reason.message);
    });
    return () => controller.abort();
  }, [embedded, onCollections, reload]);

  function updateLibrary(result: ZoteroLibraryView) {
    setLibrary(result);
    onCollections?.(result.collections);
    onSynced?.();
  }

  async function synchronize() {
    setOperation('syncing');
    setError('');
    try {
      updateLibrary(await api<ZoteroLibraryView>('/zotero/sync', { method: 'POST' }));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Zotero sync failed.');
    } finally {
      setOperation(undefined);
    }
  }

  async function saveKey(key: string) {
    setOperation('saving-key');
    setError('');
    try {
      updateLibrary(await api<ZoteroLibraryView>('/zotero/connection', json('PUT', { key })));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Zotero could not verify the API key.');
      setOperation(undefined);
      return false;
    }
    // A verified key remains usable even if the first download needs a retry.
    await synchronize();
    return true;
  }

  async function authorize() {
    setOperation('oauth');
    setError('');
    try {
      const { url } = await api<{ url: string }>('/zotero/connect', { method: 'POST' });
      window.location.assign(url);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Zotero authorization could not start.');
      setOperation(undefined);
    }
  }

  return { library, error, operation, connection: params.get('connection'), synchronize, saveKey, authorize,
    retry: () => setReload(count => count + 1) };
}
