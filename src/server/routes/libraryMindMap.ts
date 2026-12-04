import { z } from 'zod';
import { Router } from 'express';
import type { Prisma } from '@prisma/client';
import { libraryMapInput, libraryMapTitle, mindMapCollection, mindMapCollectionKey, type MapPaper, type MindMapCollection, type MindMapListing } from '../../shared/libraryMindMap.js';
import { catalogPaperReference } from '../../shared/paperCatalog.js';
import { asyncRoute } from '../async.js';
import { prisma } from '../db.js';
import { AppError } from '../errors.js';
import { sanitizeRichText } from '../richText.js';
import { catalogFilters, paperCatalog } from '../services/paperCatalog.js';
import { zoteroCredentials } from '../services/zotero/account.js';

export const libraryMindMapRouter = Router();

const mapId = z.coerce.number().int().positive();
const nameInput = z.object({ title: libraryMapTitle });
const placementInput = z.array(mindMapCollection);

function listingSelect(userId?: string) {
  return {
    id: true, title: true, fields: { select: { fieldId: true } },
    zoteroCollections: { where: { userId: userId ?? '' }, select: { key: true } },
  } as const;
}

function listing({ id, title, fields, zoteroCollections }: Prisma.LibraryMindMapGetPayload<{ select: ReturnType<typeof listingSelect> }>): MindMapListing {
  return {
    id, title, collections: [
      ...fields.map(({ fieldId }) => ({ source: 'LOCAL' as const, id: fieldId })),
      ...zoteroCollections.map(({ key }) => ({ source: 'ZOTERO' as const, id: key })),
    ],
  };
}

async function validatePlacements(tx: Prisma.TransactionClient, placements: MindMapCollection[], userId?: string) {
  const fieldIds = [...new Set(placements.filter(({ source }) => source === 'LOCAL').map(({ id }) => id))];
  if (fieldIds.length && await tx.researchField.count({ where: { id: { in: fieldIds } } }) !== fieldIds.length) {
    throw new AppError(409, 'A selected local collection is no longer available.');
  }
  const keys = [...new Set(placements.filter(({ source }) => source === 'ZOTERO').map(({ id }) => id))];
  if (!keys.length) return { fieldIds, zoteroCollections: [] };
  if (!userId) throw new AppError(409, 'Connect Zotero to use its collections.');
  const snapshot = await tx.zoteroLibrary.findUnique({ where: { userId }, select: { collections: true } });
  const collections: { key: string }[] = snapshot ? JSON.parse(snapshot.collections) : [];
  const available = new Set(collections.map(({ key }) => key));
  if (keys.some(key => !available.has(key))) throw new AppError(409, 'A selected Zotero collection is no longer available.');
  return { fieldIds, zoteroCollections: keys.map(key => ({ userId, key })) };
}

libraryMindMapRouter.get('/', asyncRoute(async (_req, res) => {
  const account = await zoteroCredentials();
  const maps = await prisma.libraryMindMap.findMany({
    select: listingSelect(account?.userId), orderBy: { id: 'desc' },
  });
  res.set('Cache-Control', 'no-store').json({ success: true, data: maps.map(listing) });
}));

libraryMindMapRouter.post('/', asyncRoute(async (req, res) => {
  const { title, collections } = nameInput.extend({ collections: placementInput.default([]) }).parse(req.body);
  const account = await zoteroCredentials();
  const map = await prisma.$transaction(async tx => {
    const { fieldIds, zoteroCollections } = await validatePlacements(tx, collections, account?.userId);
    return tx.libraryMindMap.create({
      data: {
        title, graph: JSON.stringify({ nodes: [], edges: [] }),
        fields: { create: fieldIds.map(fieldId => ({ fieldId })) },
        zoteroCollections: { create: zoteroCollections },
      },
      select: listingSelect(account?.userId),
    });
  });
  res.status(201).json({ success: true, data: listing(map) });
}));

libraryMindMapRouter.patch('/:id/collections', asyncRoute(async (req, res) => {
  const id = mapId.parse(req.params.id);
  const { add, remove } = z.object({ add: placementInput, remove: placementInput }).parse(req.body);
  const removed = new Set(remove.map(mindMapCollectionKey));
  if (add.some(collection => removed.has(mindMapCollectionKey(collection)))) {
    throw new AppError(400, 'A collection cannot be both added and removed.');
  }
  const account = await zoteroCredentials();
  const map = await prisma.$transaction(async tx => {
    const { fieldIds, zoteroCollections } = await validatePlacements(tx, add, account?.userId);
    return tx.libraryMindMap.update({
      where: { id },
      data: {
        fields: {
          deleteMany: { fieldId: { in: remove.filter(collection => collection.source === 'LOCAL').map(collection => collection.id) } },
          upsert: fieldIds.map(fieldId => ({
            where: { mapId_fieldId: { mapId: id, fieldId } }, create: { fieldId }, update: {},
          })),
        },
        zoteroCollections: {
          deleteMany: { userId: account?.userId ?? '', key: { in: remove.filter(collection => collection.source === 'ZOTERO').map(collection => collection.id) } },
          upsert: zoteroCollections.map(collection => ({
            where: { mapId_userId_key: { mapId: id, ...collection } }, create: collection, update: {},
          })),
        },
      },
      select: listingSelect(account?.userId),
    });
  });
  res.json({ success: true, data: listing(map) });
}));

libraryMindMapRouter.get('/:id', asyncRoute(async (req, res) => {
  const id = mapId.parse(req.params.id);
  const account = await zoteroCredentials();
  const [record, articles] = await Promise.all([
    prisma.libraryMindMap.findUniqueOrThrow({ where: { id }, select: { ...listingSelect(account?.userId), graph: true } }),
    paperCatalog(catalogFilters.parse({ sort: 'title', direction: 'asc' }), account?.userId),
  ]);
  const papers = articles.flatMap((paper): MapPaper[] => {
    const reference = catalogPaperReference(paper);
    return reference ? [{ reference, title: paper.title, authors: paper.authors, doi: paper.doi, addedAt: paper.addedAt }] : [];
  });
  const graph = libraryMapInput.parse(JSON.parse(record.graph));
  res.set('Cache-Control', 'no-store').json({ success: true, data: { ...listing(record), graph, papers } });
}));

libraryMindMapRouter.put('/:id', asyncRoute(async (req, res) => {
  const id = mapId.parse(req.params.id);
  const graph = libraryMapInput.parse(req.body);
  const nodes = graph.nodes.map(node => ({ ...node, content: sanitizeRichText(node.content) }));
  const record = JSON.stringify({ nodes, edges: graph.edges });
  await prisma.libraryMindMap.update({ where: { id }, data: { graph: record } });
  res.status(204).end();
}));

libraryMindMapRouter.patch('/:id', asyncRoute(async (req, res) => {
  const id = mapId.parse(req.params.id);
  const { title } = nameInput.parse(req.body);
  const account = await zoteroCredentials();
  const map = await prisma.libraryMindMap.update({ where: { id }, data: { title }, select: listingSelect(account?.userId) });
  res.json({ success: true, data: listing(map) });
}));
