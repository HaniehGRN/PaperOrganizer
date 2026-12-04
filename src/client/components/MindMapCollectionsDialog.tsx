import { useState, type FormEvent } from 'react';
import { mindMapCollectionKey, type MindMapCollection, type MindMapListing } from '../../shared/libraryMindMap';
import { api, json } from '../api';
import { collectionPaths, type FolderItem } from '../collections';
import { Modal } from './Modal';

export function MindMapCollectionsDialog({ map, localFolders, zoteroFolders, onClose, onSaved }: {
  map: MindMapListing;
  localFolders: FolderItem[];
  zoteroFolders: FolderItem[];
  onClose: () => void;
  onSaved: (map: MindMapListing) => void;
}) {
  const [selected, setSelected] = useState(map.collections);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const initialKeys = new Set(map.collections.map(mindMapCollectionKey));
  const selectedKeys = new Set(selected.map(mindMapCollectionKey));
  const add = selected.filter(collection => !initialKeys.has(mindMapCollectionKey(collection)));
  const remove = map.collections.filter(collection => !selectedKeys.has(mindMapCollectionKey(collection)));

  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy || (!add.length && !remove.length)) return;
    setBusy(true);
    setError('');
    try {
      onSaved(await api<MindMapListing>(`/library-mind-map/${map.id}/collections`, json('PATCH', { add, remove })));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to save project collections.');
    } finally {
      setBusy(false);
    }
  }

  function options(source: MindMapCollection['source'], folders: FolderItem[], title: string) {
    if (!folders.length) return null;
    return <fieldset className="paper-collection-options" disabled={busy}>
      <legend>{title}</legend>
      {collectionPaths(folders).map(({ id, label }) => {
        const collection = { id, source };
        const key = mindMapCollectionKey(collection);
        return <label key={id}>
          <input type="checkbox" checked={selectedKeys.has(key)} onChange={event => {
            const checked = event.target.checked;
            setSelected(current => checked ? [...current, collection] : current.filter(value => mindMapCollectionKey(value) !== key));
          }} />
          {label}
        </label>;
      })}
    </fieldset>;
  }

  return <Modal title="Manage project collections" onClose={() => { if (!busy) onClose(); }}>
    <form onSubmit={save}>
      <div className="modal-body">
        <p>{map.title}</p>
        {options('LOCAL', localFolders, 'Local collections')}
        {options('ZOTERO', zoteroFolders, 'Zotero collections')}
        {!localFolders.length && !zoteroFolders.length && <p>Create a local collection or sync your Zotero collections first.</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
      </div>
      <footer className="modal-actions">
        <button type="button" className="button secondary" onClick={onClose} disabled={busy}>Cancel</button>
        <button className="button primary" disabled={busy || (!add.length && !remove.length)}>
          {busy ? 'Saving…' : 'Save collections'}
        </button>
      </footer>
    </form>
  </Modal>;
}
