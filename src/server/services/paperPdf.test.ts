import { describe, expect, it } from 'vitest';
import { extractSuggestions, firstPageIdentity, inspectPdf } from './paperPdf.js';

// A real PDF exercises Poppler and the page-layout extraction together.
function samplePdf() {
  const stream = 'BT /F1 20 Tf 60 730 Td (Learning in biological networks) Tj /F1 11 Tf 0 -35 Td (Alice Smith, Bob Jones) Tj 0 -40 Td (Abstract) Tj 0 -20 Td (We study biological networks and their learning dynamics.) Tj 0 -40 Td (1. Introduction) Tj 0 -20 Td (This paper examines how biological networks learn.) Tj 0 -40 Td (2. Results) Tj 0 -20 Td (Our experiments show improved learning accuracy.) Tj 0 -40 Td (3. Conclusions) Tj 0 -20 Td (The network learns from structured inputs.) Tj ET';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
  ];
  let content = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((object, index) => { offsets.push(content.length); content += `${index + 1} 0 obj\n${object}\nendobj\n`; });
  const xref = content.length;
  content += `xref\n0 6\n0000000000 65535 f \n${offsets.slice(1).map(offset => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(content);
}

describe('PDF field suggestions', () => {
  it('extracts supported sections, omitting the conclusion', () => {
    const text = 'Abstract—We study how networks learn.\n1. Introduction\nScope text.\n2. Methods\nMethod text.\n3. Results\nResult text.\n4. Conclusions\nConcluding text.\nLimitations\nA small sample.\nReferences\nCitation.';
    expect(extractSuggestions(text, 'Title: A study of networks\nAuthor: A. Author')).toEqual({
      title: 'A study of networks', authorNames: 'A. Author', abstract: 'We study how networks learn.',
      scope: 'Scope text.', keyClaims: 'Result text.', limitations: 'A small sample.',
    });
  });
  it('rejects filename metadata and keeps missing claims empty', () => {
    expect(extractSuggestions('', 'Title: bassett2017\nAuthor: A. Author')).toEqual({ authorNames: 'A. Author' });
    expect(firstPageIdentity('')).toEqual({});
  });
  it('extracts explicit future work and limitations from discussion', () => {
    const text = 'Discussion\nOur study has several limitations due to the small sample. Future research should examine larger networks.\nReferences\nUnrelated future work in another paper.';
    const result = extractSuggestions(text, 'Title: \nAuthor: ');
    expect(result.limitations).toContain('small sample');
    expect(result.futureWork).toBe('Future research should examine larger networks.');
    expect(result.title).toBeUndefined();
  });
  it('reads a PDF with no metadata using title size and the author block', async () => {
    const result = await inspectPdf(samplePdf());
    expect(result.pages).toBe(1);
    expect(result.hasText).toBe(true);
    expect(result.suggestions.title).toBe('Learning in biological networks');
    expect(result.suggestions.authorNames).toBe('Alice Smith; Bob Jones');
    expect(result.suggestions.abstract).toContain('We study biological networks');
    expect(result.suggestions).not.toHaveProperty('summary');
    expect(result.suggestions.keyClaims).toContain('improved learning accuracy');
  });
});
