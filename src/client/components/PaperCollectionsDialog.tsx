import { useState, type FormEvent } from 'react';
import type { PaperCatalogRow } from '../../shared/paperCatalog';
import { api, json } from '../api';
import { collectionPaths } from '../collections';
import type { Field } from '../types';
import { Modal } from './Modal';

export function PaperCollectionsDialog({ paper, fields, onClose, onSaved }: {
  paper: PaperCatalogRow;
  fields: Field[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [selected, setSelected] = useState(paper.fieldIds);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const add = selected.filter(id => !paper.fieldIds.includes(id));
  const remove = paper.fieldIds.filter(id => !selected.includes(id));
  const options = collectionPaths(fields);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy || (!add.length && !remove.length)) return;
    setBusy(true);
    setError('');
    try {
      const articleId = paper.zoteroKey && paper.id.startsWith('zotero:')
        ? (await api<{ id: string }>(`/zotero/items/${paper.zoteroKey}/open`, { method: 'POST' })).id
        : paper.id;
      await api(`/articles/${encodeURIComponent(articleId)}/collections`, json('PATCH', { add, remove }));
      onSaved();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to save collections.');
    } finally {
      setBusy(false);
    }
  }

  function close() {
    if (!busy) onClose();
  }

  return <Modal title="Manage paper collections" onClose={close}>
    <form onSubmit={save}>
      <div className="modal-body">
        <p>{paper.title}</p>
        <fieldset className="paper-collection-options" disabled={busy}>
          <legend>Local collections</legend>
          {options.map(({ id, label }) => <label key={id}>
            <input type="checkbox" checked={selected.includes(id)} onChange={event => {
              const checked = event.target.checked;
              setSelected(current => checked ? [...current, id] : current.filter(value => value !== id));
            }} />
            {label}
          </label>)}
        </fieldset>
        {error && <p className="form-error" role="alert">{error}</p>}
      </div>
      <footer className="modal-actions">
        <button type="button" className="button secondary" onClick={close} disabled={busy}>Cancel</button>
        <button className="button primary" disabled={busy || (!add.length && !remove.length)}>{busy ? 'Saving…' : 'Save collections'}</button>
      </footer>
    </form>
  </Modal>;
}
