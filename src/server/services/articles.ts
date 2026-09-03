import type { Prisma } from '@prisma/client';
import { prisma } from '../db.js';
import type { ArticleInput } from '../../shared/schemas.js';

export const articleInclude = {
  fields: { include: { field: true } },
  authors: { orderBy: { displayOrder: 'asc' as const }, include: { author: true } },
  keywords: { include: { keyword: true } },
  customFields: { orderBy: { displayOrder: 'asc' as const } },
  _count: { select: { comments: true, nodes: true } },
};

function scalar(input: ArticleInput) {
  const { fieldIds, authors, keywords, customFields, publicationDate, externalUrl, summary, ...rest } = input;
  void fieldIds; void authors; void keywords; void customFields;
  return { ...rest, personalSummary: summary?.trim()||null, publicationDate: publicationDate ? new Date(publicationDate) : null, externalUrl: externalUrl || null, doi: rest.doi || null, recordType: rest.recordType || null };
}

async function resolveAuthor(tx: Prisma.TransactionClient, entry: ArticleInput['authors'][number]) {
  if (entry.id) return tx.author.findUniqueOrThrow({ where: { id: entry.id } });
  return tx.author.upsert({ where: { name: entry.name }, update: {}, create: { name: entry.name } });
}
async function resolveKeyword(tx: Prisma.TransactionClient, entry: ArticleInput['keywords'][number]) {
  if (entry.id) return tx.keyword.findUniqueOrThrow({ where: { id: entry.id } });
  return tx.keyword.upsert({ where: { name: entry.name }, update: {}, create: { name: entry.name } });
}
async function attachRelations(tx: Prisma.TransactionClient, articleId: string, input: ArticleInput) {
  for (const fieldId of [...new Set(input.fieldIds)]) await tx.articleField.create({ data: { articleId, fieldId } });
  for (const [displayOrder, entry] of input.authors.entries()) { const author = await resolveAuthor(tx, entry); await tx.articleAuthor.create({ data: { articleId, authorId: author.id, displayOrder } }); }
  for (const entry of input.keywords) { const keyword = await resolveKeyword(tx, entry); await tx.articleKeyword.create({ data: { articleId, keywordId: keyword.id } }); }
  for (const [displayOrder, entry] of input.customFields.entries()) await tx.articleCustomField.create({ data: { id: entry.id, articleId, name: entry.name.trim(), content: entry.content?.trim() || null, displayOrder } });
}
export async function createArticle(input: ArticleInput) {
  return prisma.$transaction(async (tx) => { const article = await tx.article.create({ data: scalar(input) }); await attachRelations(tx, article.id, input); return tx.article.findUniqueOrThrow({ where: { id: article.id }, include: articleInclude }); });
}
export async function updateArticle(id: string, input: ArticleInput) {
  return prisma.$transaction(async (tx) => {
    await tx.article.update({ where: { id }, data: scalar(input) });
    await tx.articleField.deleteMany({ where: { articleId: id } }); await tx.articleAuthor.deleteMany({ where: { articleId: id } }); await tx.articleKeyword.deleteMany({ where: { articleId: id } }); await tx.articleCustomField.deleteMany({ where: { articleId: id } });
    await attachRelations(tx, id, input);
    return tx.article.findUniqueOrThrow({ where: { id }, include: articleInclude });
  });
}
