import { z } from 'zod';
import { zoteroPaper } from '../../../shared/zotero.js';
import { prisma } from '../../db.js';

const zoteroData = zoteroPaper.shape.data;
// Cached libraries from older releases can have fewer creator and item fields.
const cachedPapers = z.array(z.object({
  key: z.string(),
  data: zoteroData.partial({ itemType: true }).extend({
    creators: z.array(zoteroData.shape.creators.removeDefault().element.partial({ creatorType: true })).default([]),
  }),
}));
export type CachedZoteroPaper = z.infer<typeof cachedPapers>[number];

export async function readZoteroSnapshot(userId?: string) {
  if (!userId) return null;
  const snapshot = await prisma.zoteroLibrary.findUnique({
    where: { userId }, select: { papers: true, syncedAt: true },
  });
  return snapshot && { papers: cachedPapers.parse(JSON.parse(snapshot.papers)), syncedAt: snapshot.syncedAt };
}

export function zoteroAuthorNames(creators: CachedZoteroPaper['data']['creators']) {
  return creators.filter(creator => !creator.creatorType || creator.creatorType === 'author')
    .map(creator => creator.name || [creator.firstName, creator.lastName].filter(Boolean).join(' '))
    .filter(Boolean);
}

export function zoteroAddedAt(date?: string) {
  const timestamp = date ? Date.parse(date) : NaN;
  return Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : null;
}
