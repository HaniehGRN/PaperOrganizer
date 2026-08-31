import { prisma } from '../db.js';
import { AppError } from '../errors.js';
import type { FieldInput } from '../../shared/schemas.js';

export async function assertValidParent(id: string, parentId: string | null | undefined) {
  if (!parentId) return;
  if (id === parentId) throw new AppError(409, 'A field cannot be moved under itself.', 'HIERARCHY_CYCLE');
  let cursor: string | null = parentId;
  while (cursor) {
    if (cursor === id) throw new AppError(409, 'A field cannot be moved under one of its descendants.', 'HIERARCHY_CYCLE');
    const parent: { parentId: string | null } | null = await prisma.researchField.findUnique({ where: { id: cursor }, select: { parentId: true } });
    if (!parent) throw new AppError(404, 'The selected parent field was not found.');
    cursor = parent.parentId;
  }
}

export async function createField(input: FieldInput) {
  if (input.parentId) await assertValidParent('', input.parentId);
  const siblings=await prisma.researchField.findMany({where:{parentId:input.parentId??null},select:{name:true}});if(siblings.some(field=>field.name.toLocaleLowerCase()===input.name.trim().toLocaleLowerCase()))throw new AppError(409,'A category with this name already exists at the selected level.','DUPLICATE_FIELD');
  const order = input.displayOrder ?? await prisma.researchField.count({ where: { parentId: input.parentId ?? null } });
  return prisma.researchField.create({ data: { ...input, parentId: input.parentId ?? null, displayOrder: order } });
}

export async function updateField(id: string, input: Partial<FieldInput>) {
  if ('parentId' in input) await assertValidParent(id, input.parentId);
  if(input.name){const current=await prisma.researchField.findUniqueOrThrow({where:{id},select:{parentId:true}});const parentId='parentId' in input?input.parentId??null:current.parentId;const siblings=await prisma.researchField.findMany({where:{parentId,id:{not:id}},select:{name:true}});if(siblings.some(field=>field.name.toLocaleLowerCase()===input.name!.trim().toLocaleLowerCase()))throw new AppError(409,'A category with this name already exists at the selected level.','DUPLICATE_FIELD')}
  return prisma.researchField.update({ where: { id }, data: input });
}

export async function reorderFields(parentId: string | null, ids: string[]) {
  const siblings = await prisma.researchField.findMany({ where: { parentId }, select: { id: true } });
  if (siblings.length !== ids.length || new Set(ids).size !== ids.length || ids.some((id) => !siblings.some((s) => s.id === id))) {
    throw new AppError(400, 'The reorder list must contain every sibling exactly once.');
  }
  await prisma.$transaction(ids.map((id, displayOrder) => prisma.researchField.update({ where: { id }, data: { displayOrder } })));
}

export async function deleteField(id: string, force: boolean, strategy?:'move'|'branch') {
  const field = await prisma.researchField.findUnique({ where: { id }, include: { _count: { select: { children: true, articles: true } } } });
  if (!field) throw new AppError(404, 'Research field not found.');
  if (field._count.children && !strategy) throw new AppError(409, 'Choose whether to move child categories to the parent or delete the category branch.', 'FIELD_HAS_CHILDREN', field._count);
  if (field._count.articles && !force) throw new AppError(409, 'This field contains papers. Confirm removal of their field assignments.', 'FIELD_HAS_PAPERS', field._count);
  await prisma.$transaction(async (tx) => {
    if(strategy==='move')await tx.researchField.updateMany({where:{parentId:id},data:{parentId:field.parentId}});
    if(strategy==='branch'){
      const descendants:string[]=[];let frontier=[id];while(frontier.length){const children=await tx.researchField.findMany({where:{parentId:{in:frontier}},select:{id:true}});frontier=children.map(child=>child.id);descendants.push(...frontier)}
      const ids=[id,...descendants];await tx.articleField.deleteMany({where:{fieldId:{in:ids}}});for(const fieldId of [...descendants].reverse())await tx.researchField.delete({where:{id:fieldId}});
    }
    if(force||strategy)await tx.articleField.deleteMany({where:{fieldId:id}});await tx.researchField.delete({where:{id}});
  });
}
