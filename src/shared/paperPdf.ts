export const PDF_LIMIT = 7 * 1024 * 1024;

export type PdfSuggestions = Partial<Record<
  'title' | 'authorNames' | 'doi' | 'keywordNames' | 'abstract' |
  'scope' | 'keyClaims' | 'limitations' | 'futureWork', string
>>;

export type PdfInspection = {
  suggestions: PdfSuggestions;
  hasText: boolean;
  pages: number;
  characters: number;
  warnings: string[];
};
