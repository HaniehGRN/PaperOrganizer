import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw, Settings2 } from 'lucide-react';
import type { ZoteroCollection } from '../../shared/zotero';
import { ZoteroAccountForm } from './zotero/ZoteroAccountForm';
import { ZoteroSnapshotList } from './zotero/ZoteroSnapshotList';
import { useZoteroLibrary } from './zotero/useZoteroLibrary';

export function ZoteroLibrary({ embedded = false, onSynced, onCollections }: {
  embedded?: boolean;
  onSynced?: () => void;
  onCollections?: (collections: ZoteroCollection[]) => void;
}) {
  const headingId = useId();
  const [editingKey, setEditingKey] = useState(false);
  const { library, error, operation, connection, synchronize, saveKey, authorize, retry } =
    useZoteroLibrary({ embedded, onSynced, onCollections });
  const busy = Boolean(operation);
  const syncLabel = operation === 'syncing' ? 'Syncing…' : 'Sync Zotero';

  if (embedded) return <section className="library-zotero-controls" aria-label="Zotero sync">
    <div>
      {library?.configured ? <>
        <button type="button" className="collection-link" disabled={busy} onClick={synchronize}>
          <RefreshCw size={15} aria-hidden="true" /> {syncLabel}
        </button>
        <Link to="/zotero" aria-label="Zotero settings" title="Zotero settings" className="icon-button"><Settings2 size={16} /></Link>
      </> : <Link to="/zotero" className="collection-link"><Settings2 size={15} /> Connect Zotero</Link>}
    </div>
    {error && <p className="form-error" role="alert">{error}</p>}
    {connection === 'failed' && <p className="form-error" role="alert">Zotero authorization did not complete.</p>}
    {connection === 'success' && !library?.syncedAt && <p role="status">Connected. Sync to import your collections.</p>}
  </section>;

  return <section aria-labelledby={headingId} className="zotero-settings">
    <h1 id={headingId}>Zotero</h1>
    {error && <p className="error-state" role="alert">{error}</p>}
    {connection === 'failed' && <p role="status">Zotero authorization did not complete. Try again or use an API key.</p>}
    {!library && (error ? <button className="button secondary" onClick={retry}>Try again</button> :
      <p role="status">Loading Zotero settings…</p>)}
    {library && <>
      {library.configured && <p role="status">Connected to Zotero account {library.userId}.</p>}
      <div className="zotero-actions">
        {library.configured && <button className="button primary" disabled={busy} onClick={synchronize}>
          <RefreshCw size={15} aria-hidden="true" /> {syncLabel}
        </button>}
        {library.configured && <button className="button secondary" disabled={busy} aria-expanded={editingKey}
          onClick={() => setEditingKey(value => !value)}>{editingKey ? 'Cancel key update' : 'Update API key'}</button>}
        {library.oauthAvailable && <button className="button secondary" disabled={busy} onClick={authorize}>
          {operation === 'oauth' ? 'Opening Zotero…' : 'Authorize in Zotero'}
        </button>}
      </div>
      {(!library.configured || editingKey) &&
        <ZoteroAccountForm busy={busy} connected={library.configured} submit={saveKey} onSaved={() => setEditingKey(false)} />}
      {library.configured && <ZoteroSnapshotList library={library} />}
    </>}
  </section>;
}
