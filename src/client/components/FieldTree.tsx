import { useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, Folder, MoreHorizontal, Plus } from 'lucide-react';
import type { Field } from '../types';
import { api } from '../api';

export function FieldTree({fields,selected,onSelect,onAdd,onEdit}:{fields:Field[];selected:string|null;onSelect:(id:string|null)=>void;onAdd:(parentId:string|null)=>void;onEdit:(field:Field)=>void}){
 const [open,setOpen]=useState<Set<string>>(()=>new Set(fields.map(f=>f.id)));
 const [totalPapers,setTotalPapers]=useState(0);
 useEffect(()=>{api<unknown[]>('/articles').then(items=>setTotalPapers(items.length)).catch(()=>undefined)},[fields]);
 const children=(parentId:string|null)=>fields.filter(f=>f.parentId===parentId).sort((a,b)=>a.displayOrder-b.displayOrder);
 const render=(parentId:string|null,depth=0):React.ReactNode=>children(parentId).map(field=>{const kids=children(field.id), expanded=open.has(field.id);return <div key={field.id}><div className={`tree-row ${selected===field.id?'selected':''}`} style={{paddingLeft:8+depth*16}}><button className="tree-expand" onClick={()=>setOpen(s=>{const n=new Set(s);if(n.has(field.id))n.delete(field.id);else n.add(field.id);return n})} aria-label={`${expanded?'Collapse':'Expand'} ${field.name}`}>{kids.length?(expanded?<ChevronDown size={14}/>:<ChevronRight size={14}/>):<span/>}</button><button className="tree-label" onClick={()=>onSelect(field.id)}><Folder size={15}/><span>{field.name}</span><small>{field._count.articles}</small></button><button className="tree-more" onClick={()=>onEdit(field)} aria-label={`Manage ${field.name}`}><MoreHorizontal size={16}/></button></div>{expanded&&render(field.id,depth+1)}</div>});
 return <nav className="tree" aria-label="Research fields"><button className={`tree-all ${selected===null?'selected':''}`} onClick={()=>onSelect(null)}>All papers <span>{totalPapers}</span></button>{render(null)}<button className="add-field" onClick={()=>onAdd(null)}><Plus size={15}/> Add research field</button></nav>
}
