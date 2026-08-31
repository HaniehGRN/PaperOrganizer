import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../db.js';
import { assertValidParent, createField, deleteField, reorderFields, updateField } from './fields.js';
import { resetDatabase } from '../../test/reset.js';

describe('research fields',()=>{beforeEach(resetDatabase);
 it('creates, nests, edits, moves, and reorders fields',async()=>{const a=await createField({name:'A'}),b=await createField({name:'B'}),child=await createField({name:'Child',parentId:a.id});expect(child.parentId).toBe(a.id);expect((await updateField(child.id,{name:'Edited'})).name).toBe('Edited');await updateField(child.id,{parentId:b.id});expect((await prisma.researchField.findUnique({where:{id:child.id}}))?.parentId).toBe(b.id);await reorderFields(null,[b.id,a.id]);expect((await prisma.researchField.findUnique({where:{id:b.id}}))?.displayOrder).toBe(0)});
 it('prevents hierarchy cycles',async()=>{const a=await createField({name:'A'}),b=await createField({name:'B',parentId:a.id});await expect(assertValidParent(a.id,b.id)).rejects.toMatchObject({code:'HIERARCHY_CYCLE'})});
 it('requires child fields to be moved before deletion',async()=>{const a=await createField({name:'A'});await createField({name:'B',parentId:a.id});await expect(deleteField(a.id,false)).rejects.toMatchObject({code:'FIELD_HAS_CHILDREN'})});
 it('moves children safely while deleting a parent and preserves papers',async()=>{const a=await createField({name:'A'}),child=await createField({name:'B',parentId:a.id});const paper=await prisma.article.create({data:{title:'Kept paper'}});await prisma.articleField.create({data:{articleId:paper.id,fieldId:a.id}});await deleteField(a.id,true,'move');expect((await prisma.researchField.findUnique({where:{id:child.id}}))?.parentId).toBeNull();expect(await prisma.article.findUnique({where:{id:paper.id}})).not.toBeNull()});
});
