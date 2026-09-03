import { BookOpen, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Article } from '../types';

export function PaperSummary({article}:{article:Pick<Article,'id'|'title'|'readingStatus'>}){return <Link className="paper-summary-row" to={`/articles/${article.id}`}><strong>{article.title}</strong><span className={`status ${article.readingStatus.toLowerCase()}`}>{article.readingStatus.toLowerCase()}</span></Link>}

export function PaperCards({articles,loading,emptyTitle='No papers exist',emptyText='Add a paper to begin building your library.',onAdd}:{articles:Article[];loading:boolean;emptyTitle?:string;emptyText?:string;onAdd:()=>void;compact?:boolean}){
 if(loading)return <div className="paper-grid">{[1,2,3].map(number=><div className="paper-card skeleton" key={number}/>)}</div>;
 if(!articles.length)return <div className="empty-state"><BookOpen size={34}/><h2>{emptyTitle}</h2><p>{emptyText}</p><button className="button primary" onClick={onAdd}><Plus size={16}/> Add Paper</button></div>;
 return <div className="paper-summary-list">{articles.map(article=><PaperSummary key={article.id} article={article}/>)}</div>;
}
