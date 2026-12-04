import { useState } from 'react';
import { ExternalLink } from 'lucide-react';

export function ZoteroAccountForm({ busy, connected, submit, onSaved }: {
  busy: boolean;
  connected: boolean;
  submit: (key: string) => Promise<boolean>;
  onSaved: () => void;
}) {
  const [key, setKey] = useState('');
  return <form className="settings-card zotero-account-form" onSubmit={async event => {
    event.preventDefault();
    if (busy || !key.trim()) return;
    if (await submit(key.trim())) {
      setKey('');
      onSaved();
    }
  }}>
    <h2>{connected ? 'Update API key' : 'Connect with an API key'}</h2>
    <p>Create a key with read access to your personal library.</p>
    <a className="button secondary" href="https://www.zotero.org/settings/keys/new" target="_blank" rel="noreferrer">
      Create key in Zotero <ExternalLink size={15} aria-hidden="true" />
    </a>
    <label>Zotero API key<input type="password" autoComplete="new-password" spellCheck={false} autoCapitalize="none"
      required maxLength={256} value={key} onChange={event => setKey(event.target.value)} disabled={busy} /></label>
    <button className="button primary" disabled={!key.trim() || busy}>{busy ? 'Connecting…' : 'Connect and sync'}</button>
  </form>;
}
