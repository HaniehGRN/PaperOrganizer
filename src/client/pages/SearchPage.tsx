import { useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { useDebounced } from '../hooks';
import { AppHeader } from '../components/AppHeader';
import { PaperSummary } from '../components/PaperCards';
import type { PaperCatalogRow } from '../../shared/paperCatalog';
import type { Article, Comment, Field, Person } from '../types';

type SearchPaper = Pick<Article, 'id' | 'title' | 'source' | 'zoteroKey'> & { readingStatus: string };
type SearchResults = {
  fields: Pick<Field, 'id' | 'name'>[];
  articles: SearchPaper[];
  authors: Person[];
  keywords: Person[];
  comments: (Pick<Comment, 'id' | 'body' | 'articleId'> & { article: { title: string } })[];
};

export function SearchPage() {
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const trimmed = query.trim();
  const debounced = useDebounced(trimmed);
  const [result, setResult] = useState<{ query: string; data?: SearchResults; error?: string }>();
  useEffect(() => {
    if (!debounced) return;
    const controller = new AbortController();
    const { signal } = controller;
    const search = new URLSearchParams({ q: debounced });
    Promise.all([
      api<SearchResults>(`/search?${search}`, { signal }),
      api<PaperCatalogRow[]>(`/articles/catalog?${search}`, { signal }),
    ]).then(([data, catalog]) => {
      if (signal.aborted) return;
      const matched = new Set(data.articles.map(article => article.id));
      setResult({ query: debounced, data: { ...data, articles: [...data.articles, ...catalog.filter(paper => !matched.has(paper.id))] } });
    }).catch((reason: Error) => {
      if (!signal.aborted) setResult({ query: debounced, error: reason.message });
    });
    return () => controller.abort();
  }, [debounced]);

  const current = result?.query === trimmed ? result : undefined;
  const results = current?.data;
  const hasResults = results && Object.values(results).some(group => group.length);

  function changeQuery(value: string) {
    setParams(value ? { q: value } : {}, { replace: true });
  }

  return <div>
    <AppHeader />
    <main className="standard-page search-page workspace-search-page">
      <h1>Search library</h1>
      <div className="library-search-input">
        <Search size={19} aria-hidden="true" />
        <input aria-label="Search library" type="search" autoFocus maxLength={200} value={query} onChange={event => changeQuery(event.target.value)}
          placeholder="Search papers, collections, notes or comments" />
        {query && <button className="icon-button" aria-label="Clear search" onClick={() => changeQuery('')}><X size={16} /></button>}
      </div>
      {trimmed && !current && <p className="search-status" role="status">Searching…</p>}
      {current?.error && <p className="error-state" role="alert">{current.error}</p>}
      {!trimmed && <p className="search-prompt">Search across your library, including synced Zotero papers.</p>}
      {results && !hasResults && <div className="library-list-empty">
        <h2>No results found</h2><p>Try a different title, author or phrase.</p>
      </div>}
      {results && hasResults && <div className="dedicated-results">
        {results.articles.length > 0 && <section><h2>Papers</h2>
          {results.articles.map(paper => <PaperSummary key={paper.id} article={paper} />)}
        </section>}
        {results.fields.length > 0 && <section><h2>Collections</h2>
          {results.fields.map(folder => <Link key={folder.id} to={`/papers?field=${encodeURIComponent(folder.id)}`}>{folder.name}</Link>)}
        </section>}
        {results.authors.length > 0 && <section><h2>Authors</h2>
          {results.authors.map(author => <Link key={author.id} to={`/papers?author=${encodeURIComponent(author.name)}`}>{author.name}</Link>)}
        </section>}
        {results.keywords.length > 0 && <section><h2>Keywords</h2>
          {results.keywords.map(keyword => <Link key={keyword.id} to={`/papers?keyword=${encodeURIComponent(keyword.name)}`}>{keyword.name}</Link>)}
        </section>}
        {results.comments.length > 0 && <section><h2>Comments</h2>
          {results.comments.map(comment => <Link key={comment.id} to={`/articles/${comment.articleId}#paper-comments`}>
            <strong>{comment.body}</strong><small>{comment.article.title}</small>
          </Link>)}
        </section>}
      </div>}
    </main>
  </div>;
}
