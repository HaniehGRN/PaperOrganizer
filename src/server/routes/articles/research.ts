import { Router } from 'express';
import { z } from 'zod';
import { edgeInput, idSchema, mapInput, nodeInput } from '../../../shared/schemas.js';
import { asyncRoute } from '../../async.js';
import { prisma } from '../../db.js';
import { AppError } from '../../errors.js';
import { sanitizeRichText } from '../../richText.js';

export const articleResearchRouter = Router();

articleResearchRouter.put('/:id/mind-map', asyncRoute(async (req, res) => {
  const articleId = idSchema.parse(req.params.id);
  const input = mapInput.parse(req.body);
  const nodeIds = new Set(input.nodes.map(node => node.id));
  if (input.edges.some(edge => !nodeIds.has(edge.sourceNodeId) || !nodeIds.has(edge.targetNodeId))) {
    throw new AppError(400, 'Every edge must reference nodes included in the mind map.');
  }
  await prisma.$transaction(async (tx) => {
    // Keep comments when their linked nodes are removed.
    await tx.comment.updateMany({ where: { articleId, nodeId: { notIn: [...nodeIds] } }, data: { nodeId: null } });
    await tx.mindMapEdge.deleteMany({ where: { articleId } });
    await tx.mindMapNode.deleteMany({ where: { articleId } });
    for (const node of input.nodes) {
      const parsed = nodeInput.parse(node);
      await tx.mindMapNode.create({ data: { articleId, ...parsed, content: sanitizeRichText(parsed.content) } });
    }
    for (const edge of input.edges) {
      await tx.mindMapEdge.create({ data: { articleId, ...edgeInput.parse(edge) } });
    }
  });
  res.json({ success: true, data: input });
}));

const sectionPatch = z.object({
  abstract: z.string().max(50000), scope: z.string().max(50000),
  keyClaims: z.string().max(50000), limitations: z.string().max(50000), futureWork: z.string().max(50000),
  interestingToMe: z.string().max(50000), generalNotes: z.string().max(50000),
}).partial().strict();
articleResearchRouter.patch('/:id/sections', asyncRoute(async (req, res) => {
  const sections = sectionPatch.parse(req.body);
  const id = idSchema.parse(req.params.id);
  await prisma.$transaction(async tx => {
    const article = await tx.article.findUniqueOrThrow({ where: { id } });
    const manual = new Set<string>(JSON.parse(article.manualSections));
    for (const key of Object.keys(req.body)) manual.add(key);
    await tx.article.update({ where: { id }, data: {
      ...sections, manualSections: JSON.stringify([...manual]),
    } });
  });
  res.status(204).end();
}));
