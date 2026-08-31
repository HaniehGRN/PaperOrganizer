import { Router } from 'express';
import { z } from 'zod';
import { asyncRoute } from '../async.js';
import { prisma } from '../db.js';
import { createField, deleteField, reorderFields, updateField } from '../services/fields.js';
import { fieldInput, idSchema } from '../../shared/schemas.js';

export const fieldsRouter = Router();
fieldsRouter.get('/', asyncRoute(async (_req, res) => {
  const fields = await prisma.researchField.findMany({ orderBy: [{ parentId: 'asc' }, { displayOrder: 'asc' }, { name: 'asc' }], include: { _count: { select: { articles: true, children: true } } } });
  res.json({ success: true, data: fields });
}));
fieldsRouter.post('/', asyncRoute(async (req, res) => res.status(201).json({ success: true, data: await createField(fieldInput.parse(req.body)) })));
fieldsRouter.patch('/:id', asyncRoute(async (req, res) => {
  const id = idSchema.parse(req.params.id); const input = fieldInput.partial().parse(req.body);
  res.json({ success: true, data: await updateField(id, input) });
}));
fieldsRouter.post('/reorder', asyncRoute(async (req, res) => {
  const input = z.object({ parentId: idSchema.nullable(), ids: z.array(idSchema) }).parse(req.body);
  await reorderFields(input.parentId, input.ids); res.json({ success: true, data: null });
}));
fieldsRouter.delete('/:id', asyncRoute(async (req, res) => { const strategy=z.enum(['move','branch']).optional().parse(req.query.strategy);await deleteField(idSchema.parse(req.params.id), req.query.force === 'true',strategy); res.status(204).end(); }));
