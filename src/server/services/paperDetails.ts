import { paperReferenceKey, type PaperReference } from '../../shared/libraryMindMap.js';
import type { PaperDetails } from '../../shared/paperDetails.js';
import { prisma } from '../db.js';
import { readZoteroSnapshot, zoteroAddedAt, zoteroAuthorNames } from './zotero/snapshot.js';

const statusLabels: Record<string, string> = { UNREAD: 'Unread', READING: 'Reading', READ: 'Read' };

export async function paperDetails(references: PaperReference[], zoteroUserId?: string): Promise<PaperDetails[]> {
  const localIds = new Set<string>();
  const zoteroKeys = new Set<string>();
  for (const reference of references) {
    if (reference.source === 'LOCAL') localIds.add(reference.id);
    else if (reference.userId === zoteroUserId) zoteroKeys.add(reference.id);
  }

  const [articles, snapshot, zoteroLibrary] = await Promise.all([
    prisma.article.findMany({
      where: { OR: [
        { source: 'LOCAL', id: { in: [...localIds] } },
        ...(zoteroKeys.size ? [{ source: 'ZOTERO', zoteroUserId, zoteroKey: { in: [...zoteroKeys] } }] : []),
      ] },
      select: {
        id: true, source: true, zoteroKey: true, title: true, doi: true, abstract: true, personalSummary: true,
        scope: true, keyClaims: true, limitations: true, futureWork: true, interestingToMe: true, generalNotes: true,
        publicationDate: true, publicationDateText: true, publicationYear: true, createdAt: true,
        recordType: true, externalUrl: true, readingStatus: true, priority: true,
        authors: { orderBy: { displayOrder: 'asc' }, select: { author: { select: { name: true } } } },
        keywords: { select: { keyword: { select: { name: true } } } },
        fields: { select: { field: { select: { name: true } } } },
        customFields: { orderBy: { displayOrder: 'asc' }, select: { name: true, content: true } },
      },
    }),
    zoteroKeys.size ? readZoteroSnapshot(zoteroUserId) : null,
    zoteroKeys.size && zoteroUserId
      ? prisma.zoteroLibrary.findUnique({ where: { userId: zoteroUserId }, select: { collections: true } }) : null,
  ]);
  const remote = new Map(snapshot?.papers.map(paper => [paper.key, paper.data]));
  const collectionNames = new Map<string, string>((JSON.parse(zoteroLibrary?.collections ?? '[]') as {
    key: string; data: { name: string };
  }[]).map(({ key, data }) => [key, data.name]));
  const rows = new Map<string, PaperDetails>();

  for (const key of zoteroKeys) {
    const paper = remote.get(key);
    if (!paper || !zoteroUserId) continue;
    const reference = { source: 'ZOTERO', id: key, userId: zoteroUserId } as const;
    rows.set(paperReferenceKey(reference), { reference, customFields: [], values: {
      source: 'Zotero', title: paper.title || 'Untitled paper', authors: zoteroAuthorNames(paper.creators),
      doi: paper.DOI, abstract: paper.abstractNote, addedAt: zoteroAddedAt(paper.dateAdded) ?? undefined,
      publicationDate: paper.date, recordType: paper.itemType?.replace(/([a-z])([A-Z])/g, '$1 $2'),
      keywords: paper.tags.map(tag => tag.tag), readingStatus: 'Unread', priority: '0',
      collections: paper.collections.flatMap(id => collectionNames.get(id) ?? []),
      externalUrl: `https://www.zotero.org/users/${zoteroUserId}/items/${key}`,
    } });
  }

  for (const paper of articles) {
    const reference: PaperReference = paper.zoteroKey && zoteroUserId
      ? { source: 'ZOTERO', id: paper.zoteroKey, userId: zoteroUserId } : { source: 'LOCAL', id: paper.id };
    const key = paperReferenceKey(reference);
    const original = rows.get(key)?.values;
    rows.set(key, { reference, customFields: paper.customFields, values: {
      source: reference.source === 'ZOTERO' ? 'Zotero' : 'Local', title: paper.title, doi: paper.doi ?? undefined,
      authors: paper.authors.map(({ author }) => author.name), keywords: paper.keywords.map(({ keyword }) => keyword.name),
      collections: [...new Set([...(original?.collections ?? []), ...paper.fields.map(({ field }) => field.name)])],
      addedAt: reference.source === 'ZOTERO' ? original?.addedAt : paper.createdAt.toISOString(),
      publicationDate: paper.publicationDateText || paper.publicationDate?.toISOString().slice(0, 10) || paper.publicationYear?.toString(),
      recordType: paper.recordType ?? undefined, externalUrl: paper.externalUrl ?? undefined,
      readingStatus: statusLabels[paper.readingStatus] ?? paper.readingStatus, priority: String(paper.priority),
      summary: paper.personalSummary ?? undefined, abstract: paper.abstract ?? undefined, scope: paper.scope ?? undefined,
      keyClaims: paper.keyClaims ?? undefined, limitations: paper.limitations ?? undefined, futureWork: paper.futureWork ?? undefined,
      interestingToMe: paper.interestingToMe ?? undefined, generalNotes: paper.generalNotes ?? undefined,
    } });
  }

  return references.flatMap(reference => rows.get(paperReferenceKey(reference)) ?? []);
}
