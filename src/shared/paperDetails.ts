import type { PaperReference } from './libraryMindMap.js';

export const paperFields = {
  title: 'Title', authors: 'Authors', doi: 'DOI', publicationDate: 'Publication date',
  addedAt: 'Date added', source: 'Source', recordType: 'Record type', externalUrl: 'Link',
  keywords: 'Keywords', collections: 'Collections', readingStatus: 'Reading status', priority: 'Priority',
  summary: 'Summary', abstract: 'Abstract', scope: 'Scope', keyClaims: 'Key claims', limitations: 'Limitations',
  futureWork: 'Future work', interestingToMe: 'Interesting to me', generalNotes: 'General notes',
} as const;

export type PaperField = keyof typeof paperFields;
export type PaperDetails = {
  reference: PaperReference;
  values: Partial<Record<Exclude<PaperField, 'authors' | 'keywords' | 'collections'>, string>> & {
    authors?: string[];
    keywords?: string[];
    collections?: string[];
  };
  customFields: { name: string; content: string | null }[];
};
