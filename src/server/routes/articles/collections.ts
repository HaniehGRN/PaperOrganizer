import { Router } from 'express';
import { z } from 'zod';
import { idSchema } from '../../../shared/schemas.js';
import { asyncRoute } from '../../async.js';
import { prisma } from '../../db.js';
import { AppError } from '../../errors.js';

export const articleCollectionsRouter = Router();

articleCollectionsRouter.patch('/:id/collections', asyncRoute(async (req, res) => {
  const articleId = idSchema.parse(req.params.id);
  const { add, remove } = z.object({ add: z.array(idSchema), remove: z.array(idSchema) }).parse(req.body);
  const additions = [...new Set(add)];
  if (additions.some(id => remove.includes(id))) {
    throw new AppError(400, 'A collection cannot be both added and removed.');
  }
  await prisma.$transaction(async tx => {
    const article = await tx.article.findUnique({ where: { id: articleId }, select: { id: true } });
    if (!article) throw new AppError(404, 'Paper not found.');
    const available = await tx.researchField.count({ where: { id: { in: additions } } });
    if (available !== additions.length) throw new AppError(409, 'A collection was deleted. Reload the library and try again.');
    if (remove.length) await tx.articleField.deleteMany({ where: { articleId, fieldId: { in: remove } } });
    for (const fieldId of additions) {
      await tx.articleField.upsert({
        where: { articleId_fieldId: { articleId, fieldId } },
        create: { articleId, fieldId },
        update: {},
      });
    }
  });
  res.status(204).end();
}));
