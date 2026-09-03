import { Router } from 'express';
import { z } from 'zod';
import { asyncRoute } from '../async.js';
import { prisma } from '../db.js';
import { AppError } from '../errors.js';
import { articleInput, commentInput, edgeInput, idSchema, mapInput, nodeInput } from '../../shared/schemas.js';
import { articleInclude, createArticle, updateArticle } from '../services/articles.js';
import { sanitizeRichText } from '../richText.js';

export const articlesRouter = Router();
const publicArticle=(article:any)=>{const {shortTitle,venue,personalSummary,...publicData}=article;void shortTitle;void venue;return {...publicData,summary:personalSummary??null}};
articlesRouter.get('/', asyncRoute(async (req, res) => {
  const q = z.object({ fieldId: idSchema.optional(), author: z.string().max(200).optional(), keyword: z.string().max(100).optional(), date: z.string().regex(/^\d{4}(?:-\d{2}(?:-\d{2})?)?$/).optional(), year: z.coerce.number().int().optional(), status: z.enum(['UNREAD','READING','READ']).optional(), priority: z.coerce.number().int().min(0).max(5).optional(), sort: z.enum(['title','publicationDate','createdAt','updatedAt']).default('updatedAt'), direction: z.enum(['asc','desc']).default('desc') }).parse(req.query);
  const requestedYear=q.date?.length===4?Number(q.date):q.year;
  const dateFilter=q.date&&q.date.length>4?{publicationDate:{gte:new Date(`${q.date}T00:00:00.000Z`),lt:new Date(`${q.date}T23:59:59.999Z`)}}:requestedYear?{OR:[{publicationDate:{gte:new Date(`${requestedYear}-01-01T00:00:00.000Z`),lt:new Date(`${requestedYear+1}-01-01T00:00:00.000Z`)}},{publicationYear:requestedYear}]}:{};
  const where = { ...(q.fieldId ? { fields: { some: { fieldId: q.fieldId } } } : {}), ...(q.author ? { authors: { some: { author: { name: { contains: q.author } } } } } : {}), ...(q.keyword ? { keywords: { some: { keyword: { name: { contains: q.keyword } } } } } : {}), ...dateFilter, ...(q.status ? { readingStatus: q.status } : {}), ...(q.priority !== undefined ? { priority: q.priority } : {}) };
  const articles = await prisma.article.findMany({ where, orderBy: { [q.sort]: q.direction }, include: articleInclude });
  res.json({ success: true, data: articles.map(publicArticle) });
}));
articlesRouter.post('/', asyncRoute(async (req, res) => res.status(201).json({ success: true, data: publicArticle(await createArticle(articleInput.parse(req.body))) })));
articlesRouter.get('/:id', asyncRoute(async (req, res) => {
  const article = await prisma.article.findUnique({ where: { id: idSchema.parse(req.params.id) }, include: { ...articleInclude, nodes: true, edges: true, comments: { orderBy: { createdAt: 'asc' }, include: { node: { select: { id: true, title: true } } } } } });
  if (!article) throw new AppError(404, 'Paper not found.'); res.json({ success: true, data: publicArticle(article) });
}));
articlesRouter.put('/:id', asyncRoute(async (req, res) => res.json({ success: true, data: publicArticle(await updateArticle(idSchema.parse(req.params.id), articleInput.parse(req.body))) })));
articlesRouter.delete('/:id', asyncRoute(async (req, res) => { await prisma.article.delete({ where: { id: idSchema.parse(req.params.id) } }); res.status(204).end(); }));

articlesRouter.post('/:id/comments', asyncRoute(async (req, res) => {
  const articleId = idSchema.parse(req.params.id), input = commentInput.parse(req.body);
  if (input.parentId) { const p = await prisma.comment.findUnique({ where: { id: input.parentId } }); if (!p || p.articleId !== articleId || p.parentId) throw new AppError(400, 'Replies can only be added to top-level comments on this paper.'); }
  if (input.nodeId) { const n = await prisma.mindMapNode.findUnique({ where: { id: input.nodeId } }); if (!n || n.articleId !== articleId) throw new AppError(400, 'The selected mind-map node does not belong to this paper.'); }
  const comment = await prisma.comment.create({ data: { articleId, ...input }, include: { node: { select: { id: true, title: true } } } }); res.status(201).json({ success: true, data: comment });
}));
articlesRouter.patch('/:id/comments/:commentId', asyncRoute(async (req, res) => {
  const articleId = idSchema.parse(req.params.id), commentId = idSchema.parse(req.params.commentId), input = commentInput.pick({ body: true, nodeId: true }).partial().parse(req.body);
  const existing = await prisma.comment.findUnique({ where: { id: commentId } }); if (!existing || existing.articleId !== articleId) throw new AppError(404, 'Comment not found.');
  const comment = await prisma.comment.update({ where: { id: commentId }, data: input, include: { node: { select: { id: true, title: true } } } }); res.json({ success: true, data: comment });
}));
articlesRouter.delete('/:id/comments/:commentId', asyncRoute(async (req, res) => {
  const articleId = idSchema.parse(req.params.id), commentId = idSchema.parse(req.params.commentId); const existing = await prisma.comment.findUnique({ where: { id: commentId } }); if (!existing || existing.articleId !== articleId) throw new AppError(404, 'Comment not found.');
  await prisma.comment.delete({ where: { id: commentId } }); res.status(204).end();
}));

articlesRouter.put('/:id/mind-map', asyncRoute(async (req, res) => {
  const articleId = idSchema.parse(req.params.id), input = mapInput.parse(req.body), ids = new Set(input.nodes.map((n) => n.id));
  if (input.edges.some((e) => !ids.has(e.sourceNodeId) || !ids.has(e.targetNodeId))) throw new AppError(400, 'Every edge must reference nodes included in the mind map.');
  await prisma.$transaction(async (tx) => {
    await tx.comment.updateMany({ where: { articleId, nodeId: { notIn: [...ids] } }, data: { nodeId: null } });
    await tx.mindMapEdge.deleteMany({ where: { articleId } }); await tx.mindMapNode.deleteMany({ where: { articleId } });
    for (const node of input.nodes) { const parsed=nodeInput.parse(node); await tx.mindMapNode.create({ data: { articleId, ...parsed, content:sanitizeRichText(parsed.content) } }); }
    for (const edge of input.edges) await tx.mindMapEdge.create({ data: { articleId, ...edgeInput.parse(edge) } });
  });
  res.json({ success: true, data: input });
}));
