import { ArrowDown, ArrowUp, Search, SlidersHorizontal, X } from 'lucide-react';
import { useId, useState } from 'react';

import { hasPaperFilters, libraryDatePattern, extraKeys, type LibraryFilterKey, type LibraryFiltersState } from '../libraryFilters';

export function LibraryFilters({ filters, counts, loading, onChange, onClear }: {
  filters: LibraryFiltersState;
  counts: { folders: number; maps: number; papers: number };
  loading: boolean;
  onChange: (key: LibraryFilterKey, value: string) => void;
  onClear: () => void;
}) {
  const panelId = useId();
  const [expanded, setExpanded] = useState(false);
  const extraCount = extraKeys.filter(key => filters[key].trim()).length;
  const validDate = !filters.date || libraryDatePattern.test(filters.date);
  const ascending = filters.direction === 'asc';
  const countText = [
    counts.folders && `${counts.folders} ${counts.folders === 1 ? 'folder' : 'folders'}`,
    counts.maps && `${counts.maps} ${counts.maps === 1 ? 'mind map' : 'mind maps'}`,
    counts.papers && `${counts.papers} ${counts.papers === 1 ? 'paper' : 'papers'}`,
  ].filter(Boolean).join(' · ');

  return <div className="library-controls">
    <div className="library-search-row">
      <div className="library-search-input">
        <Search size={18} aria-hidden="true" />
        <input aria-label="Search this view" type="search" maxLength={200} value={filters.q}
          placeholder="Search papers, folders and mind maps" onChange={event => onChange('q', event.target.value)} />
        {filters.q && <button type="button" className="icon-button" aria-label="Clear search" onClick={() => onChange('q', '')}><X size={16} /></button>}
      </div>
      <button type="button" className="button secondary library-filter-toggle" aria-expanded={expanded} aria-controls={panelId}
        onClick={() => setExpanded(value => !value)}>
        <SlidersHorizontal size={16} aria-hidden="true" /> Filters{extraCount > 0 && <span className="library-filter-count">{extraCount}</span>}
      </button>
    </div>
    <div id={panelId} className="library-filter-panel" hidden={!expanded}>
      <label>Author<input maxLength={200} value={filters.author} onChange={event => onChange('author', event.target.value)} /></label>
      <label>Keyword<input maxLength={100} value={filters.keyword} onChange={event => onChange('keyword', event.target.value)} /></label>
      <label>Date<input placeholder="YYYY or YYYY-MM-DD" maxLength={10} value={filters.date} aria-invalid={!validDate || undefined}
        onChange={event => onChange('date', event.target.value)} /></label>
      <label>Reading status<select value={filters.status} onChange={event => onChange('status', event.target.value)}>
        <option value="">Any status</option><option value="UNREAD">Unread</option><option value="READING">Reading</option><option value="READ">Read</option>
      </select></label>
      <label>Priority<select value={filters.priority} onChange={event => onChange('priority', event.target.value)}>
        <option value="">Any priority</option>{[0, 1, 2, 3, 4, 5].map(number => <option key={number}>{number}</option>)}
      </select></label>
    </div>
    <div className="library-results-toolbar">
      <div className="library-result-count" role="status">
        {loading ? (countText ? 'Updating results…' : 'Loading items…') : countText || '0 items'}
      </div>
      {(hasPaperFilters(filters)) && <button type="button" className="library-text-button" onClick={onClear}>Clear filters</button>}
      <div className="library-sort">
        <label><span className="sr-only">Sort papers by</span><select value={filters.sort} onChange={event => onChange('sort', event.target.value)}>
          <option value="updatedAt">Last modified</option><option value="createdAt">Date added</option>
          <option value="publicationDate">Publication date</option><option value="title">Title</option>
        </select></label>
        <button type="button" className="icon-button" title={ascending ? 'Ascending' : 'Descending'}
          aria-label={ascending ? 'Sort descending' : 'Sort ascending'}
          onClick={() => onChange('direction', ascending ? 'desc' : 'asc')}>
          {ascending ? <ArrowUp size={16} /> : <ArrowDown size={16} />}
        </button>
      </div>
    </div>
  </div>;
}
