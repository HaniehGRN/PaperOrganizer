import { useMemo, useState } from 'react';
import { Download, Search } from 'lucide-react';
import { catalogPaperReference, type PaperCatalogRow } from '../../shared/paperCatalog';
import { paperReferenceKey, type PaperReference } from '../../shared/libraryMindMap';
import { AppHeader } from '../components/AppHeader';
import { usePaperDetails } from '../usePaperDetails';
import { useLibraryResource } from './library/useLibraryData';
import { customReportColumns, downloadPaperReport, reportCell, reportColumns } from './library/paperReport';

export function PaperReportsPage() {
  const { data, error } = useLibraryResource<PaperCatalogRow[]>('/articles/catalog?sort=title&direction=asc');
  const [query, setQuery] = useState('');
  const [selectedOnly, setSelectedOnly] = useState(false);
  const [selected, setSelected] = useState(new Map<string, PaperReference>());
  const [fields, setFields] = useState(new Set(['title', 'authors', 'doi', 'addedAt']));
  const references = useMemo(() => [...selected.values()], [selected]);
  const details = usePaperDetails(references);
  const customColumns = customReportColumns(details.papers);
  const columns = [...reportColumns, ...customColumns].filter(({ id }) => fields.has(id));
  const rows = details.papers.map(paper => ({
    key: paperReferenceKey(paper.reference),
    cells: columns.map(column => ({ id: column.id, value: reportCell(paper, column) })),
  }));
  const term = query.trim().toLowerCase();
  const visiblePapers = (data ?? []).flatMap(paper => {
    const reference = catalogPaperReference(paper);
    if (!reference || ![paper.title, paper.doi ?? '', ...paper.authors].some(value => value.toLowerCase().includes(term))) return [];
    const key = paperReferenceKey(reference);
    return !selectedOnly || selected.has(key) ? [{ paper, key, reference }] : [];
  });
  const allVisibleSelected = visiblePapers.length > 0 && visiblePapers.every(({ key }) => selected.has(key));

  function selectVisible() {
    setSelected(current => {
      const next = new Map(current);
      for (const { key, reference } of visiblePapers) {
        if (allVisibleSelected) next.delete(key);
        else next.set(key, reference);
      }
      return next;
    });
  }

  return <div>
    <AppHeader />
    <main className="standard-page paper-tools-page">
      <div className="paper-tools-heading">
        <h1>Paper reports</h1>
        <button className="button primary" disabled={!rows.length || !columns.length || details.loading}
          onClick={() => downloadPaperReport(columns, rows.map(row => row.cells.map(cell => cell.value)))}><Download size={16} /> Download CSV</button>
      </div>
      <div className="paper-report-controls">
        <section className="paper-report-card" aria-labelledby="report-papers">
          <div className="paper-report-card-heading">
            <h2 id="report-papers">Papers</h2>
            <span role="status">{selected.size} selected</span>
          </div>
          <div className="paper-report-search">
            <Search size={16} aria-hidden="true" />
            <input type="search" aria-label="Find papers" placeholder="Search title, author or DOI"
              value={query} onChange={event => setQuery(event.target.value)} />
          </div>
          <div className="paper-report-selection">
            <button type="button" className="button secondary" disabled={!visiblePapers.length} onClick={selectVisible}>
              {allVisibleSelected ? 'Deselect shown' : 'Select shown'}
            </button>
            <label><input type="checkbox" checked={selectedOnly} onChange={event => setSelectedOnly(event.target.checked)} /> Selected only</label>
          </div>
          {error && <p className="error-state" role="alert">{error}</p>}
          {!data && !error && <p role="status">Loading papers…</p>}
          {data && !visiblePapers.length && <p className="paper-tools-muted">{selectedOnly ? 'No selected papers match this view.' : 'No matching papers.'}</p>}
          <ul className="paper-report-choices" aria-label="Papers to include">
            {visiblePapers.map(({ paper, key, reference }) => <li key={key}><label>
              <input type="checkbox" checked={selected.has(key)} onChange={event => {
                const checked = event.target.checked;
                setSelected(current => {
                  const next = new Map(current);
                  if (checked) next.set(key, reference);
                  else next.delete(key);
                  return next;
                });
              }} />
              <span><strong>{paper.title}</strong>
                <small>{[paper.source === 'ZOTERO' ? 'Zotero' : 'Local', ...paper.authors].join(' · ')}</small>
              </span>
            </label></li>)}
          </ul>
        </section>
        <section className="paper-report-card" aria-labelledby="report-columns">
          <div className="paper-report-card-heading"><h2 id="report-columns">Columns</h2><span>{columns.length} selected</span></div>
          <div className="paper-report-fields" role="group" aria-label="Report columns">
            {[...reportColumns, ...customColumns].map(({ id, label }) => <label key={id}>
              <input type="checkbox" checked={fields.has(id)} onChange={event => {
                const checked = event.target.checked;
                setFields(current => {
                  const next = new Set(current);
                  if (checked) next.add(id);
                  else next.delete(id);
                  return next;
                });
              }} /> {label}
            </label>)}
          </div>
        </section>
      </div>
      <section className="paper-report-preview" aria-labelledby="report-preview">
        <h2 id="report-preview">Preview</h2>
        {details.error && <p className="error-state" role="alert">{details.error}</p>}
        {details.loading && <p role="status">Loading selected papers…</p>}
        {!selected.size && <p className="paper-tools-muted">Select papers to preview the report.</p>}
        {selected.size > 0 && !columns.length && <p className="paper-tools-muted">Select at least one column.</p>}
        {!details.loading && !details.error && selected.size > rows.length && <p className="paper-tools-muted" role="status">
          {selected.size - rows.length} selected {selected.size - rows.length === 1 ? 'paper is' : 'papers are'} unavailable.
        </p>}
        {rows.length > 0 && columns.length > 0 && <div className="paper-report-table" tabIndex={0} aria-label="Scrollable report preview" role="region">
          <table aria-labelledby="report-preview">
            <thead><tr>{columns.map(({ id, label }) => <th key={id} scope="col">{label}</th>)}</tr></thead>
            <tbody>{rows.map(row => <tr key={row.key}>
              {row.cells.map(({ id, value }) => <td key={id}>{value || '—'}</td>)}
            </tr>)}</tbody>
          </table>
        </div>}
      </section>
    </main>
  </div>;
}
