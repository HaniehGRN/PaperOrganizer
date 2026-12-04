import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, ArrowUpRight, Calendar, Download, ExternalLink, Pencil, Plus, Star, Trash2, Upload, X } from 'lucide-react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { api, json } from '../api';
import type { Article, Field } from '../types';
import { Modal } from '../components/Modal';
import { ActionMenu } from '../components/ActionMenu';
import { PaperForm } from '../components/PaperForm';
import { MindMap } from '../components/MindMap';
import { Comments } from '../components/Comments';
import { AppHeader } from '../components/AppHeader';
import { sanitizeRichText } from '../components/richText';
import { ArticleJsonDialog, articleExport } from '../components/ArticleJsonDialog';

const articleSections = [
  ['abstract', 'Abstract'],
  ['scope', 'Scope'],
  ['keyClaims', 'Key Claims'],
  ['limitations', 'Limitations'],
  ['futureWork', 'Future Work'],
  ['interestingToMe', 'Interesting to Me'],
  ['generalNotes', 'General Notes'],
] as const;
type SectionKey = typeof articleSections[number][0];
type SectionDraft = { key: SectionKey; title: string; content: string; adding: boolean };

export type ArticlePanelOptions = { onClose: () => void; onChanged: () => void };

export function ArticlePage({ articleId, backToZotero = false, panel }: {
  articleId?: string;
  backToZotero?: boolean;
  panel?: ArticlePanelOptions;
}) {
  const params = useParams();
  const id = articleId ?? params.id;
  return <ArticleDetail key={id} id={id} backToZotero={backToZotero} panel={panel} />;
}

function ArticleDetail({ id, backToZotero, panel }: { id?: string; backToZotero: boolean; panel?: ArticlePanelOptions }) {
  const navigate = useNavigate();
  const { search, state } = useLocation();
  const [article, setArticle] = useState<Article>();
  const [fields, setFields] = useState<Field[]>([]);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [sectionDraft, setSectionDraft] = useState<SectionDraft | null>(null);
  const [sectionError, setSectionError] = useState('');
  const [sectionSaving, setSectionSaving] = useState(false);
  const [creatingMap, setCreatingMap] = useState(false);
  const [focusNode, setFocusNode] = useState<string | null>(null);
  const [selectedNode, setSelectedNode] = useState<string | null>(null);

  const refresh = useCallback(async (signal?: AbortSignal) => {
    const paper = await api<Article>(`/articles/${id}`, { signal });
    if (!signal?.aborted) setArticle(paper);
  }, [id]);

  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    const { signal } = controller;
    const options = { signal };
    // Existing attachments can supply useful content that predates PDF extraction.
    Promise.all([
      api(`/articles/${id}/enrich`, { method: 'POST', signal })
        .catch(() => undefined).then(() => signal.aborted ? undefined : refresh(signal)),
      api<Field[]>('/fields', options).then(categories => { if (!signal.aborted) setFields(categories); }),
    ]).catch((reason: Error) => { if (!signal.aborted) setError(reason.message); });
    return () => controller.abort();
  }, [id, refresh]);

  if (!id || (error && !article)) {
    if (panel) return <div className="paper-panel-state">
      <p className="error-state" role="alert">{error || 'Paper not found.'}</p>
      <button type="button" className="button secondary" onClick={panel.onClose}>Close paper</button>
    </div>;
    return <div className="center-state error-state">{error || 'Paper not found.'}<Link to="/papers">Return to library</Link></div>;
  }
  if (!article) return panel ? <div className="paper-panel-state">
    <p role="status">Loading paper…</p>
    <button type="button" className="button secondary" onClick={panel.onClose}>Close paper</button>
  </div> : <div className="center-state" role="status">Loading paper…</div>;

  const fromZotero = article.source === 'ZOTERO';
  const papersSearch = panel ? search :
    typeof state?.papersSearch === 'string' && state.papersSearch.startsWith('?') ? state.papersSearch : '';
  const backPath = backToZotero ? '/zotero' : `/papers${papersSearch}`;
  const sections = articleSections.map(([key, title]) => {
    const content = article[key] ?? '';
    const html = sanitizeRichText(content);
    const hasText = html.replace(/<[^>]*>|&nbsp;|&#160;/g, '').trim().length > 0;
    return { key, title, content, html, hasText };
  });
  const present = sections.filter(section => section.hasText);
  const missing = sections.filter(section => !section.hasText);
  const customFields = article.customFields.filter(field => field.content?.trim());
  const showMap = Boolean(article.nodes?.length || creatingMap);
  const authors = article.authors.map(author => author.author.name).join(', ');
  const date = article.publicationDate ? new Date(article.publicationDate).toLocaleDateString() : article.publicationYear;
  const paper = article;
  const Body = panel ? 'div' : 'main';
  const Title = panel ? 'h2' : 'h1';

  async function savePaper(data: Record<string, unknown>) {
    const saved = await api<Partial<Article>>(`/articles/${id}`, json('PUT', data));
    setArticle(current => current ? { ...current, ...saved } : current);
    if (data.pdf) {
      // Keep the saved metadata and attachment visible even if extraction fails.
      await api(`/articles/${id}/enrich`, { method: 'POST' }).catch(() => undefined);
    }
    await refresh().catch((reason: Error) => setError(reason.message));
    panel?.onChanged();
  }

  async function saveSection(event: React.FormEvent) {
    event.preventDefault();
    if (!sectionDraft || sectionSaving) return;
    const { key, content } = sectionDraft;
    setSectionSaving(true);
    setSectionError('');
    try {
      await api(`/articles/${id}/sections`, json('PATCH', { [key]: content.trim() }));
      setArticle(current => current ? { ...current, [key]: content.trim() } : current);
      setSectionDraft(null);
    } catch (reason) {
      setSectionError(reason instanceof Error ? reason.message : 'Could not save this section.');
    } finally {
      setSectionSaving(false);
    }
  }

  function editSection(section: { key: SectionKey; title: string; html: string }, adding = false) {
    const template = document.createElement('template');
    template.innerHTML = section.html.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(?:p|li)>/gi, '$&\n');
    setSectionError('');
    setSectionDraft({
      key: section.key, title: section.title, content: adding ? '' : (template.content.textContent ?? '').trim(), adding,
    });
  }

  async function remove() {
    if (!confirm(`Delete “${paper.title}” and its comments and mind map? This cannot be undone.`)) return;
    try {
      await api(`/articles/${id}`, { method: 'DELETE' });
      if (panel) {
        panel.onChanged();
        panel.onClose();
      } else {
        navigate(backPath);
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not delete the paper.');
    }
  }

  function exportJson() {
    const blob = new Blob([JSON.stringify(articleExport(paper), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${paper.title.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'article'}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return <div className={panel ? 'article-page article-in-library' : 'article-page'}>
    {!panel && <AppHeader />}
    <header className="article-top">
      {!panel && <Link to={backPath} className="back-link"><ArrowLeft size={17} /> {backToZotero ? 'Zotero papers' : 'Back to library'}</Link>}
      <div>
        {article.pdf && <a className="button secondary" href={`${import.meta.env.VITE_API_URL ?? '/api'}/articles/${id}/pdf`}><Download size={15} /> Download PDF</a>}
        <button className="button primary" onClick={() => setEditing(true)}><Pencil size={15} /> Edit paper</button>
        <ActionMenu label="Paper actions">
          <button type="button" onClick={() => setImporting(true)}><Upload size={15} /> Import article JSON</button>
          <button type="button" onClick={exportJson}><Download size={15} /> Export article JSON</button>
          <button type="button" className="danger-link" onClick={remove}><Trash2 size={15} /> Delete paper</button>
        </ActionMenu>
      </div>
      {panel && <div>
        <Link className="button secondary" to={`/articles/${encodeURIComponent(id)}`} state={{ papersSearch }}>
          <ArrowUpRight size={15} aria-hidden="true" /> Full page
        </Link>
        <button type="button" className="icon-button" aria-label="Close paper" onClick={panel.onClose}><X size={18} /></button>
      </div>}
    </header>
    <Body className={panel ? 'article-panel-body' : undefined}>
      {error && <p className="error-state" role="alert">{error}</p>}
      <section className="article-hero">
        <div className="article-status">
          {fromZotero && <span className="status zotero-badge">Zotero</span>}
          <span className={`status ${article.readingStatus.toLowerCase()}`}>{article.readingStatus.toLowerCase()}</span>
          {article.priority > 0 && <span><Star size={14} fill="currentColor" /> Priority {article.priority}</span>}
        </div>
        <Title dir="auto">{article.title}</Title>
        {authors && <p className="byline">{authors}</p>}
        {(date || article.recordType || article.publicationDateText || article.doi || article.externalUrl) && <div className="article-meta">
          {date && <span><Calendar size={15} /><strong>Date</strong> {date}</span>}
          {article.recordType && <span><strong>Record Type</strong> {article.recordType}</span>}
          {article.publicationDateText && <span><strong>Publication Date</strong> {article.publicationDateText}</span>}
          {article.doi && <a href={`https://doi.org/${encodeURIComponent(article.doi)}`} target="_blank" rel="noopener noreferrer">DOI <ExternalLink size={13} /></a>}
          {article.externalUrl && <a href={article.externalUrl} target="_blank" rel="noopener noreferrer">Source <ExternalLink size={13} /></a>}
        </div>}
        {(article.fields.length > 0 || article.keywords.length > 0) && <div className="tags">
          {article.fields.map(({ field }) => <Link key={field.id} to={`/papers?field=${encodeURIComponent(field.id)}`}>{field.name}</Link>)}
          {article.keywords.map(({ keyword }) => <span key={keyword.id}>{keyword.name}</span>)}
        </div>}
      </section>

      {present.length + Number(showMap) + Number(customFields.length > 0) > 1 && <nav className="article-outline" aria-label="On this page">
        {present.map(section => <a key={section.key} href={`#section-${section.key}`}>{section.title}</a>)}
        {showMap && <a href="#paper-mind-map">Mind map</a>}
        {customFields.length > 0 && <a href="#paper-custom-fields">Custom fields</a>}
        <a href="#paper-comments">Comments</a>
      </nav>}

      {(missing.length > 0 || !showMap) && <div className="article-section-actions">
        {missing.length > 0 && <select aria-label="Add section" value="" onChange={event => {
          const section = missing.find(entry => entry.key === event.target.value);
          if (section) editSection(section, true);
        }}>
          <option value="">Add section…</option>
          {missing.map(({ key, title }) => <option key={key} value={key}>{title}</option>)}
        </select>}
        {!showMap && <button className="button secondary" onClick={() => setCreatingMap(true)}><Plus size={15} /> Add mind map</button>}
      </div>}

      {(present.length > 0 || showMap) && <div className="article-sections">
        {present.map(section => <section key={section.key} className="reading-card article-reading-section" aria-labelledby={`section-${section.key}`}>
          <header>
            <h2 id={`section-${section.key}`}>{section.title}</h2>
            <button type="button" className="button secondary" onClick={() => editSection(section)} aria-label={`Edit ${section.title}`}>
              <Pencil size={14} /> Edit
            </button>
          </header>
          <div className="article-section-text" dangerouslySetInnerHTML={{ __html: section.html }} />
        </section>)}
        {showMap && <section className="reading-card article-reading-section" aria-labelledby="paper-mind-map">
          <h2 id="paper-mind-map">Mind Map</h2>
          <MindMap articleId={id} articleTitle={article.title} initialNodes={article.nodes ?? []} initialEdges={article.edges ?? []}
            focusNodeId={focusNode} onSelectNode={setSelectedNode} />
        </section>}
      </div>}

      {customFields.length > 0 && <section className="custom-fields-display" id="paper-custom-fields">
        <h2>Custom Fields</h2>
        {customFields.map(field => <article key={field.id}><h3>{field.name}</h3><p>{field.content}</p></article>)}
      </section>}
      <div id="paper-comments">
        <Comments articleId={id} comments={article.comments ?? []} nodes={article.nodes ?? []}
          onChanged={() => { void refresh().catch((reason: Error) => setError(reason.message)); }} onFocusNode={setFocusNode}
          selectedNodeId={selectedNode} />
      </div>
      <footer className="record-footer">Created {new Date(article.createdAt).toLocaleString()} · Last modified {new Date(article.updatedAt).toLocaleString()}</footer>
    </Body>

    {sectionDraft && <Modal title={`${sectionDraft.adding ? 'Add' : 'Edit'} ${sectionDraft.title}`}
      onClose={() => { if (!sectionSaving) setSectionDraft(null); }}>
      <form className="section-editor" onSubmit={saveSection} onKeyDown={event => {
        if (event.key === 'Escape' && !sectionSaving) setSectionDraft(null);
      }}>
        <div className="modal-body">
          <label htmlFor="article-section-content">Content</label>
          <textarea id="article-section-content" autoFocus rows={9} maxLength={50000} disabled={sectionSaving}
            value={sectionDraft.content}
            onChange={event => setSectionDraft({ ...sectionDraft, content: event.target.value })} />
          {sectionError && <p className="form-error" role="alert">{sectionError}</p>}
        </div>
        <footer className="form-actions">
          <button type="button" className="button secondary" disabled={sectionSaving} onClick={() => setSectionDraft(null)}>Cancel</button>
          <button className="button primary" disabled={sectionSaving || (sectionDraft.adding && !sectionDraft.content.trim())}>
            {sectionSaving ? 'Saving…' : 'Save section'}
          </button>
        </footer>
      </form>
    </Modal>}
    {editing && <Modal title="Edit paper" onClose={() => setEditing(false)} wide>
      <PaperForm article={article} fields={fields} onCancel={() => setEditing(false)} onSave={async data => {
        await savePaper(data);
        setEditing(false);
      }} />
    </Modal>}
    {importing && <ArticleJsonDialog article={article} fields={fields} onClose={() => setImporting(false)} onImport={savePaper} />}
  </div>;
}
