import { authorsFromText, extractKeywords, parseAuthors, readFirstPage, type LayoutLine } from './paperMetadata.js';
import { execFile } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { Worker } from 'node:worker_threads';
import { PDF_LIMIT, type PdfSuggestions } from '../../shared/paperPdf.js';
import { AppError } from '../errors.js';

const run = promisify(execFile);

export function checkPdf(bytes: Uint8Array) {
  if (bytes.length > PDF_LIMIT) throw new AppError(413, 'PDF files must be 7 MB or smaller.');
  if (Buffer.from(bytes.subarray(0, 5)).toString() !== '%PDF-') {
    throw new AppError(400, 'Choose a PDF file.');
  }
}

const clean = (value: string) => value.replace(/-\n(?=[a-z])/g, '').replace(/\s+/g, ' ').trim();
const usefulTitle = (value: string) => value.length >= 12 && value.split(/\s+/).length >= 3 &&
  !/^(?:untitled|microsoft|https?:|doi:|arxiv:)|\.pdf$|\.(?:docx?|tex)$|journal of|all rights reserved/i.test(value);

export function firstPageIdentity(layout: string | LayoutLine[]): { title?: string; authorNames?: string } {
  const lines = typeof layout === 'string' ? readFirstPage(layout) : layout;
  const candidates = lines.filter(line => line.y < 450 && usefulTitle(line.text));
  const largest = candidates.reduce<typeof lines[number] | undefined>((best, line) =>
    !best || line.height > best.height ? line : best, undefined);
  if (!largest) return {};
  const titleLines = lines.filter(line => Math.abs(line.height - largest.height) < 1.5 &&
    Math.abs(line.y - largest.y) < largest.height * 3 && line.text.length > 3 &&
    !/https?:|doi:|arxiv:|@/i.test(line.text));
  const title = titleLines.map(line => line.text).join(' ').slice(0, 500);
  const titleEnd = Math.max(...titleLines.map(line => line.y + line.height));
  const boundary = lines.find(line => line.y > titleEnd && /^(?:abstract|key\s*words|index terms|introduction)\b/i.test(line.text))?.y ?? titleEnd + 180;
  const authorLines = lines.filter(line => line.y > titleEnd && line.y < Math.min(boundary, titleEnd + 180));
  const authors = authorLines.flatMap(line => parseAuthors(line.text));
  return { title, ...(authors.length && { authorNames: [...new Set(authors)].join('; ') }) };
}

const headings = 'abstract|summary|scope|introduction|background|results(?: and discussion)?|findings|key findings|limitations(?: and future work)?|future work|future directions|conclusions?(?: and future work)?|methods?|methodology|materials and methods|discussion|references|bibliography|acknowledg(?:e)?ments|keywords|appendix';

function excerpt(value: string, maximum = 1800) {
  const sentences = clean(value).match(/[^.!?]+[.!?]+(?:[”"']|(?=\s|$))|[^.!?]+$/g) ?? [];
  let result = '';
  for (const sentence of sentences) {
    if ((result + sentence).length > maximum) break;
    result += sentence;
  }
  return result.trim() || clean(value).slice(0, maximum);
}

export function extractSuggestions(text: string, metadata: string, layout: string | LayoutLine[] = ''): PdfSuggestions {
  const suggestions: PdfSuggestions = {};
  const meta = (field: string) => clean(metadata.match(new RegExp(`^${field}:[ \t]*([^\\r\\n]*)`, 'im'))?.[1] ?? '');
  const identity = firstPageIdentity(layout);
  const metadataTitle = meta('Title');
  if (identity.title) suggestions.title = identity.title;
  else if (usefulTitle(metadataTitle)) suggestions.title = metadataTitle.slice(0, 500);
  if (!suggestions.title) {
    const front = text.split(new RegExp(`^[ \t]*(?:${headings})\\b`, 'im'))[0]!.slice(0, 1500);
    const candidate = front.split(/\r?\n/).map(clean).find(line => usefulTitle(line) && line.length < 500 &&
      !/@|university|department|copyright/i.test(line));
    if (candidate) suggestions.title = candidate;
  }
  const authors = identity.authorNames?.split('; ') ?? parseAuthors(meta('Author'));
  const resolvedAuthors = authors.length ? authors : authorsFromText(text, suggestions.title);
  if (resolvedAuthors.length) suggestions.authorNames = resolvedAuthors.join('; ');
  const keywords = extractKeywords(text, metadata);
  if (keywords.length) suggestions.keywordNames = keywords.join(', ');
  const doi = text.slice(0, 12000).match(/\b(10\.\d{4,9}\/[-._;()/:A-Z0-9]+)/i)?.[1];
  if (doi) suggestions.doi = doi.replace(/[.,;]+$/, '').slice(0, 200);

  // Normalize inline abstract headings used by many journal templates.
  text = text.replace(/^(Abstract|ABSTRACT)[ \t]+(?=[A-Z])/gm, '$1\n');
  const matches = [...text.matchAll(new RegExp(`^[ \t]*(?:(?:\\d+(?:\\.\\d+)*\\.?|[IVX]+\\.)[ \t]+)?(${headings})[ \t]*(?:[:.—–-][ \t]*|\\r?$)`, 'gim'))];
  const sections = matches.map((match, index) => ({
    name: match[1]!.toLowerCase(),
    content: clean(text.slice(match.index! + match[0].length, matches[index + 1]?.index ?? text.length)),
  }));
  const section = (pattern: RegExp) => sections.find(entry => pattern.test(entry.name) && entry.content.length > 0)?.content;
  const abstract = section(/^abstract$/);
  if (abstract) suggestions.abstract = abstract.slice(0, 10000);
  const introduction = section(/^(?:introduction|scope|background)$/);
  if (introduction) suggestions.scope = excerpt(introduction);
  const results = section(/^(?:results|findings|key findings)/);
  if (results) suggestions.keyClaims = excerpt(results, 2400);
  const limitations = section(/^limitations/);
  if (limitations) suggestions.limitations = excerpt(limitations);
  const future = section(/^future|future work/);
  if (future) suggestions.futureWork = excerpt(future);

  // Search discussion text for explicit caveats and future work when no dedicated heading exists.
  const body = text.split(/^\s*(?:\d+\.?\s+)?(?:references|bibliography)\s*$/im)[0] ?? text;
  const sentences = clean(body).match(/[^.!?]+[.!?]+(?=\s|$)/g) ?? [];
  if (!suggestions.limitations) {
    const found = sentences.filter(sentence => /\b(?:limitation|limitations|limited by|small sample|cannot generalize)\b/i.test(sentence));
    if (found.length) suggestions.limitations = excerpt(found.join(' '));
  }
  if (!suggestions.futureWork) {
    const found = sentences.filter(sentence => /\b(?:future (?:work|research|studies|directions)|further research|remains to be investigated)\b/i.test(sentence));
    if (found.length) suggestions.futureWork = excerpt(found.join(' '));
  }
  return suggestions;
}

type PdfContents = { text: string; metadata: string; layout: string | LayoutLine[]; pages: number };

async function readWithPoppler(bytes: Buffer): Promise<PdfContents> {
  const directory = await mkdtemp(join(tmpdir(), 'paper-organizer-pdf-'));
  const path = join(directory, 'article.pdf');
  try {
    await writeFile(path, bytes);
    const options = { timeout: 15_000, maxBuffer: 2 * 1024 * 1024 };
    const [{ stdout: text }, { stdout: metadata }, { stdout: layout }] = await Promise.all([
      run('pdftotext', ['-enc', 'UTF-8', path, '-'], options),
      run('pdfinfo', [path], options),
      run('pdftotext', ['-f', '1', '-l', '1', '-bbox-layout', path, '-'], options),
    ]);
    return { text, metadata, layout, pages: Number(metadata.match(/^Pages:[ \t]*(\d+)/m)?.[1] ?? 0) };
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

async function readWithPdfJs(bytes: Buffer): Promise<PdfContents> {
  const worker = new Worker(new URL('./paperPdfDesktop.js', import.meta.url), {
    workerData: Uint8Array.from(bytes),
    resourceLimits: { maxOldGenerationSizeMb: 256 },
  });
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    return await new Promise<PdfContents>((resolve, reject) => {
      timeout = setTimeout(() => reject(new Error('PDF extraction timed out.')), 15_000);
      worker.once('message', resolve);
      worker.once('error', reject);
      worker.once('exit', () => reject(new Error('PDF extraction stopped.')));
    });
  } finally {
    clearTimeout(timeout);
    await worker.terminate();
  }
}

export async function inspectPdf(bytes: Buffer) {
  checkPdf(bytes);
  try {
    const read = process.env.PAPER_ORGANIZER_PDF_BACKEND === 'pdfjs' ? readWithPdfJs : readWithPoppler;
    const { text, metadata, layout, pages } = await read(bytes);
    const suggestions = extractSuggestions(text, metadata, layout);
    const hasText = text.trim().length > 100;
    return {
      suggestions, hasText, pages,
      characters: text.trim().length,
      warnings: [
        ...(!hasText ? ['This PDF has little or no readable text. A text layer or OCR is needed.'] : []),
        ...(!suggestions.title ? ['The paper title could not be identified. Please enter it.'] : []),
        ...(!suggestions.authorNames ? ['Authors could not be identified reliably. Please enter them.'] : []),
        ...(!suggestions.keywordNames ? ['No explicit keywords were found in the paper. You can add them manually.'] : []),
      ],
    };
  } catch {
    throw new AppError(422, 'Could not read this PDF. Check that the file opens and is unencrypted.');
  }
}
