import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { api } from '../api';
import { ArticlePage, type ArticlePanelOptions } from './ArticlePage';

export function ZoteroArticlePage({ itemKey, panel }: { itemKey?: string; panel?: ArticlePanelOptions } = {}) {
  const params = useParams();
  const key = itemKey ?? params.key;
  const { state } = useLocation();
  const [record, setRecord] = useState<{ key: string; id: string }>();
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    setError('');
    api<{ id: string }>(`/zotero/items/${encodeURIComponent(key ?? '')}/open`, {
      method: 'POST', signal: controller.signal,
    }).then(({ id }) => { if (!controller.signal.aborted) setRecord({ key: key!, id }); })
      .catch((reason: Error) => { if (!controller.signal.aborted) setError(reason.message); });
    return () => controller.abort();
  }, [key]);
  if (error) return panel ? <div className="paper-panel-state">
    <p className="error-state" role="alert">{error}</p>
    <button type="button" className="button secondary" onClick={panel.onClose}>Close paper</button>
  </div> : <div className="center-state error-state">{error}<Link to="/zotero">Return to Zotero</Link></div>;
  if (!record || record.key !== key) return panel ? <div className="paper-panel-state">
    <p role="status">Loading paper…</p>
    <button type="button" className="button secondary" onClick={panel.onClose}>Close paper</button>
  </div> : <p className="center-state" role="status">Loading paper…</p>;
  return <ArticlePage key={record.id} articleId={record.id} panel={panel} backToZotero={state?.fromZoteroLibrary === true} />;
}
