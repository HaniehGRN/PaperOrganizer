import { useEffect, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { useDebounced } from '../hooks';
import { AppHeader } from '../components/AppHeader';

type Results=Record<'fields'|'articles'|'authors'|'keywords'|'comments',any[]>;
const groups=['fields','articles','authors','keywords','comments'] as const;
export function SearchPage(){
 const [params,setParams]=useSearchParams();const [query,setQuery]=useState(params.get('q')??'');const [results,setResults]=useState<Results|null>(null),[loading,setLoading]=useState(false),[error,setError]=useState('');const debounced=useDebounced(query);const request=useRef(0);
 useEffect(()=>{setParams(debounced?{q:debounced}:{},{replace:true});if(!debounced){setResults(null);setLoading(false);return}const current=++request.current;setLoading(true);api<Results>(`/search?q=${encodeURIComponent(debounced)}`).then(data=>{if(current===request.current){setResults(data);setError('')}}).catch(e=>{if(current===request.current)setError(e.message)}).finally(()=>{if(current===request.current)setLoading(false)})},[debounced,setParams]);
 const destination=(group:string,result:any)=>group==='fields'?`/?field=${result.id}`:group==='articles'?`/articles/${result.id}`:group==='comments'?`/articles/${result.articleId}`:result.articles?.[0]?`/articles/${result.articles[0].articleId}`:'/papers';
 const content=(group:string,result:any)=>group==='articles'?<><span className={`status ${result.readingStatus.toLowerCase()}`}>{result.readingStatus.toLowerCase()}</span><strong>{result.title}</strong><small>{result.authors?.map((entry:any)=>entry.author.name).join(', ')||'No authors added'}</small></>:<><strong>{result.name??result.title??result.body}</strong>{result.article?.title&&<small>{result.article.title}</small>}</>;
 return <div><AppHeader/><main className="standard-page search-page"><div className="page-heading"><div><span className="section-kicker">Discover</span><h1>Search</h1><p>Search papers, authors, keywords, categories, article sections, and comments.</p></div></div><label className="dedicated-search"><Search size={20}/><input autoFocus value={query} onChange={event=>setQuery(event.target.value)} placeholder="Search your research library…"/></label>{loading&&<div className="search-status">Searching…</div>}{error&&<div className="error-state">{error}</div>}{results&&<div className="dedicated-results">{groups.map(group=>results[group]?.length?<section key={group}><h2>{group}</h2>{results[group].map(result=><Link className={group==='articles'?'search-paper-result':''} key={result.id} to={destination(group,result)}>{content(group,result)}</Link>)}</section>:null)}{!groups.some(group=>results[group]?.length)&&<div className="empty-state compact"><Search size={28}/><h2>No results found</h2><p>Try a title, author, keyword, category, or phrase from your notes.</p></div>}</div>}{!query&&!results&&<div className="search-prompt">Enter a search term to explore your complete library.</div>}</main></div>
}
