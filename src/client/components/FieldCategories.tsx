import { useMemo } from 'react';
import { ChevronLeft, ChevronRight, Folder, Home, MoreHorizontal, Plus } from 'lucide-react';
import type { Field } from '../types';

export function FieldCategories({fields,selected,onSelect,onAdd,onEdit}:{fields:Field[];selected:string|null;onSelect:(id:string|null)=>void;onAdd:(parentId:string|null)=>void;onEdit:(field:Field)=>void}){
 const categories=useMemo(()=>fields.filter(field=>field.parentId===null).sort((a,b)=>a.displayOrder-b.displayOrder||a.name.localeCompare(b.name)),[fields]);
 const selectedRoot=useMemo(()=>{let current=fields.find(field=>field.id===selected);while(current?.parentId)current=fields.find(field=>field.id===current?.parentId);return current?.id??null},[fields,selected]);

 return <section className="field-categories" aria-labelledby="paper-categories-title">
  <header><div><span className="section-kicker">Browse by field</span><h2 id="paper-categories-title">Paper categories</h2></div><button className="button secondary" onClick={()=>onAdd(null)}><Plus size={15}/> Add category</button></header>
  <div className="category-grid">
   {categories.map(field=><div className={`category-card ${selectedRoot===field.id?'selected':''}`} key={field.id}>
    <button className="category-select" onClick={()=>onSelect(field.id)}><span className="category-icon"><Folder size={17}/></span><span><strong>{field.name}</strong><small>{field.description||`${field._count.children} subfield${field._count.children===1?'':'s'}`}</small></span><b>{field._count.articles}</b></button>
    <button className="category-manage" onClick={()=>onEdit(field)} aria-label={`Manage ${field.name}`}><MoreHorizontal size={16}/></button>
   </div>)}
   {!categories.length&&<div className="category-empty">No categories yet. Add one to organize your papers.</div>}
  </div>
 </section>
}

export function SubfieldNavigation({fields,parent,onSelect,onAdd,onEdit}:{fields:Field[];parent:Field;onSelect:(id:string|null)=>void;onAdd:()=>void;onEdit:(field:Field)=>void}){
 const children=useMemo(()=>fields.filter(field=>field.parentId===parent.id).sort((a,b)=>a.displayOrder-b.displayOrder||a.name.localeCompare(b.name)),[fields,parent.id]);
 const parentField=fields.find(field=>field.id===parent.parentId);
 return <aside className="subfield-panel" aria-labelledby="subfields-title">
  <header><div><span className="section-kicker">Category navigation</span><h2 id="subfields-title">Folders</h2></div></header>
  <div className="subfield-list">
   <button className="folder-nav-item" onClick={()=>onSelect(null)}><Home size={16}/><span><strong>Root Categories</strong><small>Return to category overview</small></span></button>
   {parentField&&<button className="folder-nav-item" onClick={()=>onSelect(parentField.id)}><ChevronLeft size={16}/><span><strong>Parent Category</strong><small>{parentField.name}</small></span></button>}
   <div className="current-folder"><Folder size={17}/><span><small>Current Category</small><strong>{parent.name}</strong></span><button className="icon-button" onClick={()=>onEdit(parent)} aria-label={`Rename or delete ${parent.name}`}><MoreHorizontal size={16}/></button></div>
   <div className="subfield-label">Subcategories</div>
   {children.map(field=><div className="subfield-row" key={field.id}><button className="subfield-select" onClick={()=>onSelect(field.id)}><span className="category-icon"><Folder size={16}/></span><span><strong>{field.name}</strong><small>{field._count.articles} direct paper{field._count.articles===1?'':'s'} · {field._count.children} subfield{field._count.children===1?'':'s'}</small></span><ChevronRight size={15}/></button><button className="subfield-manage" onClick={()=>onEdit(field)} aria-label={`Manage ${field.name}`}><MoreHorizontal size={16}/></button></div>)}
   {!children.length&&<div className="subfield-empty"><Folder size={20}/><strong>No subcategories</strong><span>Add one to organize this category further.</span></div>}
   <button className="button secondary add-subcategory" onClick={onAdd}><Plus size={14}/> Add Subcategory</button>
  </div>
 </aside>
}
