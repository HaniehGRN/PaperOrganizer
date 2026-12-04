import { Router } from 'express';
import { commentInput, idSchema } from '../../../shared/schemas.js';
import { asyncRoute } from '../../async.js';
import { prisma } from '../../db.js';
import { AppError } from '../../errors.js';

export const articleCommentsRouter = Router();
const commentWithNode = { node: { select: { id: true, title: true } } } as const;

articleCommentsRouter.post('/:id/comments', asyncRoute(async (req, res) => {
  const articleId = idSchema.parse(req.params.id);
  const input = commentInput.parse(req.body);
  if (input.parentId) {
    const parent = await prisma.comment.findUnique({ where: { id: input.parentId } });
    if (!parent || parent.articleId !== articleId || parent.parentId) {
      throw new AppError(400, 'Replies can only be added to top-level comments on this paper.');
    }
  }
  if (input.nodeId) {
    const node = await prisma.mindMapNode.findUnique({ where: { id: input.nodeId } });
    if (!node || node.articleId !== articleId) {
      throw new AppError(400, 'The selected mind-map node does not belong to this paper.');
    }
  }
  const comment = await prisma.comment.create({ data: { articleId, ...input }, include: commentWithNode });
  res.status(201).json({ success: true, data: comment });
}));

articleCommentsRouter.patch('/:id/comments/:commentId', asyncRoute(async (req, res) => {
  const articleId = idSchema.parse(req.params.id);
  const commentId = idSchema.parse(req.params.commentId);
  const input = commentInput.pick({ body: true, nodeId: true }).partial().parse(req.body);
  const existing = await prisma.comment.findUnique({ where: { id: commentId } });
  if (!existing || existing.articleId !== articleId) throw new AppError(404, 'Comment not found.');
  const comment = await prisma.comment.update({ where: { id: commentId }, data: input, include: commentWithNode });
  res.json({ success: true, data: comment });
}));

articleCommentsRouter.delete('/:id/comments/:commentId', asyncRoute(async (req, res) => {
  const articleId = idSchema.parse(req.params.id);
  const commentId = idSchema.parse(req.params.commentId);
  const existing = await prisma.comment.findUnique({ where: { id: commentId } });
  if (!existing || existing.articleId !== articleId) throw new AppError(404, 'Comment not found.');
  await prisma.comment.delete({ where: { id: commentId } });
  res.status(204).end();
}));
