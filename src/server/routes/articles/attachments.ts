import { Router, raw } from 'express';
import { z } from 'zod';
import { PDF_LIMIT } from '../../../shared/paperPdf.js';
import { idSchema } from '../../../shared/schemas.js';
import { asyncRoute } from '../../async.js';
import { prisma } from '../../db.js';
import { AppError } from '../../errors.js';
import { checkPdf, inspectPdf } from '../../services/paperPdf.js';

export const articleAttachmentsRouter = Router();

export function parseAttachment(value: unknown) {
  const attachment = z.object({
    name: z.string().trim().min(1).max(255),
    base64: z.string().min(1).max(Math.ceil(PDF_LIMIT / 3) * 4).regex(/^[A-Za-z0-9+/]+={0,2}$/),
  }).optional().parse(value);
  const pdf = attachment ? { name: attachment.name, content: Buffer.from(attachment.base64, 'base64') } : undefined;
  if (pdf) checkPdf(pdf.content);
  return pdf;
}

articleAttachmentsRouter.post('/pdf-preview', raw({ type: 'application/pdf', limit: PDF_LIMIT }), asyncRoute(async (req, res) => {
  if (!Buffer.isBuffer(req.body)) throw new AppError(400, 'Choose a PDF file.');
  res.json({ success: true, data: await inspectPdf(req.body) });
}));

articleAttachmentsRouter.get('/:id/pdf', asyncRoute(async (req, res) => {
  const pdf = await prisma.articlePdf.findUnique({ where: { articleId: idSchema.parse(req.params.id) } });
  if (!pdf) throw new AppError(404, 'No PDF is attached to this paper.');
  res.attachment(pdf.name).type('application/pdf').set('X-Content-Type-Options', 'nosniff').send(Buffer.from(pdf.content));
}));

articleAttachmentsRouter.post('/:id/enrich', asyncRoute(async (req, res) => {
  const id = idSchema.parse(req.params.id);
  const article = await prisma.article.findUniqueOrThrow({ where: { id }, include: { pdf: true } });
  let suggestions: Record<string, string | undefined> = {};
  if (article.pdf) {
    if (article.pdf.analysis) suggestions = JSON.parse(article.pdf.analysis);
    else {
      const result = await inspectPdf(Buffer.from(article.pdf.content));
      suggestions = result.suggestions;
      await prisma.articlePdf.updateMany({
        where: { articleId: id, content: article.pdf.content }, data: { analysis: JSON.stringify(suggestions) },
      });
    }
  }
  const mapping = { abstract: 'abstract', scope: 'scope', keyClaims: 'keyClaims', limitations: 'limitations', futureWork: 'futureWork' } as const;
  let filled = 0;
  await prisma.$transaction(async tx => {
    if (article.pdf && !await tx.articlePdf.findFirst({ where: { articleId:id, content:article.pdf.content } })) return;
    if (suggestions.authorNames && !await tx.articleAuthor.count({ where:{articleId:id} })) {
      const names = [...new Set(suggestions.authorNames.split(';').map(name=>name.trim()).filter(Boolean))];
      if (names.length) filled++;
      for (const [displayOrder,name] of names.entries()) {
        const author = await tx.author.upsert({where:{name},create:{name},update:{}});
        await tx.articleAuthor.create({data:{articleId:id,authorId:author.id,displayOrder}});
      }
    }
    if (suggestions.keywordNames && !await tx.articleKeyword.count({ where:{articleId:id} })) {
      filled++;
      for (const name of new Set(suggestions.keywordNames.split(',').map(name=>name.trim()).filter(Boolean))) {
        const keyword = await tx.keyword.upsert({where:{name},create:{name},update:{}});
        await tx.articleKeyword.create({data:{articleId:id,keywordId:keyword.id}});
      }
    }
    for (const [key, column] of Object.entries(mapping)) {
      const value = suggestions[key];
      if (!value?.trim() || JSON.parse(article.manualSections).includes(key)) continue;
      const result = await tx.article.updateMany({ where: { id, OR: [{ [column]: null }, { [column]: '' }] }, data: { [column]: value } });
      filled += result.count;
    }
  });
  res.json({ success: true, data: { filled, hasPdf: Boolean(article.pdf) } });
}));
