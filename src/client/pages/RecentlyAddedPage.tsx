import { useEffect, useMemo } from 'react';
import { FileText } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { catalogPaperKey, type PaperCatalogRow } from '../../shared/paperCatalog';
import { AppHeader } from '../components/AppHeader';
import { formatAddedDate, localAddedDay, paperWorkspaceLink } from '../paperDisplay';
import { useLibraryResource } from './library/useLibraryData';
import './RecentlyAddedPage.css';

function groupPapersByDay(papers: PaperCatalogRow[]) {
  const byDay = new Map<string, PaperCatalogRow[]>();
  for (const paper of papers) {
    const day = paper.addedAt ? localAddedDay(paper.addedAt) : '';
    const group = byDay.get(day);
    if (group) group.push(paper);
    else byDay.set(day, [paper]);
  }
  return [...byDay].sort(([first], [second]) => second.localeCompare(first)).map(([day, entries]) => ({
    id: `added-day-${day || 'unknown'}`, day, papers: entries,
    label: entries[0]?.addedAt ? formatAddedDate(entries[0].addedAt) : 'Date unavailable',
  }));
}

type AddedDay = ReturnType<typeof groupPapersByDay>[number];

function DayLabel({ group }: { group: AddedDay }) {
  return group.day ? <time dateTime={group.day}>{group.label}</time> : <>{group.label}</>;
}

function PaperCount({ count }: { count: number }) {
  return <span className="recent-count">{count} {count === 1 ? 'paper' : 'papers'}</span>;
}

function AddedDaysTimeline({ groups, current }: { groups: AddedDay[]; current?: string }) {
  return <nav className="recent-timeline" aria-label="Recently added timeline">
    <h2>Timeline</h2>
    <div className="recent-timeline-scroll">
      <ol>
        {groups.map(group => <li key={group.id}>
          <Link to={`#${group.id}`} aria-current={current === group.id ? 'location' : undefined}>
            <span><DayLabel group={group} /></span>{' '}
            <PaperCount count={group.papers.length} />
          </Link>
        </li>)}
      </ol>
    </div>
  </nav>;
}

function RecentPaperLink({ paper }: { paper: PaperCatalogRow }) {
  const authors = paper.authors.length > 3 ? `${paper.authors.slice(0, 3).join(', ')} et al.` : paper.authors.join(', ');
  return <Link className="recent-paper-link" to={paperWorkspaceLink(paper)}>
    <span className="recent-paper-icon" aria-hidden="true"><FileText size={17} /></span>
    <span className="recent-paper-text">
      <strong dir="auto">{paper.title}</strong>
      {authors && <small dir="auto" title={authors}>{authors}</small>}
    </span>
    {paper.source === 'ZOTERO' && <span className="recent-paper-source">Zotero</span>}
  </Link>;
}

export function RecentlyAddedPage() {
  const { data, error } = useLibraryResource<PaperCatalogRow[]>('/articles/catalog?sort=createdAt&direction=desc');
  const { hash, key } = useLocation();
  const groups = useMemo(() => groupPapersByDay(data ?? []), [data]);
  const current = groups.find(group => `#${group.id}` === hash)?.id;

  useEffect(() => {
    // The target may be absent until the catalog has loaded on a direct visit.
    if (!current) return;
    const heading = document.getElementById(current);
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView({ block: 'start' });
  }, [current, key]);

  return <div>
    <AppHeader />
    <main className="recent-page">
      <h1>Recently added</h1>
      {error && <p className="error-state" role="alert">{error}</p>}
      {!data && !error && <p role="status">Loading papers…</p>}
      {data && !groups.length && <p className="recent-empty">No papers have been added yet.</p>}
      {groups.length > 0 && <div className="recent-layout">
        <AddedDaysTimeline groups={groups} current={current ?? groups[0]?.id} />
        <div className="recent-days">
          {groups.map(group => <section className="recent-day" key={group.id} aria-labelledby={group.id}>
            <header className="recent-day-heading">
              <h2 id={group.id} tabIndex={-1}><DayLabel group={group} /></h2>
              <PaperCount count={group.papers.length} />
            </header>
            <ul className="recent-paper-list">
              {group.papers.map(paper => <li key={catalogPaperKey(paper)}>
                <RecentPaperLink paper={paper} />
              </li>)}
            </ul>
          </section>)}
        </div>
      </div>}
    </main>
  </div>;
}
