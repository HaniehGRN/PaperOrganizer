import { useMemo } from 'react';
import type { MapPaper, PaperReference } from '../../shared/libraryMindMap';
import { formatAddedDate } from '../paperDisplay';
import { usePaperDetails } from '../usePaperDetails';
import { sanitizeRichText } from './richText';

export function PaperNodeMetadata({ paper }: { paper: MapPaper }) {
  const authors = paper.authors ?? [];
  if (!authors.length && !paper.addedAt && !paper.doi) return null;
  return <div className="paper-node-metadata">
    {authors.length > 0 && <span className="paper-node-authors" title={authors.join(', ')}>{authors.join(', ')}</span>}
    {paper.doi && <span>DOI {paper.doi}</span>}
    {paper.addedAt && <span>Added <time dateTime={paper.addedAt}>{formatAddedDate(paper.addedAt)}</time></span>}
  </div>;
}

export function PaperNodeDetails({ reference }: { reference: PaperReference }) {
  const references = useMemo(() => [reference], [reference]);
  const { papers, loading, error } = usePaperDetails(references);
  if (loading) return <p role="status">Loading paper details…</p>;
  if (error) return <p className="form-error" role="alert">{error}</p>;
  const paper = papers[0]?.values;
  if (!paper) return null;

  const summary = sanitizeRichText(paper.summary);
  const abstract = summary ? '' : sanitizeRichText(paper.abstract);
  return <section className="paper-node-details" aria-label="Paper details">
    <h4>{abstract ? 'Abstract' : 'Summary'}</h4>
    {summary || abstract ? <div className="paper-node-summary" dangerouslySetInnerHTML={{ __html: summary || abstract }} /> :
      <p className="paper-node-empty">No summary available.</p>}
    <h4>Keywords</h4>
    {paper.keywords?.length ? <ul className="paper-node-keywords">
      {paper.keywords.map((keyword, index) => <li key={`${keyword}:${index}`}>{keyword}</li>)}
    </ul> : <p className="paper-node-empty">No keywords available.</p>}
    {(Boolean(paper.authors?.length) || paper.doi || paper.addedAt) && <details className="paper-node-citation">
      <summary>Bibliographic details</summary>
      <dl>
        {paper.authors?.length ? <div><dt>Authors</dt><dd>{paper.authors.join(', ')}</dd></div> : null}
        {paper.doi && <div><dt>DOI</dt><dd>{paper.doi}</dd></div>}
        {paper.addedAt && <div><dt>Date added</dt><dd><time dateTime={paper.addedAt}>{formatAddedDate(paper.addedAt)}</time></dd></div>}
      </dl>
    </details>}
  </section>;
}
