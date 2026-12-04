import { describe, expect, it } from 'vitest';
import { authorsFromText, extractKeywords, parseAuthors, readFirstPage } from './paperMetadata.js';
import { extractSuggestions, firstPageIdentity } from './paperPdf.js';

describe('author extraction', () => {
  it('handles initials, superscripts, particles and accented or hyphenated names', () => {
    expect(parseAuthors('Dani S. Bassett¹, Olaf Sporns² & María-José de la Cruz³,*')).toEqual([
      'Dani S. Bassett', 'Olaf Sporns', 'María-José de la Cruz',
    ]);
    expect(parseAuthors('Bassett, Danielle S.; Sporns, Olaf')).toEqual(['Danielle S. Bassett', 'Olaf Sporns']);
    expect(parseAuthors('Alice Smith    Bob Jones')).toEqual(['Alice Smith', 'Bob Jones']);
  });
  it('rejects institutions, publisher metadata and email addresses', () => {
    expect(parseAuthors('Department of Physics; University College London; Elsevier Science; alice@example.org')).toEqual([]);
    expect(parseAuthors('Microsoft Word')).toEqual([]);
  });
  it('finds multiline authors before the abstract when PDF metadata is empty', () => {
    expect(authorsFromText('A Study of Networks\nDani S. Bassett¹,\nOlaf Sporns²\nDepartment of Psychology\nAbstract\nA. False Name', 'A Study of Networks')).toEqual(['Dani S. Bassett', 'Olaf Sporns']);
  });
  it('ignores small affiliation markers in the layout and reads authors beyond 65 points', () => {
    const xml = '<page><line xMin="20" yMin="40" yMax="60"><word>A Study of Biological Networks</word></line>' +
      '<line xMin="20" yMin="140" yMax="153"><word yMin="143" yMax="153">Alice Smith</word><word yMin="140" yMax="146">a</word></line>' +
      '<line xMin="20" yMin="160" yMax="173"><word yMin="163" yMax="173">Bob Jones</word></line>' +
      '<line yMin="180" yMax="190"><word>Department of Physics</word></line>' +
      '<line yMin="200" yMax="210"><word>Abstract</word></line></page>';
    expect(readFirstPage(xml)[1]?.text).toBe('Alice Smith');
    expect(firstPageIdentity(xml).authorNames).toBe('Alice Smith; Bob Jones');
  });
});

describe('keyword extraction', () => {
  it('prefers explicit multiline keywords to stale PDF metadata', () => {
    expect(extractKeywords('Keywords: network science; cognitive control;\nbrain networks\n\n1. Introduction\nText', 'Keywords: Word, PDF')).toEqual([
      'network science', 'cognitive control', 'brain networks',
    ]);
  });
  it('supports separate headings, vertical lists and IEEE index terms', () => {
    expect(extractKeywords('KEY WORDS\nNetwork neuroscience\nCognitive control\n1 Introduction\nText', '')).toEqual(['Network neuroscience', 'Cognitive control']);
    expect(extractKeywords('Index Terms—machine learning, classifi-\ncation, neural networks.\nI. INTRODUCTION\nText', '')).toEqual(['machine learning', 'classification', 'neural networks']);
  });
  it('deduplicates keywords and keeps their spelling and technical punctuation', () => {
    expect(extractKeywords('Keywords: C++; EEG; c++; fMRI.\n\n', '')).toEqual(['C++', 'EEG', 'fMRI']);
    expect(extractKeywords('', 'Keywords: Network science; brain networks')).toEqual(['Network science', 'brain networks']);
    expect(extractKeywords('No keyword section in this paper.', '')).toEqual([]);
  });
  it('passes extracted authors and keywords into normal PDF suggestions', () => {
    const result = extractSuggestions('A study of brain networks\nDani S. Bassett¹ and Olaf Sporns²\nAbstract\nWe study brain networks.\nKeywords: network neuroscience; connectomics\n\nIntroduction\nText.', '');
    expect(result.title).toBe('A study of brain networks');
    expect(result.authorNames).toBe('Dani S. Bassett; Olaf Sporns');
    expect(result.keywordNames).toBe('network neuroscience, connectomics');
  });
});
