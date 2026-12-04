import { api } from '../api';
import { collectionPaths } from '../collections';
import { PDF_LIMIT, type PdfInspection, type PdfSuggestions } from '../../shared/paperPdf';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Trash2, Upload, FileText, X, LoaderCircle } from 'lucide-react';
import type { Article, Field } from '../types';

const optionalFields = [
 ['publicationDate', 'Date', 'date'],
 ['externalUrl', 'External URL', 'url'],
 ['abstract', 'Abstract', 'textarea'],
 ['scope', 'Scope', 'textarea'],
 ['keyClaims', 'Key Claims', 'textarea'],
 ['limitations', 'Limitations', 'textarea'],
 ['futureWork', 'Future Work', 'textarea'],
 ['interestingToMe', 'Interesting to Me', 'textarea'],
 ['generalNotes', 'General Notes', 'textarea'],
] as const;
type OptionalField = typeof optionalFields[number][0];
const mainPdfFields = new Set(['title', 'authorNames', 'doi', 'keywordNames']);

const standardTypes=['Journal Article','Conference Paper','Review Article','Book Chapter','Thesis','Report','Preprint','Dataset','Other'];
const empty={title:'',publicationDate:'',publicationDateText:'',recordType:'Journal Article',customRecordType:'',doi:'',externalUrl:'',localPdfPath:'',abstract:'',scope:'',keyClaims:'',limitations:'',futureWork:'',interestingToMe:'',readingStatus:'UNREAD',priority:0,generalNotes:'',fieldIds:[] as string[],authorNames:'',keywordNames:'',customFields:[] as {id?:string;name:string;content:string}[]};

export function PaperForm({article,fields,initialFieldId,onSave,onCancel}:{article?:Article;fields:Field[];initialFieldId?:string;onSave:(data:Record<string,unknown>)=>Promise<void>;onCancel:()=>void}){
 const initial=useMemo(()=>{if(!article)return empty;const known=standardTypes.includes(article.recordType??'');return {title:article.title,publicationDate:article.publicationDate?.slice(0,10)??'',publicationDateText:article.publicationDateText??'',recordType:known?article.recordType??'Journal Article':'Other',customRecordType:known?'':article.recordType??'',doi:article.doi??'',externalUrl:article.externalUrl??'',localPdfPath:article.localPdfPath??'',abstract:article.abstract??'',scope:article.scope??'',keyClaims:article.keyClaims??'',limitations:article.limitations??'',futureWork:article.futureWork??'',interestingToMe:article.interestingToMe??'',readingStatus:article.readingStatus,priority:article.priority,generalNotes:article.generalNotes??'',fieldIds:article.fields.map(field=>field.field.id),authorNames:article.authors.map(author=>author.author.name).join('; '),keywordNames:article.keywords.map(keyword=>keyword.keyword.name).join(', '),customFields:article.customFields.map(field=>({id:field.id,name:field.name,content:field.content??''}))}},[article]);
 const [form,setForm]=useState(() => !article && initialFieldId ? { ...initial, fieldIds: [initialFieldId] } : initial),[error,setError]=useState(''),[saving,setSaving]=useState(false);
 const [pdf, setPdf] = useState<File | null>(null);
 const [extracting, setExtracting] = useState(false);
 const [inspection, setInspection] = useState<PdfInspection | null>(null);
 const [dragging, setDragging] = useState(false);
 const [addedFields, setAddedFields] = useState<OptionalField[]>(() =>
   optionalFields.filter(([key]) => Boolean(initial[key])).map(([key]) => key));
 const activeFields = useRef(addedFields);
 activeFields.current = addedFields;
 const request = useRef<AbortController | null>(null);
 const fileInput = useRef<HTMLInputElement>(null);
 const generated = useRef<PdfSuggestions>({});
 const busy = extracting || saving;
 useEffect(() => () => request.current?.abort(), []);

 function clearPdf() {
   request.current?.abort();
   request.current = null;
   setPdf(null);
   setInspection(null);
   setExtracting(false);
   const previous = generated.current;
   setForm(current => {
     const next = { ...current };
     for (const [field, value] of Object.entries(previous) as [keyof PdfSuggestions, string][]) {
       if (next[field] === value) next[field] = '';
     }
     return next;
   });
   generated.current = {};
 }

 async function readPdf(file: File | undefined) {
   if (!file || saving) return;
   clearPdf();
   setError('');
   if (file.size > PDF_LIMIT || !/\.pdf$/i.test(file.name)) {
     setError('Choose a PDF file of 7 MB or smaller.');
     return;
   }
   const controller = new AbortController();
   request.current = controller;
   setPdf(file);
   setExtracting(true);
   try {
     const result = await api<PdfInspection>('/articles/pdf-preview', {
       method: 'POST', headers: { 'Content-Type': 'application/pdf' }, body: file,
       signal: controller.signal,
     });
     if (!controller.signal.aborted) {
       setInspection(result);
       setForm(current => {
         const next = { ...current };
         const accepted: PdfSuggestions = {};
         for (const [field, value] of Object.entries(result.suggestions) as [keyof PdfSuggestions, string][]) {
           if ((mainPdfFields.has(field) || activeFields.current.some(key => key === field)) && !next[field].trim() && value) {
             next[field] = value;
             accepted[field] = value;
           }
         }
         generated.current = { ...generated.current, ...accepted };
         return next;
       });
     }
   } catch (reason) {
     if (!controller.signal.aborted) {
       setPdf(null);
       setError(reason instanceof Error ? reason.message : 'Unable to read the PDF.');
     }
   } finally {
     if (!controller.signal.aborted) setExtracting(false);
   }
 }

 function addField(value: string) {
   if (value === 'custom') {
     setForm(current => ({ ...current, customFields: [...current.customFields, { name: '', content: '' }] }));
     return;
   }
   const entry = optionalFields.find(([key]) => key === value);
   if (!entry) return;
   const key = entry[0];
   setAddedFields(current => current.includes(key) ? current : [...current, key]);
   const suggestion = inspection?.suggestions[key as keyof PdfSuggestions];
   if (suggestion && !form[key].trim()) {
     setForm(current => ({ ...current, [key]: current[key] || suggestion }));
     generated.current = { ...generated.current, [key]: suggestion };
   }
 }

 async function attachmentInput() {
   if (!pdf) return undefined;
   const dataUrl = await new Promise<string>((resolve, reject) => {
     const reader = new FileReader();
     reader.onload = () => resolve(String(reader.result));
     reader.onerror = () => reject(new Error('Unable to read the PDF attachment.'));
     reader.readAsDataURL(pdf);
   });
   return { name: pdf.name.slice(0, 255), base64: dataUrl.slice(dataUrl.indexOf(',') + 1) };
 }

 const set=(key:string,value:unknown)=>setForm(valueBefore=>({...valueBefore,[key]:value}));
 const setCustom=(index:number,patch:Partial<(typeof form.customFields)[number]>)=>set('customFields',form.customFields.map((field,at)=>at===index?{...field,...patch}:field));
 const moveCustom=(index:number,delta:number)=>{const next=[...form.customFields],target=index+delta;if(target<0||target>=next.length)return;[next[index],next[target]]=[next[target]!,next[index]!];set('customFields',next)};
 const deleteCustom=(index:number)=>{const field=form.customFields[index];if(field?.content.trim()&&!confirm(`Delete “${field.name||'this custom field'}” and its content?`))return;set('customFields',form.customFields.filter((_,at)=>at!==index))};
 async function submit(event:React.FormEvent){event.preventDefault();if(extracting||saving)return;if(!form.title.trim()){setError('Title is required.');return}const names=form.customFields.map(field=>field.name.trim().toLocaleLowerCase());if(names.some(name=>!name)){setError('Custom field name is required.');return}if(new Set(names).size!==names.length){setError('Custom field names must be unique within a paper.');return}const recordType=form.recordType==='Other'?form.customRecordType.trim()||'Other':form.recordType;setSaving(true);setError('');try{const attachment=await attachmentInput();await onSave({...form,...(attachment && {pdf:attachment}),recordType,publicationDate:form.publicationDate?new Date(`${form.publicationDate}T00:00:00Z`).toISOString():null,externalUrl:form.externalUrl||null,priority:Number(form.priority),authors:form.authorNames.split(';').map(value=>value.trim()).filter(Boolean).map(name=>({name})),keywords:form.keywordNames.split(',').map(value=>value.trim()).filter(Boolean).map(name=>({name})),customFields:form.customFields.map((field,displayOrder)=>({id:field.id,name:field.name.trim(),content:field.content.trim()||null,displayOrder}))})}catch(reason){setError(reason instanceof Error?reason.message:'Unable to save the paper.')}finally{setSaving(false)}}
 return <form onSubmit={submit} className="paper-form"><div className="form-grid">
  <label className="span-2">Title<input value={form.title} onChange={event=>set('title',event.target.value)} autoFocus required/></label>
  {<section className="span-2 pdf-upload" aria-label="Article PDF">
    <input ref={fileInput} className="pdf-file-input" type="file" accept=".pdf,application/pdf" aria-label="Choose article PDF"
      disabled={busy} onChange={event => {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = '';
        void readPdf(file);
      }} />
    {!pdf ? <button type="button" className={`pdf-dropzone ${dragging ? 'is-dragging' : ''}`}
      disabled={busy} onClick={() => fileInput.current?.click()}
      onDragOver={event => { event.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={event => { event.preventDefault(); setDragging(false); void readPdf(event.dataTransfer.files[0]); }}>
      <Upload size={20} aria-hidden="true" />
      <span><strong>Attach or drop a PDF</strong><small>Auto-fill paper details · Up to 7 MB</small></span>
    </button> : <div className="pdf-file-card">
      <FileText size={28} aria-hidden="true" />
      <div><strong>{pdf.name}</strong><small>{(pdf.size / (1024 * 1024)).toFixed(2)} MB{inspection?.pages ? ` · ${inspection.pages} pages` : ''}</small></div>
      <button type="button" className="icon-button" disabled={saving} onClick={clearPdf} aria-label="Remove PDF"><X size={18} /></button>
    </div>}
    {extracting && <div className="pdf-progress" role="status"><LoaderCircle size={18} /> Reading the paper and identifying its sections…</div>}
    {inspection && <div className="pdf-review" role="status">
      <p>Available fields have been filled automatically. You can edit them below.</p>
      {inspection.warnings.map(warning => <p className="pdf-warning" key={warning}>{warning}</p>)}
    </div>}
  </section>}
  <label className="span-2">Authors <small>Separate authors with semicolons.</small>
    <input value={form.authorNames} onChange={event=>set('authorNames',event.target.value)} />
  </label>

  <label>Record Type<select value={form.recordType} onChange={event=>set('recordType',event.target.value)}>{standardTypes.map(type=><option key={type}>{type}</option>)}</select></label>
  <label>Publication Date<input value={form.publicationDateText} onChange={event=>set('publicationDateText',event.target.value)} placeholder="May 2025"/></label>
  {form.recordType==='Other'&&<label>Custom Record Type<input value={form.customRecordType} onChange={event=>set('customRecordType',event.target.value)} placeholder="Enter a record type"/></label>}
  <label>Reading status<select value={form.readingStatus} onChange={event=>set('readingStatus',event.target.value)}><option value="UNREAD">Unread</option><option value="READING">Reading</option><option value="READ">Read</option></select></label>
  <label>Priority<select value={form.priority} onChange={event=>set('priority',Number(event.target.value))}>{[0,1,2,3,4,5].map(number=><option key={number} value={number}>{number===0?'None':number}</option>)}</select></label>
  <label>DOI<input value={form.doi} onChange={event=>set('doi',event.target.value)} placeholder="10.1000/example"/></label>
  <label className="span-2">Keywords <small>Separate keywords with commas.</small><input value={form.keywordNames} onChange={event=>set('keywordNames',event.target.value)} placeholder="knowledge graphs, retrieval"/></label>
  <details className="span-2 form-collections">
    <summary>Collections <span>{form.fieldIds.length} selected</span></summary>
    <fieldset className="paper-collection-options">
      <legend className="sr-only">Collections</legend>
      {collectionPaths(fields).map(({ id, label }) => <label key={id}>
        <input type="checkbox" checked={form.fieldIds.includes(id)} onChange={event => {
          const checked = event.target.checked;
          setForm(current => ({ ...current, fieldIds: checked ? [...current.fieldIds, id] : current.fieldIds.filter(fieldId => fieldId !== id) }));
        }} /> {label}
      </label>)}
      {!fields.length && <span>No local collections yet.</span>}
    </fieldset>
  </details>
  <label className="span-2 add-paper-field">Add a field
    <select value="" onChange={event=>addField(event.target.value)}>
      <option value="">Choose an optional field…</option>
      {optionalFields.filter(([key])=>!addedFields.includes(key)).map(([key,label])=><option key={key} value={key}>{label}</option>)}
      <option value="custom">Custom Field</option>
    </select>
  </label>
  {addedFields.map(key => {
    const entry = optionalFields.find(([field]) => field === key)!;
    return <label className="span-2" key={key}>{entry[1]}
      {entry[2] === 'textarea'
        ? <textarea rows={3} value={form[key]} onChange={event=>set(key,event.target.value)}/>
        : <input type={entry[2]} value={form[key]} onChange={event=>set(key,event.target.value)}/>}
    </label>;
  })}
  {form.customFields.length > 0 && <fieldset className="span-2 custom-fields-editor"><legend>Custom Fields</legend>{form.customFields.map((field,index)=><div className="custom-field-edit" key={field.id??index}><label>Field name<input value={field.name} onChange={event=>setCustom(index,{name:event.target.value})} placeholder="Custom field name" required/></label><label>Content<textarea rows={3} value={field.content} onChange={event=>setCustom(index,{content:event.target.value})}/></label><div><button type="button" className="icon-button" onClick={()=>moveCustom(index,-1)} aria-label={`Move ${field.name||'custom field'} up`} disabled={index===0}><ArrowUp size={15}/></button><button type="button" className="icon-button" onClick={()=>moveCustom(index,1)} aria-label={`Move ${field.name||'custom field'} down`} disabled={index===form.customFields.length-1}><ArrowDown size={15}/></button><button type="button" className="icon-button danger-link" onClick={()=>deleteCustom(index)} aria-label={`Delete ${field.name||'custom field'}`}><Trash2 size={15}/></button></div></div>)} </fieldset>}
 </div>{error&&<p className="form-error" role="alert">{error}</p>}<footer className="form-actions"><button type="button" className="button secondary" onClick={onCancel}>Cancel</button><button className="button primary" disabled={saving || extracting}>{saving?'Saving…':'Save paper'}</button></footer></form>
}
