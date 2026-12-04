import { z } from 'zod';
import { idSchema, mapInput } from './schemas.js';

export const paperReference = z.discriminatedUnion('source', [
  z.object({ source: z.literal('LOCAL'), id: idSchema }),
  z.object({ source: z.literal('ZOTERO'), id: z.string().regex(/^[A-Z0-9]{8}$/), userId: z.string().regex(/^\d+$/) }),
]);

export const libraryMapInput = z.object({
  nodes: z.array(mapInput.shape.nodes.element.extend({ paper: paperReference.optional() })).max(500),
  edges: z.array(z.object({
    id: idSchema, sourceNodeId: idSchema, targetNodeId: idSchema,
    edgeType: z.enum(['SMOOTHSTEP', 'STRAIGHT', 'BEZIER']).default('SMOOTHSTEP'),
    label: z.string().trim().max(120).optional(),
  })).max(1000),
}).superRefine(({ nodes, edges }, context) => {
  const ids = new Set(nodes.map(node => node.id));
  if (ids.size !== nodes.length || new Set(edges.map(edge => edge.id)).size !== edges.length) {
    context.addIssue({ code: 'custom', message: 'Nodes and connections must have unique IDs.' });
  }
  if (edges.some(edge => edge.sourceNodeId === edge.targetNodeId || !ids.has(edge.sourceNodeId) || !ids.has(edge.targetNodeId))) {
    context.addIssue({ code: 'custom', message: 'Connections must link two different nodes in this map.' });
  }
});

export type PaperReference = z.infer<typeof paperReference>;
export type LibraryMap = z.infer<typeof libraryMapInput>;
export type MapPaper = { reference: PaperReference; title: string; authors?: string[]; doi?: string | null; addedAt?: string | null };

export function paperReferenceKey(reference: PaperReference) {
  return reference.source === 'ZOTERO' ? `zotero:${reference.userId}:${reference.id}` : `local:${reference.id}`;
}

export const libraryMapTitle = z.string().trim().min(1).max(120);
const zoteroKey = z.string().regex(/^[A-Z0-9]{8}$/);
const zoteroUserId = z.string().regex(/^\d+$/);
const localPlacement = z.object({ fieldId: idSchema });
const zoteroPlacement = z.object({ userId: zoteroUserId, key: zoteroKey });

export const mindMapCollection = z.discriminatedUnion('source', [
  z.object({ source: z.literal('LOCAL'), id: idSchema }),
  z.object({ source: z.literal('ZOTERO'), id: zoteroKey }),
]);
export type MindMapCollection = z.infer<typeof mindMapCollection>;
export const mindMapCollectionKey = ({ source, id }: MindMapCollection) => `${source}:${id}`;

export const namedLibraryMap = z.object({
  id: z.number().int().positive(),
  title: libraryMapTitle,
  graph: libraryMapInput,
  fields: z.array(localPlacement).default([]),
  zoteroCollections: z.array(zoteroPlacement).default([]),
});
export type MindMapListing = Pick<z.infer<typeof namedLibraryMap>, 'id' | 'title'> & { collections: MindMapCollection[] };
