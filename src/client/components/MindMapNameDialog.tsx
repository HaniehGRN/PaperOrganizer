import { useState } from 'react';
import { Modal } from './Modal';

export function MindMapNameDialog({ title, initialName = '', onClose, onSave }: {
  title: string;
  initialName?: string;
  onClose: () => void;
  onSave: (name: string) => Promise<void>;
}) {
  const [name, setName] = useState(initialName);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  return <Modal title={title} onClose={() => { if (!saving) onClose(); }}>
    <form onSubmit={async event => {
      event.preventDefault();
      if (!name.trim() || saving) return;
      setSaving(true);
      setError('');
      try {
        await onSave(name.trim());
        onClose();
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : 'Could not save this mind map.');
      } finally {
        setSaving(false);
      }
    }}>
      <div className="modal-body">
        <label>Mind map name<input value={name} onChange={event => setName(event.target.value)} autoFocus required maxLength={120} /></label>
        {error && <p className="form-error" role="alert">{error}</p>}
      </div>
      <footer className="form-actions">
        <button type="button" className="button secondary" onClick={onClose} disabled={saving}>Cancel</button>
        <button className="button primary" disabled={!name.trim() || saving}>{saving ? 'Saving…' : initialName ? 'Save name' : 'Create mind map'}</button>
      </footer>
    </form>
  </Modal>;
}
