import { z } from 'zod';
import { prisma } from '../db.js';
import { idSchema } from '../../shared/schemas.js';
import type { PaperCatalogRow } from '../../shared/paperCatalog.js';
import { readZoteroSnapshot, zoteroAddedAt, zoteroAuthorNames } from './zotero/snapshot.js';

export const catalogFilters = z.object({
  fieldId: idSchema.optional(),
  zoteroCollection: z.string().regex(/^[A-Z0-9]{8}$/).optional(),
  q: z.string().trim().max(200).optional(),
  author: z.string().max(200).optional(),
  keyword: z.string().max(100).optional(),
  date: z.string().regex(/^\d{4}(?:-\d{2}(?:-\d{2})?)?$/).optional(),
  status: z.enum(['UNREAD', 'READING', 'READ']).optional(),
  priority: z.coerce.number().int().min(0).max(5).optional(),
  sort: z.enum(['title', 'publicationDate', 'createdAt', 'updatedAt']).default('updatedAt'),
  direction: z.enum(['asc', 'desc']).default('desc'),
});

type CatalogEntry = Omit<PaperCatalogRow, 'publicationYear'> & {
  keywords: string[];
  publicationDate: string;
  createdAt: string;
  updatedAt: string;
  priority: number;
};

function comparableDate(date?: string | null) {
  const value = date?.trim() ?? '';
  if (/^\d{4}(?:-\d{2}(?:-\d{2})?)?$/.test(value)) return value;
  if (!/\b\d{4}\b/.test(value)) return '';
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? (value.match(/\b\d{4}\b/)?.[0] ?? '') : new Date(parsed).toISOString().slice(0, 10);
}

export async function paperCatalog(filters: z.infer<typeof catalogFilters>, zoteroUserId?: string) {
  const [articles, snapshot] = await Promise.all([
    prisma.article.findMany({
      where: zoteroUserId ? { OR: [{ source: 'LOCAL' }, { zoteroUserId }] } : { source: 'LOCAL' },
      select: {
        id: true, title: true, readingStatus: true, source: true, zoteroKey: true, doi: true,
        publicationDate: true, publicationDateText: true, publicationYear: true,
        createdAt: true, updatedAt: true, priority: true,
        authors: { orderBy: { displayOrder: 'asc' }, select: { author: { select: { name: true } } } },
        keywords: { select: { keyword: { select: { name: true } } } },
        fields: { select: { fieldId: true } },
      },
    }),
    readZoteroSnapshot(zoteroUserId),
  ]);

  const localRows = articles.map((paper): CatalogEntry => ({
    id: paper.id, title: paper.title, readingStatus: paper.readingStatus,
    source: paper.source === 'ZOTERO' ? 'ZOTERO' : 'LOCAL',
    zoteroKey: paper.zoteroKey ?? undefined,
    zoteroUserId: paper.zoteroKey ? zoteroUserId : undefined,
    doi: paper.doi,
    addedAt: paper.source === 'ZOTERO' ? null : paper.createdAt.toISOString(),
    fieldIds: paper.fields.map(({ fieldId }) => fieldId),
    zoteroCollections: [],
    authors: paper.authors.map(({ author }) => author.name),
    keywords: paper.keywords.map(({ keyword }) => keyword.name),
    publicationDate: paper.publicationDate?.toISOString().slice(0, 10) ||
      comparableDate(paper.publicationDateText) || paper.publicationYear?.toString() || '',
    createdAt: paper.createdAt.toISOString(), updatedAt: paper.updatedAt.toISOString(),
    priority: paper.priority,
  }));
  const linked = new Map(localRows.flatMap(row => row.zoteroKey ? [[row.zoteroKey, row] as const] : []));
  const remoteRows = snapshot ? snapshot.papers.map(({ key, data }): CatalogEntry => {
    // Opening a Zotero workspace must not change the date the paper was added to Zotero.
    const addedAt = zoteroAddedAt(data.dateAdded);
    const workspace = linked.get(key);
    if (workspace) return { ...workspace, addedAt, createdAt: addedAt || '', zoteroCollections: data.collections };
    return {
      id: `zotero:${key}`, zoteroKey: key, source: 'ZOTERO', title: data.title || 'Untitled paper',
      zoteroUserId, doi: data.DOI || null, addedAt,
      readingStatus: 'UNREAD', priority: 0, fieldIds: [],
      authors: zoteroAuthorNames(data.creators),
      keywords: data.tags.map(tag => tag.tag), publicationDate: comparableDate(data.date),
      createdAt: addedAt || '',
      updatedAt: data.dateModified || snapshot.syncedAt.toISOString(),
      zoteroCollections: data.collections,
    };
  }) : [];
  const remoteKeys = new Set(remoteRows.map(row => row.zoteroKey));
  const matches = (values: string[], filter?: string) => !filter ||
    values.some(value => value.toLocaleLowerCase().includes(filter.trim().toLocaleLowerCase()));
  const searchTerms = filters.q?.split(/\s+/).filter(Boolean) ?? [];
  const direction = filters.direction === 'asc' ? 1 : -1;
  return [...localRows.filter(row => !row.zoteroKey || !remoteKeys.has(row.zoteroKey)), ...remoteRows]
    .filter(row => (!filters.fieldId || row.fieldIds.includes(filters.fieldId)) &&
      (!filters.zoteroCollection || row.zoteroCollections.includes(filters.zoteroCollection)) &&
      searchTerms.every(term => matches([row.title, ...row.authors, ...row.keywords], term)) &&
      matches(row.authors, filters.author) && matches(row.keywords, filters.keyword) &&
      (!filters.date || row.publicationDate.startsWith(filters.date)) &&
      (!filters.status || row.readingStatus === filters.status) &&
      (filters.priority === undefined || row.priority === filters.priority))
    .sort((a, b) => direction * a[filters.sort].localeCompare(b[filters.sort]) || a.title.localeCompare(b.title) || a.id.localeCompare(b.id))
    .map(({ id, title, source, readingStatus, zoteroKey, zoteroUserId, fieldIds, zoteroCollections, authors, publicationDate, doi, addedAt }): PaperCatalogRow =>
      ({ id, title, source, readingStatus, zoteroKey, zoteroUserId, fieldIds, zoteroCollections, authors,
        publicationYear: publicationDate.slice(0, 4), doi, addedAt }));
}
