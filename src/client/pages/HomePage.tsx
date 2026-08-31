import { useEffect, useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { api, json } from '../api';
import type { Article, Field } from '../types';
import { FieldCategories, SubfieldNavigation } from '../components/FieldCategories';
import { FieldDialog } from '../components/FieldDialog';
import { Modal } from '../components/Modal';
import { PaperForm } from '../components/PaperForm';
import { AppHeader } from '../components/AppHeader';
import { PaperCards } from '../components/PaperCards';

export function HomePage(){
 const [params,setParams]=useSearchParams();const selected=params.get('field');const [fields,setFields]=useState<Field[]>([]),[articles,setArticles]=useState<Article[]>([]),[loading,setLoading]=useState(true),[fieldsLoaded,setFieldsLoaded]=useState(false),[error,setError]=useState(''),[fieldDialog,setFieldDialog]=useState<{field?:Field;parentId?:string|null}|null>(null),[paperDialog,setPaperDialog]=useState(false);
 const chooseField=(id:string|null)=>id?setParams({field:id}):setParams({});
 const loadFields=()=>api<Field[]>('/fields').then(data=>{setFields(data);setFieldsLoaded(true)});
 const loadArticles=()=>{if(!selected){setArticles([]);setLoading(false);return Promise.resolve()}setLoading(true);return api<Article[]>(`/articles?fieldId=${encodeURIComponent(selected)}`).then(setArticles).catch(reason=>setError(reason.message)).finally(()=>setLoading(false))};
 useEffect(()=>{loadFields().catch(reason=>setError(reason.message))},[]);useEffect(()=>{loadArticles()},[selected]);
 const selectedField=fields.find(field=>field.id===selected);const roots=fields.filter(field=>field.parentId===null);const breadcrumbs=useMemo(()=>{const path:Field[]=[];let current=selectedField;while(current){path.unshift(current);current=fields.find(field=>field.id===current?.parentId)}return path},[selectedField,fields]);
 const changed=()=>{setFieldDialog(null);loadFields();loadArticles()};
 if(!fieldsLoaded)return <div><AppHeader/><main className="center-state">Loading categories…</main></div>;
 if(selected&&!selectedField)return <div><AppHeader/><main className="standard-page"><div className="empty-state"><h2>Category not found</h2><p>This category may have been deleted or moved.</p><button className="button primary" onClick={()=>chooseField(null)}>Root Categories</button></div></main></div>;
 return <div className="home-layout centered-library"><AppHeader/><main className="standard-page home-category-page">
  {!selectedField&&roots.length===0?<div className="category-zero-state"><p>No categories yet. Add one to organize your papers.</p><button className="button primary" onClick={()=>setFieldDialog({parentId:null})}><Plus size={16}/> Add Category</button></div>:!selectedField?<FieldCategories fields={fields} selected={null} onSelect={chooseField} onAdd={parentId=>setFieldDialog({parentId})} onEdit={field=>setFieldDialog({field})}/>:<div className="field-browser-layout has-subfields"><SubfieldNavigation fields={fields} parent={selectedField} onSelect={chooseField} onAdd={()=>setFieldDialog({parentId:selected})} onEdit={field=>setFieldDialog({field})}/><section className="field-papers-pane" aria-labelledby="papers-pane-title"><div className="page-heading library-heading"><div><div className="breadcrumbs"><button onClick={()=>chooseField(null)}>Root Categories</button>{breadcrumbs.map(field=><span key={field.id}>/ <button onClick={()=>chooseField(field.id)}>{field.name}</button></span>)}</div><h1 id="papers-pane-title">{selectedField.name}</h1><p>Papers assigned directly to this category. Papers in subcategories are not included.</p></div><button className="button primary" onClick={()=>setPaperDialog(true)}><Plus size={16}/> Add Paper</button></div>{error&&<div className="error-state">{error}<button onClick={loadArticles}>Try again</button></div>}<PaperCards articles={articles} loading={loading} compact emptyTitle="No directly assigned papers" emptyText="Choose a subcategory, or add a paper directly to this category." onAdd={()=>setPaperDialog(true)}/></section></div>}
 </main>{fieldDialog&&<FieldDialog {...fieldDialog} fields={fields} onClose={()=>setFieldDialog(null)} onChanged={changed} onDeleted={deleted=>{const parent=fields.find(field=>field.id===deleted)?.parentId??null;if(deleted===selected)chooseField(parent);changed()}}/>}{paperDialog&&<Modal title="Add paper" onClose={()=>setPaperDialog(false)} wide><PaperForm fields={fields} onCancel={()=>setPaperDialog(false)} onSave={async data=>{const article=await api<Article>('/articles',json('POST',{...data,fieldIds:(data.fieldIds as string[]).length?data.fieldIds:[selected]}));location.assign(`/articles/${article.id}`)}}/></Modal>}
 </div>
}
