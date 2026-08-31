import { describe, expect, it } from 'vitest';
import { backupSchema } from './backup.js';

const data={fields:[],articles:[],authors:[],articleAuthors:[],keywords:[],articleKeywords:[],articleFields:[],nodes:[],edges:[],comments:[]};
describe('backup format',()=>{it('accepts legacy version 1 backups and supplies empty custom fields',()=>{const parsed=backupSchema.parse({version:1,exportedAt:new Date().toISOString(),data});expect(parsed.data.customFields).toEqual([])});it('accepts version 2 custom fields',()=>{const parsed=backupSchema.parse({version:2,exportedAt:new Date().toISOString(),data:{...data,customFields:[{id:'custom',articleId:'paper',name:'Notes',displayOrder:0}]}});expect(parsed.data.customFields).toHaveLength(1)});it('rejects unsupported versions',()=>{expect(()=>backupSchema.parse({version:3,exportedAt:new Date().toISOString(),data})).toThrow()})});
