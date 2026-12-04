import { useState, type FormEvent } from 'react';
import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react';
import { api, json } from '../api';
import { collectionPaths } from '../collections';
import type { Field } from '../types';
import { Modal } from './Modal';

export function FieldDialog({ field, parentId, fields, onClose, onChanged, onDeleted }: {
  field?: Field;
  parentId?: string | null;
  fields: Field[];
  onClose: () => void;
  onChanged: (createdId?: string) => void;
  onDeleted: (id: string) => void;
}) {
  const [name, setName] = useState(field?.name ?? '');
  const [description, setDescription] = useState(field?.description ?? '');
  const [parent, setParent] = useState(field?.parentId ?? parentId ?? '');
  const [deleting, setDeleting] = useState(false);
  const [strategy, setStrategy] = useState<'move' | 'branch'>('move');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const siblings = field ? fields.filter(item => item.parentId === field.parentId).sort((a, b) => a.displayOrder - b.displayOrder) : [];
  const position = siblings.findIndex(item => item.id === field?.id);
  const options = collectionPaths(fields).filter(({ trail }) => !field || !trail.some(ancestor => ancestor.id === field.id));

  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to update the collection.');
    } finally {
      setBusy(false);
    }
  }

  function save(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) return;
    void run(async () => {
      const url = field ? `/fields/${encodeURIComponent(field.id)}` : '/fields';
      const saved = await api<{ id: string }>(url, json(field ? 'PATCH' : 'POST', { name, description: description || null, parentId: parent || null }));
      onChanged(field ? undefined : saved.id);
    });
  }

  function remove(event: FormEvent) {
    event.preventDefault();
    if (!field) return;
    const query = new URLSearchParams({ force: 'true' });
    if (field._count.children) query.set('strategy', strategy);
    void run(async () => {
      await api(`/fields/${encodeURIComponent(field.id)}?${query}`, { method: 'DELETE' });
      onDeleted(field.id);
    });
  }

  function reorder(delta: number) {
    if (!field) return;
    const target = position + delta;
    const ids = siblings.map(item => item.id);
    if (position < 0 || target < 0 || target >= ids.length) return;
    [ids[position], ids[target]] = [ids[target]!, ids[position]!];
    void run(async () => {
      await api('/fields/reorder', json('POST', { parentId: field.parentId, ids }));
      onChanged();
    });
  }

  const title = deleting ? 'Delete collection' : field ? 'Manage collection' : parentId ? 'New subcollection' : 'New collection';
  const close = () => { if (!busy) onClose(); };
  return <Modal title={title} onClose={close}>
    {deleting && field ? <form onSubmit={remove}>
      <div className="modal-body">
        <p>Delete <strong>{field.name}</strong>? Its papers and mind maps will stay in the library.</p>
        {field._count.children > 0 && <fieldset className="paper-collection-options" disabled={busy}>
          <legend>Subcollections</legend>
          <label><input type="radio" name="delete-strategy" checked={strategy === 'move'} onChange={() => setStrategy('move')} /> Move them up one level</label>
          <label><input type="radio" name="delete-strategy" checked={strategy === 'branch'} onChange={() => setStrategy('branch')} /> Delete the entire collection tree</label>
        </fieldset>}
        {error && <p className="form-error" role="alert">{error}</p>}
      </div>
      <footer className="modal-actions">
        <button type="button" className="button secondary" onClick={() => { setDeleting(false); setError(''); }} disabled={busy}>Back</button>
        <button className="button danger" disabled={busy}>{busy ? 'Deleting…' : 'Delete collection'}</button>
      </footer>
    </form> : <form onSubmit={save}>
      <div className="modal-body">
        <label>Name<input value={name} onChange={event => setName(event.target.value)} autoFocus required maxLength={120} /></label>
        <label>Description<textarea rows={3} value={description} onChange={event => setDescription(event.target.value)} maxLength={2000} /></label>
        <label>Parent collection<select value={parent} onChange={event => setParent(event.target.value)}>
          <option value="">Top level</option>
          {options.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
        </select></label>
        {siblings.length > 1 && <div className="field-utilities">
          <button type="button" className="button secondary" disabled={busy || position <= 0} onClick={() => reorder(-1)}><ArrowUp size={15} /> Move up</button>
          <button type="button" className="button secondary" disabled={busy || position >= siblings.length - 1} onClick={() => reorder(1)}><ArrowDown size={15} /> Move down</button>
        </div>}
        {error && <p className="form-error" role="alert">{error}</p>}
      </div>
      <footer className="modal-actions">
        {field && <button type="button" className="button danger" onClick={() => { setDeleting(true); setError(''); }} disabled={busy}>
          <Trash2 size={15} /> Delete
        </button>}
        <span />
        <button type="button" className="button secondary" onClick={close} disabled={busy}>Cancel</button>
        <button className="button primary" disabled={!name.trim() || busy}>{busy ? 'Saving…' : 'Save collection'}</button>
      </footer>
    </form>}
  </Modal>;
}
