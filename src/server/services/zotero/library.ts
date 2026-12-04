import { zoteroCollection, zoteroPaper, type ZoteroPaper, type ZoteroLibraryView } from '../../../shared/zotero.js';
import { articleInput } from '../../../shared/schemas.js';
import { createArticle, refreshZoteroArticle } from '../articles.js';
import { prisma } from '../../db.js';
import { AppError } from '../../errors.js';
import { zoteroCredentials, withZoteroOperation } from './account.js';
import { downloadPages, type ZoteroAccount } from './api.js';
import { oauthConfig } from './oauth.js';

const excludedTypes = new Set(['attachment', 'note', 'annotation']);

function articleFromZotero({ key, data }: ZoteroPaper, userId: string) {
  const authors = data.creators.filter(creator => creator.creatorType === 'author')
    .map(creator => creator.name || [creator.firstName, creator.lastName].filter(Boolean).join(' ')).filter(Boolean);
  return articleInput.parse({
    title: data.title || 'Untitled', publicationDateText: data.date,
    recordType: data.itemType.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/\b\w/g, char => char.toUpperCase()),
    doi: data.DOI,
    externalUrl: `https://www.zotero.org/users/${userId}/items/${key}`,
    abstract: data.abstractNote,
    authors: [...new Set(authors)].map(name => ({ name })),
    keywords: [...new Set(data.tags.map(tag => tag.tag).filter(Boolean))].map(name => ({ name })),
  });
}

export async function readZoteroLibrary(account: ZoteroAccount | null, includePapers: boolean): Promise<ZoteroLibraryView> {
  const library = account ? await prisma.zoteroLibrary.findUnique({
    where: { userId: account.userId },
    select: { syncedAt: true, collections: true, papers: includePapers },
  }) : null;
  return {
    configured: Boolean(account), oauthAvailable: Boolean(oauthConfig()), userId: account?.userId ?? null,
    syncedAt: library?.syncedAt.toISOString() ?? null,
    papers: includePapers && library ? JSON.parse(library.papers) : [],
    collections: library ? JSON.parse(library.collections) : [],
  };
}

export async function readZoteroPaper(account: ZoteroAccount, key: string) {
  const library = await prisma.zoteroLibrary.findUnique({ where: { userId: account.userId }, select: { papers: true } });
  const papers: ZoteroPaper[] = library ? JSON.parse(library.papers) : [];
  return papers.find(entry => entry.key === key);
}

export async function openZoteroPaper(account: ZoteroAccount, key: string) {
  const where = { zoteroUserId_zoteroKey: { zoteroUserId: account.userId, zoteroKey: key } };
  const existing = await prisma.article.findUnique({ where, select: { id: true } });
  if (existing) return existing.id;

  const paper = await readZoteroPaper(account, key);
  if (!paper) throw new AppError(404, 'Paper not found. Sync Zotero first.');
  const input = articleFromZotero(paper, account.userId);
  try {
    const article = await createArticle(input, undefined, {
      source: 'ZOTERO', zoteroUserId: account.userId, zoteroKey: key, zoteroBaseline: JSON.stringify(input),
    });
    return article.id;
  } catch (error) {
    // Two windows may open the same item before either has created it.
    const concurrent = await prisma.article.findUnique({ where, select: { id: true } });
    if (!concurrent) throw error;
    return concurrent.id;
  }
}

export function syncZoteroLibrary() {
  return withZoteroOperation(async (): Promise<ZoteroLibraryView> => {
    const account = await zoteroCredentials();
    if (!account) throw new AppError(400, 'Connect Zotero first.');
    const [items, collections] = await Promise.all([
      downloadPages(account, 'items/top', zoteroPaper),
      downloadPages(account, 'collections', zoteroCollection),
    ]);
    if (items.version !== collections.version) {
      throw new AppError(409, 'The Zotero library changed during sync. Try syncing again.');
    }
    const papers = items.records.filter(({ data }) => !excludedTypes.has(data.itemType));
    const byKey = new Map(papers.map(paper => [paper.key, paper]));
    const linked = await prisma.article.findMany({
      where: { zoteroUserId: account.userId }, select: { id: true, zoteroKey: true },
    });
    for (const record of linked) {
      const paper = record.zoteroKey ? byKey.get(record.zoteroKey) : undefined;
      if (paper) await refreshZoteroArticle(record.id, articleFromZotero(paper, account.userId));
    }
    const syncedAt = new Date();
    const snapshot = { papers: JSON.stringify(papers), collections: JSON.stringify(collections.records), syncedAt };
    await prisma.zoteroLibrary.upsert({
      where: { userId: account.userId },
      create: { userId: account.userId, ...snapshot }, update: snapshot,
    });
    return {
      configured: true, oauthAvailable: Boolean(oauthConfig()), userId: account.userId,
      syncedAt: syncedAt.toISOString(), papers, collections: collections.records,
    };
  });
}
